import { AnswerKeyDocument, AnswerKeyItem } from "../contracts/answer-key";
import { QuestionPaperDocument } from "../contracts/question-paper";
import { createId } from "../utils/id";

/**
 * Scaffold a blank 1-to-1 aligned Answer Key directly from a source Question Paper.
 * Guarantees exact question IDs, numbering, text snapshots, M2.2 metadata, and max marks alignment.
 */
export function createBlankAnswerKeyFromPaper(
  paper: QuestionPaperDocument,
  title?: string,
  schoolName?: string,
  teacherName?: string,
): AnswerKeyDocument {
  const now = new Date().toISOString();
  const items: AnswerKeyItem[] = paper.sections.flatMap((section) =>
    section.questions.map((q) => ({
      id: createId("aki"),
      sourceQuestionId: q.id,
      sectionLabel: section.label,
      questionNumber: q.number,
      questionType: q.type,
      questionTextSnapshot: q.text,
      maxMarks: q.marks,
      difficulty: q.difficulty,
      competency: q.competency,
      chapter: q.chapter,
      choiceGroup: q.choiceGroup,
      modelAnswer: "",
      markingPoints: [
        {
          id: createId("mp"),
          point: "",
          marks: q.marks,
        },
      ],
      partialMarkGuidance: "",
      acceptableAlternatives: [],
      commonMistakes: [],
      keywords: [],
      ...(q.type === "mcq"
        ? {
            mcqExplanation: {
              correctOption: "",
              explanation: "",
              distractorsNote: "",
            },
          }
        : {}),
      ...(q.type === "case_based"
        ? {
            subQuestionAnswers: [
              { id: createId("sq"), label: "(a)", answer: "", marks: q.marks },
            ],
          }
        : {}),
      ...(q.type === "numerical"
        ? {
            numericalWorking: {
              givenValues: [],
              requiredQuantity: "",
              formula: "",
              substitution: "",
              steps: [],
              units: "",
              finalAnswer: "",
            },
          }
        : {}),
      ...(q.type === "diagram"
        ? {
            diagramRequirements: q.diagramNote ?? "",
            diagramEvaluation: {
              description: "",
              requiredLabels: [],
              essentialComponents: [],
              labelMarksNote: "",
              commonMistakes: [],
            },
          }
        : {}),
      reviewFlag: false,
      reviewReason: "",
    })),
  );

  return {
    id: createId("ak"),
    type: "answer_key",
    title: title?.trim() || `${paper.title} — Answer Key`,
    status: "draft",
    origin: "manual",
    sourcePaperId: paper.id,
    sourcePaperTitle: paper.title,
    sourcePaperUpdatedAt: paper.updatedAt,
    schoolName: schoolName?.trim() || paper.schoolName || undefined,
    teacherName: teacherName?.trim() || paper.teacherName || undefined,
    board: paper.board,
    classLevel: paper.classLevel,
    subject: paper.subject,
    examName: paper.examName,
    totalMarks: paper.totalMarks,
    language: paper.language,
    items,
    generalMarkingNotes: [
      "Award marks according to the point-wise rubric; accept scientifically equivalent wording.",
      "Do not award the same mark twice for overlapping or repeated points.",
      "For numerical questions, award step marks for correct formula, substitution, and final answer with units.",
    ],
    createdAt: now,
    updatedAt: now,
  };
}

/**
 * Exhibition / demo Answer Key linked 1-to-1 to createSampleDemoQuestionPaper().
 * Explicitly tagged origin: "sample_demo" — never presented as live AI output.
 */
