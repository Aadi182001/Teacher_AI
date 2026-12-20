import { PDFDocument, PDFFont, PDFPage, StandardFonts, rgb } from "pdf-lib";
import { AnswerKeyDocument } from "../contracts/answer-key";
import {
  LessonPlanDocument,
  PLANNING_MODE_LABELS,
  SESSION_KIND_LABELS,
  STUDENT_LEVEL_LABELS,
} from "../contracts/lesson-plan";
import { CHOICE_RULE_LABELS, QuestionPaperDocument } from "../contracts/question-paper";
import { TeacherResource } from "../contracts/resource";
import { DEFAULT_TEACHER_SETTINGS, ExportPreferences } from "../contracts/settings";
import { formatMinutes, formatNumber } from "../utils/format";

const PRIMARY_COLOR = rgb(0.118, 0.227, 0.373); // #1E3A5F
const TEXT_COLOR = rgb(0.11, 0.14, 0.19);
const MUTED_COLOR = rgb(0.35, 0.4, 0.47);
const BORDER_COLOR = rgb(0.79, 0.83, 0.88);
const SHADE_COLOR = rgb(0.93, 0.95, 0.97);
const WARN_BG = rgb(0.996, 0.953, 0.78);
const WARN_TEXT = rgb(0.573, 0.251, 0.055);

/** Convert common Unicode math, chemical subscript/superscript, and punctuation symbols into WinAnsi-safe equivalents for pdf-lib StandardFonts. */
function toPdfSafeText(input: string): string {
  const subMap: Record<string, string> = {
    "₀": "0", "₁": "1", "₂": "2", "₃": "3", "₄": "4",
    "₅": "5", "₆": "6", "₇": "7", "₈": "8", "₉": "9",
    "₊": "+", "₋": "-", "₌": "=", "₍": "(", "₎": ")",
  };
  const supMap: Record<string, string> = {
    "⁰": "^0", "¹": "^1", "²": "^2", "³": "^3", "⁴": "^4",
    "⁵": "^5", "⁶": "^6", "⁷": "^7", "⁸": "^8", "⁹": "^9",
    "⁺": "^+", "⁻": "^-", "⁼": "^=", "⁽": "^(", "⁾": "^)",
    "ⁿ": "^n", "ⁱ": "^i",
  };
  return input
    .replace(/\u2014|\u2013/g, "-")
    .replace(/\u2212/g, "-")
    .replace(/[\u2018\u2019]/g, "'")
    .replace(/[\u201C\u201D]/g, '"')
    .replace(/\u2022/g, "*")
    .replace(/\u2026/g, "...")
    .replace(/\u03A9/g, "Ohm")
    .replace(/\u00B5|\u03BC/g, "u")
    .replace(/\u00D7/g, "x")
    .replace(/\u00F7/g, "/")
    .replace(/\u2192/g, "->")
    .replace(/\u2190/g, "<-")
    .replace(/\u2194/g, "<->")
    .replace(/\u2264/g, "<=")
    .replace(/\u2265/g, ">=")
    .replace(/\u2260/g, "!=")
    .replace(/\u2248/g, "~=")
    .replace(/\u221D/g, " prop ")
    .replace(/\u221A/g, "sqrt")
    .replace(/\u221E/g, "infinity")
    .replace(/\u0394/g, "Delta ")
    .replace(/\u03BB/g, "lambda")
    .replace(/\u03B8/g, "theta")
    .replace(/\u03C0/g, "pi")
    .replace(/\u00B0/g, " deg")
    .replace(/\u26A0/g, "[!]")
    .replace(/[\u2080-\u208E]/g, (ch) => subMap[ch] ?? "")
    .replace(/[\u2070-\u207F\u00B9\u00B2\u00B3]/g, (ch) => supMap[ch] ?? "")
    .replace(/[^\x09\x0A\x0D\x20-\x7E\xA0-\xFF]/g, " ");
}

function wrapText(text: string, font: PDFFont, fontSize: number, maxWidth: number): string[] {
  const safe = toPdfSafeText(text).replace(/\r\n/g, "\n");
  const paragraphs = safe.split("\n");
  const lines: string[] = [];

  for (const para of paragraphs) {
    const words = para.split(/\s+/).filter(Boolean);
    if (words.length === 0) {
      lines.push("");
      continue;
    }

    let current = words[0];
    for (let i = 1; i < words.length; i += 1) {
      const candidate = `${current} ${words[i]}`;
      if (font.widthOfTextAtSize(candidate, fontSize) <= maxWidth) {
        current = candidate;
      } else {
        lines.push(current);
        current = words[i];
      }
    }
    lines.push(current);
  }

  return lines.length > 0 ? lines : [""];
}

