import {
  LessonPlanDocument,
  LessonPlanInput,
  LessonUnit,
} from "../contracts/lesson-plan";
import { buildDeterministicLessonSchedule } from "../scheduling/lesson-scheduler";
import { createId } from "../utils/id";

export function createBlankLessonPlanFromInput(
  input: LessonPlanInput,
  schoolName?: string,
  teacherName?: string,
): LessonPlanDocument {
  const now = new Date().toISOString();
  const schedule = buildDeterministicLessonSchedule(input);

  const lessons: LessonUnit[] = schedule.sessions.map((slot) => {
    const dur = slot.durationMinutes;
    const introMin = Math.min(5, dur);
    const coreMin = Math.max(Math.round(dur * 0.5), Math.min(10, Math.max(dur - introMin, 0)));
    const practiceMin = Math.max(Math.round(dur * 0.3), Math.min(5, Math.max(dur - introMin - coreMin, 0)));
    const wrapMin = Math.max(dur - introMin - coreMin - practiceMin, 0);

    return {
      id: createId("les"),
      sequence: slot.sequence,
      dayLabel: slot.dayLabel,
      scheduledDate: slot.scheduledDate,
      sessionKind: slot.sessionKind,
      topic: slot.topic,
      title: slot.topic || `${input.chapterOrTopic} — Part ${slot.sequence}`,
      durationMinutes: dur,
      methodology: input.teachingMethods,
      objectives: [""],
      expectedOutcomes: [""],
      priorKnowledge: [""],
      keyConcepts: [""],
      explanation: "",
      teachingSteps: [""],
      teacherActivities: [],
      studentActivities: [],
      classroomInteraction: "",
      activities: [
        { id: createId("act"), phase: "Warm-up / Hook", description: "", minutes: introMin },
        { id: createId("act"), phase: "Direct Instruction", description: "", minutes: coreMin },
        { id: createId("act"), phase: "Guided Practice", description: "", minutes: practiceMin },
        { id: createId("act"), phase: "Recap & Exit Check", description: "", minutes: wrapMin },
      ].filter((a) => a.minutes > 0),
      resources: ["Textbook", "Board / markers"],
      classroomQuestions: [""],
      checksForUnderstanding: [""],
      formativeAssessment: "",
      homework: "",
      supportAdaptation: "",
      challengeAdaptation: "",
      revisionPoints: [],
      shortPeriodAlternative: "",
      longPeriodAlternative: "",
    };
  });

  return {
    id: createId("lp"),
    type: "lesson_plan",
    title: input.title,
    status: "draft",
    origin: "manual",
    schoolName: schoolName?.trim() || undefined,
    teacherName: teacherName?.trim() || undefined,
    academicYear: input.academicYear,
    board: input.board,
    classLevel: input.classLevel,
    subject: input.subject,
    chapterOrTopic: input.chapterOrTopic,
    selectedTopics: input.selectedTopics,
    planningMode: input.planningMode,
    language: input.language,
    teachingMethods: input.teachingMethods,
    studentLevel: input.studentLevel,
    startDate: input.startDate,
    endDate: input.endDate,
    month: input.month,
    year: input.year,
    availableWeekdays: input.availableWeekdays,
    holidays: input.holidays,
    examDates: input.examDates,
    periodLengthMinutes: input.periodLengthMinutes,
    availablePeriods: input.availablePeriods,
    availableTeachingDays: schedule.availableTeachingDays,
    allowUnusedTime: input.allowUnusedTime,
    estimatedCompletionPct: schedule.estimatedCompletionPct,
    pendingTopics: schedule.pendingTopics,
    classContext: input.classContext,
    referenceFiles: input.referenceFiles,
    summary: "",
    lessons,
    createdAt: now,
    updatedAt: now,
  };
}