export function createSampleDemoAnswerKey(
  paper: QuestionPaperDocument,
  schoolName?: string,
  teacherName?: string,
): AnswerKeyDocument {
  const now = new Date().toISOString();
  const base = createBlankAnswerKeyFromPaper(
    paper,
    `${paper.title} — Sample Answer Key`,
    schoolName,
    teacherName,
  );

  const demoByNum: Record<number, Partial<AnswerKeyItem>> = {
    1: {
      modelAnswer: "B — Convex mirror",
      markingPoints: [{ id: createId("mp"), point: "Correct option (B) Convex mirror", marks: 1 }],
      mcqExplanation: {
        correctOption: "B",
        explanation: "A convex mirror diverges reflected rays and always forms a virtual, erect, diminished image behind the mirror.",
        distractorsNote: "Concave mirrors can form real/magnified images; plane mirrors form same-size images.",
      },
      keywords: ["virtual", "erect", "diminished", "convex mirror"],
    },
    2: {
      modelAnswer: "C — Ohm (Ω)",
      markingPoints: [{ id: createId("mp"), point: "Correct option (C) Ohm (Ω)", marks: 1 }],
      mcqExplanation: {
        correctOption: "C",
        explanation: "Resistance R = V/I, whose SI unit is volt per ampere, named the ohm (Ω).",
        distractorsNote: "Volt is potential difference, ampere is current, and watt is electric power.",
      },
      keywords: ["ohm", "SI unit", "resistance"],
    },
    3: {
      modelAnswer: "A — +0.5 m, convex lens",
      markingPoints: [{ id: createId("mp"), point: "Correct option (A) +0.5 m, convex lens", marks: 1 }],
      mcqExplanation: {
        correctOption: "A",
        explanation: "f = 1/P = 1/(+2.0) = +0.5 m. Positive focal length indicates a converging (convex) lens.",
        distractorsNote: "Negative focal length corresponds to a concave (diverging) lens.",
      },
      keywords: ["focal length", "power of lens", "convex"],
    },
    4: {
      modelAnswer: "D — 2 Ω",
      markingPoints: [{ id: createId("mp"), point: "Correct option (D) 2 Ω", marks: 1 }],
      mcqExplanation: {
        correctOption: "D",
        explanation: "1/Rp = 1/6 + 1/6 + 1/6 = 3/6 = 1/2, so Rp = 2 Ω.",
        distractorsNote: "18 Ω is the series combination (6 + 6 + 6).",
      },
      keywords: ["parallel", "equivalent resistance"],
    },
    5: {
      modelAnswer: "B — Towards the normal",
      markingPoints: [{ id: createId("mp"), point: "Correct option (B) Towards the normal", marks: 1 }],
      mcqExplanation: {
        correctOption: "B",
        explanation: "Light slows down moving from optically rarer air into denser glass, bending towards the normal.",
        distractorsNote: "It bends away from the normal only when passing from denser to rarer medium.",
      },
      keywords: ["refraction", "optically denser", "normal"],
    },
    6: {
      modelAnswer: "Ohm's law states that at constant temperature, the current (I) flowing through a metallic conductor is directly proportional to the potential difference (V) across its ends. Expression: V = IR, where V is potential difference (V), I is current (A), and R is resistance (Ω).",
      markingPoints: [
        { id: createId("mp"), point: "Correct statement mentioning constant temperature", marks: 1 },
        { id: createId("mp"), point: "Formula V = IR with V, I, and R identified", marks: 1 },
      ],
      partialMarkGuidance: "Award 0.5 mark if statement omits constant temperature.",
      acceptableAlternatives: ["I = V/R or V ∝ I with constant of proportionality R."],
      commonMistakes: ["Omitting the constant temperature condition."],
      keywords: ["constant temperature", "V = IR", "resistance"],
    },
    7: {
      modelAnswer: "Convex mirrors are preferred because (1) they always form an erect, diminished image, and (2) their outward curve gives a wider field of view of traffic behind.",
      markingPoints: [
        { id: createId("mp"), point: "Forms erect, diminished image", marks: 1 },
        { id: createId("mp"), point: "Provides a wider field of view", marks: 1 },
      ],
      keywords: ["erect", "wider field of view"],
    },
    8: {
      modelAnswer: "Absolute refractive index (n = c/v) compares the speed of light in vacuum to its speed in a given medium. Relative refractive index (n21 = v1/v2) compares the speed of light between two non-vacuum media.",
      markingPoints: [
        { id: createId("mp"), point: "Definition of absolute refractive index (vacuum reference)", marks: 1 },
        { id: createId("mp"), point: "Definition of relative refractive index (two media)", marks: 1 },
      ],
      keywords: ["vacuum", "n = c/v", "two media"],
    },
    9: {
      modelAnswer: "(1) Each appliance receives the full mains voltage independently and draws current as needed. (2) If one appliance fails or is switched off, others continue working normally.",
      markingPoints: [
        { id: createId("mp"), point: "Independent switching / fault isolation", marks: 1 },
        { id: createId("mp"), point: "Same full voltage across every appliance", marks: 1 },
      ],
      keywords: ["same voltage", "independent operation"],
    },
    10: {
      modelAnswer: "Tungsten has a very high melting point (~3380 °C) and high resistivity, so it glows brightly (white-hot) without melting when current passes through it.",
      markingPoints: [
        { id: createId("mp"), point: "Very high melting point (does not melt easily)", marks: 1 },
        { id: createId("mp"), point: "High resistivity / strong heating & glowing", marks: 1 },
      ],
      keywords: ["high melting point", "resistivity"],
    },
    11: {
      modelAnswer: "The image is formed 30 cm in front of the concave mirror (v = −30 cm); it is real, inverted, and of the same height (4 cm) as the object.",
      markingPoints: [
        { id: createId("mp"), point: "Correct sign convention & mirror formula setup", marks: 1 },
        { id: createId("mp"), point: "Correct calculation v = −30 cm", marks: 1 },
        { id: createId("mp"), point: "Correct height h' = −4 cm, real and inverted", marks: 1 },
      ],
      numericalWorking: {
        givenValues: ["h = +4 cm", "u = −30 cm", "f = −15 cm"],
        requiredQuantity: "Image position (v), nature, and height (h')",
        formula: "1/f = 1/v + 1/u ; m = h'/h = −v/u",
        substitution: "1/(−15) = 1/v + 1/(−30) ⇒ 1/v = −1/15 + 1/30 = −1/30",
        steps: ["v = −30 cm (object is at 2F / C)", "m = −(−30)/(−30) = −1", "h' = m × h = −4 cm"],
        units: "cm",
        finalAnswer: "v = −30 cm, h' = −4 cm (real, inverted, same size)",
      },
      partialMarkGuidance: "Award 1 mark for correct formula and sign convention even if arithmetic slips.",
      commonMistakes: ["Using +15 cm instead of −15 cm for a concave mirror focal length."],
      keywords: ["mirror formula", "sign convention", "real and inverted"],
    },
    12: {
      modelAnswer: "Heat produced H = 12,000 J (12 kJ).",
      markingPoints: [
        { id: createId("mp"), point: "Correct time conversion (5 min = 300 s) & Joule's law formula", marks: 1 },
        { id: createId("mp"), point: "Correct substitution H = 2² × 10 × 300", marks: 1 },
        { id: createId("mp"), point: "Final value 12,000 J with SI unit", marks: 1 },
      ],
      numericalWorking: {
        givenValues: ["R = 10 Ω", "I = 2 A", "t = 5 min = 300 s"],
        requiredQuantity: "Heat produced (H)",
        formula: "H = I²Rt",
        substitution: "H = (2)² × 10 × 300",
        steps: ["I² = 4", "H = 4 × 10 × 300 = 12,000 J"],
        units: "J",
        finalAnswer: "12,000 J (12 kJ)",
      },
      commonMistakes: ["Forgetting to convert minutes to seconds."],
      keywords: ["Joule's law", "300 s", "12,000 J"],
    },
    13: {
      modelAnswer: "Resistance of a uniform metallic conductor depends on (1) length (R ∝ l), (2) cross-sectional area (R ∝ 1/A), and (3) nature of material / temperature. Resistivity (ρ = RA/l) is the resistance of a conductor of unit length and unit cross-sectional area; its SI unit is ohm-metre (Ω·m).",
      markingPoints: [
        { id: createId("mp"), point: "Factors: length, area, and material/temperature", marks: 1.5 },
        { id: createId("mp"), point: "Definition of resistivity (ρ = RA/l)", marks: 1 },
        { id: createId("mp"), point: "SI unit Ω·m", marks: 0.5 },
      ],
      keywords: ["length", "area", "resistivity", "Ω·m"],
    },
    14: {
      modelAnswer: "Speed of light in water v ≈ 2.26 × 10^8 m/s.",
      markingPoints: [
        { id: createId("mp"), point: "Formula n = c/v rearranged to v = c/n", marks: 1 },
        { id: createId("mp"), point: "Correct substitution 3 × 10^8 / 1.33", marks: 1 },
        { id: createId("mp"), point: "Final answer 2.26 × 10^8 m/s with unit", marks: 1 },
      ],
      numericalWorking: {
        givenValues: ["c = 3 × 10^8 m/s", "n = 1.33"],
        requiredQuantity: "Speed of light in water (v)",
        formula: "n = c / v  ⇒  v = c / n",
        substitution: "v = (3 × 10^8) / 1.33",
        steps: ["3 / 1.33 ≈ 2.2556", "v ≈ 2.26 × 10^8 m/s"],
        units: "m/s",
        finalAnswer: "2.26 × 10^8 m/s",
      },
      keywords: ["refractive index", "2.26 × 10^8 m/s"],
    },
    15: {
      modelAnswer: "(a) Total resistance Rs = 12 Ω, (b) Circuit current I = 1 A, (c) Potential difference across 8 Ω resistor V = 8 V.",
      markingPoints: [
        { id: createId("mp"), point: "(a) Rs = 4 + 8 = 12 Ω", marks: 1 },
        { id: createId("mp"), point: "(b) I = V/Rs = 12/12 = 1 A", marks: 1 },
        { id: createId("mp"), point: "(c) V8 = I × 8 = 8 V", marks: 1 },
      ],
      numericalWorking: {
        givenValues: ["R1 = 4 Ω", "R2 = 8 Ω", "V = 12 V (series)"],
        requiredQuantity: "Rs, I, and V across 8 Ω",
        formula: "Rs = R1 + R2 ; I = V/Rs ; V8 = I·R2",
        substitution: "Rs = 4 + 8 = 12 Ω; I = 12/12 = 1 A; V8 = 1 × 8 = 8 V",
        steps: ["Series resistors add directly", "Current is identical across both resistors"],
        units: "Ω, A, V",
        finalAnswer: "Rs = 12 Ω, I = 1 A, V8 = 8 V",
      },
      keywords: ["series", "12 Ω", "1 A", "8 V"],
    },
    16: {
      modelAnswer: "(a) In parallel, potential difference V is the same across R1, R2, R3 while total current splits: I = I1 + I2 + I3. By Ohm's law, V/Rp = V/R1 + V/R2 + V/R3, so 1/Rp = 1/R1 + 1/R2 + 1/R3. (b) Two practical applications: electric iron/heater and electric fuse (safety device).",
      markingPoints: [
        { id: createId("mp"), point: "Stating same V and I = I1 + I2 + I3 in parallel", marks: 1 },
        { id: createId("mp"), point: "Applying Ohm's law to each branch", marks: 1 },
        { id: createId("mp"), point: "Deriving 1/Rp = 1/R1 + 1/R2 + 1/R3", marks: 1 },
        { id: createId("mp"), point: "Two valid applications of heating effect (1 mark each)", marks: 2 },
      ],
      acceptableAlternatives: ["Electric kettle, toaster, or incandescent filament bulb are valid applications."],
      keywords: ["1/Rp", "I = I1 + I2 + I3", "fuse", "heating effect"],
    },
    17: {
      modelAnswer: "Case 1 (Object between F1 and 2F1): Image forms beyond 2F2, enlarged, real and inverted. Case 2 (Object beyond 2F1): Image forms between F2 and 2F2, diminished, real and inverted. Use two standard rays: one parallel to principal axis (refracts through F2) and one through optical centre O (undeviated).",
      markingPoints: [
        { id: createId("mp"), point: "Case 1 position, size, and nature (beyond 2F2, enlarged, real/inverted)", marks: 2 },
        { id: createId("mp"), point: "Case 2 position, size, and nature (between F2 and 2F2, diminished, real/inverted)", marks: 2 },
        { id: createId("mp"), point: "Correct ray diagram labels & two principal rays", marks: 1 },
      ],
      diagramEvaluation: {
        description: "Two convex-lens ray diagrams showing object AB, optical centre O, principal foci F1/F2, 2F1/2F2, and inverted real image A'B'.",
        requiredLabels: ["O", "F1", "F2", "2F1", "2F2", "AB", "A'B'"],
        essentialComponents: ["Convex lens symbol", "Principal axis", "Arrows showing ray direction"],
        labelMarksNote: "1 mark reserved for accurate ray paths and complete labels.",
        commonMistakes: ["Omitting arrows on light rays or misplacing F1/F2 symmetrically."],
      },
      keywords: ["F1", "2F1", "optical centre", "real and inverted"],
    },
    18: {
      modelAnswer: "New Cartesian sign convention: Pole is the origin; incident light moves left to right; distances opposite to incident light are negative and along it are positive; heights above principal axis are positive and below are negative. As an object moves from infinity towards the pole of a concave mirror, the real, inverted image moves away from F towards infinity and enlarges until the object crosses F, after which a virtual, erect, enlarged image forms behind the mirror.",
      markingPoints: [
        { id: createId("mp"), point: "Key New Cartesian sign convention rules", marks: 2 },
        { id: createId("mp"), point: "Image trend from infinity to F (at F → C → beyond C → infinity)", marks: 2 },
        { id: createId("mp"), point: "Special case between F and P (virtual, erect, enlarged)", marks: 1 },
      ],
      keywords: ["sign convention", "pole", "focus", "virtual and erect"],
    },
  };

  const items: AnswerKeyItem[] = base.items.map((item) => ({
    ...item,
    ...(demoByNum[item.questionNumber] ?? {}),
  }));

  return {
    ...base,
    origin: "sample_demo",
    items,
    generalMarkingNotes: [
      "SAMPLE DEMO ANSWER KEY — authored for exhibition preview, NOT generated by a live AI call.",
      ...base.generalMarkingNotes,
    ],
    createdAt: now,
    updatedAt: now,
  };
}