class PdfWriter {
  public doc!: PDFDocument;
  public regular!: PDFFont;
  public bold!: PDFFont;
  public italic!: PDFFont;
  public page!: PDFPage;
  public pageWidth: number;
  public pageHeight: number;
  public margin = 48;
  public cursorY = 0;
  public contentWidth: number;
  private prefs: ExportPreferences;
  private headerText: string;
  private isDraft: boolean;

  constructor(prefs: ExportPreferences, headerText: string, isDraft: boolean) {
    this.prefs = prefs;
    this.headerText = headerText;
    this.isDraft = isDraft;
    // Points: A4 (595.28 x 841.89), US Letter (612 x 792)
    this.pageWidth = prefs.pageSize === "Letter" ? 612 : 595.28;
    this.pageHeight = prefs.pageSize === "Letter" ? 792 : 841.89;
    this.contentWidth = this.pageWidth - this.margin * 2;
  }

  async init(): Promise<void> {
    this.doc = await PDFDocument.create();
    this.regular = await this.doc.embedFont(StandardFonts.Helvetica);
    this.bold = await this.doc.embedFont(StandardFonts.HelveticaBold);
    this.italic = await this.doc.embedFont(StandardFonts.HelveticaOblique);
    this.addPage();
  }

  addPage(): void {
    this.page = this.doc.addPage([this.pageWidth, this.pageHeight]);
    this.cursorY = this.pageHeight - this.margin;

    // Subtle running header
    const label = this.isDraft && this.prefs.includeDraftWatermark
      ? `[DRAFT] ${this.headerText}`
      : this.headerText;
    const safeLabel = toPdfSafeText(label);
    const labelWidth = this.italic.widthOfTextAtSize(safeLabel, 8);
    this.page.drawText(safeLabel, {
      x: this.pageWidth - this.margin - labelWidth,
      y: this.pageHeight - 28,
      size: 8,
      font: this.italic,
      color: MUTED_COLOR,
    });
  }

  ensureSpace(height: number): void {
    if (this.cursorY - height < this.margin + 28) {
      this.addPage();
    }
  }

  drawBanner(text: string): void {
    this.ensureSpace(26);
    this.page.drawRectangle({
      x: this.margin,
      y: this.cursorY - 20,
      width: this.contentWidth,
      height: 20,
      color: WARN_BG,
      borderColor: rgb(0.96, 0.62, 0.04),
      borderWidth: 0.75,
    });
    const safe = toPdfSafeText(text);
    const w = this.bold.widthOfTextAtSize(safe, 8.5);
    this.page.drawText(safe, {
      x: this.margin + (this.contentWidth - w) / 2,
      y: this.cursorY - 13,
      size: 8.5,
      font: this.bold,
      color: WARN_TEXT,
    });
    this.cursorY -= 30;
  }

  drawCentered(text: string, size: number, font: PDFFont, color = PRIMARY_COLOR, gapAfter = 6): void {
    const lines = wrapText(text, font, size, this.contentWidth);
    const lh = size * 1.25;
    this.ensureSpace(lines.length * lh + gapAfter);
    for (const line of lines) {
      const w = font.widthOfTextAtSize(line, size);
      this.page.drawText(line, {
        x: this.margin + Math.max(0, (this.contentWidth - w) / 2),
        y: this.cursorY - size,
        size,
        font,
        color,
      });
      this.cursorY -= lh;
    }
    this.cursorY -= gapAfter;
  }

  drawTextBlock(
    text: string,
    opts: {
      size?: number;
      font?: PDFFont;
      color?: ReturnType<typeof rgb>;
      indent?: number;
      gapAfter?: number;
      maxWidth?: number;
    } = {},
  ): void {
    const size = opts.size ?? 9.5;
    const font = opts.font ?? this.regular;
    const color = opts.color ?? TEXT_COLOR;
    const indent = opts.indent ?? 0;
    const width = opts.maxWidth ?? this.contentWidth - indent;
    const lh = size * 1.35;
    const lines = wrapText(text, font, size, width);

    for (const line of lines) {
      this.ensureSpace(lh);
      this.page.drawText(line, {
        x: this.margin + indent,
        y: this.cursorY - size,
        size,
        font,
        color,
      });
      this.cursorY -= lh;
    }
    if (opts.gapAfter) {
      this.cursorY -= opts.gapAfter;
    }
  }

