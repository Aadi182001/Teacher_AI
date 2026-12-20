"use client";

import React from "react";
import { PlanningMode, TopicDuration } from "@/lib/contracts/lesson-plan";
import { AdvancedScheduleSettings } from "./AdvancedScheduleSettings";

const WEEKDAY_OPTIONS: Array<{ value: number; short: string }> = [
  { value: 1, short: "Mon" },
  { value: 2, short: "Tue" },
  { value: 3, short: "Wed" },
  { value: 4, short: "Thu" },
  { value: 5, short: "Fri" },
  { value: 6, short: "Sat" },
  { value: 0, short: "Sun" },
];

const MONTH_OPTIONS = [
  { value: 1, label: "January" },
  { value: 2, label: "February" },
  { value: 3, label: "March" },
  { value: 4, label: "April" },
  { value: 5, label: "May" },
  { value: 6, label: "June" },
  { value: 7, label: "July" },
  { value: 8, label: "August" },
  { value: 9, label: "September" },
  { value: 10, label: "October" },
  { value: 11, label: "November" },
  { value: 12, label: "December" },
];

interface ScheduleConfigurationStepProps {
  planningMode: PlanningMode;
  chapterOrTopic: string;
  parsedTopics: string[];
  useTopicDurations: boolean;
  setUseTopicDurations: (v: boolean) => void;
  topicDurations: TopicDuration[];
  setTopicDurations: (next: TopicDuration[]) => void;
  onSyncTopicDurations: () => void;
  periodLengthMinutes: number;
  setPeriodLengthMinutes: (n: number) => void;
  availablePeriods: number;
  setAvailablePeriods: (n: number) => void;
  availableTeachingDays: number;
  setAvailableTeachingDays: (n: number) => void;
  startDate: string;
  setStartDate: (v: string) => void;
  endDate: string;
  setEndDate: (v: string) => void;
  month: number;
  setMonth: (n: number) => void;
  year: number;
  setYear: (n: number) => void;
  useMonthCalendar: boolean;
  setUseMonthCalendar: (v: boolean) => void;
  periodsPerWeek: number;
  setPeriodsPerWeek: (n: number) => void;
  availableWeekdays: number[];
  onToggleWeekday: (wd: number) => void;
  periodsPerDay: Record<string, number>;
  setPeriodsPerDay: React.Dispatch<React.SetStateAction<Record<string, number>>>;
  revisionPeriods: number;
  setRevisionPeriods: (n: number) => void;
  practicalPeriods: number;
  setPracticalPeriods: (n: number) => void;
  holidaysRaw: string;
  setHolidaysRaw: (v: string) => void;
  examDatesRaw: string;
  setExamDatesRaw: (v: string) => void;
  allowUnusedTime: boolean;
  setAllowUnusedTime: (v: boolean) => void;
  holidaysCount: number;
  examDatesCount: number;
  conflicts: string[];
  onPrevious: () => void;
  onNext: () => void;
}

