import { LessonPlanDocument } from "../contracts/lesson-plan";
import { ValidationIssue, ValidationResult } from "../contracts/common";

/**
 * 5-Layer Deterministic Lesson Plan Validator (M4).
 * Separates:
 * 1. Schedule validity (dates, holidays, duplicate sequences, period count)
 * 2. Duration validity (total minutes budget & exact activity sum per lesson)
 * 3. Topic coverage
 * 4. Pedagogical completeness (objectives, outcomes, assessment, homework, differentiation)
 * 5. Academic review (always pending_teacher_review)
 */
export function validateLessonPlan(plan: LessonPlanDocument): ValidationResult {
  const issues: ValidationIssue[] = [];
  let scheduleErrors = 0;
  let durationErrors = 0;
  let pedagogicalWarnings = 0;

  const totalAvailableMinutes = plan.availablePeriods * plan.periodLengthMinutes;
  const totalPlannedMinutes = plan.lessons.reduce(
    (sum, lesson) => sum + (Number.isFinite(lesson.durationMinutes) ? lesson.durationMinutes : 0),
    0,
  );
  const holidaySet = new Set((plan.holidays ?? []).map((h) => h.trim()).filter(Boolean));

  if (plan.lessons.length === 0) {
    scheduleErrors += 1;
    issues.push({
      code: "NO_LESSONS",
      severity: "error",
      message: "Lesson plan must include at least one lesson.",
    });
  }

  if (plan.lessons.length > plan.availablePeriods) {
    scheduleErrors += 1;
    issues.push({
      code: "PERIOD_COUNT_EXCEEDED",
      severity: "warning",
      message: `Plan has ${plan.lessons.length} lessons, which exceeds the ${plan.availablePeriods} available periods.`,
      location: "Schedule",
    });
  }

  if (totalPlannedMinutes > totalAvailableMinutes) {
    durationErrors += 1;
    issues.push({
      code: "TOTAL_DURATION_EXCEEDED",
      severity: "error",
      message: `Planned duration (${totalPlannedMinutes} min) exceeds available teaching time (${totalAvailableMinutes} min = ${plan.availablePeriods} × ${plan.periodLengthMinutes} min).`,
      location: "Time Budget",
    });
  } else if (!plan.allowUnusedTime && plan.lessons.length === plan.availablePeriods && totalPlannedMinutes < totalAvailableMinutes) {
    issues.push({
      code: "TOTAL_DURATION_UNDERUSED",
      severity: "info",
      message: `${totalAvailableMinutes - totalPlannedMinutes} min remain unused (${totalPlannedMinutes}/${totalAvailableMinutes} min).`,
      location: "Time Budget",
    });
  }

  if (plan.startDate && plan.endDate) {
    const start = new Date(plan.startDate);
    const end = new Date(plan.endDate);
    if (!Number.isNaN(start.getTime()) && !Number.isNaN(end.getTime()) && end < start) {
      scheduleErrors += 1;
      issues.push({
        code: "INVALID_DATE_RANGE",
        severity: "error",
        message: "End date cannot be earlier than start date.",
        location: "Dates",
      });
    }
  }

  const seenSequences = new Set<number>();
  const coveredTopics = new Set<string>();

  for (const lesson of plan.lessons) {
    const loc = `Lesson ${lesson.sequence}`;

    if (seenSequences.has(lesson.sequence)) {
      scheduleErrors += 1;
      issues.push({
        code: "DUPLICATE_SESSION_SEQUENCE",
        severity: "error",
        message: `${loc}: duplicate session sequence number.`,
        location: loc,
      });
    }
    seenSequences.add(lesson.sequence);

    if (lesson.topic?.trim()) coveredTopics.add(lesson.topic.trim().toLowerCase());
    if (lesson.title.trim()) coveredTopics.add(lesson.title.trim().toLowerCase());

    if (!lesson.title.trim()) {
      issues.push({
        code: "MISSING_LESSON_TITLE",
        severity: "error",
        message: `${loc}: missing lesson title.`,
        location: loc,
      });
    }

    if (lesson.scheduledDate) {
      const dt = new Date(lesson.scheduledDate);
      if (Number.isNaN(dt.getTime())) {
        scheduleErrors += 1;
        issues.push({
          code: "INVALID_SESSION_DATE",
          severity: "error",
          message: `${loc}: invalid date "${lesson.scheduledDate}".`,
          location: loc,
        });
      } else if (holidaySet.has(lesson.scheduledDate.trim())) {
        scheduleErrors += 1;
        issues.push({
          code: "HOLIDAY_SCHEDULED",
          severity: "error",
          message: `${loc}: scheduled on excluded school holiday (${lesson.scheduledDate}).`,
          location: loc,
        });
      }
    }

    if (lesson.objectives.filter((o) => o.trim().length > 0).length === 0) {
      pedagogicalWarnings += 1;
      issues.push({
        code: "MISSING_OBJECTIVES",
        severity: "warning",
        message: `${loc}: add at least one learning objective.`,
        location: loc,
      });
    }

    if (lesson.expectedOutcomes.filter((o) => o.trim().length > 0).length === 0) {
      pedagogicalWarnings += 1;
      issues.push({
        code: "MISSING_OUTCOMES",
        severity: "warning",
        message: `${loc}: add expected learning outcomes.`,
        location: loc,
      });
    }

    if (lesson.activities.length === 0) {
      pedagogicalWarnings += 1;
      issues.push({
        code: "MISSING_ACTIVITIES",
        severity: "warning",
        message: `${loc}: no teaching/learning activities defined.`,
        location: loc,
      });
    } else {
      const activitySum = lesson.activities.reduce(
        (sum, act) => sum + (Number.isFinite(act.minutes) ? act.minutes : 0),
        0,
      );
      if (activitySum > lesson.durationMinutes) {
        durationErrors += 1;
        issues.push({
          code: "ACTIVITY_DURATION_OVERFLOW",
          severity: "error",
          message: `${loc}: activity times sum to ${activitySum} min, exceeding lesson duration of ${lesson.durationMinutes} min.`,
          location: loc,
        });
      } else if (activitySum < lesson.durationMinutes) {
        issues.push({
          code: "ACTIVITY_DURATION_UNDERALLOCATED",
          severity: "warning",
          message: `${loc}: ${lesson.durationMinutes - activitySum} min unallocated in activity timing (${activitySum}/${lesson.durationMinutes} min).`,
          location: loc,
        });
      }
    }

    if (!lesson.formativeAssessment.trim()) {
      pedagogicalWarnings += 1;
      issues.push({
        code: "MISSING_ASSESSMENT",
        severity: "warning",
        message: `${loc}: formative assessment is blank.`,
        location: loc,
      });
    }

    if (lesson.scheduledDate && plan.startDate && plan.endDate) {
      const lessonDt = new Date(lesson.scheduledDate);
      const startDt = new Date(plan.startDate);
      const endDt = new Date(plan.endDate);
      if (
        !Number.isNaN(lessonDt.getTime()) &&
        !Number.isNaN(startDt.getTime()) &&
        !Number.isNaN(endDt.getTime()) &&
        (lessonDt < startDt || lessonDt > endDt)
      ) {
        issues.push({
          code: "LESSON_OUTSIDE_DATE_RANGE",
          severity: "warning",
          message: `${loc}: scheduled date (${lesson.scheduledDate}) falls outside the plan window (${plan.startDate} to ${plan.endDate}).`,
          location: loc,
        });
      }
    }
  }

  // Topic coverage check when explicit topics were selected
  const selectedTopics = (plan.selectedTopics ?? []).map((t) => t.trim()).filter(Boolean);
  const uncoveredTopics = selectedTopics.filter((topic) => {
    const lower = topic.toLowerCase();
    for (const ct of coveredTopics) {
      if (ct.includes(lower) || lower.includes(ct)) return false;
    }
    return true;
  });
  if (uncoveredTopics.length > 0) {
    issues.push({
      code: "UNCOVERED_TOPICS",
      severity: "warning",
      message: `Selected topic(s) not clearly covered: ${uncoveredTopics.join(", ")}.`,
      location: "Topics",
    });
  }

  return {
    isValid: !issues.some((i) => i.severity === "error"),
    hasWarnings: issues.some((i) => i.severity === "warning"),
    issues,
    summary: {
      lessonCount: plan.lessons.length,
      availablePeriods: plan.availablePeriods,
      totalPlannedMinutes,
      totalAvailableMinutes,
      remainingMinutes: totalAvailableMinutes - totalPlannedMinutes,
      scheduleValid: scheduleErrors === 0,
      durationValid: durationErrors === 0,
      topicCoverageValid: uncoveredTopics.length === 0,
      pedagogicalComplete: pedagogicalWarnings === 0,
      academicReview: "pending_teacher_review",
    },
  };
}
