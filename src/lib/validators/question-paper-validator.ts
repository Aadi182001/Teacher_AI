import {
  ALL_COMPETENCY_CATEGORIES,
  ALL_QUESTION_TYPES,
  COMPETENCY_LABELS,
  CompetencyCategory,
  QUESTION_TYPE_LABELS,
  QuestionItem,
  QuestionPaperDocument,
  QuestionPaperInput,
  QuestionSection,
  QuestionType,
  computeBlueprintSectionMarks,
  inferCompetencyFromQuestion,
} from "../contracts/question-paper";
import {
  DifficultyLevel,
  ValidationIssue,
  ValidationResult,
} from "../contracts/common";
import { getQuestionTypeSuitabilityWarnings } from "../curriculum/pilot-curriculum";

function roundMarks(value: number): number {
  return Math.round(value * 100) / 100;
}

function roundPct(value: number): number {
  return Math.round(value * 10) / 10;
}

function normalizeTextForSimilarity(text: string): string[] {
  return text
    .toLowerCase()
    .replace(/[^a-z0-9\s]/g, " ")
    .split(/\s+/)
    .filter((token) => token.length > 2);
}

function jaccardSimilarity(a: string[], b: string[]): number {
  if (a.length === 0 || b.length === 0) return 0;
  const setA = new Set(a);
  const setB = new Set(b);
  let intersection = 0;
  for (const token of setA) {
    if (setB.has(token)) intersection += 1;
  }
  const union = setA.size + setB.size - intersection;
  return union === 0 ? 0 : intersection / union;
}

/**
 * Returns ONE canonical valid attempt route of questions for a section.
 * For internal OR choices, counts only one question per choice group.
 * For Attempt K of N, counts the first K questions.
 */
export function getEffectiveAttemptableQuestions(section: QuestionSection): QuestionItem[] {
  if (section.questions.length === 0) return [];

  if (section.choiceRule === "attempt_k_of_n") {
    const k = Math.min(section.attemptCount ?? section.questions.length, section.questions.length);
    return section.questions.slice(0, k);
  }

  if (section.choiceRule === "either_or") {
    const chosen: QuestionItem[] = [];
    const seenGroups = new Map<string, QuestionItem>();
    for (const q of section.questions) {
      const groupKey = q.choiceGroup?.trim();
      if (groupKey) {
        const existing = seenGroups.get(groupKey);
        if (!existing) {
          seenGroups.set(groupKey, q);
          chosen.push(q);
        } else if (q.marks > existing.marks) {
          // Keep max-mark representative if pair is unequal (validator also flags error).
          const idx = chosen.indexOf(existing);
          if (idx !== -1) chosen[idx] = q;
          seenGroups.set(groupKey, q);
        }
      } else {
        chosen.push(q);
      }
    }
    return chosen;
  }

  return [...section.questions];
}

/** Compute effective marks contributed by a section after applying choice rules. */
export function computeSectionEffectiveMarks(section: QuestionSection): number {
  const effective = getEffectiveAttemptableQuestions(section);
  return roundMarks(effective.reduce((sum, q) => sum + q.marks, 0));
}

export interface DistributionRow<TKey extends string = string> {
  key: TKey;
  label: string;
  targetPct: number | null;
  targetMarksExact: number | null;
  isExactIntegerTarget: boolean;
  actualMarks: number;
  actualPct: number;
  diffPct: number | null;
  matchKind: "exact" | "rounding" | "close" | "violated" | "info";
  status: "met" | "close" | "violated" | "info";
}

export interface BlueprintRequirementCheck {
  id: string;
  label: string;
  status: "pass" | "warning" | "fail";
  detail: string;
}

export interface PaperBlueprintReport {
  isBlueprintCompliant: boolean;
  effectiveTotalMarks: number;
  targetTotalMarks: number;
  totalQuestions: number;
  attemptableQuestionCount: number;
  difficultyBreakdown: DistributionRow<DifficultyLevel>[];
  questionTypeBreakdown: DistributionRow<QuestionType>[];
  competencyBreakdown: DistributionRow<CompetencyCategory>[];
  chapterCoverage: {
    selectedChapters: string[];
    coveredChapters: string[];
    missingChapters: string[];
    outOfScopeChapters: string[];
  };
  requirementChecks: BlueprintRequirementCheck[];
}

