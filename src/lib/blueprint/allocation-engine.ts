import {
  ALL_COMPETENCY_CATEGORIES,
  ALL_QUESTION_TYPES,
  BlueprintSection,
  COMPETENCY_LABELS,
  CompetencyCategory,
  QUESTION_TYPE_LABELS,
  QuestionPaperDocument,
  QuestionPaperInput,
  QuestionType,
  computeBlueprintSectionMarks,
} from "../contracts/question-paper";
import { CognitiveSkill, DifficultyLevel } from "../contracts/common";
import { getQuestionTypeSuitabilityWarnings } from "../curriculum/pilot-curriculum";

function round2(n: number): number {
  return Math.round(n * 100) / 100;
}

function round1(n: number): number {
  return Math.round(n * 10) / 10;
}

export interface AllocatedQuestionSlot {
  slotId: string;
  number: number;
  sectionId: string;
  sectionLabel: string;
  marks: number;
  type: QuestionType;
  difficulty: DifficultyLevel;
  competency: CompetencyCategory;
  cognitiveSkill?: CognitiveSkill;
  chapter: string;
  choiceGroup?: string;
  isChoiceAlternative: boolean;
  /** True if counted in the canonical effective-attempt route (for OR pairs, 1 of 2; for K-of-N, K of N). */
  countsTowardEffectiveMarks: boolean;
}

export interface AllocationDimensionRow<TKey extends string = string> {
  key: TKey;
  label: string;
  requestedPct: number;
  requestedMarksExact: number;
  isIntegerTarget: boolean;
  allocatedMarks: number;
  allocatedPct: number;
  deltaMarks: number;
  deltaPct: number;
  exact: boolean;
  reason?: string;
}

export interface AllocationPlan {
  feasible: boolean;
  isExactOverall: boolean;
  isDifficultyExact: boolean;
  isCompetencyExact: boolean;
  effectiveTotalMarks: number;
  printedQuestionCount: number;
  slots: AllocatedQuestionSlot[];
  difficultyAllocation: AllocationDimensionRow<DifficultyLevel>[];
  competencyAllocation: AllocationDimensionRow<CompetencyCategory>[];
  questionTypeAllocation: AllocationDimensionRow<QuestionType>[];
  attemptRouteGuarantee: string;
  conflicts: string[];
  explanations: string[];
}

export interface AllocationSlotDeviation {
  slotId: string;
  questionNumber: number;
  field: "marks" | "difficulty" | "type" | "competency" | "chapter" | "choiceGroup" | "missing";
  expected: string;
  received: string;
}

export interface FourLayerStatus {
  structural: { passed: boolean; errorCount: number; warningCount: number };
  allocation: { passed: boolean; deviationCount: number; deviations: AllocationSlotDeviation[] };
  blueprint: { passed: boolean; summary: string };
  academicReview: { status: "pending_teacher_review"; note: string };
}

interface AllocationUnit {
  unitId: string;
  sectionIndex: number;
  section: BlueprintSection;
  weight: number; // effective marks weight (for attempt_k_of_n homogeneous group, K * marksPerQuestion!)
  slotIndices: number[];
  isHomogeneousAttemptGroup: boolean;
}

const DEFAULT_COGNITIVE_FOR_COMPETENCY: Record<CompetencyCategory, CognitiveSkill> = {
  knowledge: "remember",
  understanding: "understand",
  application: "apply",
  analysis: "analyze",
  case_based: "apply",
};

/**
 * Determine whether a category assignment is allowed on a given AllocationUnit
 * so the solver does not force unsuitable combinations (e.g. case_based competency
 * onto an incompatible MCQ when other sections exist — advisory soft preference
 * with hard block only when genuinely impossible).
 */
function isCompetencyPreferred(unit: AllocationUnit, comp: CompetencyCategory): boolean {
  if (unit.section.questionType === "case_based") return comp === "case_based";
  if (unit.section.questionType === "numerical") {
    return comp === "application" || comp === "analysis" || comp === "understanding";
  }
  if (unit.section.questionType === "diagram") {
    return comp === "understanding" || comp === "application" || comp === "knowledge";
  }
  if (unit.section.questionType === "mcq" || unit.section.questionType === "very_short") {
    return comp !== "case_based";
  }
  return comp !== "case_based";
}