export function ScheduleConfigurationStep({
  planningMode,
  chapterOrTopic,
  parsedTopics,
  useTopicDurations,
  setUseTopicDurations,
  topicDurations,
  setTopicDurations,
  onSyncTopicDurations,
  periodLengthMinutes,
  setPeriodLengthMinutes,
  availablePeriods,
  setAvailablePeriods,
  availableTeachingDays,
  setAvailableTeachingDays,
  startDate,
  setStartDate,
  endDate,
  setEndDate,
  month,
  setMonth,
  year,
  setYear,
  useMonthCalendar,
  setUseMonthCalendar,
  periodsPerWeek,
  setPeriodsPerWeek,
  availableWeekdays,
  onToggleWeekday,
  periodsPerDay,
  setPeriodsPerDay,
  revisionPeriods,
  setRevisionPeriods,
  practicalPeriods,
  setPracticalPeriods,
  holidaysRaw,
  setHolidaysRaw,
  examDatesRaw,
  setExamDatesRaw,
  allowUnusedTime,
  setAllowUnusedTime,
  holidaysCount,
  examDatesCount,
  conflicts,
  onPrevious,
  onNext,
}: ScheduleConfigurationStepProps) {
  const effectivePeriods = planningMode === "daily" ? 1 : availablePeriods;
  const totalMinutes = effectivePeriods * periodLengthMinutes;

  const hasUnequalPeriods =
    planningMode === "weekly" &&
    availableWeekdays.some((wd) => (periodsPerDay[String(wd)] ?? 1) !== 1);
  const advancedActiveCount =
    (revisionPeriods > 0 ? 1 : 0) +
    (practicalPeriods > 0 ? 1 : 0) +
    (holidaysCount > 0 ? 1 : 0) +
    (examDatesCount > 0 ? 1 : 0) +
    (allowUnusedTime ? 1 : 0) +
    (hasUnequalPeriods ? 1 : 0);

  return (
    <div className="tai-card p-3 p-sm-4 d-flex flex-column gap-4">
      <div className="d-flex flex-wrap justify-content-between align-items-center gap-2">
        <h2 className="h6 fw-bold text-tai-primary mb-0">
          Schedule &amp; Availability
        </h2>
        <span className="badge bg-light border text-dark">
          Total: <strong>{totalMinutes} min</strong> ({effectivePeriods} ×{" "}
          {periodLengthMinutes} min)
        </span>
      </div>

      {/* Mode-aware fields */}
      {planningMode === "daily" && (
        <div className="row g-3">
          <div className="col-12 col-sm-6 col-md-4">
            <label className="form-label small fw-semibold" htmlFor="lp-len">
              Period Duration (minutes)
            </label>
            <input
              id="lp-len"
              type="number"
              min={20}
              max={180}
              className="form-control"
              value={periodLengthMinutes}
              onChange={(e) =>
                setPeriodLengthMinutes(Math.max(20, Number(e.target.value) || 40))
              }
            />
            <div className="d-flex gap-1 mt-2">
              {[30, 40, 60].map((preset) => (
                <button
                  key={preset}
                  type="button"
                  className={`btn btn-sm py-0 ${
                    periodLengthMinutes === preset ? "btn-dark" : "btn-outline-secondary"
                  }`}
                  onClick={() => setPeriodLengthMinutes(preset)}
                >
                  {preset}m
                </button>
              ))}
            </div>
          </div>
          <div className="col-12 col-sm-6 col-md-4">
            <label className="form-label small fw-semibold" htmlFor="lp-daily-date">
              Lesson Date <span className="text-muted fw-normal">(optional)</span>
            </label>
            <input
              id="lp-daily-date"
              type="date"
              className="form-control"
              value={startDate}
              onChange={(e) => setStartDate(e.target.value)}
            />
          </div>
        </div>
      )}

      {planningMode === "weekly" && (
        <div className="row g-3">
          <div className="col-6 col-md-4">
            <label className="form-label small fw-semibold" htmlFor="lp-len">
              Period Duration (min)
            </label>
            <input
              id="lp-len"
              type="number"
              min={20}
              max={180}
              className="form-control"
              value={periodLengthMinutes}
              onChange={(e) =>
                setPeriodLengthMinutes(Math.max(20, Number(e.target.value) || 40))
              }
            />
          </div>
          <div className="col-6 col-md-4">
            <label className="form-label small fw-semibold" htmlFor="lp-periods">
              Available Periods
            </label>
            <input
              id="lp-periods"
              type="number"
              min={1}
              max={60}
              className="form-control"
              value={availablePeriods}
              onChange={(e) =>
                setAvailablePeriods(Math.max(1, Number(e.target.value) || 1))
              }
            />
          </div>
          <div className="col-12 col-md-4">
            <label className="form-label small fw-semibold" htmlFor="lp-days">
              Teaching Days
            </label>
            <input
              id="lp-days"
              type="number"
              min={1}
              max={60}
              className="form-control"
              value={availableTeachingDays}
              onChange={(e) =>
                setAvailableTeachingDays(Math.max(1, Number(e.target.value) || 1))
              }
            />
          </div>
          <div className="col-6 col-md-4">
            <label className="form-label small fw-semibold" htmlFor="lp-wk-start">
              Start Date <span className="text-muted fw-normal">(optional)</span>
            </label>
            <input
              id="lp-wk-start"
              type="date"
              className="form-control"
              value={startDate}
              onChange={(e) => setStartDate(e.target.value)}
            />
          </div>
          <div className="col-6 col-md-4">
            <label className="form-label small fw-semibold" htmlFor="lp-wk-end">
              End Date <span className="text-muted fw-normal">(optional)</span>
            </label>
            <input
              id="lp-wk-end"
              type="date"
              className="form-control"
              value={endDate}
              onChange={(e) => setEndDate(e.target.value)}
            />
          </div>
          <div className="col-12">
            <span className="form-label small fw-semibold d-block mb-1">
              Available Weekdays
            </span>
            <div className="d-flex flex-wrap gap-2">
              {WEEKDAY_OPTIONS.map((wd) => {
                const active = availableWeekdays.includes(wd.value);
                return (
                  <button
                    key={wd.value}
                    type="button"
                    aria-pressed={active}
                    className={`btn btn-sm ${
                      active ? "btn-primary" : "btn-outline-secondary"
                    }`}
                    onClick={() => onToggleWeekday(wd.value)}
                  >
                    {wd.short}
                  </button>
                );
              })}
            </div>
          </div>
        </div>
      )}

      {planningMode === "monthly" && (
        <div className="row g-3">
          <div className="col-6 col-md-3">
            <label className="form-label small fw-semibold" htmlFor="lp-len">
              Period Duration (min)
            </label>
            <input
              id="lp-len"
              type="number"
              min={20}
              max={180}
              className="form-control"
              value={periodLengthMinutes}
              onChange={(e) =>
                setPeriodLengthMinutes(Math.max(20, Number(e.target.value) || 40))
              }
            />
          </div>
          <div className="col-6 col-md-3">
            <label className="form-label small fw-semibold" htmlFor="lp-periods">
              Available Periods
            </label>
            <input
              id="lp-periods"
              type="number"
              min={1}
              max={60}
              className="form-control"
              value={availablePeriods}
              onChange={(e) =>
                setAvailablePeriods(Math.max(1, Number(e.target.value) || 1))
              }
            />
          </div>
          <div className="col-6 col-md-3">
            <label className="form-label small fw-semibold" htmlFor="lp-ppw">
              Periods Per Week
            </label>
            <input
              id="lp-ppw"
              type="number"
              min={1}
              max={30}
              className="form-control"
              value={periodsPerWeek}
              onChange={(e) =>
                setPeriodsPerWeek(Math.max(1, Number(e.target.value) || 1))
              }
            />
          </div>
          <div className="col-6 col-md-3">
            <label className="form-label small fw-semibold" htmlFor="lp-days">
              Teaching Days
            </label>
            <input
              id="lp-days"
              type="number"
              min={1}
              max={60}
              className="form-control"
              value={availableTeachingDays}
              onChange={(e) =>
                setAvailableTeachingDays(Math.max(1, Number(e.target.value) || 1))
              }
            />
          </div>

          <div className="col-12">
            <div className="form-check form-switch small">
              <input
                id="lp-use-month"
                type="checkbox"
                className="form-check-input"
                checked={useMonthCalendar}
                onChange={(e) => setUseMonthCalendar(e.target.checked)}
              />
              <label className="form-check-label fw-semibold" htmlFor="lp-use-month">
                Use exact calendar month dates
              </label>
            </div>
          </div>

          {useMonthCalendar && (
            <>
              <div className="col-6 col-md-4">
                <label className="form-label small fw-semibold" htmlFor="lp-month">
                  Month
                </label>
                <select
                  id="lp-month"
                  className="form-select"
                  value={month}
                  onChange={(e) => setMonth(Number(e.target.value))}
                >
                  {MONTH_OPTIONS.map((m) => (
                    <option key={m.value} value={m.value}>
                      {m.label}
                    </option>
                  ))}
                </select>
              </div>
              <div className="col-6 col-md-4">
                <label className="form-label small fw-semibold" htmlFor="lp-cal-year">
                  Year
                </label>
                <input
                  id="lp-cal-year"
                  type="number"
                  min={2020}
                  max={2100}
                  className="form-control"
                  value={year}
                  onChange={(e) => setYear(Number(e.target.value) || 2027)}
                />
              </div>
            </>
          )}

          <div className="col-12">
            <span className="form-label small fw-semibold d-block mb-1">
              Teaching Weekdays
            </span>
            <div className="d-flex flex-wrap gap-2">
              {WEEKDAY_OPTIONS.map((wd) => {
                const active = availableWeekdays.includes(wd.value);
                return (
                  <button
                    key={wd.value}
                    type="button"
                    aria-pressed={active}
                    className={`btn btn-sm ${
                      active ? "btn-primary" : "btn-outline-secondary"
                    }`}
                    onClick={() => onToggleWeekday(wd.value)}
                  >
                    {wd.short}
                  </button>
                );
              })}
            </div>
          </div>
        </div>
      )}

      {planningMode === "chapter_wise" && (
        <div className="row g-3">
          <div className="col-12">
            <div className="small text-muted">
              Chapter: <strong className="text-dark">{chapterOrTopic || "—"}</strong>
              {parsedTopics.length > 0 && (
                <span> · {parsedTopics.length} subtopic(s) selected</span>
              )}
            </div>
          </div>
          <div className="col-6 col-md-3">
            <label className="form-label small fw-semibold" htmlFor="lp-len">
              Period Duration (min)
            </label>
            <input
              id="lp-len"
              type="number"
              min={20}
              max={180}
              className="form-control"
              value={periodLengthMinutes}
              onChange={(e) =>
                setPeriodLengthMinutes(Math.max(20, Number(e.target.value) || 40))
              }
            />
          </div>
          <div className="col-6 col-md-3">
            <label className="form-label small fw-semibold" htmlFor="lp-periods">
              Available Periods
            </label>
            <input
              id="lp-periods"
              type="number"
              min={1}
              max={60}
              className="form-control"
              value={availablePeriods}
              onChange={(e) =>
                setAvailablePeriods(Math.max(1, Number(e.target.value) || 1))
              }
            />
          </div>
          <div className="col-6 col-md-3">
            <label className="form-label small fw-semibold" htmlFor="lp-days">
              Teaching Days
            </label>
            <input
              id="lp-days"
              type="number"
              min={1}
              max={60}
              className="form-control"
              value={availableTeachingDays}
              onChange={(e) =>
                setAvailableTeachingDays(Math.max(1, Number(e.target.value) || 1))
              }
            />
          </div>
          <div className="col-6 col-md-3">
            <label className="form-label small fw-semibold" htmlFor="lp-cw-start">
              Start Date <span className="text-muted fw-normal">(optional)</span>
            </label>
            <input
              id="lp-cw-start"
              type="date"
              className="form-control"
              value={startDate}
              onChange={(e) => setStartDate(e.target.value)}
            />
          </div>

          {parsedTopics.length > 0 && (
            <div className="col-12">
              <div className="form-check form-switch small mb-2">
                <input
                  id="lp-custom-dur"
                  type="checkbox"
                  className="form-check-input"
                  checked={useTopicDurations}
                  onChange={(e) => {
                    setUseTopicDurations(e.target.checked);
                    if (e.target.checked) onSyncTopicDurations();
                  }}
                />
                <label className="form-check-label fw-semibold" htmlFor="lp-custom-dur">
                  Set custom periods for each subtopic
                </label>
              </div>
              {useTopicDurations && topicDurations.length > 0 && (
                <div className="border rounded-3 p-3 bg-light d-flex flex-column gap-2">
                  {topicDurations.map((td, idx) => (
                    <div
                      key={`${td.topic}-${idx}`}
                      className="row g-2 align-items-center"
                    >
                      <div className="col-7 col-sm-8 small text-truncate">
                        {td.topic}
                      </div>
                      <div className="col-5 col-sm-4">
                        <div className="input-group input-group-sm">
                          <input
                            type="number"
                            min={1}
                            max={30}
                            aria-label={`Periods for ${td.topic}`}
                            className="form-control"
                            value={td.periods}
                            onChange={(e) => {
                              const next = [...topicDurations];
                              next[idx] = {
                                ...td,
                                periods: Math.max(1, Number(e.target.value) || 1),
                              };
                              setTopicDurations(next);
                            }}
                          />
                          <span className="input-group-text">periods</span>
                        </div>
                      </div>
                    </div>
                  ))}
                </div>
              )}
            </div>
          )}
        </div>
      )}

      {/* Collapsible Advanced Schedule Settings (hidden on simple Daily mode) */}
      {planningMode !== "daily" && (
        <AdvancedScheduleSettings
          planningMode={planningMode}
          availableWeekdays={availableWeekdays}
          onToggleWeekday={onToggleWeekday}
          periodsPerDay={periodsPerDay}
          setPeriodsPerDay={setPeriodsPerDay}
          revisionPeriods={revisionPeriods}
          setRevisionPeriods={setRevisionPeriods}
          practicalPeriods={practicalPeriods}
          setPracticalPeriods={setPracticalPeriods}
          holidaysRaw={holidaysRaw}
          setHolidaysRaw={setHolidaysRaw}
          examDatesRaw={examDatesRaw}
          setExamDatesRaw={setExamDatesRaw}
          allowUnusedTime={allowUnusedTime}
          setAllowUnusedTime={setAllowUnusedTime}
          activeCount={advancedActiveCount}
        />
      )}

      {conflicts.length > 0 && (
        <div className="alert alert-danger py-2 px-3 small mb-0" role="alert">
          <div className="fw-semibold mb-1">
            <i className="bi bi-exclamation-octagon-fill me-2" aria-hidden="true" />
            Please fix these schedule issues:
          </div>
          <ul className="mb-0 ps-3">
            {conflicts.map((c, i) => (
              <li key={i}>{c}</li>
            ))}
          </ul>
        </div>
      )}

      {/* Stage Footer Navigation */}
      <div className="d-flex flex-wrap justify-content-between align-items-center gap-2 pt-3 border-top">
        <button type="button" className="btn btn-outline-secondary" onClick={onPrevious}>
          <i className="bi bi-arrow-left me-1" aria-hidden="true" />
          Previous
        </button>
        <button type="button" className="btn btn-primary" onClick={onNext}>
          Next: Review &amp; Generate
          <i className="bi bi-arrow-right ms-1" aria-hidden="true" />
        </button>
      </div>
    </div>
  );
}