function classifyPctDrift(targetPct: number, actualPct: number, effectiveTotal: number, maxSingleMark: number): {
  diffPct: number;
  matchKind: "exact" | "rounding" | "close" | "violated";
  status: "met" | "close" | "violated";
} {
  const diffPct = roundPct(actualPct - targetPct);
  const absDiff = Math.abs(diffPct);
  if (absDiff < 0.05) {
    return { diffPct: 0, matchKind: "exact", status: "met" };
  }
  // Quantization allowance so e.g. a 5-mark question on a 20-mark paper isn't unfairly impossible.
  const oneQuestionStepPct = effectiveTotal > 0 ? (maxSingleMark / effectiveTotal) * 100 : 0;
  const metTolerance = Math.max(8, Math.min(10, oneQuestionStepPct * 0.6));
  const closeTolerance = Math.max(15, oneQuestionStepPct + 2);

  if (absDiff <= metTolerance) return { diffPct, matchKind: "rounding", status: "met" };
  if (absDiff <= closeTolerance) return { diffPct, matchKind: "close", status: "close" };
  return { diffPct, matchKind: "violated", status: "violated" };
}

function makeDistributionRow<TKey extends string>(
  key: TKey,
  label: string,
  targetPct: number | null,
  actualMarks: number,
  effectiveTotal: number,
  maxSingleMark: number,
): DistributionRow<TKey> {
  const actualPct = effectiveTotal > 0 ? roundPct((actualMarks / effectiveTotal) * 100) : 0;
  if (targetPct === null) {
    return {
      key,
      label,
      targetPct: null,
      targetMarksExact: null,
      isExactIntegerTarget: true,
      actualMarks,
      actualPct,
      diffPct: null,
      matchKind: "info",
      status: "info",
    };
  }
  const targetMarksExact = roundMarks((effectiveTotal * targetPct) / 100);
  const isExactIntegerTarget = Math.abs(targetMarksExact - Math.round(targetMarksExact)) < 0.001;
  const { diffPct, matchKind, status } = classifyPctDrift(
    targetPct,
    actualPct,
    effectiveTotal,
    maxSingleMark,
  );
  return {
    key,
    label,
    targetPct,
    targetMarksExact,
    isExactIntegerTarget,
    actualMarks,
    actualPct,
    diffPct,
    matchKind,
    status,
  };
}

/**
 * Compute full deterministic blueprint compliance report based on EFFECTIVE attemptable marks.
 */
