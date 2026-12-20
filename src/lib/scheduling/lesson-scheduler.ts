import { LessonPlanInput, SessionKind } from "../contracts/lesson-plan";

const WEEKDAY_NAMES = [
  "Sunday",
  "Monday",
  "Tuesday",
  "Wednesday",
  "Thursday",
  "Friday",
  "Saturday",
];

export interface ScheduledLessonSlot {
  sequence: number;
  dayLabel: string;
  scheduledDate?: string;
  weekdayName?: string;
  durationMinutes: number;
  sessionKind: SessionKind;
  topic: string;
}

export interface DeterministicSchedulePlan {
  feasible: boolean;
  totalAvailablePeriods: number;
  totalScheduledPeriods: number;
  totalAvailableMinutes: number;
  totalScheduledMinutes: number;
  availableTeachingDays: number;
  estimatedCompletionPct: number;
  pendingTopics: string[];
  sessions: ScheduledLessonSlot[];
  conflicts: string[];
  warnings: string[];
}

function toIsoDate(d: Date): string {
  const y = d.getFullYear();
  const m = String(d.getMonth() + 1).padStart(2, "0");
  const day = String(d.getDate()).padStart(2, "0");
  return `${y}-${m}-${day}`;
}

function parseIsoDate(iso: string): Date | null {
  const match = iso.match(/^(\d{4})-(\d{2})-(\d{2})$/);
  if (!match) return null;
  const y = Number(match[1]);
  const m = Number(match[2]) - 1;
  const day = Number(match[3]);
  const dt = new Date(y, m, day);
  if (dt.getFullYear() !== y || dt.getMonth() !== m || dt.getDate() !== day) {
    return null;
  }
  return dt;
}

function normalizeDateSet(dates: string[] | undefined): Set<string> {
  return new Set((dates ?? []).map((d) => d.trim()).filter(Boolean));
}

function buildTopicQueue(input: LessonPlanInput, instructionCount: number): {
  assignedTopics: string[];
  pendingTopics: string[];
} {
  // Explicit unequal topic durations take priority when provided.
  if (input.topicDurations && input.topicDurations.length > 0) {
    const expanded: string[] = [];
    for (const td of input.topicDurations) {
      for (let i = 0; i < td.periods; i += 1) {
        expanded.push(td.topic);
      }
    }
    const assignedTopics = expanded.slice(0, instructionCount);
    const pendingSet = new Set(expanded.slice(instructionCount));
    while (assignedTopics.length < instructionCount) {
      assignedTopics.push(
        input.topicDurations[assignedTopics.length % input.topicDurations.length]?.topic ??
          input.chapterOrTopic,
      );
    }
    return { assignedTopics, pendingTopics: [...pendingSet] };
  }

  const topics =
    input.selectedTopics && input.selectedTopics.length > 0
      ? input.selectedTopics.map((t) => t.trim()).filter(Boolean)
      : [input.chapterOrTopic];

  if (topics.length > instructionCount) {
    return {
      assignedTopics: topics.slice(0, instructionCount),
      pendingTopics: topics.slice(instructionCount),
    };
  }

  // Spread topics evenly across instruction slots so major/selected topics all receive coverage.
  const assignedTopics: string[] = [];
  for (let i = 0; i < instructionCount; i += 1) {
    const topicIdx = Math.min(
      topics.length - 1,
      Math.floor((i * topics.length) / Math.max(instructionCount, 1)),
    );
    assignedTopics.push(topics[topicIdx]);
  }
  return { assignedTopics, pendingTopics: [] };
}

function countMonthlyCandidateDates(
  year: number,
  month: number,
  weekdays: number[],
  holidays: Set<string>,
  examDates: Set<string>,
): { instructionDates: string[]; examInMonth: string[] } {
  const daysInMonth = new Date(year, month, 0).getDate(); // accurate incl. leap years!
  const weekdaySet = new Set(weekdays);
  const instructionDates: string[] = [];
  const examInMonth: string[] = [];

  for (let day = 1; day <= daysInMonth; day += 1) {
    const dt = new Date(year, month - 1, day);
    const iso = toIsoDate(dt);
    if (holidays.has(iso)) continue;
    if (examDates.has(iso)) {
      examInMonth.push(iso);
      continue;
    }
    if (!weekdaySet.has(dt.getDay())) continue;
    instructionDates.push(iso);
  }
  return { instructionDates, examInMonth };
}

