import {
  AlignmentType,
  BorderStyle,
  Document,
  Footer,
  Header,
  HeadingLevel,
  Packer,
  PageNumber,
  PageOrientation,
  Paragraph,
  ShadingType,
  Table,
  TableCell,
  TableRow,
  TextRun,
  WidthType,
} from "docx";
import { AnswerKeyDocument } from "../contracts/answer-key";
import {
  LessonPlanDocument,
  PLANNING_MODE_LABELS,
  SESSION_KIND_LABELS,
  STUDENT_LEVEL_LABELS,
} from "../contracts/lesson-plan";
import { QuestionPaperDocument, CHOICE_RULE_LABELS } from "../contracts/question-paper";
import { TeacherResource } from "../contracts/resource";
import { DEFAULT_TEACHER_SETTINGS, ExportPreferences } from "../contracts/settings";
import { formatMinutes, formatNumber } from "../utils/format";

const PRIMARY_HEX = "1E3A5F";
const ACCENT_BG_HEX = "EEF2F7";
const MUTED_HEX = "5A6678";
const BORDER_HEX = "CBD5E1";
const WARN_BG_HEX = "FEF3C7";
const WARN_TEXT_HEX = "92400E";

function makeHeader(title: string, schoolName: string | undefined, prefs: ExportPreferences, isDraft: boolean): Header {
  const lines: Paragraph[] = [];
  if (prefs.includeSchoolHeader && schoolName?.trim()) {
    lines.push(
      new Paragraph({
        alignment: AlignmentType.CENTER,
        spacing: { after: 40 },
        children: [
          new TextRun({
            text: schoolName.trim().toUpperCase(),
            bold: true,
            size: 20,
            color: PRIMARY_HEX,
          }),
        ],
      }),
    );
  }
  lines.push(
    new Paragraph({
      alignment: AlignmentType.RIGHT,
      spacing: { after: 40 },
      children: [
        new TextRun({
          text: isDraft && prefs.includeDraftWatermark ? `[DRAFT] ${title}` : title,
          size: 16,
          color: MUTED_HEX,
          italics: true,
        }),
      ],
    }),
  );
  return new Header({ children: lines });
}

function makeFooter(prefs: ExportPreferences): Footer {
  return new Footer({
    children: [
      new Paragraph({
        alignment: AlignmentType.CENTER,
        spacing: { before: 80 },
        border: {
          top: { color: BORDER_HEX, style: BorderStyle.SINGLE, size: 4 },
        },
        children: [
          new TextRun({
            text: `${prefs.footerNote || "Prepared with TEACHER AI"}   |   Page `,
            size: 16,
            color: MUTED_HEX,
          }),
          new TextRun({ children: [PageNumber.CURRENT], size: 16, color: MUTED_HEX }),
          new TextRun({ text: " of ", size: 16, color: MUTED_HEX }),
          new TextRun({ children: [PageNumber.TOTAL_PAGES], size: 16, color: MUTED_HEX }),
        ],
      }),
    ],
  });
}

function pageSizeTwips(prefs: ExportPreferences) {
  // A4: 11906 x 16838 twips; US Letter: 12240 x 15840 twips
  return prefs.pageSize === "Letter"
    ? { width: 12240, height: 15840, orientation: PageOrientation.PORTRAIT }
    : { width: 11906, height: 16838, orientation: PageOrientation.PORTRAIT };
}

function draftBannerParagraph(isDraft: boolean, prefs: ExportPreferences): Paragraph[] {
  if (!isDraft || !prefs.includeDraftWatermark) return [];
  return [
    new Paragraph({
      alignment: AlignmentType.CENTER,
      shading: { type: ShadingType.CLEAR, fill: WARN_BG_HEX },
      spacing: { before: 80, after: 140 },
      border: {
        top: { color: "F59E0B", style: BorderStyle.SINGLE, size: 6 },
        bottom: { color: "F59E0B", style: BorderStyle.SINGLE, size: 6 },
        left: { color: "F59E0B", style: BorderStyle.SINGLE, size: 6 },
        right: { color: "F59E0B", style: BorderStyle.SINGLE, size: 6 },
      },
      children: [
        new TextRun({
          text: "DRAFT — TEACHER REVIEW REQUIRED BEFORE CLASSROOM USE",
          bold: true,
          size: 18,
          color: WARN_TEXT_HEX,
        }),
      ],
    }),
  ];
}

function metadataTable(rows: Array<[string, string, string, string]>): Table {
  return new Table({
    width: { size: 100, type: WidthType.PERCENTAGE },
    rows: rows.map(
      ([k1, v1, k2, v2]) =>
        new TableRow({
          children: [
            metaCell(k1, true, 18),
            metaCell(v1, false, 32),
            metaCell(k2, true, 18),
            metaCell(v2, false, 32),
          ],
        }),
    ),
  });
}