export function computePaperBlueprintReport(paper: QuestionPaperDocument): PaperBlueprintReport {
  const allQuestions = paper.sections.flatMap((s) => s.questions);
  const attemptable = paper.sections.flatMap((s) => getEffectiveAttemptableQuestions(s));
  const effectiveTotal = roundMarks(attemptable.reduce((sum, q) => sum + q.marks, 0));
  const maxSingleMark = attemptable.reduce((m, q) => Math.max(m, q.marks), 0);

  // 1. Difficulty distribution (effective attemptable marks)
  const diffMarks: Record<DifficultyLevel, number> = { easy: 0, medium: 0, hard: 0 };
  for (const q of attemptable) {
    diffMarks[q.difficulty] = roundMarks(diffMarks[q.difficulty] + q.marks);
  }
  const difficultyBreakdown: DistributionRow<DifficultyLevel>[] = (["easy", "medium", "hard"] as const).map(
    (level) =>
      makeDistributionRow(
        level,
        level[0].toUpperCase() + level.slice(1),
        paper.difficultyMix ? paper.difficultyMix[level] : null,
        diffMarks[level],
        effectiveTotal,
        maxSingleMark,
      ),
  );

  // 2. Question-type distribution (effective attemptable marks)
  const typeMarks = new Map<QuestionType, number>();
  for (const t of ALL_QUESTION_TYPES) typeMarks.set(t, 0);
  for (const q of attemptable) {
    typeMarks.set(q.type, roundMarks((typeMarks.get(q.type) ?? 0) + q.marks));
  }
  const questionTypeBreakdown: DistributionRow<QuestionType>[] = ALL_QUESTION_TYPES
    .filter((t) => (typeMarks.get(t) ?? 0) > 0 || (paper.questionTypeMix?.[t] ?? 0) > 0)
    .map((t) =>
      makeDistributionRow(
        t,
        QUESTION_TYPE_LABELS[t],
        paper.questionTypeMix ? paper.questionTypeMix[t] : null,
        typeMarks.get(t) ?? 0,
        effectiveTotal,
        maxSingleMark,
      ),
    );

  // 3. Competency distribution (effective attemptable marks)
  const compMarks = new Map<CompetencyCategory, number>();
  for (const c of ALL_COMPETENCY_CATEGORIES) compMarks.set(c, 0);
  for (const q of attemptable) {
    const cat = inferCompetencyFromQuestion(q);
    compMarks.set(cat, roundMarks((compMarks.get(cat) ?? 0) + q.marks));
  }
  const competencyBreakdown: DistributionRow<CompetencyCategory>[] = ALL_COMPETENCY_CATEGORIES.map(
    (c) =>
      makeDistributionRow(
        c,
        COMPETENCY_LABELS[c],
        paper.competencyMix ? paper.competencyMix[c] : null,
        compMarks.get(c) ?? 0,
        effectiveTotal,
        maxSingleMark,
      ),
  );

  // 4. Chapter coverage (case-insensitive normalized match)
  const selectedChapters = paper.chapters.map((c) => c.trim()).filter(Boolean);
  const selectedNorm = new Map(selectedChapters.map((c) => [c.toLowerCase(), c]));
  const coveredSet = new Set<string>();
  const outOfScopeSet = new Set<string>();
  for (const q of allQuestions) {
    const norm = q.chapter.trim().toLowerCase();
    if (!norm) continue;
    if (selectedNorm.has(norm)) {
      coveredSet.add(selectedNorm.get(norm)!);
    } else if (selectedChapters.length > 0) {
      outOfScopeSet.add(q.chapter.trim());
    }
  }
  const coveredChapters = selectedChapters.filter((c) => coveredSet.has(c));
  const missingChapters = selectedChapters.filter((c) => !coveredSet.has(c));
  const outOfScopeChapters = [...outOfScopeSet];

  // 5. Build explicit requirement checklist
  const requirementChecks: BlueprintRequirementCheck[] = [];

  const totalOk = Math.abs(effectiveTotal - paper.totalMarks) < 0.001;
  requirementChecks.push({
    id: "total_marks",
    label: "Total Effective Marks",
    status: totalOk ? "pass" : "fail",
    detail: totalOk
      ? `Matches target exactly (${effectiveTotal} / ${paper.totalMarks} marks).`
      : `Computed ${effectiveTotal} marks, expected ${paper.totalMarks} marks.`,
  });

  if (paper.difficultyMix) {
    const violated = difficultyBreakdown.filter((d) => d.status === "violated");
    const close = difficultyBreakdown.filter((d) => d.status === "close");
    const rounded = difficultyBreakdown.filter((d) => d.matchKind === "rounding");
    requirementChecks.push({
      id: "difficulty_mix",
      label: "Difficulty Distribution (Effective Marks)",
      status: violated.length > 0 ? "fail" : close.length > 0 ? "warning" : "pass",
      detail:
        violated.length > 0
          ? `Off target beyond tolerance: ${violated.map((d) => `${d.label} ${d.actualPct}% vs ${d.targetPct}%`).join(", ")}.`
          : close.length > 0
            ? `Close (review recommended): ${close.map((d) => `${d.label} ${d.actualPct}% vs ${d.targetPct}%`).join(", ")}.`
            : rounded.length > 0
              ? `Within tolerance (rounding deviation): ${rounded.map((d) => `${d.label} ${d.actualPct}% vs ${d.targetPct}%${!d.isExactIntegerTarget ? ` [exact target ${d.targetMarksExact}m]` : ""}`).join(", ")}.`
              : `Exact match (${difficultyBreakdown.map((d) => `${d.label} ${d.actualPct}%`).join(" / ")}).`,
    });
  }

  if (paper.questionTypeMix) {
    const violated = questionTypeBreakdown.filter((d) => d.status === "violated");
    const close = questionTypeBreakdown.filter((d) => d.status === "close");
    requirementChecks.push({
      id: "question_type_mix",
      label: "Question-Type Distribution",
      status: violated.length > 0 ? "fail" : close.length > 0 ? "warning" : "pass",
      detail:
        violated.length > 0
          ? `Mismatch: ${violated.map((d) => `${d.label} ${d.actualPct}% vs ${d.targetPct}%`).join(", ")}.`
          : close.length > 0
            ? `Close: ${close.map((d) => `${d.label} ${d.actualPct}% vs ${d.targetPct}%`).join(", ")}.`
            : "Matches configured question-type percentages.",
    });
  }

  if (paper.competencyMix) {
    const violated = competencyBreakdown.filter((d) => d.status === "violated");
    const close = competencyBreakdown.filter((d) => d.status === "close");
    requirementChecks.push({
      id: "competency_mix",
      label: "Competency-Based Distribution",
      status: violated.length > 0 ? "fail" : close.length > 0 ? "warning" : "pass",
      detail:
        violated.length > 0
          ? `Drift: ${violated.map((d) => `${d.label} ${d.actualPct}% vs ${d.targetPct}%`).join(", ")}.`
          : close.length > 0
            ? `Close: ${close.map((d) => `${d.label} ${d.actualPct}% vs ${d.targetPct}%`).join(", ")}.`
            : "Matches configured competency targets.",
    });
  }

  // OR pair equality check (marks AND difficulty)
  const orProblems: string[] = [];
  for (const sec of paper.sections) {
    if (sec.choiceRule !== "either_or") continue;
    const groups = new Map<string, QuestionItem[]>();
    for (const q of sec.questions) {
      if (q.choiceGroup?.trim()) {
        const key = q.choiceGroup.trim();
        const list = groups.get(key) ?? [];
        list.push(q);
        groups.set(key, list);
      }
    }
    for (const [group, items] of groups.entries()) {
      if (items.length < 2) orProblems.push(`${group} incomplete`);
      if (new Set(items.map((i) => roundMarks(i.marks))).size > 1) {
        orProblems.push(`${group} unequal marks`);
      }
      if (new Set(items.map((i) => i.difficulty)).size > 1) {
        orProblems.push(`${group} mismatched difficulty`);
      }
    }
  }
  requirementChecks.push({
    id: "or_equality",
    label: "Internal Choice Equivalence",
    status: orProblems.length > 0 ? "fail" : "pass",
    detail:
      orProblems.length > 0
        ? `Issues: ${orProblems.join("; ")}.`
        : "All internal choice groups have equal marks and difficulty.",
  });

  // Chapter coverage
  requirementChecks.push({
    id: "chapter_coverage",
    label: "Chapter Coverage",
    status:
      outOfScopeChapters.length > 0
        ? "warning"
        : missingChapters.length > 0
          ? "warning"
          : "pass",
    detail:
      outOfScopeChapters.length > 0
        ? `Unlisted chapters used: ${outOfScopeChapters.join(", ")}.`
        : missingChapters.length > 0
          ? `Missing chapters: ${missingChapters.join(", ")}.`
          : `All ${selectedChapters.length} selected chapter(s) covered.`,
  });

  // Missing questions check
  const missingSectionCounts = paper.sections
    .filter((s) => s.expectedQuestionCount && s.questions.length < s.expectedQuestionCount)
    .map((s) => `${s.label} (${s.questions.length}/${s.expectedQuestionCount})`);
  requirementChecks.push({
    id: "question_counts",
    label: "Section Question Counts",
    status: missingSectionCounts.length > 0 ? "fail" : "pass",
    detail:
      missingSectionCounts.length > 0
        ? `Missing questions in: ${missingSectionCounts.join(", ")}.`
        : "All sections contain expected question counts.",
  });

  const isBlueprintCompliant = !requirementChecks.some((c) => c.status === "fail");

  return {
    isBlueprintCompliant,
    effectiveTotalMarks: effectiveTotal,
    targetTotalMarks: paper.totalMarks,
    totalQuestions: allQuestions.length,
    attemptableQuestionCount: attemptable.length,
    difficultyBreakdown,
    questionTypeBreakdown,
    competencyBreakdown,
    chapterCoverage: {
      selectedChapters,
      coveredChapters,
      missingChapters,
      outOfScopeChapters,
    },
    requirementChecks,
  };
}