/**
 * Deterministic Lesson Scheduling Engine (M4).
 * Calculates real calendar dates, period counts, holidays, exam dates, topic distribution,
 * revision slots, and exact teaching minutes BEFORE calling Gemini.
 * Never invents arbitrary calendar dates when no startDate / month+year is supplied.
 */
export function buildDeterministicLessonSchedule(
  input: LessonPlanInput,
): DeterministicSchedulePlan {
  const conflicts: string[] = [];
  const warnings: string[] = [];
  const periodLen = input.periodLengthMinutes;
  const weekdays =
    input.availableWeekdays && input.availableWeekdays.length > 0
      ? [...input.availableWeekdays].sort((a, b) => a - b)
      : [1, 2, 3, 4, 5]; // Default Mon–Fri
  const holidays = normalizeDateSet(input.holidays);
  const examDates = normalizeDateSet(input.examDates);
  const revisionCount = input.revisionPeriods ?? 0;
  const practicalCount = input.practicalPeriods ?? 0;

  if (input.startDate && input.endDate) {
    const s = parseIsoDate(input.startDate);
    const e = parseIsoDate(input.endDate);
    if (!s || !e) {
      conflicts.push("Start or end date is invalid (use YYYY-MM-DD format).");
    } else if (e < s) {
      conflicts.push("End date cannot be earlier than start date.");
    }
  }

  let rawSlots: Array<{ dayLabel: string; scheduledDate?: string; weekdayName?: string; sessionKind: SessionKind }> = [];
  let teachingDaysCount = input.availableTeachingDays;

  if (input.planningMode === "daily") {
    const dateObj = input.startDate ? parseIsoDate(input.startDate) : null;
    if (input.startDate && !dateObj) {
      conflicts.push("Invalid start date for daily plan.");
    }
    if (input.startDate && holidays.has(input.startDate)) {
      conflicts.push(`Selected date (${input.startDate}) is marked as a school holiday.`);
    }
    rawSlots = [
      {
        dayLabel: dateObj ? WEEKDAY_NAMES[dateObj.getDay()] : "Period 1",
        scheduledDate: dateObj ? toIsoDate(dateObj) : undefined,
        weekdayName: dateObj ? WEEKDAY_NAMES[dateObj.getDay()] : undefined,
        sessionKind: examDates.has(input.startDate ?? "") ? "assessment" : "instruction",
      },
    ];
    teachingDaysCount = 1;
  } else if (input.planningMode === "weekly") {
    if (input.startDate) {
      const start = parseIsoDate(input.startDate);
      if (!start) {
        conflicts.push("Invalid start date for weekly plan.");
      } else {
        const cursor = new Date(start);
        const weekEnd = new Date(start);
        weekEnd.setDate(weekEnd.getDate() + 6);
        const usedDays = new Set<string>();
        while (cursor <= weekEnd && rawSlots.length < input.availablePeriods) {
          const iso = toIsoDate(cursor);
          const wd = cursor.getDay();
          if (weekdays.includes(wd) && !holidays.has(iso)) {
            if (examDates.has(iso)) {
              rawSlots.push({
                dayLabel: `${WEEKDAY_NAMES[wd]} (Exam)`,
                scheduledDate: iso,
                weekdayName: WEEKDAY_NAMES[wd],
                sessionKind: "assessment",
              });
              usedDays.add(iso);
            } else {
              const pCount = input.periodsPerDay?.[String(wd)] ?? 1;
              for (let p = 0; p < pCount && rawSlots.length < input.availablePeriods; p += 1) {
                rawSlots.push({
                  dayLabel:
                    pCount > 1 ? `${WEEKDAY_NAMES[wd]} · P${p + 1}` : WEEKDAY_NAMES[wd],
                  scheduledDate: iso,
                  weekdayName: WEEKDAY_NAMES[wd],
                  sessionKind: "instruction",
                });
                usedDays.add(iso);
              }
            }
          }
          cursor.setDate(cursor.getDate() + 1);
        }
        teachingDaysCount = usedDays.size;
        if (rawSlots.length < input.availablePeriods) {
          warnings.push(
            `Only ${rawSlots.length} of ${input.availablePeriods} requested periods fit inside this 7-day window after excluding weekends/holidays.`,
          );
        }
      }
    } else {
      // No startDate provided: generate clean weekday labels WITHOUT inventing dates!
      const usedDays = new Set<string>();
      for (const wd of weekdays) {
        const pCount = input.periodsPerDay?.[String(wd)] ?? 1;
        for (let p = 0; p < pCount && rawSlots.length < input.availablePeriods; p += 1) {
          rawSlots.push({
            dayLabel: pCount > 1 ? `${WEEKDAY_NAMES[wd]} · P${p + 1}` : WEEKDAY_NAMES[wd],
            weekdayName: WEEKDAY_NAMES[wd],
            sessionKind: "instruction",
          });
          usedDays.add(WEEKDAY_NAMES[wd]);
        }
      }
      // If teacher asked for more periods than 1 week of weekday slots, cycle sequentially
      let extraIdx = 1;
      while (rawSlots.length < input.availablePeriods) {
        rawSlots.push({
          dayLabel: `Session ${rawSlots.length + 1}`,
          sessionKind: "instruction",
        });
        extraIdx += 1;
        if (extraIdx > 60) break;
      }
      teachingDaysCount = usedDays.size || 1;
    }
  } else if (input.planningMode === "monthly") {
    if (input.month && input.year) {
      const { instructionDates, examInMonth } = countMonthlyCandidateDates(
        input.year,
        input.month,
        weekdays,
        holidays,
        examDates,
      );
      teachingDaysCount = instructionDates.length;

      // Determine total period slots available in this month
      const avgPeriodsPerDay =
        input.periodsPerWeek && weekdays.length > 0
          ? input.periodsPerWeek / weekdays.length
          : 1;
      const availableMonthlySlots: Array<{ dayLabel: string; scheduledDate: string; weekdayName: string; sessionKind: SessionKind }> = [];

      // Collect teaching & exam entries in chronological order
      const allDates = [...instructionDates, ...examInMonth].sort();
      let fractionalCarry = 0;
      for (const iso of allDates) {
        const dt = parseIsoDate(iso)!;
        const wd = dt.getDay();
        if (examDates.has(iso)) {
          availableMonthlySlots.push({
            dayLabel: `${WEEKDAY_NAMES[wd]} (Exam)`,
            scheduledDate: iso,
            weekdayName: WEEKDAY_NAMES[wd],
            sessionKind: "assessment",
          });
          continue;
        }
        const explicitCount = input.periodsPerDay?.[String(wd)];
        let countForDay = 1;
        if (typeof explicitCount === "number") {
          countForDay = explicitCount;
        } else {
          fractionalCarry += avgPeriodsPerDay;
          countForDay = Math.floor(fractionalCarry + 0.0001);
          fractionalCarry -= countForDay;
        }
        for (let p = 0; p < countForDay; p += 1) {
          availableMonthlySlots.push({
            dayLabel: countForDay > 1 ? `${WEEKDAY_NAMES[wd]} · P${p + 1}` : WEEKDAY_NAMES[wd],
            scheduledDate: iso,
            weekdayName: WEEKDAY_NAMES[wd],
            sessionKind: "instruction",
          });
        }
      }

      if (availableMonthlySlots.length === 0) {
        conflicts.push(
          `No teaching days remain in ${input.year}-${String(input.month).padStart(2, "0")} after excluding weekends and holidays.`,
        );
      }

      const desiredCount = Math.min(input.availablePeriods, availableMonthlySlots.length);
      if (input.availablePeriods > availableMonthlySlots.length) {
        warnings.push(
          `Requested ${input.availablePeriods} periods, but only ${availableMonthlySlots.length} fit inside the selected month's calendar constraints.`,
        );
      }
      rawSlots = availableMonthlySlots.slice(0, desiredCount);
    } else {
      // No month/year supplied — never invent calendar dates!
      teachingDaysCount = input.availableTeachingDays;
      for (let i = 0; i < input.availablePeriods; i += 1) {
        rawSlots.push({
          dayLabel: `Week ${Math.floor(i / Math.max(input.periodsPerWeek ?? 5, 1)) + 1} · P${(i % Math.max(input.periodsPerWeek ?? 5, 1)) + 1}`,
          sessionKind: "instruction",
        });
      }
      warnings.push("No month/year selected — generated undated period sequence instead of inventing calendar dates.");
    }
  } else {
    // Chapter-wise planning: divide into exact requested periods; attach dates only if startDate given
    const start = input.startDate ? parseIsoDate(input.startDate) : null;
    if (input.startDate && !start) {
      conflicts.push("Invalid start date for chapter-wise plan.");
    }
    const cursor = start ? new Date(start) : null;
    for (let i = 0; i < input.availablePeriods; i += 1) {
      let iso: string | undefined;
      let wdName: string | undefined;
      if (cursor) {
        let guard = 0;
        while ((!weekdays.includes(cursor.getDay()) || holidays.has(toIsoDate(cursor))) && guard++ < 120) {
          cursor.setDate(cursor.getDate() + 1);
        }
        iso = toIsoDate(cursor);
        wdName = WEEKDAY_NAMES[cursor.getDay()];
        cursor.setDate(cursor.getDate() + 1);
      }
      rawSlots.push({
        dayLabel: `Period ${i + 1}`,
        scheduledDate: iso,
        weekdayName: wdName,
        sessionKind: iso && examDates.has(iso) ? "assessment" : "instruction",
      });
    }
  }

  // Assign practical & revision kinds deterministically from the end of instruction slots
  const instructionIndices = rawSlots
    .map((s, idx) => (s.sessionKind === "instruction" ? idx : -1))
    .filter((i) => i !== -1);

  if (revisionCount + practicalCount > instructionIndices.length && instructionIndices.length > 0) {
    warnings.push(
      `Revision (${revisionCount}) + practical (${practicalCount}) periods exceed available instruction slots (${instructionIndices.length}). Adjusted proportionally.`,
    );
  }

  let remRev = Math.min(revisionCount, instructionIndices.length);
  for (let i = instructionIndices.length - 1; i >= 0 && remRev > 0; i -= 1) {
    rawSlots[instructionIndices[i]].sessionKind = "revision";
    remRev -= 1;
  }
  const remainingInst = rawSlots
    .map((s, idx) => (s.sessionKind === "instruction" ? idx : -1))
    .filter((i) => i !== -1);
  let remPrac = Math.min(practicalCount, remainingInst.length);
  for (let i = remainingInst.length - 1; i >= 0 && remPrac > 0; i -= 1) {
    rawSlots[remainingInst[i]].sessionKind = "practical";
    remPrac -= 1;
  }

  const finalInstructionIndices = rawSlots
    .map((s, idx) => (s.sessionKind === "instruction" || s.sessionKind === "practical" ? idx : -1))
    .filter((i) => i !== -1);
  const { assignedTopics, pendingTopics } = buildTopicQueue(
    input,
    finalInstructionIndices.length,
  );

  let topicCursor = 0;
  const sessions: ScheduledLessonSlot[] = rawSlots.map((slot, idx) => {
    const topic =
      slot.sessionKind === "revision"
        ? `Revision: ${input.chapterOrTopic}`
        : slot.sessionKind === "assessment"
          ? `Assessment: ${input.chapterOrTopic}`
          : assignedTopics[topicCursor++] ?? input.chapterOrTopic;
    return {
      sequence: idx + 1,
      dayLabel: slot.dayLabel,
      scheduledDate: slot.scheduledDate,
      weekdayName: slot.weekdayName,
      durationMinutes: periodLen,
      sessionKind: slot.sessionKind,
      topic,
    };
  });

  if (pendingTopics.length > 0) {
    warnings.push(
      `Schedule cannot cover all requested topics in ${finalInstructionIndices.length} teaching periods. Pending: ${pendingTopics.join(", ")}.`,
    );
  }

  const totalTopicsCount =
    input.topicDurations && input.topicDurations.length > 0
      ? new Set(input.topicDurations.map((t) => t.topic)).size
      : Math.max(input.selectedTopics?.length ?? 1, 1);
  const coveredTopicsCount = Math.max(0, totalTopicsCount - pendingTopics.length);
  const estimatedCompletionPct =
    totalTopicsCount > 0 ? Math.round((coveredTopicsCount / totalTopicsCount) * 100) : 100;

  const totalScheduledMinutes = sessions.reduce((sum, s) => sum + s.durationMinutes, 0);
  const totalAvailableMinutes = input.availablePeriods * periodLen;

  return {
    feasible: conflicts.length === 0 && sessions.length > 0,
    totalAvailablePeriods: input.availablePeriods,
    totalScheduledPeriods: sessions.length,
    totalAvailableMinutes,
    totalScheduledMinutes,
    availableTeachingDays: teachingDaysCount,
    estimatedCompletionPct,
    pendingTopics,
    sessions,
    conflicts,
    warnings,
  };
}