  drawSectionBar(left: string, right: string, minFollowingSpace = 68): void {
    this.ensureSpace(26 + minFollowingSpace);
    this.cursorY -= 6;
    this.page.drawRectangle({
      x: this.margin,
      y: this.cursorY - 20,
      width: this.contentWidth,
      height: 20,
      color: SHADE_COLOR,
    });
    this.page.drawLine({
      start: { x: this.margin, y: this.cursorY - 20 },
      end: { x: this.margin + this.contentWidth, y: this.cursorY - 20 },
      thickness: 1.2,
      color: PRIMARY_COLOR,
    });
    this.page.drawText(toPdfSafeText(left), {
      x: this.margin + 8,
      y: this.cursorY - 13.5,
      size: 10,
      font: this.bold,
      color: PRIMARY_COLOR,
    });
    const safeRight = toPdfSafeText(right);
    const rw = this.regular.widthOfTextAtSize(safeRight, 8.5);
    this.page.drawText(safeRight, {
      x: this.margin + this.contentWidth - rw - 8,
      y: this.cursorY - 13.5,
      size: 8.5,
      font: this.regular,
      color: MUTED_COLOR,
    });
    this.cursorY -= 26;
  }

  drawMetaGrid(rows: Array<[string, string, string, string]>): void {
    const colWidths = [0.19, 0.31, 0.19, 0.31].map((p) => p * this.contentWidth);
    const rowPad = 5;
    for (const row of rows) {
      const cellLines = row.map((text, idx) =>
        wrapText(
          text,
          idx % 2 === 0 ? this.bold : this.regular,
          8.5,
          colWidths[idx] - 10,
        ),
      );
      const maxLines = Math.max(...cellLines.map((l) => l.length));
      const rowHeight = Math.max(19, maxLines * 11 + rowPad * 2);
      this.ensureSpace(rowHeight + 2);

      let x = this.margin;
      for (let i = 0; i < 4; i += 1) {
        this.page.drawRectangle({
          x,
          y: this.cursorY - rowHeight,
          width: colWidths[i],
          height: rowHeight,
          color: i % 2 === 0 ? SHADE_COLOR : undefined,
          borderColor: BORDER_COLOR,
          borderWidth: 0.6,
        });
        let ly = this.cursorY - rowPad - 8;
        for (const line of cellLines[i]) {
          this.page.drawText(line, {
            x: x + 5,
            y: ly,
            size: 8.5,
            font: i % 2 === 0 ? this.bold : this.regular,
            color: i % 2 === 0 ? PRIMARY_COLOR : TEXT_COLOR,
          });
          ly -= 11;
        }
        x += colWidths[i];
      }
      this.cursorY -= rowHeight;
    }
    this.cursorY -= 10;
  }

  drawTwoColRow(
    leftText: string,
    rightText: string,
    leftBold = false,
    shaded = false,
    minFollowingSpace = 0,
  ): void {
    const leftW = this.contentWidth * 0.84;
    const rightW = this.contentWidth * 0.16;
    const lFont = leftBold ? this.bold : this.regular;
    const lLines = wrapText(leftText, lFont, 8.5, leftW - 10);
    const rText = toPdfSafeText(rightText);
    const rowH = Math.max(18, lLines.length * 11 + 8);
    this.ensureSpace(rowH + minFollowingSpace);

    this.page.drawRectangle({
      x: this.margin,
      y: this.cursorY - rowH,
      width: leftW,
      height: rowH,
      color: shaded ? SHADE_COLOR : undefined,
      borderColor: BORDER_COLOR,
      borderWidth: 0.5,
    });
    this.page.drawRectangle({
      x: this.margin + leftW,
      y: this.cursorY - rowH,
      width: rightW,
      height: rowH,
      color: shaded ? SHADE_COLOR : undefined,
      borderColor: BORDER_COLOR,
      borderWidth: 0.5,
    });
    let ly = this.cursorY - 12;
    for (const line of lLines) {
      this.page.drawText(line, {
        x: this.margin + 5,
        y: ly,
        size: 8.5,
        font: lFont,
        color: shaded ? PRIMARY_COLOR : TEXT_COLOR,
      });
      ly -= 11;
    }
    const rFont = leftBold ? this.bold : this.regular;
    const rw = rFont.widthOfTextAtSize(rText, 8.5);
    this.page.drawText(rText, {
      x: this.margin + leftW + rightW - rw - 6,
      y: this.cursorY - 12,
      size: 8.5,
      font: rFont,
      color: shaded ? PRIMARY_COLOR : TEXT_COLOR,
    });
    this.cursorY -= rowH;
  }

