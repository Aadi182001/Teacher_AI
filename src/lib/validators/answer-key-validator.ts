import { AnswerKeyDocument } from "../contracts/answer-key";
import { QuestionPaperDocument } from "../contracts/question-paper";
import { ValidationIssue, ValidationResult } from "../contracts/common";

function roundMarks(value: number): number {
  return Math.round(value * 100) / 100;
}

function isPlaceholder(value: string | undefined): boolean {
  const norm = (value ?? "").trim().toUpperCase();
  return !norm || norm === "N/A" || norm === "NONE";
}

/**
 * Deterministic Marking Rubric Validation Engine (M3).
 * Checks all 12 structural, alignment, rubric-sum, negative-mark, choice-equivalence,
 * numerical completeness, diagram completeness, and sub-question mark allocation rules.
 * Academic correctness remains explicitly separate (pending_teacher_review).
 */
export function validateAnswerKey(
  answerKey: AnswerKeyDocument,
  sourcePaper?: QuestionPaperDocument,
): ValidationResult {
  const issues: ValidationIssue[] = [];
  let flaggedCount = 0;
  let blankAnswersCount = 0;
  let rubricErrors = 0;
  let alignmentErrors = 0;

  if (answerKey.items.length === 0) {
    issues.push({
      code: "NO_ANSWER_ITEMS",
      severity: "error",
      message: "Answer key has no question items.",
    });
  }

  const seenQuestionIds = new Set<string>();
  const orGroups = new Map<string, number[]>();

  for (const item of answerKey.items) {
    // 1. Duplicate source question ID
    if (seenQuestionIds.has(item.sourceQuestionId)) {
      alignmentErrors += 1;
      issues.push({
        code: "DUPLICATE_SOURCE_LINK",
        severity: "error",
        message: `Source question ID "${item.sourceQuestionId}" (Q${item.questionNumber}) appears more than once in the answer key.`,
        location: `Q${item.questionNumber}`,
      });
    }
    seenQuestionIds.add(item.sourceQuestionId);

    // 2. Empty model answer (MCQs may validly contain a single option letter like "A")
    const minAnswerLen = item.questionType === "mcq" ? 1 : 2;
    if (item.modelAnswer.trim().length < minAnswerLen) {
      blankAnswersCount += 1;
      issues.push({
        code: "EMPTY_MODEL_ANSWER",
        severity: "error",
        message: `Q${item.questionNumber} is missing a model answer.`,
        location: `Q${item.questionNumber}`,
      });
    }

    // 3. Marking points: no negatives & exact sum === maxMarks
    let hasNegative = false;
    for (const mp of item.markingPoints) {
      if (!Number.isFinite(mp.marks) || mp.marks < 0) {
        hasNegative = true;
        rubricErrors += 1;
        issues.push({
          code: "NEGATIVE_MARKING_POINT",
          severity: "error",
          message: `Q${item.questionNumber}: marking point "${mp.point || "(untitled)"}" has negative marks (${mp.marks}).`,
          location: `Q${item.questionNumber}`,
        });
      }
    }

    if (item.markingPoints.length > 0 && !hasNegative) {
      const pointSum = roundMarks(
        item.markingPoints.reduce((sum, p) => sum + (Number.isFinite(p.marks) ? p.marks : 0), 0),
      );
      if (Math.abs(pointSum - item.maxMarks) > 0.001) {
        rubricErrors += 1;
        issues.push({
          code: "MARKING_POINTS_SUM_MISMATCH",
          severity: "error",
          message: `Q${item.questionNumber}: marking points add up to ${pointSum}, but max marks is ${item.maxMarks}.`,
          location: `Q${item.questionNumber}`,
        });
      }
    } else if (item.markingPoints.length === 0 && item.maxMarks >= 2 && item.questionType !== "mcq") {
      issues.push({
        code: "MISSING_MARKING_POINTS",
        severity: "warning",
        message: `Q${item.questionNumber} (${item.maxMarks} marks) has no point-wise marking criteria yet.`,
        location: `Q${item.questionNumber}`,
      });
    }

    // 4. Case-based sub-question marks allocation
    if (item.questionType === "case_based" && item.subQuestionAnswers && item.subQuestionAnswers.length > 0) {
      const hasNegSub = item.subQuestionAnswers.some((s) => !Number.isFinite(s.marks) || s.marks < 0);
      if (hasNegSub) {
        rubricErrors += 1;
        issues.push({
          code: "NEGATIVE_SUBQUESTION_MARKS",
          severity: "error",
          message: `Q${item.questionNumber}: sub-question marks cannot be negative.`,
          location: `Q${item.questionNumber}`,
        });
      } else {
        const subSum = roundMarks(
          item.subQuestionAnswers.reduce((sum, s) => sum + s.marks, 0),
        );
        if (Math.abs(subSum - item.maxMarks) > 0.001) {
          rubricErrors += 1;
          issues.push({
            code: "SUBQUESTION_MARKS_MISMATCH",
            severity: "error",
            message: `Q${item.questionNumber}: case-based sub-question marks sum to ${subSum}, expected ${item.maxMarks}.`,
            location: `Q${item.questionNumber}`,
          });
        }
      }
    }

    // 5. Numerical working completeness & units check
    if (item.questionType === "numerical") {
      const nw = item.numericalWorking;
      if (!nw || isPlaceholder(nw.formula) || isPlaceholder(nw.finalAnswer)) {
        issues.push({
          code: "INCOMPLETE_NUMERICAL_WORKING",
          severity: "warning",
          message: `Q${item.questionNumber}: numerical working should include formula and final answer.`,
          location: `Q${item.questionNumber}`,
        });
      } else if (isPlaceholder(nw.units)) {
        issues.push({
          code: "MISSING_NUMERICAL_UNITS",
          severity: "warning",
          message: `Q${item.questionNumber}: specify SI/appropriate units for the numerical final answer (or verify dimensionless).`,
          location: `Q${item.questionNumber}`,
        });
      }
    }

    // 6. Diagram evaluation completeness
    if (item.questionType === "diagram") {
      const hasLabels =
        (item.diagramEvaluation?.requiredLabels?.filter((l) => l.trim().length > 0).length ?? 0) > 0;
      const hasLegacyReq = (item.diagramRequirements ?? "").trim().length > 5;
      if (!hasLabels && !hasLegacyReq) {
        issues.push({
          code: "INCOMPLETE_DIAGRAM_CRITERIA",
          severity: "warning",
          message: `Q${item.questionNumber}: add required labels and diagram evaluation criteria.`,
          location: `Q${item.questionNumber}`,
        });
      }
    }

    // 7. Track internal OR groups for equality check
    if (item.choiceGroup?.trim()) {
      const g = item.choiceGroup.trim();
      const list = orGroups.get(g) ?? [];
      list.push(item.maxMarks);
      orGroups.set(g, list);
    }

    // 8. Teacher review flags
    if (item.reviewFlag) {
      flaggedCount += 1;
      issues.push({
        code: "REVIEW_FLAG_OPEN",
        severity: "warning",
        message: `Q${item.questionNumber} is flagged for teacher review${item.reviewReason ? `: ${item.reviewReason}` : "."}`,
        location: `Q${item.questionNumber}`,
      });
    }
  }

  // Check OR pair max marks equality inside answer key
  for (const [groupName, marksList] of orGroups.entries()) {
    if (new Set(marksList.map(roundMarks)).size > 1) {
      rubricErrors += 1;
      issues.push({
        code: "UNEQUAL_CHOICE_MARKS",
        severity: "error",
        message: `Internal choice group "${groupName}" has unequal max marks (${marksList.join(", ")}).`,
        location: groupName,
      });
    }
  }

  // 9. Exact alignment check against the source Question Paper when available in session
  let modifiedQuestionsCount = 0;
  if (sourcePaper) {
    if (sourcePaper.id !== answerKey.sourcePaperId) {
      alignmentErrors += 1;
      issues.push({
        code: "SOURCE_PAPER_ID_MISMATCH",
        severity: "error",
        message: "Source paper ID does not match the linked question paper.",
      });
    }

    const paperQuestions = sourcePaper.sections.flatMap((sec) =>
      sec.questions.map((q) => ({ sectionLabel: sec.label, question: q })),
    );
    const paperMap = new Map(paperQuestions.map((entry) => [entry.question.id, entry]));

    for (const { question } of paperQuestions) {
      const answer = answerKey.items.find((i) => i.sourceQuestionId === question.id);
      if (!answer) {
        alignmentErrors += 1;
        issues.push({
          code: "MISSING_ANSWER_FOR_QUESTION",
          severity: "error",
          message: `Source question Q${question.number} has no matching item in the answer key.`,
          location: `Q${question.number}`,
        });
        continue;
      }

      if (Math.abs(answer.maxMarks - question.marks) > 0.001) {
        alignmentErrors += 1;
        issues.push({
          code: "MAX_MARKS_DRIFT",
          severity: "error",
          message: `Q${question.number}: answer key max marks (${answer.maxMarks}) differs from source paper (${question.marks}).`,
          location: `Q${question.number}`,
        });
      }

      if (answer.questionNumber !== question.number) {
        issues.push({
          code: "QUESTION_NUMBER_DRIFT",
          severity: "warning",
          message: `Question linked to source Q${question.number} is numbered Q${answer.questionNumber} in the answer key.`,
          location: `Q${answer.questionNumber}`,
        });
      }

      if (
        answer.questionTextSnapshot.trim() &&
        question.text.trim() &&
        answer.questionTextSnapshot.trim() !== question.text.trim()
      ) {
        modifiedQuestionsCount += 1;
        issues.push({
          code: "SOURCE_QUESTION_MODIFIED",
          severity: "warning",
          message: `Q${question.number} wording changed in the source question paper — review or regenerate this answer.`,
          location: `Q${question.number}`,
        });
      }
    }

    for (const item of answerKey.items) {
      if (!paperMap.has(item.sourceQuestionId)) {
        alignmentErrors += 1;
        issues.push({
          code: "ORPHAN_ANSWER_ITEM",
          severity: "error",
          message: `Q${item.questionNumber} references an invalid/removed source question ID ("${item.sourceQuestionId}").`,
          location: `Q${item.questionNumber}`,
        });
      }
    }

    if (sourcePaper.updatedAt !== answerKey.sourcePaperUpdatedAt && modifiedQuestionsCount === 0) {
      issues.push({
        code: "SOURCE_PAPER_MODIFIED",
        severity: "info",
        message: "The linked question paper was edited after this answer key was created. Review alignment carefully.",
      });
    }
  } else {
    issues.push({
      code: "SOURCE_PAPER_NOT_IN_SESSION",
      severity: "info",
      message: "Original source question paper is not loaded in this session. Displaying embedded question snapshots.",
    });
  }

  return {
    isValid: !issues.some((i) => i.severity === "error"),
    hasWarnings: issues.some((i) => i.severity === "warning"),
    issues,
    summary: {
      itemCount: answerKey.items.length,
      flaggedCount,
      blankAnswersCount,
      modifiedQuestionsCount,
      rubricValid: rubricErrors === 0,
      alignmentValid: alignmentErrors === 0,
      linkedToLivePaper: Boolean(sourcePaper),
      academicReview: "pending_teacher_review",
    },
  };
}