function metaCell(text: string, isLabel: boolean, widthPct: number): TableCell {
  return new TableCell({
    width: { size: widthPct, type: WidthType.PERCENTAGE },
    shading: isLabel ? { type: ShadingType.CLEAR, fill: ACCENT_BG_HEX } : undefined,
    borders: {
      top: { color: BORDER_HEX, style: BorderStyle.SINGLE, size: 4 },
      bottom: { color: BORDER_HEX, style: BorderStyle.SINGLE, size: 4 },
      left: { color: BORDER_HEX, style: BorderStyle.SINGLE, size: 4 },
      right: { color: BORDER_HEX, style: BorderStyle.SINGLE, size: 4 },
    },
    margins: { top: 80, bottom: 80, left: 110, right: 110 },
    children: [
      new Paragraph({
        children: [
          new TextRun({
            text,
            bold: isLabel,
            size: 18,
            color: isLabel ? PRIMARY_HEX : "1F2937",
          }),
        ],
      }),
    ],
  });
}

function simpleCell(
  text: string,
  opts: { bold?: boolean; shaded?: boolean; widthPct?: number; align?: (typeof AlignmentType)[keyof typeof AlignmentType]; color?: string } = {},
): TableCell {
  return new TableCell({
    width: opts.widthPct ? { size: opts.widthPct, type: WidthType.PERCENTAGE } : undefined,
    shading: opts.shaded ? { type: ShadingType.CLEAR, fill: ACCENT_BG_HEX } : undefined,
    borders: {
      top: { color: BORDER_HEX, style: BorderStyle.SINGLE, size: 4 },
      bottom: { color: BORDER_HEX, style: BorderStyle.SINGLE, size: 4 },
      left: { color: BORDER_HEX, style: BorderStyle.SINGLE, size: 4 },
      right: { color: BORDER_HEX, style: BorderStyle.SINGLE, size: 4 },
    },
    margins: { top: 70, bottom: 70, left: 100, right: 100 },
    children: [
      new Paragraph({
        alignment: opts.align ?? AlignmentType.LEFT,
        children: [
          new TextRun({
            text,
            bold: opts.bold ?? false,
            size: 18,
            color: opts.color ?? "1F2937",
          }),
        ],
      }),
    ],
  });
}