  finalizeFooters(): Promise<Uint8Array> {
    const pages = this.doc.getPages();
    const total = pages.length;
    pages.forEach((p, idx) => {
      p.drawLine({
        start: { x: this.margin, y: 36 },
        end: { x: this.pageWidth - this.margin, y: 36 },
        thickness: 0.5,
        color: BORDER_COLOR,
      });
      const footer = toPdfSafeText(
        `${this.prefs.footerNote || "Prepared with TEACHER AI"}  |  Page ${idx + 1} of ${total}`,
      );
      const w = this.regular.widthOfTextAtSize(footer, 8);
      p.drawText(footer, {
        x: this.margin + Math.max(0, (this.contentWidth - w) / 2),
        y: 23,
        size: 8,
        font: this.regular,
        color: MUTED_COLOR,
      });
    });
    return this.doc.save();
  }
}

async function writeQuestionPaperPdf(
  paper: QuestionPaperDocument,
  prefs: ExportPreferences,
): Promise<Uint8Array> {
  const isDraft = paper.status === "draft";
  const w = new PdfWriter(prefs, paper.examName, isDraft);
  await w.init();

  if (isDraft && prefs.includeDraftWatermark) {
    w.drawBanner("DRAFT - TEACHER REVIEW REQUIRED BEFORE CLASSROOM USE");
  }
  if (prefs.includeSchoolHeader && paper.schoolName) {
    w.drawCentered(paper.schoolName.toUpperCase(), 11, w.bold, PRIMARY_COLOR, 2);
  }
  w.drawCentered(paper.examName, 14, w.bold, PRIMARY_COLOR, 2);
  w.drawCentered(paper.title, 10.5, w.regular, MUTED_COLOR, 8);

  w.drawMetaGrid([
    ["Board / Class", `${paper.board} · ${paper.classLevel}`, "Subject", paper.subject],
    ["Academic Year", paper.academicYear, "Language", paper.language],
    ["Maximum Marks", formatNumber(paper.totalMarks), "Time Allowed", formatMinutes(paper.durationMinutes)],
    ["Chapters", paper.chapters.join(", "), "Status", isDraft ? "Draft" : "Reviewed"],
    ...(paper.teacherName?.trim()
      ? ([["Prepared By", paper.teacherName.trim(), "Exam Date", paper.examDate || "-"]] as Array<[string, string, string, string]>)
      : []),
  ]);

  if (paper.generalInstructions.length > 0) {
    w.drawTextBlock("General Instructions:", { size: 9.5, font: w.bold, color: PRIMARY_COLOR, gapAfter: 2 });
    paper.generalInstructions.forEach((inst, idx) => {
      w.drawTextBlock(`${idx + 1}. ${inst}`, { size: 8.8, indent: 12, gapAfter: 2 });
    });
    w.cursorY -= 4;
  }

  for (const section of paper.sections) {
    w.drawSectionBar(
      `${section.label}: ${section.title}`,
      `${formatNumber(section.targetMarks)} Marks · ${
        section.choiceRule === "attempt_k_of_n" && section.attemptCount
          ? `Attempt any ${section.attemptCount} of ${section.questions.length}`
          : CHOICE_RULE_LABELS[section.choiceRule]
      }`,
      86,
    );
    if (section.instructions.trim()) {
      w.drawTextBlock(section.instructions, { size: 8.5, font: w.italic, color: MUTED_COLOR, gapAfter: 4 });
    }

    let prevGroup: string | undefined;
    for (const q of section.questions) {
      if (q.choiceGroup && prevGroup && q.choiceGroup === prevGroup) {
        w.drawCentered("- OR -", 8.5, w.bold, PRIMARY_COLOR, 3);
      }
      prevGroup = q.choiceGroup;

      const marksLabel = `[${formatNumber(q.marks)}]`;
      const qWidth = w.contentWidth - 42;
      const lines = wrapText(`Q${q.number}. ${q.text || "(Question text pending)"}`, w.regular, 9.5, qWidth);
      const answerLinesCount =
        prefs.includeAnswerLines && q.type !== "mcq"
          ? q.type === "long" ? 5 : q.type === "short" || q.type === "numerical" ? 3 : 2
          : 0;
      const optLinesCount = q.options ? q.options.length : 0;
      // Keep each question block together with its options and ruled answer lines when possible.
      const estimatedHeight =
        lines.length * 12.8 + optLinesCount * 13.2 + answerLinesCount * 14 + (q.diagramNote ? 16 : 0) + 10;
      if (estimatedHeight < w.pageHeight - w.margin * 2 - 40) {
        w.ensureSpace(estimatedHeight);
      } else {
        w.ensureSpace(lines.length * 13 + 8);
      }
      const startY = w.cursorY;

      w.page.drawText(marksLabel, {
        x: w.margin + w.contentWidth - w.bold.widthOfTextAtSize(marksLabel, 9),
        y: startY - 9.5,
        size: 9,
        font: w.bold,
        color: PRIMARY_COLOR,
      });

      for (const line of lines) {
        w.ensureSpace(13);
        w.page.drawText(line, {
          x: w.margin,
          y: w.cursorY - 9.5,
          size: 9.5,
          font: w.regular,
          color: TEXT_COLOR,
        });
        w.cursorY -= 12.8;
      }

      if (q.options && q.options.length > 0) {
        for (const opt of q.options) {
          w.drawTextBlock(`(${opt.label}) ${opt.text || "-"}`, { size: 9, indent: 18, gapAfter: 1 });
        }
      }

      if (q.diagramNote?.trim()) {
        w.drawTextBlock(`Diagram guidance: ${q.diagramNote}`, {
          size: 8.2,
          font: w.italic,
          color: MUTED_COLOR,
          indent: 18,
          gapAfter: 2,
        });
      }

      if (prefs.includeAnswerLines && q.type !== "mcq") {
        const lineCount = q.type === "long" ? 5 : q.type === "short" || q.type === "numerical" ? 3 : 2;
        for (let i = 0; i < lineCount; i += 1) {
          w.ensureSpace(18);
          w.cursorY -= 14;
          w.page.drawLine({
            start: { x: w.margin + 14, y: w.cursorY },
            end: { x: w.margin + w.contentWidth, y: w.cursorY },
            thickness: 0.4,
            color: BORDER_COLOR,
          });
        }
      }
      w.cursorY -= 6;
    }
  }

  return w.finalizeFooters();
}