/**
 * Exact bounded DFS solver for weighted subset partition:
 * assigns each unit u_i (weight w_i) to one category c_j such that
 * sum(w_i for u_i in c_j) === target[c_j] EXACTLY (0 L1 error).
 * Returns null if no exact solution exists within nodeBudget.
 */
function findExactAssignment<TKey extends string>(
  units: AllocationUnit[],
  keys: TKey[],
  targets: Record<TKey, number>,
  preferenceOrder?: (unit: AllocationUnit, key: TKey) => boolean,
  nodeBudget = 20000,
): Map<string, TKey> | null {
  // Check if all targets are representable multiples of the finest unit weight GCD (0.5m)
  for (const k of keys) {
    if (targets[k] < -0.001) return null;
  }

  // Sort units descending by weight for massive pruning factor
  const sorted = [...units].sort((a, b) => b.weight - a.weight);
  const remaining = { ...targets };
  const assignment = new Map<string, TKey>();
  let visited = 0;

  // Precompute suffix sums of weights for quick upper-bound pruning
  const suffixSum = new Array<number>(sorted.length + 1).fill(0);
  for (let i = sorted.length - 1; i >= 0; i -= 1) {
    suffixSum[i] = round2(suffixSum[i + 1] + sorted[i].weight);
  }

  function dfs(index: number): boolean {
    if (++visited > nodeBudget) return false;
    if (index === sorted.length) {
      return keys.every((k) => Math.abs(remaining[k]) < 0.001);
    }

    const unit = sorted[index];
    const minRem = Math.min(...keys.map((k) => remaining[k]));
    if (minRem < -0.001) return false;

    const totalNeeded = round2(keys.reduce((s, k) => s + remaining[k], 0));
    if (Math.abs(totalNeeded - suffixSum[index]) > 0.001) return false;

    // Order candidate keys: preferred keys first, then largest remaining need first.
    const candidates = keys
      .filter((k) => remaining[k] + 0.001 >= unit.weight)
      .sort((a, b) => {
        if (preferenceOrder) {
          const pa = preferenceOrder(unit, a) ? 1 : 0;
          const pb = preferenceOrder(unit, b) ? 1 : 0;
          if (pa !== pb) return pb - pa;
        }
        return remaining[b] - remaining[a];
      });

    // Deduplicate symmetric zero/identical remaining targets to avoid redundant branches
    const seenRem = new Set<string>();
    for (const k of candidates) {
      const prefBit = preferenceOrder ? (preferenceOrder(unit, k) ? "1" : "0") : "0";
      const sig = `${round2(remaining[k])}|${prefBit}`;
      if (seenRem.has(sig)) continue;
      seenRem.add(sig);

      remaining[k] = round2(remaining[k] - unit.weight);
      assignment.set(unit.unitId, k);
      if (dfs(index + 1)) return true;
      remaining[k] = round2(remaining[k] + unit.weight);
      assignment.delete(unit.unitId);
    }

    return false;
  }

  return dfs(0) ? assignment : null;
}

/**
 * Nearest-feasible deterministic solver:
 * 1. Largest-first greedy assignment toward residual targets.
 * 2. Local 1-unit relocations + 2-unit swaps reducing L1 error (tie-break: max single error).
 */