/** Deterministic validation of a Question Paper setup blueprint BEFORE calling AI or creating a draft. */
export function validateQuestionPaperBlueprint(input: QuestionPaperInput): ValidationResult {
  const issues: ValidationIssue[] = [];

  if (input.chapters.length === 0) {
    issues.push({
      code: "NO_CHAPTERS_SELECTED",
      severity: "error",
      message: "Select at least one chapter or topic.",
      location: "Chapters",
    });
  }

  const diffSum =
    input.difficultyMix.easy +
    input.difficultyMix.medium +
    input.difficultyMix.hard;
  if (Math.round(diffSum) !== 100) {
    issues.push({
      code: "DIFFICULTY_MIX_SUM",
      severity: "error",
      message: `Difficulty mix must add up to 100% (currently ${diffSum}%).`,
      location: "Difficulty Mix",
    });
  }

  if (input.useQuestionTypeMix && input.questionTypeMix) {
    const typeSum = ALL_QUESTION_TYPES.reduce(
      (sum, t) => sum + (input.questionTypeMix?.[t] ?? 0),
      0,
    );
    if (Math.round(typeSum) !== 100) {
      issues.push({
        code: "QUESTION_TYPE_MIX_SUM",
        severity: "error",
        message: `Question-type percentage distribution must add up to 100% (currently ${typeSum}%).`,
        location: "Question-Type Mix",
      });
    }
  }

  if (input.useCompetencyMix && input.competencyMix) {
    const compSum = ALL_COMPETENCY_CATEGORIES.reduce(
      (sum, c) => sum + (input.competencyMix?.[c] ?? 0),
      0,
    );
    if (Math.round(compSum) !== 100) {
      issues.push({
        code: "COMPETENCY_MIX_SUM",
        severity: "error",
        message: `Competency-based mix must add up to 100% (currently ${compSum}%).`,
        location: "Competency Mix",
      });
    }
  }

  if (input.useCognitiveMix && input.cognitiveMix) {
    const cogSum =
      input.cognitiveMix.remember +
      input.cognitiveMix.understand +
      input.cognitiveMix.apply +
      input.cognitiveMix.analyze +
      input.cognitiveMix.evaluate +
      input.cognitiveMix.create;
    if (Math.round(cogSum) !== 100) {
      issues.push({
        code: "COGNITIVE_MIX_SUM",
        severity: "error",
        message: `Cognitive-skill mix must add up to 100% (currently ${cogSum}%).`,
        location: "Cognitive Mix",
      });
    }
  }

  let blueprintTotal = 0;
  const sectionTypeMarks = new Map<QuestionType, number>();
  for (const t of ALL_QUESTION_TYPES) sectionTypeMarks.set(t, 0);

  for (const section of input.sections) {
    if (section.choiceRule === "attempt_k_of_n") {
      if (!section.attemptCount || section.attemptCount < 1) {
        issues.push({
          code: "ATTEMPT_COUNT_REQUIRED",
          severity: "error",
          message: `Section "${section.label}" uses Attempt K of N but has no valid K count.`,
          location: section.label,
        });
      } else if (section.attemptCount > section.questionCount) {
        issues.push({
          code: "ATTEMPT_COUNT_EXCEEDS_TOTAL",
          severity: "error",
          message: `Section "${section.label}" asks students to attempt ${section.attemptCount} of ${section.questionCount} questions.`,
          location: section.label,
        });
      } else if (section.attemptCount === section.questionCount) {
        issues.push({
          code: "TRIVIAL_ATTEMPT_CHOICE",
          severity: "warning",
          message: `Section "${section.label}" uses Attempt ${section.attemptCount} of ${section.questionCount} (no choice offered).`,
          location: section.label,
        });
      }
    }

    if (section.choiceRule === "either_or") {
      if (section.questionCount < 2) {
        issues.push({
          code: "INVALID_OR_PAIR_COUNT",
          severity: "error",
          message: `Section "${section.label}" uses internal OR pairs but has fewer than 2 questions.`,
          location: section.label,
        });
      } else if (section.questionCount % 2 !== 0) {
        issues.push({
          code: "ODD_OR_PAIR_COUNT",
          severity: "warning",
          message: `Section "${section.label}" uses internal OR pairs with ${section.questionCount} questions (odd count).`,
          location: section.label,
        });
      }
    }

    const suitability = getQuestionTypeSuitabilityWarnings(input.subject, section.questionType);
    if (suitability) {
      issues.push({
        code: "UNSUITABLE_QUESTION_TYPE",
        severity: "warning",
        message: `${section.label}: ${suitability}`,
        location: section.label,
      });
    }

    const secMarks = computeBlueprintSectionMarks(section);
    blueprintTotal += secMarks;
    sectionTypeMarks.set(
      section.questionType,
      roundMarks((sectionTypeMarks.get(section.questionType) ?? 0) + secMarks),
    );
  }

  blueprintTotal = roundMarks(blueprintTotal);
  if (Math.abs(blueprintTotal - input.totalMarks) > 0.001) {
    issues.push({
      code: "BLUEPRINT_TOTAL_MISMATCH",
      severity: "error",
      message: `Section blueprint totals ${blueprintTotal} marks, which does not match target paper total of ${input.totalMarks} marks.`,
      location: "Total Marks",
    });
  }

  // Check section question-type totals against optional percentage targets
  if (input.useQuestionTypeMix && input.questionTypeMix && blueprintTotal > 0) {
    const typeSum = ALL_QUESTION_TYPES.reduce(
      (sum, t) => sum + (input.questionTypeMix?.[t] ?? 0),
      0,
    );
    if (Math.round(typeSum) === 100) {
      for (const t of ALL_QUESTION_TYPES) {
        const targetPct = input.questionTypeMix[t];
        const actualPct = roundPct(((sectionTypeMarks.get(t) ?? 0) / blueprintTotal) * 100);
        if (Math.abs(actualPct - targetPct) > 10) {
          issues.push({
            code: "QUESTION_TYPE_BLUEPRINT_MISMATCH",
            severity: "warning",
            message: `${QUESTION_TYPE_LABELS[t]} sections cover ${actualPct}% of effective marks, while target is ${targetPct}%.`,
            location: "Question-Type Mix",
          });
        }
      }
    }
  }

  return {
    isValid: !issues.some((i) => i.severity === "error"),
    hasWarnings: issues.some((i) => i.severity === "warning"),
    issues,
    summary: {
      targetTotalMarks: input.totalMarks,
      computedBlueprintMarks: blueprintTotal,
      sectionCount: input.sections.length,
    },
  };
}