async function writeAnswerKeyPdf(
  ak: AnswerKeyDocument,
  prefs: ExportPreferences,
): Promise<Uint8Array> {
  const isDraft = ak.status === "draft";
  const w = new PdfWriter(prefs, ak.title, isDraft);
  await w.init();

  if (isDraft && prefs.includeDraftWatermark) {
    w.drawBanner("DRAFT - TEACHER REVIEW REQUIRED BEFORE USE");
  }
  if (prefs.includeSchoolHeader && ak.schoolName) {
    w.drawCentered(ak.schoolName.toUpperCase(), 11, w.bold, PRIMARY_COLOR, 2);
  }
  w.drawCentered("ANSWER KEY & MARKING SCHEME", 14, w.bold, PRIMARY_COLOR, 2);
  w.drawCentered(ak.title, 10.5, w.regular, MUTED_COLOR, 8);

  w.drawMetaGrid([
    ["Source Paper", ak.sourcePaperTitle, "Board / Class", `${ak.board} · ${ak.classLevel}`],
    ["Subject", ak.subject, "Exam", ak.examName],
    ["Total Marks", formatNumber(ak.totalMarks), "Questions", String(ak.items.length)],
    ["Language", ak.language, "Status", isDraft ? "Draft" : "Reviewed"],
    ...(ak.teacherName?.trim()
      ? ([["Prepared By", ak.teacherName.trim(), "Academic Review", "Pending Teacher Approval"]] as Array<[string, string, string, string]>)
      : []),
  ]);

  if (ak.generalMarkingNotes.length > 0) {
    w.drawTextBlock("General Marking Notes:", { size: 9.2, font: w.bold, color: PRIMARY_COLOR, gapAfter: 2 });
    for (const note of ak.generalMarkingNotes) {
      w.drawTextBlock(`- ${note}`, { size: 8.6, indent: 10, gapAfter: 2 });
    }
    w.cursorY -= 4;
  }

  let prevOrGroup: string | undefined;
  for (const item of ak.items) {
    if (item.choiceGroup && prevOrGroup && item.choiceGroup === prevOrGroup) {
      w.drawCentered("- OR (Alternative Question) -", 8.3, w.bold, PRIMARY_COLOR, 2);
    }
    prevOrGroup = item.choiceGroup;

    w.drawSectionBar(
      `Q${item.questionNumber} (${item.sectionLabel})${item.reviewFlag ? " [FLAGGED]" : ""}`,
      `Max Marks: ${formatNumber(item.maxMarks)}`,
      96,
    );
    if (item.questionTextSnapshot) {
      w.drawTextBlock(`Q: ${item.questionTextSnapshot}`, {
        size: 8.6,
        font: w.italic,
        color: MUTED_COLOR,
        gapAfter: 3,
      });
    }
    w.drawTextBlock(`Model Answer: ${item.modelAnswer || "(Pending)"}`, { size: 9.2, gapAfter: 4 });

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
        w.drawTextBlock(`Given: ${nw.givenValues.join("; ")}`, { size: 8.5, indent: 10, gapAfter: 1 });
      }
      if (nw.requiredQuantity?.trim()) {
        w.drawTextBlock(`To Find: ${nw.requiredQuantity}`, { size: 8.5, indent: 10, gapAfter: 1 });
      }
      w.drawTextBlock(`Formula: ${nw.formula || "-"}`, {
        size: 8.7,
        font: w.bold,
        indent: 10,
        gapAfter: 2,
      });
      if (nw.substitution?.trim()) {
        w.drawTextBlock(`Substitution: ${nw.substitution}`, { size: 8.5, indent: 10, gapAfter: 1 });
      }
      for (const step of nw.steps) {
        w.drawTextBlock(`- ${step}`, { size: 8.5, indent: 18, gapAfter: 1 });
      }
      w.drawTextBlock(
        `Final Answer: ${nw.finalAnswer}${unitText}`,
        { size: 8.7, font: w.bold, indent: 10, gapAfter: 3 },
      );
    }

    if (item.questionType === "mcq" && item.mcqExplanation?.explanation?.trim()) {
      w.drawTextBlock(
        `MCQ Explanation: ${item.mcqExplanation.correctOption ? `(${item.mcqExplanation.correctOption}) ` : ""}${item.mcqExplanation.explanation}`,
        { size: 8.3, indent: 10, color: PRIMARY_COLOR, gapAfter: 2 },
      );
      if (item.mcqExplanation.distractorsNote?.trim()) {
        w.drawTextBlock(`Why other options are incorrect: ${item.mcqExplanation.distractorsNote}`, {
          size: 8.1,
          indent: 10,
          color: MUTED_COLOR,
          gapAfter: 2,
        });
      }
    }

    if (item.questionType === "case_based" && item.subQuestionAnswers && item.subQuestionAnswers.length > 0) {
      w.drawTwoColRow("Sub-Question Answer & Evidence", "Marks", true, true, 22);
      for (const sq of item.subQuestionAnswers) {
        const text = `${sq.label} ${sq.answer}${sq.evidenceFromCase ? ` [Evidence: ${sq.evidenceFromCase}]` : ""}`;
        w.drawTwoColRow(text, formatNumber(sq.marks), false, false);
      }
      w.cursorY -= 4;
    }

    if (item.diagramEvaluation && (item.diagramEvaluation.requiredLabels.length > 0 || item.diagramEvaluation.description.trim())) {
      const de = item.diagramEvaluation;
      if (de.description.trim()) {
        w.drawTextBlock(`Diagram Description: ${de.description}`, { size: 8.4, indent: 10, gapAfter: 1 });
      }
      if (de.requiredLabels.length > 0) {
        w.drawTextBlock(`Required Labels: ${de.requiredLabels.join(", ")}`, { size: 8.4, indent: 10, gapAfter: 1 });
      }
      if (de.essentialComponents.length > 0) {
        w.drawTextBlock(`Essential Components: ${de.essentialComponents.join(", ")}`, { size: 8.4, indent: 10, gapAfter: 1 });
      }
      if (de.labelMarksNote.trim()) {
        w.drawTextBlock(`Label & Structure Marks: ${de.labelMarksNote}`, { size: 8.2, indent: 10, color: MUTED_COLOR, gapAfter: 2 });
      }
    } else if (item.diagramRequirements?.trim()) {
      w.drawTextBlock(`Diagram Requirements: ${item.diagramRequirements}`, {
        size: 8.5,
        indent: 10,
        gapAfter: 3,
      });
    }

    if (prefs.includeMarkingSummary && item.markingPoints.length > 0) {
      w.drawTwoColRow("Marking Criterion / Key Point", "Marks", true, true, 22);
      for (const mp of item.markingPoints) {
        w.drawTwoColRow(mp.point || "-", formatNumber(mp.marks), false, false);
      }
      w.cursorY -= 4;
    }

    if (item.partialMarkGuidance.trim()) {
      w.drawTextBlock(`Partial Marking: ${item.partialMarkGuidance}`, {
        size: 8.2,
        color: MUTED_COLOR,
        gapAfter: 2,
      });
    }

    if (item.acceptableAlternatives.length > 0) {
      w.drawTextBlock(`Alternatives: ${item.acceptableAlternatives.join("; ")}`, {
        size: 8.2,
        color: MUTED_COLOR,
        gapAfter: 2,
      });
    }

    if (item.keywords && item.keywords.length > 0) {
      w.drawTextBlock(`Keywords: ${item.keywords.join(", ")}`, {
        size: 8.1,
        color: MUTED_COLOR,
        gapAfter: 2,
      });
    }

    if (item.commonMistakes && item.commonMistakes.length > 0) {
      w.drawTextBlock(`Common Student Mistakes: ${item.commonMistakes.join("; ")}`, {
        size: 8.1,
        color: WARN_TEXT,
        gapAfter: 2,
      });
    }

    if (item.reviewFlag && item.reviewReason.trim()) {
      w.drawTextBlock(`Review Note: ${item.reviewReason}`, {
        size: 8.2,
        font: w.bold,
        color: WARN_TEXT,
        gapAfter: 3,
      });
    }
    w.cursorY -= 4;
  }

  return w.finalizeFooters();
}