function buildQuestionPaperDoc(paper: QuestionPaperDocument, prefs: ExportPreferences): Document {
  const isDraft = paper.status === "draft";
  const children: Array<Paragraph | Table> = [];

  children.push(...draftBannerParagraph(isDraft, prefs));

  if (prefs.includeSchoolHeader && paper.schoolName) {
    children.push(
      new Paragraph({
        alignment: AlignmentType.CENTER,
        spacing: { after: 60 },
        children: [
          new TextRun({
            text: paper.schoolName.toUpperCase(),
            bold: true,
            size: 26,
            color: PRIMARY_HEX,
          }),
        ],
      }),
    );
  }

  children.push(
    new Paragraph({
      alignment: AlignmentType.CENTER,
      heading: HeadingLevel.HEADING_1,
      spacing: { after: 60 },
      children: [
        new TextRun({
          text: paper.examName,
          bold: true,
          size: 28,
          color: PRIMARY_HEX,
        }),
      ],
    }),
    new Paragraph({
      alignment: AlignmentType.CENTER,
      spacing: { after: 160 },
      children: [
        new TextRun({
          text: paper.title,
          size: 22,
          color: "334155",
        }),
      ],
    }),
    metadataTable([
      ["Board / Class", `${paper.board} · ${paper.classLevel}`, "Subject", paper.subject],
      ["Academic Year", paper.academicYear, "Language", paper.language],
      ["Maximum Marks", formatNumber(paper.totalMarks), "Time Allowed", formatMinutes(paper.durationMinutes)],
      ["Chapters", paper.chapters.join(", "), "Status", isDraft ? "Draft (Unreviewed)" : "Reviewed"],
      ...(paper.teacherName?.trim()
        ? ([["Prepared By", paper.teacherName.trim(), "Exam Date", paper.examDate || "—"]] as Array<[string, string, string, string]>)
        : []),
    ]),
  );

  if (paper.generalInstructions.length > 0) {
    children.push(
      new Paragraph({
        spacing: { before: 200, after: 80 },
        children: [new TextRun({ text: "General Instructions:", bold: true, size: 21, color: PRIMARY_HEX })],
      }),
    );
    for (const [idx, inst] of paper.generalInstructions.entries()) {
      children.push(
        new Paragraph({
          indent: { left: 320 },
          spacing: { after: 50 },
          children: [new TextRun({ text: `${idx + 1}. ${inst}`, size: 19, color: "1F2937" })],
        }),
      );
    }
  }

  for (const section of paper.sections) {
    children.push(
      new Paragraph({
        keepNext: true,
        spacing: { before: 240, after: 60 },
        shading: { type: ShadingType.CLEAR, fill: ACCENT_BG_HEX },
        border: { bottom: { color: PRIMARY_HEX, style: BorderStyle.SINGLE, size: 8 } },
        children: [
          new TextRun({
            text: `  ${section.label}: ${section.title}`,
            bold: true,
            size: 22,
            color: PRIMARY_HEX,
          }),
          new TextRun({
            text: `   (${formatNumber(section.targetMarks)} Marks · ${
              section.choiceRule === "attempt_k_of_n" && section.attemptCount
                ? `Attempt any ${section.attemptCount} of ${section.questions.length}`
                : CHOICE_RULE_LABELS[section.choiceRule]
            })`,
            size: 18,
            color: MUTED_HEX,
          }),
        ],
      }),
    );

    if (section.instructions.trim()) {
      children.push(
        new Paragraph({
          spacing: { before: 40, after: 80 },
          children: [new TextRun({ text: section.instructions, italics: true, size: 18, color: MUTED_HEX })],
        }),
      );
    }

    let previousChoiceGroup: string | undefined;
    for (const q of section.questions) {
      if (q.choiceGroup && previousChoiceGroup && q.choiceGroup === previousChoiceGroup) {
        children.push(
          new Paragraph({
            alignment: AlignmentType.CENTER,
            spacing: { before: 60, after: 60 },
            children: [new TextRun({ text: "— OR —", bold: true, size: 18, color: PRIMARY_HEX })],
          }),
        );
      }
      previousChoiceGroup = q.choiceGroup;

      children.push(
        new Table({
          width: { size: 100, type: WidthType.PERCENTAGE },
          borders: {
            top: { style: BorderStyle.NONE, size: 0, color: "FFFFFF" },
            bottom: { style: BorderStyle.NONE, size: 0, color: "FFFFFF" },
            left: { style: BorderStyle.NONE, size: 0, color: "FFFFFF" },
            right: { style: BorderStyle.NONE, size: 0, color: "FFFFFF" },
            insideHorizontal: { style: BorderStyle.NONE, size: 0, color: "FFFFFF" },
            insideVertical: { style: BorderStyle.NONE, size: 0, color: "FFFFFF" },
          },
          rows: [
            new TableRow({
              children: [
                new TableCell({
                  width: { size: 88, type: WidthType.PERCENTAGE },
                  margins: { top: 80, bottom: 30, left: 0, right: 120 },
                  borders: {
                    top: { style: BorderStyle.NONE, size: 0, color: "FFFFFF" },
                    bottom: { style: BorderStyle.NONE, size: 0, color: "FFFFFF" },
                    left: { style: BorderStyle.NONE, size: 0, color: "FFFFFF" },
                    right: { style: BorderStyle.NONE, size: 0, color: "FFFFFF" },
                  },
                  children: [
                    new Paragraph({
                      children: [
                        new TextRun({ text: `Q${q.number}. `, bold: true, size: 20, color: PRIMARY_HEX }),
                        new TextRun({ text: q.text || "(Question text pending)", size: 20, color: "111827" }),
                      ],
                    }),
                  ],
                }),
                new TableCell({
                  width: { size: 12, type: WidthType.PERCENTAGE },
                  margins: { top: 80, bottom: 30, left: 40, right: 0 },
                  borders: {
                    top: { style: BorderStyle.NONE, size: 0, color: "FFFFFF" },
                    bottom: { style: BorderStyle.NONE, size: 0, color: "FFFFFF" },
                    left: { style: BorderStyle.NONE, size: 0, color: "FFFFFF" },
                    right: { style: BorderStyle.NONE, size: 0, color: "FFFFFF" },
                  },
                  children: [
                    new Paragraph({
                      alignment: AlignmentType.RIGHT,
                      children: [
                        new TextRun({
                          text: `[${formatNumber(q.marks)}]`,
                          bold: true,
                          size: 19,
                          color: PRIMARY_HEX,
                        }),
                      ],
                    }),
                  ],
                }),
              ],
            }),
          ],
        }),
      );

      if (q.options && q.options.length > 0) {
        for (const opt of q.options) {
          children.push(
            new Paragraph({
              indent: { left: 480 },
              spacing: { after: 30 },
              children: [
                new TextRun({ text: `(${opt.label}) `, bold: true, size: 19 }),
                new TextRun({ text: opt.text || "—", size: 19 }),
              ],
            }),
          );
        }
      }

      if (q.diagramNote?.trim()) {
        children.push(
          new Paragraph({
            indent: { left: 480 },
            spacing: { before: 30, after: 40 },
            children: [
              new TextRun({ text: "Diagram guidance: ", italics: true, bold: true, size: 17, color: MUTED_HEX }),
              new TextRun({ text: q.diagramNote, italics: true, size: 17, color: MUTED_HEX }),
            ],
          }),
        );
      }

      if (prefs.includeAnswerLines && q.type !== "mcq") {
        const lineCount = q.type === "long" ? 6 : q.type === "short" || q.type === "numerical" ? 3 : 2;
        for (let l = 0; l < lineCount; l += 1) {
          children.push(
            new Paragraph({
              indent: { left: 360 },
              spacing: { before: 120, after: 20 },
              border: { bottom: { color: "CBD5E1", style: BorderStyle.SINGLE, size: 4 } },
              children: [new TextRun({ text: " ", size: 16 })],
            }),
          );
        }
      }
    }
  }

  return new Document({
    sections: [
      {
        properties: { page: { size: pageSizeTwips(prefs), margin: { top: 900, bottom: 900, left: 900, right: 900 } } },
        headers: { default: makeHeader(paper.examName, paper.schoolName, prefs, isDraft) },
        footers: { default: makeFooter(prefs) },
        children,
      },
    ],
  });
}