function findNearestAssignment<TKey extends string>(
  units: AllocationUnit[],
  keys: TKey[],
  targetsExact: Record<TKey, number>,
  preferenceOrder?: (unit: AllocationUnit, key: TKey) => boolean,
): Map<string, TKey> {
  const sorted = [...units].sort((a, b) => b.weight - a.weight);
  const actual: Record<TKey, number> = {} as Record<TKey, number>;
  for (const k of keys) actual[k] = 0;
  const assignment = new Map<string, TKey>();

  // Step 1: Greedy fill (prefer compatible slot with largest positive residual)
  for (const unit of sorted) {
    let bestKey = keys[0];
    let bestScore = -Infinity;
    for (const k of keys) {
      const residual = targetsExact[k] - actual[k];
      const prefBonus = preferenceOrder && preferenceOrder(unit, k) ? 0.25 : 0;
      const score = residual + prefBonus;
      if (score > bestScore) {
        bestScore = score;
        bestKey = k;
      }
    }
    assignment.set(unit.unitId, bestKey);
    actual[bestKey] = round2(actual[bestKey] + unit.weight);
  }

  const computeLoss = (curActual: Record<TKey, number>): [number, number] => {
    let l1 = 0;
    let maxErr = 0;
    for (const k of keys) {
      const err = Math.abs(curActual[k] - targetsExact[k]);
      l1 += err;
      if (err > maxErr) maxErr = err;
    }
    return [round2(l1), round2(maxErr)];
  };

  const isBetter = (a: [number, number], b: [number, number]): boolean =>
    a[0] < b[0] - 0.001 || (Math.abs(a[0] - b[0]) <= 0.001 && a[1] < b[1] - 0.001);

  // Step 2: Deterministic local improvement (relocate + swap)
  let improved = true;
  let guard = 0;
  while (improved && guard++ < 60) {
    improved = false;
    let curLoss = computeLoss(actual);

    // 1-unit relocation
    for (const u of sorted) {
      const from = assignment.get(u.unitId)!;
      for (const to of keys) {
        if (to === from) continue;
        actual[from] = round2(actual[from] - u.weight);
        actual[to] = round2(actual[to] + u.weight);
        const loss = computeLoss(actual);
        if (isBetter(loss, curLoss)) {
          assignment.set(u.unitId, to);
          curLoss = loss;
          improved = true;
          break;
        }
        actual[to] = round2(actual[to] - u.weight);
        actual[from] = round2(actual[from] + u.weight);
      }
    }

    // 2-unit swap (different weights)
    for (let i = 0; i < sorted.length; i += 1) {
      for (let j = i + 1; j < sorted.length; j += 1) {
        const u1 = sorted[i];
        const u2 = sorted[j];
        if (Math.abs(u1.weight - u2.weight) < 0.001) continue;
        const k1 = assignment.get(u1.unitId)!;
        const k2 = assignment.get(u2.unitId)!;
        if (k1 === k2) continue;

        actual[k1] = round2(actual[k1] - u1.weight + u2.weight);
        actual[k2] = round2(actual[k2] - u2.weight + u1.weight);
        const loss = computeLoss(actual);
        if (isBetter(loss, curLoss)) {
          assignment.set(u1.unitId, k2);
          assignment.set(u2.unitId, k1);
          curLoss = loss;
          improved = true;
        } else {
          actual[k1] = round2(actual[k1] + u1.weight - u2.weight);
          actual[k2] = round2(actual[k2] + u2.weight - u1.weight);
        }
      }
    }
  }

  return assignment;
}

function buildDimensionRows<TKey extends string>(
  keys: TKey[],
  labelMap: Record<TKey, string>,
  pctMap: Record<TKey, number>,
  units: AllocationUnit[],
  assignment: Map<string, TKey>,
  effectiveTotal: number,
  explanations: string[],
): AllocationDimensionRow<TKey>[] {
  const actualMarks: Record<TKey, number> = {} as Record<TKey, number>;
  for (const k of keys) actualMarks[k] = 0;
  for (const u of units) {
    const k = assignment.get(u.unitId);
    if (k) actualMarks[k] = round2(actualMarks[k] + u.weight);
  }

  return keys.map((k) => {
    const requestedPct = pctMap[k];
    const requestedMarksExact = round2((effectiveTotal * requestedPct) / 100);
    const isIntegerTarget = Math.abs(requestedMarksExact - Math.round(requestedMarksExact)) < 0.001;
    const allocatedMarks = round2(actualMarks[k]);
    const allocatedPct = effectiveTotal > 0 ? round1((allocatedMarks / effectiveTotal) * 100) : 0;
    const deltaMarks = round2(allocatedMarks - requestedMarksExact);
    const deltaPct = round1(allocatedPct - requestedPct);
    const exact = Math.abs(deltaMarks) < 0.001;

    let reason: string | undefined;
    if (!exact) {
      if (!isIntegerTarget) {
        reason = `Requested ${requestedPct}% equals ${requestedMarksExact} marks (non-integer target). Nearest feasible allocation is ${allocatedMarks} marks (${allocatedPct}%).`;
      } else {
        reason = `Exact target of ${requestedMarksExact} marks could not be formed from available question/choice unit weights. Nearest feasible allocation is ${allocatedMarks} marks (${allocatedPct}%).`;
      }
      explanations.push(`${labelMap[k]}: ${reason}`);
    }

    return {
      key: k,
      label: labelMap[k],
      requestedPct,
      requestedMarksExact,
      isIntegerTarget,
      allocatedMarks,
      allocatedPct,
      deltaMarks,
      deltaPct,
      exact,
      reason,
    };
  });
}