async function writeLessonPlanPdf(
  plan: LessonPlanDocument,
  prefs: ExportPreferences,
): Promise<Uint8Array> {
  const isDraft = plan.status === "draft";
  const w = new PdfWriter(prefs, plan.title, isDraft);
  await w.init();

  const totalPlanned = plan.lessons.reduce((s, l) => s + l.durationMinutes, 0);

  if (isDraft && prefs.includeDraftWatermark) {
    w.drawBanner("DRAFT - TEACHER REVIEW REQUIRED BEFORE CLASSROOM USE");
  }
  if (prefs.includeSchoolHeader && plan.schoolName) {
    w.drawCentered(plan.schoolName.toUpperCase(), 11, w.bold, PRIMARY_COLOR, 2);
  }
  w.drawCentered(PLANNING_MODE_LABELS[plan.planningMode].toUpperCase(), 14, w.bold, PRIMARY_COLOR, 2);
  w.drawCentered(plan.title, 10.5, w.regular, MUTED_COLOR, 8);

  w.drawMetaGrid([
    ["Board / Class", `${plan.board} · ${plan.classLevel}`, "Subject", plan.subject],
    ["Chapter / Topic", plan.chapterOrTopic, "Language", plan.language],
    ["Available Time", `${plan.availablePeriods} x ${plan.periodLengthMinutes} min`, "Planned Time", `${totalPlanned} min`],
    [
      "Planning Window",
      plan.month && plan.year
        ? `${plan.year}-${String(plan.month).padStart(2, "0")}`
        : [plan.startDate, plan.endDate].filter(Boolean).join(" to ") || "Flexible / Undated",
      "Status",
      isDraft ? "Draft" : "Reviewed",
    ],
    ...(plan.teacherName?.trim() || plan.academicYear?.trim()
      ? ([
          [
            "Prepared By",
            plan.teacherName?.trim() || "-",
            "Academic Year",
            plan.academicYear?.trim() || "-",
          ],
        ] as Array<[string, string, string, string]>)
      : []),
    ...(typeof plan.estimatedCompletionPct === "number" || plan.studentLevel
      ? ([
          [
            "Est. Completion",
            typeof plan.estimatedCompletionPct === "number"
              ? `${plan.estimatedCompletionPct}%`
              : "-",
            "Student Level",
            plan.studentLevel ? STUDENT_LEVEL_LABELS[plan.studentLevel] : "-",
          ],
        ] as Array<[string, string, string, string]>)
      : []),
  ]);

  if (plan.pendingTopics && plan.pendingTopics.length > 0) {
    w.drawBanner(`PENDING TOPICS: ${plan.pendingTopics.join(", ")}`);
  }

  if (plan.summary.trim()) {
    w.drawTextBlock(`Overview: ${plan.summary}`, { size: 9, gapAfter: 6 });
  }

  w.ensureSpace(50);
  w.drawTextBlock("Schedule Overview", { size: 10, font: w.bold, color: PRIMARY_COLOR, gapAfter: 4 });
  w.drawTwoColRow("Lesson Sequence, Type & Title", "Duration", true, true, 22);
  for (const l of plan.lessons) {
    const kind = SESSION_KIND_LABELS[l.sessionKind ?? "instruction"];
    w.drawTwoColRow(
      `${l.sequence}. ${l.dayLabel} [${kind}]: ${l.title}${l.scheduledDate ? ` (${l.scheduledDate})` : ""}`,
      `${l.durationMinutes} min`,
      false,
      false,
    );
  }
  w.cursorY -= 8;

  for (const lesson of plan.lessons) {
    const kind = SESSION_KIND_LABELS[lesson.sessionKind ?? "instruction"];
    w.drawSectionBar(
      `Lesson ${lesson.sequence} (${lesson.dayLabel}): ${lesson.title}`,
      `${kind} · ${lesson.durationMinutes} min${lesson.scheduledDate ? ` · ${lesson.scheduledDate}` : ""}`,
      76,
    );

    const drawList = (label: string, values: string[]) => {
      const clean = values.map((v) => v.trim()).filter(Boolean);
      if (clean.length === 0) return;
      w.ensureSpace(32);
      w.drawTextBlock(label, { size: 8.8, font: w.bold, color: PRIMARY_COLOR, gapAfter: 1 });
      for (const item of clean) {
        w.drawTextBlock(`- ${item}`, { size: 8.5, indent: 10, gapAfter: 1 });
      }
      w.cursorY -= 2;
    };

    const drawField = (label: string, value: string) => {
      if (!value.trim()) return;
      w.drawTextBlock(`${label}: ${value}`, { size: 8.6, gapAfter: 2 });
    };

    if (lesson.topic?.trim() && lesson.topic.trim() !== lesson.title.trim()) {
      drawField("Assigned Topic", lesson.topic);
    }
    drawList("Learning Objectives", lesson.objectives);
    drawList("Expected Student Outcomes", lesson.expectedOutcomes);
    drawList("Prior Knowledge", lesson.priorKnowledge);
    drawList("Key Concepts", lesson.keyConcepts);
    if (lesson.explanation?.trim()) {
      drawField("Concept Explanation", lesson.explanation);
    }
    drawList("Teaching Steps", lesson.teachingSteps);
    drawList("Teacher Activities", lesson.teacherActivities ?? []);
    drawList("Student Activities", lesson.studentActivities ?? []);
    if (lesson.classroomInteraction?.trim()) {
      drawField("Classroom Interaction", lesson.classroomInteraction);
    }

    if (lesson.activities.length > 0) {
      w.ensureSpace(58);
      w.drawTextBlock("Activities & Timing", { size: 8.8, font: w.bold, color: PRIMARY_COLOR, gapAfter: 2 });
      w.drawTwoColRow("Phase & Activity", "Minutes", true, true, 22);
      for (const a of lesson.activities) {
        w.drawTwoColRow(`${a.phase}: ${a.description || "-"}`, `${a.minutes} min`, false, false);
      }
      w.cursorY -= 4;
    }

    drawList("Teaching Aids & Resources", lesson.resources);
    drawList("Classroom Questions", lesson.classroomQuestions);
    drawList("Checks for Understanding", lesson.checksForUnderstanding);

    drawField("Formative Assessment", lesson.formativeAssessment);
    drawField("Homework / Follow-up", lesson.homework);
    drawField("Support Adaptation", lesson.supportAdaptation);
    drawField("Challenge Adaptation", lesson.challengeAdaptation);
    drawList("Revision Points", lesson.revisionPoints ?? []);
    if (lesson.shortPeriodAlternative?.trim()) {
      drawField("Shorter Period Alternative", lesson.shortPeriodAlternative);
    }
    if (lesson.longPeriodAlternative?.trim()) {
      drawField("Longer Period Alternative", lesson.longPeriodAlternative);
    }
    w.cursorY -= 6;
  }

  return w.finalizeFooters();
}

export async function generateResourcePdf(
  resource: TeacherResource,
  preferences?: ExportPreferences,
): Promise<Buffer> {
  const prefs = preferences ?? DEFAULT_TEACHER_SETTINGS.exportPreferences;
  const bytes =
    resource.type === "question_paper"
      ? await writeQuestionPaperPdf(resource, prefs)
      : resource.type === "answer_key"
        ? await writeAnswerKeyPdf(resource, prefs)
        : await writeLessonPlanPdf(resource, prefs);

  return Buffer.from(bytes);
}