function buildAnswerKeyDoc(ak: AnswerKeyDocument, prefs: ExportPreferences): Document {
  const isDraft = ak.status === "draft";
  const children: Array<Paragraph | Table> = [];

  children.push(...draftBannerParagraph(isDraft, prefs));
  if (prefs.includeSchoolHeader && ak.schoolName) {
    children.push(
      new Paragraph({
        alignment: AlignmentType.CENTER,
        spacing: { after: 60 },
        children: [
          new TextRun({
            text: ak.schoolName.toUpperCase(),
            bold: true,
            size: 26,
            color: PRIMARY_HEX,
          }),
        ],
      }),
    );
  }
  children.push(
    new Paragraph({
      alignment: AlignmentType.CENTER,
      heading: HeadingLevel.HEADING_1,
      spacing: { after: 60 },
      children: [new TextRun({ text: "ANSWER KEY & MARKING SCHEME", bold: true, size: 28, color: PRIMARY_HEX })],
    }),
    new Paragraph({
      alignment: AlignmentType.CENTER,
      spacing: { after: 140 },
      children: [new TextRun({ text: ak.title, size: 22, color: "334155" })],
    }),
    metadataTable([
      ["Source Paper", ak.sourcePaperTitle, "Board / Class", `${ak.board} · ${ak.classLevel}`],
      ["Subject", ak.subject, "Exam", ak.examName],
      ["Total Marks", formatNumber(ak.totalMarks), "Language", ak.language],
      ["Questions", String(ak.items.length), "Status", isDraft ? "Draft (Unreviewed)" : "Reviewed"],
      ...(ak.teacherName?.trim()
        ? ([["Prepared By", ak.teacherName.trim(), "Academic Review", "Pending Teacher Approval"]] as Array<[string, string, string, string]>)
        : []),
    ]),
  );

  if (ak.generalMarkingNotes.length > 0) {
    children.push(
      new Paragraph({
        spacing: { before: 180, after: 60 },
        children: [new TextRun({ text: "General Marking Notes:", bold: true, size: 20, color: PRIMARY_HEX })],
      }),
    );
    for (const note of ak.generalMarkingNotes) {
      children.push(
        new Paragraph({
          indent: { left: 320 },
          spacing: { after: 40 },
          children: [new TextRun({ text: `• ${note}`, size: 18 })],
        }),
      );
    }
  }

  let prevOrGroup: string | undefined;
  for (const item of ak.items) {
    if (item.choiceGroup && prevOrGroup && item.choiceGroup === prevOrGroup) {
      children.push(
        new Paragraph({
          alignment: AlignmentType.CENTER,
          spacing: { before: 80, after: 40 },
          children: [new TextRun({ text: "— OR (Alternative Question) —", bold: true, size: 17, color: PRIMARY_HEX })],
        }),
      );
    }
    prevOrGroup = item.choiceGroup;

    children.push(
      new Paragraph({
        keepNext: true,
        spacing: { before: 200, after: 50 },
        shading: { type: ShadingType.CLEAR, fill: ACCENT_BG_HEX },
        children: [
          new TextRun({
            text: `  Q${item.questionNumber} (${item.sectionLabel})`,
            bold: true,
            size: 20,
            color: PRIMARY_HEX,
          }),
          new TextRun({
            text: `   [Max Marks: ${formatNumber(item.maxMarks)}]`,
            bold: true,
            size: 18,
            color: "1F2937",
          }),
          ...(item.reviewFlag
            ? [new TextRun({ text: "   ⚠ FLAGGED FOR REVIEW", bold: true, size: 17, color: WARN_TEXT_HEX })]
            : []),
        ],
      }),
    );

    if (item.questionTextSnapshot) {
      children.push(
        new Paragraph({
          spacing: { after: 50 },
          children: [
            new TextRun({ text: "Question: ", bold: true, italics: true, size: 18, color: MUTED_HEX }),
            new TextRun({ text: item.questionTextSnapshot, italics: true, size: 18, color: MUTED_HEX }),
          ],
        }),
      );
    }

    children.push(
      new Paragraph({
        spacing: { after: 60 },
        children: [
          new TextRun({ text: "Model Answer: ", bold: true, size: 19, color: PRIMARY_HEX }),
          new TextRun({ text: item.modelAnswer || "(Pending)", size: 19 }),
        ],
      }),
    );

    const hasUsefulNumerical =
      item.questionType === "numerical" &&
      item.numericalWorking &&
      ((item.numericalWorking.formula.trim() && item.numericalWorking.formula.trim().toUpperCase() !== "N/A") ||
        (item.numericalWorking.finalAnswer.trim() && item.numericalWorking.finalAnswer.trim().toUpperCase() !== "N/A"));

    if (hasUsefulNumerical && item.numericalWorking) {
      const nw = item.numericalWorking;
      const unitText =
        nw.units && nw.units.trim().toUpperCase() !== "N/A"
          ? ` ${nw.units.trim()}`
          : "";
      if (nw.givenValues && nw.givenValues.length > 0) {
        children.push(
          new Paragraph({
            indent: { left: 260 },
            spacing: { after: 20 },
            children: [
              new TextRun({ text: "Given: ", bold: true, size: 18 }),
              new TextRun({ text: nw.givenValues.join("; "), size: 18 }),
            ],
          }),
        );
      }
      if (nw.requiredQuantity?.trim()) {
        children.push(
          new Paragraph({
            indent: { left: 260 },
            spacing: { after: 20 },
            children: [
              new TextRun({ text: "To Find: ", bold: true, size: 18 }),
              new TextRun({ text: nw.requiredQuantity, size: 18 }),
            ],
          }),
        );
      }
      children.push(
        new Paragraph({
          indent: { left: 260 },
          spacing: { after: 20 },
          children: [
            new TextRun({ text: "Formula: ", bold: true, size: 18 }),
            new TextRun({ text: nw.formula || "—", size: 18 }),
          ],
        }),
      );
      if (nw.substitution?.trim()) {
        children.push(
          new Paragraph({
            indent: { left: 260 },
            spacing: { after: 20 },
            children: [
              new TextRun({ text: "Substitution: ", bold: true, size: 18 }),
              new TextRun({ text: nw.substitution, size: 18 }),
            ],
          }),
        );
      }
      for (const step of nw.steps) {
        children.push(
          new Paragraph({
            indent: { left: 380 },
            spacing: { after: 20 },
            children: [new TextRun({ text: `• ${step}`, size: 18 })],
          }),
        );
      }
      children.push(
        new Paragraph({
          indent: { left: 260 },
          spacing: { after: 50 },
          children: [
            new TextRun({ text: "Final Answer: ", bold: true, size: 18 }),
            new TextRun({
              text: `${nw.finalAnswer}${unitText}`,
              size: 18,
            }),
          ],
        }),
      );
    }

    if (item.questionType === "mcq" && item.mcqExplanation?.explanation?.trim()) {
      children.push(
        new Paragraph({
          indent: { left: 260 },
          spacing: { after: 30 },
          children: [
            new TextRun({ text: "MCQ Explanation: ", bold: true, size: 17, color: PRIMARY_HEX }),
            new TextRun({
              text: `${item.mcqExplanation.correctOption ? `(${item.mcqExplanation.correctOption}) ` : ""}${item.mcqExplanation.explanation}`,
              size: 17,
            }),
          ],
        }),
      );
      if (item.mcqExplanation.distractorsNote?.trim()) {
        children.push(
          new Paragraph({
            indent: { left: 260 },
            spacing: { after: 30 },
            children: [
              new TextRun({ text: "Why other options are incorrect: ", bold: true, size: 17, color: MUTED_HEX }),
              new TextRun({ text: item.mcqExplanation.distractorsNote, size: 17, color: MUTED_HEX }),
            ],
          }),
        );
      }
    }

    if (item.questionType === "case_based" && item.subQuestionAnswers && item.subQuestionAnswers.length > 0) {
      children.push(
        new Table({
          width: { size: 100, type: WidthType.PERCENTAGE },
          rows: [
            new TableRow({
              children: [
                simpleCell("Part", { bold: true, shaded: true, widthPct: 12, color: PRIMARY_HEX }),
                simpleCell("Expected Answer & Case Evidence", { bold: true, shaded: true, widthPct: 74, color: PRIMARY_HEX }),
                simpleCell("Marks", { bold: true, shaded: true, widthPct: 14, align: AlignmentType.RIGHT, color: PRIMARY_HEX }),
              ],
            }),
            ...item.subQuestionAnswers.map(
              (sq) =>
                new TableRow({
                  children: [
                    simpleCell(sq.label, { bold: true, widthPct: 12 }),
                    simpleCell(
                      sq.evidenceFromCase ? `${sq.answer} (Evidence: ${sq.evidenceFromCase})` : sq.answer,
                      { widthPct: 74 },
                    ),
                    simpleCell(formatNumber(sq.marks), { widthPct: 14, align: AlignmentType.RIGHT }),
                  ],
                }),
            ),
          ],
        }),
      );
    }

    if (item.diagramEvaluation && (item.diagramEvaluation.requiredLabels.length > 0 || item.diagramEvaluation.description.trim())) {
      const de = item.diagramEvaluation;
      if (de.description.trim()) {
        children.push(
          new Paragraph({
            indent: { left: 260 },
            spacing: { after: 25 },
            children: [
              new TextRun({ text: "Diagram Description: ", bold: true, size: 18 }),
              new TextRun({ text: de.description, size: 18 }),
            ],
          }),
        );
      }
      if (de.requiredLabels.length > 0) {
        children.push(
          new Paragraph({
            indent: { left: 260 },
            spacing: { after: 25 },
            children: [
              new TextRun({ text: "Required Labels: ", bold: true, size: 18 }),
              new TextRun({ text: de.requiredLabels.join(", "), size: 18 }),
            ],
          }),
        );
      }
      if (de.essentialComponents.length > 0) {
        children.push(
          new Paragraph({
            indent: { left: 260 },
            spacing: { after: 25 },
            children: [
              new TextRun({ text: "Essential Components: ", bold: true, size: 18 }),
              new TextRun({ text: de.essentialComponents.join(", "), size: 18 }),
            ],
          }),
        );
      }
      if (de.labelMarksNote.trim()) {
        children.push(
          new Paragraph({
            indent: { left: 260 },
            spacing: { after: 35 },
            children: [
              new TextRun({ text: "Label & Structure Marks: ", bold: true, size: 17, color: MUTED_HEX }),
              new TextRun({ text: de.labelMarksNote, size: 17, color: MUTED_HEX }),
            ],
          }),
        );
      }
    } else if (item.diagramRequirements?.trim()) {
      children.push(
        new Paragraph({
          indent: { left: 260 },
          spacing: { after: 50 },
          children: [
            new TextRun({ text: "Required Diagram Labels / Features: ", bold: true, size: 18 }),
            new TextRun({ text: item.diagramRequirements, size: 18 }),
          ],
        }),
      );
    }

    if (prefs.includeMarkingSummary && item.markingPoints.length > 0) {
      children.push(
        new Table({
          width: { size: 100, type: WidthType.PERCENTAGE },
          rows: [
            new TableRow({
              children: [
                simpleCell("Marking Criterion / Key Point", { bold: true, shaded: true, widthPct: 84, color: PRIMARY_HEX }),
                simpleCell("Marks", { bold: true, shaded: true, widthPct: 16, align: AlignmentType.RIGHT, color: PRIMARY_HEX }),
              ],
            }),
            ...item.markingPoints.map(
              (mp) =>
                new TableRow({
                  children: [
                    simpleCell(mp.point || "—", { widthPct: 84 }),
                    simpleCell(formatNumber(mp.marks), { widthPct: 16, align: AlignmentType.RIGHT }),
                  ],
                }),
            ),
          ],
        }),
      );
    }

    if (item.partialMarkGuidance.trim()) {
      children.push(
        new Paragraph({
          spacing: { before: 40, after: 30 },
          children: [
            new TextRun({ text: "Partial Marking: ", bold: true, size: 17, color: MUTED_HEX }),
            new TextRun({ text: item.partialMarkGuidance, size: 17, color: MUTED_HEX }),
          ],
        }),
      );
    }

    if (item.acceptableAlternatives.length > 0) {
      children.push(
        new Paragraph({
          spacing: { after: 30 },
          children: [
            new TextRun({ text: "Acceptable Alternatives: ", bold: true, size: 17, color: MUTED_HEX }),
            new TextRun({ text: item.acceptableAlternatives.join("; "), size: 17, color: MUTED_HEX }),
          ],
        }),
      );
    }

    if (item.keywords && item.keywords.length > 0) {
      children.push(
        new Paragraph({
          spacing: { after: 25 },
          children: [
            new TextRun({ text: "Essential Keywords: ", bold: true, size: 17, color: MUTED_HEX }),
            new TextRun({ text: item.keywords.join(", "), size: 17, color: MUTED_HEX }),
          ],
        }),
      );
    }

    if (item.commonMistakes && item.commonMistakes.length > 0) {
      children.push(
        new Paragraph({
          spacing: { after: 30 },
          children: [
            new TextRun({ text: "Common Student Mistakes: ", bold: true, size: 17, color: WARN_TEXT_HEX }),
            new TextRun({ text: item.commonMistakes.join("; "), size: 17, color: MUTED_HEX }),
          ],
        }),
      );
    }

    if (item.reviewFlag && item.reviewReason.trim()) {
      children.push(
        new Paragraph({
          spacing: { after: 40 },
          children: [
            new TextRun({ text: "Review Note: ", bold: true, size: 17, color: WARN_TEXT_HEX }),
            new TextRun({ text: item.reviewReason, size: 17, color: WARN_TEXT_HEX }),
          ],
        }),
      );
    }
  }

  return new Document({
    sections: [
      {
        properties: { page: { size: pageSizeTwips(prefs), margin: { top: 900, bottom: 900, left: 900, right: 900 } } },
        headers: { default: makeHeader(ak.title, ak.schoolName, prefs, isDraft) },
        footers: { default: makeFooter(prefs) },
        children,
      },
    ],
  });
}