/**
 * Deterministic Blueprint Allocation Engine.
 * Converts teacher blueprint requirements into a fixed, feasible question slot plan BEFORE calling AI.
 */
export function buildDeterministicAllocationPlan(input: QuestionPaperInput): AllocationPlan {
  const conflicts: string[] = [];
  const explanations: string[] = [];

  // 1. Validate core arithmetic & conflict preconditions before allocating
  const diffSum =
    input.difficultyMix.easy + input.difficultyMix.medium + input.difficultyMix.hard;
  if (Math.round(diffSum) !== 100) {
    conflicts.push(`Difficulty percentages must total 100% (currently ${diffSum}%).`);
  }

  if (input.useCompetencyMix && input.competencyMix) {
    const compSum = ALL_COMPETENCY_CATEGORIES.reduce(
      (s, c) => s + (input.competencyMix?.[c] ?? 0),
      0,
    );
    if (Math.round(compSum) !== 100) {
      conflicts.push(`Competency percentages must total 100% (currently ${compSum}%).`);
    }
  }

  if (input.useQuestionTypeMix && input.questionTypeMix) {
    const typeSum = ALL_QUESTION_TYPES.reduce(
      (s, t) => s + (input.questionTypeMix?.[t] ?? 0),
      0,
    );
    if (Math.round(typeSum) !== 100) {
      conflicts.push(`Question-type percentages must total 100% (currently ${typeSum}%).`);
    }
  }

  if (input.chapters.length === 0) {
    conflicts.push("At least one chapter or topic must be selected.");
  }

  let effectiveTotal = 0;
  for (const sec of input.sections) {
    if (sec.choiceRule === "attempt_k_of_n") {
      if (!sec.attemptCount || sec.attemptCount < 1 || sec.attemptCount > sec.questionCount) {
        conflicts.push(
          `${sec.label}: invalid Attempt ${sec.attemptCount ?? "?"} of ${sec.questionCount} rule.`,
        );
      }
    }
    if (sec.choiceRule === "either_or" && sec.questionCount < 2) {
      conflicts.push(`${sec.label}: internal OR choice requires at least 2 questions.`);
    }
    const unsuitable = getQuestionTypeSuitabilityWarnings(input.subject, sec.questionType);
    if (unsuitable && input.subject.toLowerCase().includes("english") && sec.questionType === "numerical") {
      conflicts.push(`${sec.label}: ${unsuitable}`);
    }
    effectiveTotal += computeBlueprintSectionMarks(sec);
  }
  effectiveTotal = round2(effectiveTotal);

  if (Math.abs(effectiveTotal - input.totalMarks) > 0.001) {
    conflicts.push(
      `Section blueprint totals ${effectiveTotal} effective marks, which does not equal target maximum marks (${input.totalMarks}).`,
    );
  }

  // Check question-type mix feasibility against configured sections
  const sectionTypeMarks = new Map<QuestionType, number>();
  for (const t of ALL_QUESTION_TYPES) sectionTypeMarks.set(t, 0);
  for (const sec of input.sections) {
    sectionTypeMarks.set(
      sec.questionType,
      round2((sectionTypeMarks.get(sec.questionType) ?? 0) + computeBlueprintSectionMarks(sec)),
    );
  }

  const questionTypeAllocation: AllocationDimensionRow<QuestionType>[] = [];
  if (input.useQuestionTypeMix && input.questionTypeMix && effectiveTotal > 0) {
    for (const t of ALL_QUESTION_TYPES) {
      const requestedPct = input.questionTypeMix[t];
      const allocatedMarks = sectionTypeMarks.get(t) ?? 0;
      if (requestedPct === 0 && allocatedMarks === 0) continue;
      const requestedMarksExact = round2((effectiveTotal * requestedPct) / 100);
      const allocatedPct = round1((allocatedMarks / effectiveTotal) * 100);
      const deltaMarks = round2(allocatedMarks - requestedMarksExact);
      const exact = Math.abs(deltaMarks) < 0.001;
      if (!exact) {
        explanations.push(
          `${QUESTION_TYPE_LABELS[t]}: sections allocate ${allocatedMarks}m (${allocatedPct}%) vs requested ${requestedPct}% (${requestedMarksExact}m). Adjust section counts/marks to match.`,
        );
      }
      if (requestedPct > 0 && allocatedMarks === 0) {
        conflicts.push(
          `Question-type mix requests ${requestedPct}% ${QUESTION_TYPE_LABELS[t]}, but no section uses ${QUESTION_TYPE_LABELS[t]}.`,
        );
      }
      questionTypeAllocation.push({
        key: t,
        label: QUESTION_TYPE_LABELS[t],
        requestedPct,
        requestedMarksExact,
        isIntegerTarget: Math.abs(requestedMarksExact - Math.round(requestedMarksExact)) < 0.001,
        allocatedMarks,
        allocatedPct,
        deltaMarks,
        deltaPct: round1(allocatedPct - requestedPct),
        exact,
      });
    }
  } else if (effectiveTotal > 0) {
    for (const t of ALL_QUESTION_TYPES) {
      const allocatedMarks = sectionTypeMarks.get(t) ?? 0;
      if (allocatedMarks === 0) continue;
      const allocatedPct = round1((allocatedMarks / effectiveTotal) * 100);
      questionTypeAllocation.push({
        key: t,
        label: QUESTION_TYPE_LABELS[t],
        requestedPct: allocatedPct,
        requestedMarksExact: allocatedMarks,
        isIntegerTarget: true,
        allocatedMarks,
        allocatedPct,
        deltaMarks: 0,
        deltaPct: 0,
        exact: true,
      });
    }
  }

  // 2. Build printed slots & canonical effective AllocationUnits
  const rawSlots: AllocatedQuestionSlot[] = [];
  const units: AllocationUnit[] = [];
  let qNum = 1;

  input.sections.forEach((sec, secIdx) => {
    const startIdx = rawSlots.length;
    const indices: number[] = [];
    for (let i = 0; i < sec.questionCount; i += 1) {
      const choiceGroup =
        sec.choiceRule === "either_or"
          ? `${sec.label}-OR-${Math.floor(i / 2) + 1}`
          : undefined;
      const isChoiceAlternative =
        sec.choiceRule === "either_or" ? i % 2 === 1 : sec.choiceRule === "attempt_k_of_n" && i >= (sec.attemptCount ?? sec.questionCount);
      const countsTowardEffectiveMarks =
        sec.choiceRule === "either_or"
          ? i % 2 === 0
          : sec.choiceRule === "attempt_k_of_n"
            ? i < (sec.attemptCount ?? sec.questionCount)
            : true;

      rawSlots.push({
        slotId: `${sec.id}_q${i + 1}`,
        number: qNum++,
        sectionId: sec.id,
        sectionLabel: sec.label,
        marks: sec.marksPerQuestion,
        type: sec.questionType,
        difficulty: "medium",
        competency: sec.questionType === "case_based" ? "case_based" : "understanding",
        chapter: input.chapters[0] ?? "",
        choiceGroup,
        isChoiceAlternative,
        countsTowardEffectiveMarks,
      });
      indices.push(startIdx + i);
    }

    if (sec.choiceRule === "attempt_k_of_n") {
      // Constrain all N interchangeable questions in K-of-N to one compatible classification
      // so EVERY valid student attempt route of K questions yields identical distribution!
      const k = Math.min(sec.attemptCount ?? sec.questionCount, sec.questionCount);
      units.push({
        unitId: `u_sec_${sec.id}`,
        sectionIndex: secIdx,
        section: sec,
        weight: round2(k * sec.marksPerQuestion),
        slotIndices: indices,
        isHomogeneousAttemptGroup: true,
      });
    } else if (sec.choiceRule === "either_or") {
      for (let i = 0; i < indices.length; i += 2) {
        const pairIndices = indices.slice(i, i + 2);
        units.push({
          unitId: `u_or_${sec.id}_${i / 2 + 1}`,
          sectionIndex: secIdx,
          section: sec,
          weight: sec.marksPerQuestion,
          slotIndices: pairIndices,
          isHomogeneousAttemptGroup: false,
        });
      }
    } else {
      indices.forEach((slotIdx, localIdx) => {
        units.push({
          unitId: `u_${sec.id}_${localIdx + 1}`,
          sectionIndex: secIdx,
          section: sec,
          weight: sec.marksPerQuestion,
          slotIndices: [slotIdx],
          isHomogeneousAttemptGroup: false,
        });
      });
    }
  });

  // 3. Allocate Difficulty deterministically across effective units
  const diffKeys: DifficultyLevel[] = ["easy", "medium", "hard"];
  const diffTargets: Record<DifficultyLevel, number> = {
    easy: round2((effectiveTotal * input.difficultyMix.easy) / 100),
    medium: round2((effectiveTotal * input.difficultyMix.medium) / 100),
    hard: round2((effectiveTotal * input.difficultyMix.hard) / 100),
  };
  const allDiffInt = diffKeys.every(
    (k) => Math.abs(diffTargets[k] - Math.round(diffTargets[k])) < 0.001,
  );
  const exactDiff = allDiffInt && conflicts.length === 0
    ? findExactAssignment(units, diffKeys, diffTargets)
    : null;
  const diffAssignment =
    exactDiff ?? findNearestAssignment(units, diffKeys, diffTargets);

  const difficultyAllocation = buildDimensionRows(
    diffKeys,
    { easy: "Easy", medium: "Medium", hard: "Hard" },
    input.difficultyMix,
    units,
    diffAssignment,
    effectiveTotal,
    explanations,
  );

  // 4. Allocate Competency deterministically across effective units
  const compMix: Record<CompetencyCategory, number> =
    input.useCompetencyMix && input.competencyMix
      ? input.competencyMix
      : { knowledge: 20, understanding: 35, application: 25, analysis: 15, case_based: 5 };

  let compAssignment: Map<string, CompetencyCategory>;
  if (input.useCompetencyMix && input.competencyMix) {
    const exactComp = ALL_COMPETENCY_CATEGORIES.every(
      (c) => Math.abs(round2((effectiveTotal * compMix[c]) / 100) - Math.round((effectiveTotal * compMix[c]) / 100)) < 0.001,
    ) && conflicts.length === 0
      ? findExactAssignment(
          units,
          ALL_COMPETENCY_CATEGORIES,
          ALL_COMPETENCY_CATEGORIES.reduce((acc, c) => {
            acc[c] = round2((effectiveTotal * compMix[c]) / 100);
            return acc;
          }, {} as Record<CompetencyCategory, number>),
          isCompetencyPreferred,
        )
      : null;

    compAssignment =
      exactComp ??
      findNearestAssignment(
        units,
        ALL_COMPETENCY_CATEGORIES,
        ALL_COMPETENCY_CATEGORIES.reduce((acc, c) => {
          acc[c] = round2((effectiveTotal * compMix[c]) / 100);
          return acc;
        }, {} as Record<CompetencyCategory, number>),
        isCompetencyPreferred,
      );
  } else {
    compAssignment = new Map<string, CompetencyCategory>();
    units.forEach((u, idx) => {
      if (u.section.questionType === "case_based") {
        compAssignment.set(u.unitId, "case_based");
      } else if (u.section.questionType === "numerical") {
        compAssignment.set(u.unitId, "application");
      } else {
        const fallbackOrder: CompetencyCategory[] = [
          "understanding",
          "knowledge",
          "application",
          "analysis",
        ];
        compAssignment.set(u.unitId, fallbackOrder[idx % fallbackOrder.length]);
      }
    });
  }

  const competencyAllocation = input.useCompetencyMix && input.competencyMix
    ? buildDimensionRows(
        ALL_COMPETENCY_CATEGORIES,
        COMPETENCY_LABELS,
        compMix,
        units,
        compAssignment,
        effectiveTotal,
        explanations,
      )
    : [];

  // 5. Apply unit allocations & round-robin chapters onto EVERY printed slot
  const chapters = input.chapters.length > 0 ? input.chapters : ["General"];
  let chapterCursor = 0;
  for (const unit of units) {
    const diff = diffAssignment.get(unit.unitId) ?? "medium";
    const comp = compAssignment.get(unit.unitId) ?? "understanding";
    const cog = DEFAULT_COGNITIVE_FOR_COMPETENCY[comp];

    for (const slotIdx of unit.slotIndices) {
      const slot = rawSlots[slotIdx];
      slot.difficulty = diff;
      slot.competency = comp;
      slot.cognitiveSkill = cog;
      // Assign chapters round-robin across effective slots; OR alternatives share same chapter or cycle cleanly.
      if (!slot.isChoiceAlternative) {
        slot.chapter = chapters[chapterCursor % chapters.length];
        chapterCursor += 1;
      } else {
        // Pair alternative stays inside the selected chapters (prefer same chapter for equitable difficulty)
        const prevIdx = Math.max(0, slotIdx - 1);
        slot.chapter = rawSlots[prevIdx].chapter;
      }
    }
  }

  const isDifficultyExact = difficultyAllocation.every((d) => d.exact);
  const isCompetencyExact =
    !input.useCompetencyMix || competencyAllocation.every((c) => c.exact);
  const isTypeExact =
    !input.useQuestionTypeMix || questionTypeAllocation.every((t) => t.exact);

  const hasAttemptKOfN = input.sections.some((s) => s.choiceRule === "attempt_k_of_n");
  const hasEitherOr = input.sections.some((s) => s.choiceRule === "either_or");
  const attemptRouteGuarantee = hasEitherOr || hasAttemptKOfN
    ? [
        hasEitherOr
          ? "Every internal OR pair mirrors identical marks, difficulty, competency, and chapter — so either chosen alternative produces the exact same distribution."
          : "",
        hasAttemptKOfN
          ? "Every Attempt-K-of-N section assigns one homogeneous (difficulty, competency) classification to all N questions — so every permitted subset of K questions produces the exact same distribution."
          : "",
      ]
        .filter(Boolean)
        .join(" ")
    : "All questions are mandatory (single unique attempt route).";

  return {
    feasible: conflicts.length === 0,
    isExactOverall: isDifficultyExact && isCompetencyExact && isTypeExact && conflicts.length === 0,
    isDifficultyExact,
    isCompetencyExact,
    effectiveTotalMarks: effectiveTotal,
    printedQuestionCount: rawSlots.length,
    slots: rawSlots,
    difficultyAllocation,
    competencyAllocation,
    questionTypeAllocation,
    attemptRouteGuarantee,
    conflicts,
    explanations,
  };
}