/** Deterministic validation of an editable Question Paper document (M2 full quality gate). */
export function validateQuestionPaper(paper: QuestionPaperDocument): ValidationResult {
  const issues: ValidationIssue[] = [];
  let totalQuestions = 0;
  let computedTotalMarks = 0;
  const seenNumbers = new Map<number, string>();
  const normalizedQuestions: Array<{ id: string; number: number; section: string; tokens: string[]; raw: string }> = [];

  if (paper.sections.length === 0) {
    issues.push({
      code: "NO_SECTIONS",
      severity: "error",
      message: "Paper must contain at least one section.",
    });
  }

  for (const section of paper.sections) {
    if (section.questions.length === 0) {
      issues.push({
        code: "EMPTY_SECTION",
        severity: "error",
        message: `${section.label} ("${section.title}") has no questions.`,
        location: section.label,
      });
      continue;
    }

    if (
      section.expectedQuestionCount &&
      section.questions.length < section.expectedQuestionCount
    ) {
      issues.push({
        code: "MISSING_SECTION_QUESTIONS",
        severity: "error",
        message: `${section.label} has ${section.questions.length} of ${section.expectedQuestionCount} expected questions.`,
        location: section.label,
      });
    }

    const suitability = getQuestionTypeSuitabilityWarnings(paper.subject, section.questionType);
    if (suitability) {
      issues.push({
        code: "UNSUITABLE_QUESTION_TYPE",
        severity: "warning",
        message: `${section.label}: ${suitability}`,
        location: section.label,
      });
    }

    if (section.choiceRule === "attempt_k_of_n") {
      const k = section.attemptCount ?? section.questions.length;
      if (k < 1 || k > section.questions.length) {
        issues.push({
          code: "INVALID_ATTEMPT_K",
          severity: "error",
          message: `${section.label}: "Attempt ${k} of ${section.questions.length}" is invalid.`,
          location: section.label,
        });
      }
      const uniqueMarks = new Set(section.questions.map((q) => roundMarks(q.marks)));
      if (uniqueMarks.size > 1) {
        issues.push({
          code: "UNEQUAL_ATTEMPT_MARKS",
          severity: "warning",
          message: `${section.label}: questions in an Attempt K of N section have unequal marks.`,
          location: section.label,
        });
      }
    }

    // Check internal OR pair marks & difficulty equivalence
    if (section.choiceRule === "either_or") {
      const groups = new Map<string, QuestionItem[]>();
      for (const q of section.questions) {
        if (q.choiceGroup?.trim()) {
          const list = groups.get(q.choiceGroup.trim()) ?? [];
          list.push(q);
          groups.set(q.choiceGroup.trim(), list);
        }
      }
      for (const [groupName, items] of groups.entries()) {
        if (items.length < 2) {
          issues.push({
            code: "INCOMPLETE_CHOICE_GROUP",
            severity: "warning",
            message: `${section.label}: Choice group "${groupName}" has only ${items.length} question.`,
            location: `${section.label} (${groupName})`,
          });
        }
        const uniqueMarks = new Set(items.map((i) => roundMarks(i.marks)));
        if (uniqueMarks.size > 1) {
          issues.push({
            code: "UNEQUAL_CHOICE_MARKS",
            severity: "error",
            message: `${section.label}: Choice group "${groupName}" contains unequal marks (${items.map((i) => i.marks).join(", ")}).`,
            location: `${section.label} (${groupName})`,
          });
        }
        const uniqueDiffs = new Set(items.map((i) => i.difficulty));
        if (uniqueDiffs.size > 1) {
          issues.push({
            code: "UNEQUAL_CHOICE_DIFFICULTY",
            severity: "error",
            message: `${section.label}: Choice group "${groupName}" mixes difficulty levels (${items.map((i) => `Q${i.number}:${i.difficulty}`).join(", ")}). Alternatives must have equivalent difficulty.`,
            location: `${section.label} (${groupName})`,
          });
        }
      }
    }

    const sectionMarks = computeSectionEffectiveMarks(section);
    computedTotalMarks += sectionMarks;

    if (Math.abs(sectionMarks - section.targetMarks) > 0.001) {
      issues.push({
        code: "SECTION_TOTAL_MISMATCH",
        severity: "error",
        message: `${section.label} computes to ${sectionMarks} marks, expected ${section.targetMarks} marks.`,
        location: section.label,
      });
    }

    for (const q of section.questions) {
      totalQuestions += 1;

      if (q.text.trim().length < 5) {
        issues.push({
          code: "EMPTY_QUESTION_TEXT",
          severity: "error",
          message: `Question ${q.number} (${section.label}) is blank or too short.`,
          location: `Q${q.number}`,
        });
      }

      if (!Number.isFinite(q.marks) || q.marks <= 0) {
        issues.push({
          code: "INVALID_QUESTION_MARKS",
          severity: "error",
          message: `Question ${q.number} must have positive marks.`,
          location: `Q${q.number}`,
        });
      }

      if (seenNumbers.has(q.number)) {
        issues.push({
          code: "DUPLICATE_QUESTION_NUMBER",
          severity: "error",
          message: `Question number ${q.number} is duplicated across ${seenNumbers.get(q.number)} and ${section.label}.`,
          location: `Q${q.number}`,
        });
      } else {
        seenNumbers.set(q.number, section.label);
      }

      if (q.type === "mcq") {
        const opts = q.options ?? [];
        if (opts.length < 2) {
          issues.push({
            code: "MCQ_OPTIONS_MISSING",
            severity: "warning",
            message: `MCQ Q${q.number} has fewer than 2 options.`,
            location: `Q${q.number}`,
          });
        }
      }

      if (q.text.trim().length >= 5) {
        normalizedQuestions.push({
          id: q.id,
          number: q.number,
          section: section.label,
          tokens: normalizeTextForSimilarity(q.text),
          raw: q.text.trim().toLowerCase(),
        });
      }
    }
  }

  // Check sequential numbering 1..N
  const sortedNumbers = [...seenNumbers.keys()].sort((a, b) => a - b);
  for (let i = 0; i < sortedNumbers.length; i += 1) {
    if (sortedNumbers[i] !== i + 1) {
      issues.push({
        code: "NON_SEQUENTIAL_NUMBERING",
        severity: "warning",
        message: `Question numbering is not sequential (expected Q${i + 1}, found Q${sortedNumbers[i]}). Use "Renumber Questions" to fix.`,
        location: `Q${sortedNumbers[i]}`,
      });
      break;
    }
  }

  // Check duplicate / near-duplicate questions
  for (let i = 0; i < normalizedQuestions.length; i += 1) {
    for (let j = i + 1; j < normalizedQuestions.length; j += 1) {
      const a = normalizedQuestions[i];
      const b = normalizedQuestions[j];
      if (a.raw === b.raw) {
        issues.push({
          code: "DUPLICATE_QUESTION",
          severity: "warning",
          message: `Q${a.number} and Q${b.number} have identical wording.`,
          location: `Q${a.number} / Q${b.number}`,
        });
      } else {
        const sim = jaccardSimilarity(a.tokens, b.tokens);
        if (a.tokens.length >= 4 && b.tokens.length >= 4 && sim >= 0.78) {
          issues.push({
            code: "NEAR_DUPLICATE_QUESTION",
            severity: "warning",
            message: `Q${a.number} and Q${b.number} look very similar (${Math.round(sim * 100)}% overlap). Review to avoid duplication.`,
            location: `Q${a.number} / Q${b.number}`,
          });
        }
      }
    }
  }

  computedTotalMarks = roundMarks(computedTotalMarks);
  if (Math.abs(computedTotalMarks - paper.totalMarks) > 0.001) {
    issues.push({
      code: "PAPER_TOTAL_MISMATCH",
      severity: "error",
      message: `Computed paper total is ${computedTotalMarks} marks, which does not equal target total of ${paper.totalMarks} marks.`,
      location: "Total Marks",
    });
  }

  // Add blueprint distribution & chapter coverage warnings
  const report = computePaperBlueprintReport(paper);
  const diffViolated = report.difficultyBreakdown.filter((d) => d.status === "violated");
  if (diffViolated.length > 0) {
    issues.push({
      code: "DIFFICULTY_DISTRIBUTION_MISMATCH",
      severity: "warning",
      message: `Effective-marks difficulty distribution deviates from blueprint: ${diffViolated.map((d) => `${d.label} ${d.actualPct}% (target ${d.targetPct}%)`).join(", ")}.`,
      location: "Difficulty Mix",
    });
  }

  const typeViolated = report.questionTypeBreakdown.filter((d) => d.status === "violated");
  if (typeViolated.length > 0) {
    issues.push({
      code: "QUESTION_TYPE_DISTRIBUTION_MISMATCH",
      severity: "warning",
      message: `Question-type distribution deviates from blueprint: ${typeViolated.map((d) => `${d.label} ${d.actualPct}% (target ${d.targetPct}%)`).join(", ")}.`,
      location: "Question Types",
    });
  }

  const compViolated = report.competencyBreakdown.filter((d) => d.status === "violated");
  if (compViolated.length > 0) {
    issues.push({
      code: "COMPETENCY_DISTRIBUTION_MISMATCH",
      severity: "warning",
      message: `Competency distribution deviates from blueprint: ${compViolated.map((d) => `${d.label} ${d.actualPct}% (target ${d.targetPct}%)`).join(", ")}.`,
      location: "Competency Mix",
    });
  }

  if (report.chapterCoverage.missingChapters.length > 0) {
    issues.push({
      code: "MISSING_CHAPTER_COVERAGE",
      severity: "warning",
      message: `Selected chapter(s) have no questions yet: ${report.chapterCoverage.missingChapters.join(", ")}.`,
      location: "Chapters",
    });
  }

  if (report.chapterCoverage.outOfScopeChapters.length > 0) {
    issues.push({
      code: "OUT_OF_SCOPE_CHAPTER",
      severity: "warning",
      message: `Question(s) reference chapter(s) outside your selection: ${report.chapterCoverage.outOfScopeChapters.join(", ")}.`,
      location: "Chapters",
    });
  }

  return {
    isValid: !issues.some((i) => i.severity === "error"),
    hasWarnings: issues.some((i) => i.severity === "warning"),
    issues,
    summary: {
      totalQuestions,
      computedTotalMarks,
      targetTotalMarks: paper.totalMarks,
      sectionCount: paper.sections.length,
      isBlueprintCompliant: report.isBlueprintCompliant,
    },
  };
}

/** Deterministically renumber all questions in reading order 1..N. */
export function renumberPaperQuestions(paper: QuestionPaperDocument): QuestionPaperDocument {
  let currentNumber = 1;
  const sections = paper.sections.map((section) => ({
    ...section,
    questions: section.questions.map((q) => ({
      ...q,
      number: currentNumber++,
    })),
  }));
  return {
    ...paper,
    sections,
    updatedAt: new Date().toISOString(),
  };
}