function buildLessonPlanDoc(plan: LessonPlanDocument, prefs: ExportPreferences): Document {
  const isDraft = plan.status === "draft";
  const children: Array<Paragraph | Table> = [];
  const totalPlanned = plan.lessons.reduce((s, l) => s + l.durationMinutes, 0);

  children.push(...draftBannerParagraph(isDraft, prefs));
  if (prefs.includeSchoolHeader && plan.schoolName) {
    children.push(
      new Paragraph({
        alignment: AlignmentType.CENTER,
        spacing: { after: 60 },
        children: [
          new TextRun({
            text: plan.schoolName.toUpperCase(),
            bold: true,
            size: 26,
            color: PRIMARY_HEX,
          }),
        ],
      }),
    );
  }
  children.push(
    new Paragraph({
      alignment: AlignmentType.CENTER,
      heading: HeadingLevel.HEADING_1,
      spacing: { after: 60 },
      children: [new TextRun({ text: PLANNING_MODE_LABELS[plan.planningMode].toUpperCase(), bold: true, size: 28, color: PRIMARY_HEX })],
    }),
    new Paragraph({
      alignment: AlignmentType.CENTER,
      spacing: { after: 140 },
      children: [new TextRun({ text: plan.title, size: 22, color: "334155" })],
    }),
    metadataTable([
      ["Board / Class", `${plan.board} · ${plan.classLevel}`, "Subject", plan.subject],
      ["Chapter / Topic", plan.chapterOrTopic, "Language", plan.language],
      ["Periods Available", `${plan.availablePeriods} × ${plan.periodLengthMinutes} min`, "Planned Time", `${totalPlanned} min`],
      [
        "Planning Window",
        plan.month && plan.year
          ? `${plan.year}-${String(plan.month).padStart(2, "0")}`
          : [plan.startDate, plan.endDate].filter(Boolean).join(" to ") || "Flexible / Undated",
        "Status",
        isDraft ? "Draft (Unreviewed)" : "Reviewed",
      ],
      ...(plan.teacherName?.trim() || plan.academicYear?.trim()
        ? ([
            [
              "Prepared By",
              plan.teacherName?.trim() || "—",
              "Academic Year",
              plan.academicYear?.trim() || "—",
            ],
          ] as Array<[string, string, string, string]>)
        : []),
      ...(typeof plan.estimatedCompletionPct === "number" || plan.studentLevel
        ? ([
            [
              "Est. Completion",
              typeof plan.estimatedCompletionPct === "number"
                ? `${plan.estimatedCompletionPct}%`
                : "—",
              "Student Level",
              plan.studentLevel ? STUDENT_LEVEL_LABELS[plan.studentLevel] : "—",
            ],
          ] as Array<[string, string, string, string]>)
        : []),
    ]),
  );

  if (plan.pendingTopics && plan.pendingTopics.length > 0) {
    children.push(
      new Paragraph({
        spacing: { before: 120, after: 60 },
        shading: { type: ShadingType.CLEAR, fill: WARN_BG_HEX },
        children: [
          new TextRun({ text: "  Pending Topics (outside scheduled slots): ", bold: true, size: 17, color: WARN_TEXT_HEX }),
          new TextRun({ text: plan.pendingTopics.join(", "), size: 17, color: WARN_TEXT_HEX }),
        ],
      }),
    );
  }

  if (plan.summary.trim()) {
    children.push(
      new Paragraph({
        spacing: { before: 160, after: 80 },
        children: [
          new TextRun({ text: "Overview: ", bold: true, size: 19, color: PRIMARY_HEX }),
          new TextRun({ text: plan.summary, size: 19 }),
        ],
      }),
    );
  }

  // Schedule overview table
  children.push(
    new Paragraph({
      keepNext: true,
      spacing: { before: 160, after: 80 },
      children: [new TextRun({ text: "Schedule Overview", bold: true, size: 21, color: PRIMARY_HEX })],
    }),
    new Table({
      width: { size: 100, type: WidthType.PERCENTAGE },
      rows: [
        new TableRow({
          children: [
            simpleCell("#", { bold: true, shaded: true, widthPct: 6, color: PRIMARY_HEX }),
            simpleCell("Day / Period", { bold: true, shaded: true, widthPct: 16, color: PRIMARY_HEX }),
            simpleCell("Type", { bold: true, shaded: true, widthPct: 12, color: PRIMARY_HEX }),
            simpleCell("Lesson Title", { bold: true, shaded: true, widthPct: 40, color: PRIMARY_HEX }),
            simpleCell("Date", { bold: true, shaded: true, widthPct: 14, color: PRIMARY_HEX }),
            simpleCell("Duration", { bold: true, shaded: true, widthPct: 12, align: AlignmentType.RIGHT, color: PRIMARY_HEX }),
          ],
        }),
        ...plan.lessons.map(
          (l) =>
            new TableRow({
              children: [
                simpleCell(String(l.sequence), { widthPct: 6 }),
                simpleCell(l.dayLabel, { widthPct: 16 }),
                simpleCell(SESSION_KIND_LABELS[l.sessionKind ?? "instruction"], { widthPct: 12 }),
                simpleCell(l.title, { widthPct: 40 }),
                simpleCell(l.scheduledDate || "—", { widthPct: 14 }),
                simpleCell(`${l.durationMinutes} min`, { widthPct: 12, align: AlignmentType.RIGHT }),
              ],
            }),
        ),
      ],
    }),
  );

  for (const lesson of plan.lessons) {
    children.push(
      new Paragraph({
        keepNext: true,
        spacing: { before: 240, after: 60 },
        shading: { type: ShadingType.CLEAR, fill: ACCENT_BG_HEX },
        border: { bottom: { color: PRIMARY_HEX, style: BorderStyle.SINGLE, size: 6 } },
        children: [
          new TextRun({
            text: `  Lesson ${lesson.sequence} (${lesson.dayLabel}): ${lesson.title}`,
            bold: true,
            size: 21,
            color: PRIMARY_HEX,
          }),
          new TextRun({
            text: `   [${SESSION_KIND_LABELS[lesson.sessionKind ?? "instruction"]} · ${lesson.durationMinutes} min${lesson.scheduledDate ? ` · ${lesson.scheduledDate}` : ""}]`,
            size: 17,
            color: MUTED_HEX,
          }),
        ],
      }),
    );

    const addBulletSection = (heading: string, values: string[]) => {
      const clean = values.map((v) => v.trim()).filter(Boolean);
      if (clean.length === 0) return;
      children.push(
        new Paragraph({
          keepNext: true,
          spacing: { before: 80, after: 30 },
          children: [new TextRun({ text: heading, bold: true, size: 18, color: PRIMARY_HEX })],
        }),
      );
      for (const v of clean) {
        children.push(
          new Paragraph({
            indent: { left: 300 },
            spacing: { after: 25 },
            children: [new TextRun({ text: `• ${v}`, size: 18 })],
          }),
        );
      }
    };

    const addField = (label: string, value: string) => {
      if (!value.trim()) return;
      children.push(
        new Paragraph({
          spacing: { before: 50, after: 30 },
          children: [
            new TextRun({ text: `${label}: `, bold: true, size: 18, color: PRIMARY_HEX }),
            new TextRun({ text: value, size: 18 }),
          ],
        }),
      );
    };

    if (lesson.topic?.trim() && lesson.topic.trim() !== lesson.title.trim()) {
      addField("Assigned Topic", lesson.topic);
    }
    addBulletSection("Learning Objectives", lesson.objectives);
    addBulletSection("Expected Student Outcomes", lesson.expectedOutcomes);
    addBulletSection("Prior Knowledge", lesson.priorKnowledge);
    addBulletSection("Key Concepts", lesson.keyConcepts);
    if (lesson.explanation?.trim()) {
      addField("Concept Explanation", lesson.explanation);
    }
    addBulletSection("Teaching Steps", lesson.teachingSteps);
    addBulletSection("Teacher Activities", lesson.teacherActivities ?? []);
    addBulletSection("Student Activities", lesson.studentActivities ?? []);
    if (lesson.classroomInteraction?.trim()) {
      addField("Classroom Interaction", lesson.classroomInteraction);
    }

    if (lesson.activities.length > 0) {
      children.push(
        new Paragraph({
          keepNext: true,
          spacing: { before: 80, after: 40 },
          children: [new TextRun({ text: "Activities & Timing", bold: true, size: 18, color: PRIMARY_HEX })],
        }),
        new Table({
          width: { size: 100, type: WidthType.PERCENTAGE },
          rows: [
            new TableRow({
              children: [
                simpleCell("Phase", { bold: true, shaded: true, widthPct: 24, color: PRIMARY_HEX }),
                simpleCell("Activity Description", { bold: true, shaded: true, widthPct: 62, color: PRIMARY_HEX }),
                simpleCell("Minutes", { bold: true, shaded: true, widthPct: 14, align: AlignmentType.RIGHT, color: PRIMARY_HEX }),
              ],
            }),
            ...lesson.activities.map(
              (a) =>
                new TableRow({
                  children: [
                    simpleCell(a.phase, { bold: true, widthPct: 24 }),
                    simpleCell(a.description || "—", { widthPct: 62 }),
                    simpleCell(String(a.minutes), { widthPct: 14, align: AlignmentType.RIGHT }),
                  ],
                }),
            ),
          ],
        }),
      );
    }

    addBulletSection("Teaching Aids & Resources", lesson.resources);
    addBulletSection("Classroom Questions", lesson.classroomQuestions);
    addBulletSection("Checks for Understanding", lesson.checksForUnderstanding);

    addField("Formative Assessment", lesson.formativeAssessment);
    addField("Homework / Follow-up", lesson.homework);
    addField("Support Adaptation", lesson.supportAdaptation);
    addField("Challenge Adaptation", lesson.challengeAdaptation);
    addBulletSection("Revision Points", lesson.revisionPoints ?? []);
    if (lesson.shortPeriodAlternative?.trim()) {
      addField("Shorter Period Alternative", lesson.shortPeriodAlternative);
    }
    if (lesson.longPeriodAlternative?.trim()) {
      addField("Longer Period Alternative", lesson.longPeriodAlternative);
    }
  }

  return new Document({
    sections: [
      {
        properties: { page: { size: pageSizeTwips(prefs), margin: { top: 900, bottom: 900, left: 900, right: 900 } } },
        headers: { default: makeHeader(plan.title, plan.schoolName, prefs, isDraft) },
        footers: { default: makeFooter(prefs) },
        children,
      },
    ],
  });
}

export async function generateResourceDocx(
  resource: TeacherResource,
  preferences?: ExportPreferences,
): Promise<Buffer> {
  const prefs = preferences ?? DEFAULT_TEACHER_SETTINGS.exportPreferences;
  const doc =
    resource.type === "question_paper"
      ? buildQuestionPaperDoc(resource, prefs)
      : resource.type === "answer_key"
        ? buildAnswerKeyDoc(resource, prefs)
        : buildLessonPlanDoc(resource, prefs);

  return Packer.toBuffer(doc);
}