export function createSampleDemoLessonPlan(schoolName?: string): LessonPlanDocument {
  const now = new Date().toISOString();
  return {
    id: createId("lp"),
    type: "lesson_plan",
    title: "Sample Chapter Plan — Ohm's Law & Circuits (3 Periods)",
    status: "draft",
    origin: "sample_demo",
    schoolName: schoolName?.trim() || undefined,
    board: "CBSE",
    classLevel: "Class 10",
    subject: "Science",
    chapterOrTopic: "Electricity — Ohm's Law & Resistor Combinations",
    planningMode: "weekly",
    language: "English",
    periodLengthMinutes: 40,
    availablePeriods: 3,
    availableTeachingDays: 3,
    classContext: "Mixed-ability Class 10 section (fictional demo context).",
    summary: "Three-period sample instructional sequence covering electric potential, Ohm's law, and series/parallel resistors.",
    lessons: [
      {
        id: createId("les"),
        sequence: 1,
        dayLabel: "Period 1",
        title: "Electric Current, Potential Difference & Ohm's Law",
        durationMinutes: 40,
        objectives: [
          "Define electric current (I) and potential difference (V) with SI units.",
          "State Ohm's law and interpret a linear V–I graph.",
        ],
        expectedOutcomes: [
          "Students correctly relate V, I, and R using V = IR in simple examples.",
        ],
        priorKnowledge: ["Basic idea of closed circuits, cells, and conductors."],
        keyConcepts: ["Current (I = Q/t)", "Potential difference (V = W/Q)", "Ohm's law", "Resistance"],
        teachingSteps: [
          "Compare water flow in a pipe with charge flow driven by potential difference.",
          "Sketch a simple ammeter-voltmeter circuit and demonstrate sample V–I readings.",
          "Guide students to plot V against I and derive slope = resistance (R).",
        ],
        activities: [
          { id: createId("act"), phase: "Hook", description: "Ask why two bulbs glow differently with 1 vs. 2 cells.", minutes: 5 },
          { id: createId("act"), phase: "Concept & Demo", description: "Explain V, I, R and walk through sample V–I table.", minutes: 18 },
          { id: createId("act"), phase: "Pair Practice", description: "Students solve 3 quick V = IR problems in pairs.", minutes: 12 },
          { id: createId("act"), phase: "Exit Ticket", description: "1-minute written check: SI unit of resistance and graph shape.", minutes: 5 },
        ],
        resources: ["Circuit diagram chart", "Graph sheet", "Textbook"],
        classroomQuestions: ["Why is an ammeter always connected in series?", "What does a steeper V–I line indicate?"],
        checksForUnderstanding: ["Mini-whiteboard / notebook check on V = IR.", "Cold-call unit matching."],
        formativeAssessment: "3-item exit slip covering definitions, units, and one single-step numerical.",
        homework: "Plot the V–I graph for sample data provided and calculate R from its slope.",
        supportAdaptation: "Provide a formula triangle (V / I×R) and one fully worked example.",
        challengeAdaptation: "Ask why filament bulbs deviate from a straight V–I line at high voltage.",
      },
      {
        id: createId("les"),
        sequence: 2,
        dayLabel: "Period 2",
        title: "Resistors in Series and Parallel",
        durationMinutes: 40,
        objectives: [
          "Distinguish current and voltage distribution in series vs. parallel circuits.",
          "Derive and apply Rs and Rp equivalent resistance formulae.",
        ],
        expectedOutcomes: ["Students calculate equivalent resistance for 2–3 resistor networks."],
        priorKnowledge: ["Ohm's law (V = IR) from Period 1."],
        keyConcepts: ["Series combination", "Parallel combination", "Household parallel wiring"],
        teachingSteps: [
          "Compare two lamps connected end-to-end vs. side-by-side.",
          "Derive Rs = R1 + R2 + R3 and 1/Rp = 1/R1 + 1/R2 + 1/R3 step by step.",
          "Solve one series and one parallel example together on the board.",
        ],
        activities: [
          { id: createId("act"), phase: "Recap", description: "Quick review of Period 1 exit ticket mistakes.", minutes: 5 },
          { id: createId("act"), phase: "Derivation", description: "Interactive derivation of series and parallel rules.", minutes: 18 },
          { id: createId("act"), phase: "Group Problem Solving", description: "Small groups compute Rs and Rp for resistor cards.", minutes: 12 },
          { id: createId("act"), phase: "Summary", description: "Compare pros/cons for home wiring.", minutes: 5 },
        ],
        resources: ["Resistor value cards", "Circuit schematic slides"],
        classroomQuestions: ["Why is Rp always smaller than the smallest individual resistor?"],
        checksForUnderstanding: ["Thumbs check after derivation.", "Verify group calculations."],
        formativeAssessment: "Two-question notebook quiz (one series, one parallel).",
        homework: "List two reasons household appliances are wired in parallel with diagram sketches.",
        supportAdaptation: "Use equal-value resistors (e.g., two 4 Ω) first to avoid fraction errors.",
        challengeAdaptation: "Give a mixed series-parallel 3-resistor network to simplify.",
      },
      {
        id: createId("les"),
        sequence: 3,
        dayLabel: "Period 3",
        title: "Heating Effect, Electric Power & Consolidation",
        durationMinutes: 40,
        objectives: [
          "Apply Joule's law of heating (H = I²Rt) and electric power formulae.",
          "Identify practical applications including electric fuses.",
        ],
        expectedOutcomes: ["Students solve multi-step numerical problems involving units and conversions."],
        priorKnowledge: ["Current, voltage, resistance, and series/parallel combinations."],
        keyConcepts: ["Joule's law", "Electric power (P = VI)", "Commercial unit (kWh)", "Fuse"],
        teachingSteps: [
          "Relate warm phone chargers and electric irons to resistive heating.",
          "Present H = I²Rt and derive P = VI = I²R = V²/R.",
          "Run a structured numerical review clinic covering unit conversions (minutes → seconds).",
        ],
        activities: [
          { id: createId("act"), phase: "Opening Discussion", description: "Examples of useful vs. wasted electrical heating.", minutes: 5 },
          { id: createId("act"), phase: "Worked Examples", description: "Solve one Joule heating and one kWh billing problem.", minutes: 15 },
          { id: createId("act"), phase: "Timed Practice", description: "Students complete 3 mixed exam-style numericals.", minutes: 15 },
          { id: createId("act"), phase: "Reflection", description: "Self-check against key steps and flag confusions.", minutes: 5 },
        ],
        resources: ["Worksheet", "Sample electricity bill snippet (fictional)"],
        classroomQuestions: ["Why must fuse wires have a low melting point and high resistance?"],
        checksForUnderstanding: ["Spot-check unit conversion steps during timed practice."],
        formativeAssessment: "3-item scored class practice (formula + substitution + unit check).",
        homework: "Revise all Electricity formulae on a single summary card.",
        supportAdaptation: "Provide a unit conversion table (kW ↔ W, min ↔ s).",
        challengeAdaptation: "Calculate monthly electricity cost for two appliances running on different schedules.",
      },
    ],
    createdAt: now,
    updatedAt: now,
  };
}