/**
 * Compare a generated QuestionPaperDocument against its predetermined AllocationPlan
 * and detect ANY classification drift (marks, difficulty, type, competency, chapter, choiceGroup, missing).
 */
export function comparePaperToAllocationPlan(
  paper: QuestionPaperDocument,
  plan: AllocationPlan,
): AllocationSlotDeviation[] {
  const deviations: AllocationSlotDeviation[] = [];
  const generatedByNumber = new Map(
    paper.sections.flatMap((s) => s.questions).map((q) => [q.number, q]),
  );

  for (const slot of plan.slots) {
    const q = generatedByNumber.get(slot.number);
    if (!q) {
      deviations.push({
        slotId: slot.slotId,
        questionNumber: slot.number,
        field: "missing",
        expected: `Q${slot.number} (${slot.marks}m, ${slot.difficulty}, ${slot.type})`,
        received: "missing",
      });
      continue;
    }

    if (Math.abs(q.marks - slot.marks) > 0.001) {
      deviations.push({
        slotId: slot.slotId,
        questionNumber: slot.number,
        field: "marks",
        expected: String(slot.marks),
        received: String(q.marks),
      });
    }
    if (q.difficulty !== slot.difficulty) {
      deviations.push({
        slotId: slot.slotId,
        questionNumber: slot.number,
        field: "difficulty",
        expected: slot.difficulty,
        received: q.difficulty,
      });
    }
    if (q.type !== slot.type) {
      deviations.push({
        slotId: slot.slotId,
        questionNumber: slot.number,
        field: "type",
        expected: slot.type,
        received: q.type,
      });
    }
    if (q.competency && q.competency !== slot.competency) {
      deviations.push({
        slotId: slot.slotId,
        questionNumber: slot.number,
        field: "competency",
        expected: slot.competency,
        received: q.competency,
      });
    }
    if (q.chapter.trim().toLowerCase() !== slot.chapter.trim().toLowerCase()) {
      deviations.push({
        slotId: slot.slotId,
        questionNumber: slot.number,
        field: "chapter",
        expected: slot.chapter,
        received: q.chapter,
      });
    }
    if ((slot.choiceGroup ?? "") !== (q.choiceGroup ?? "")) {
      deviations.push({
        slotId: slot.slotId,
        questionNumber: slot.number,
        field: "choiceGroup",
        expected: slot.choiceGroup ?? "(none)",
        received: q.choiceGroup ?? "(none)",
      });
    }
  }

  return deviations;
}
