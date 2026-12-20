"use client";

import React, { useState } from "react";
import { PlanningMode } from "@/lib/contracts/lesson-plan";

const WEEKDAY_OPTIONS: Array<{ value: number; short: string }> = [
  { value: 1, short: "Mon" },
  { value: 2, short: "Tue" },
  { value: 3, short: "Wed" },
  { value: 4, short: "Thu" },
  { value: 5, short: "Fri" },
  { value: 6, short: "Sat" },
  { value: 0, short: "Sun" },
];

interface AdvancedScheduleSettingsProps {
  planningMode: PlanningMode;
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
  activeCount: number;
}

export function AdvancedScheduleSettings({
  planningMode,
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
  activeCount,
}: AdvancedScheduleSettingsProps) {
  const [open, setOpen] = useState(false);

  return (
    <div className="border rounded-3 bg-light">
      <button
        type="button"
        aria-expanded={open}
        aria-controls="lp-advanced-schedule-body"
        onClick={() => setOpen((prev) => !prev)}
        className="btn w-100 d-flex align-items-center justify-content-between px-3 py-2 text-start border-0"
      >
        <span className="small fw-semibold text-tai-primary d-flex align-items-center gap-2">
          <i className="bi bi-sliders2" aria-hidden="true" />
          Advanced Schedule Settings
          {activeCount > 0 && (
            <span className="badge rounded-pill bg-primary-subtle text-primary border border-primary-subtle">
              {activeCount} set
            </span>
          )}
        </span>
        <i
          className={`bi ${open ? "bi-chevron-up" : "bi-chevron-down"} text-muted small`}
          aria-hidden="true"
        />
      </button>

      {open && (
        <div
          id="lp-advanced-schedule-body"
          className="px-3 pb-3 pt-2 border-top bg-white rounded-bottom-3"
        >
          <div className="row g-3">
            {planningMode === "chapter_wise" && (
              <div className="col-12">
                <span className="form-label small fw-semibold d-block mb-1">
                  Custom Teaching Weekdays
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
            )}

            {planningMode === "weekly" && (
              <div className="col-12">
                <span className="form-label small fw-semibold d-block mb-1">
                  Unequal Periods Per Day
                </span>
                <div className="row g-2">
                  {availableWeekdays.map((wd) => {
                    const opt = WEEKDAY_OPTIONS.find((x) => x.value === wd);
                    if (!opt) return null;
                    return (
                      <div key={wd} className="col-4 col-sm-3 col-md-2">
                        <label
                          className="form-label small text-muted mb-0"
                          htmlFor={`lp-ppd-${wd}`}
                        >
                          {opt.short}
                        </label>
                        <input
                          id={`lp-ppd-${wd}`}
                          type="number"
                          min={0}
                          max={6}
                          className="form-control form-control-sm"
                          value={periodsPerDay[String(wd)] ?? 1}
                          onChange={(e) =>
                            setPeriodsPerDay((prev) => ({
                              ...prev,
                              [String(wd)]: Math.max(0, Math.min(6, Number(e.target.value) || 0)),
                            }))
                          }
                        />
                      </div>
                    );
                  })}
                </div>
              </div>
            )}

            <div className="col-6 col-md-3">
              <label className="form-label small fw-semibold" htmlFor="lp-rev">
                Revision Periods
              </label>
              <input
                id="lp-rev"
                type="number"
                min={0}
                max={15}
                className="form-control form-control-sm"
                value={revisionPeriods}
                onChange={(e) => setRevisionPeriods(Math.max(0, Number(e.target.value) || 0))}
              />
            </div>

            <div className="col-6 col-md-3">
              <label className="form-label small fw-semibold" htmlFor="lp-prac">
                Practical Periods
              </label>
              <input
                id="lp-prac"
                type="number"
                min={0}
                max={15}
                className="form-control form-control-sm"
                value={practicalPeriods}
                onChange={(e) => setPracticalPeriods(Math.max(0, Number(e.target.value) || 0))}
              />
            </div>

            <div className="col-12 col-md-3">
              <label className="form-label small fw-semibold" htmlFor="lp-holidays">
                School Holidays
              </label>
              <textarea
                id="lp-holidays"
                rows={2}
                className="form-control form-control-sm"
                placeholder="YYYY-MM-DD (one per line)"
                value={holidaysRaw}
                onChange={(e) => setHolidaysRaw(e.target.value)}
              />
            </div>

            <div className="col-12 col-md-3">
              <label className="form-label small fw-semibold" htmlFor="lp-exams">
                Examination Dates
              </label>
              <textarea
                id="lp-exams"
                rows={2}
                className="form-control form-control-sm"
                placeholder="YYYY-MM-DD (one per line)"
                value={examDatesRaw}
                onChange={(e) => setExamDatesRaw(e.target.value)}
              />
            </div>

            <div className="col-12">
              <div className="form-check small">
                <input
                  id="lp-unused-ok"
                  type="checkbox"
                  className="form-check-input"
                  checked={allowUnusedTime}
                  onChange={(e) => setAllowUnusedTime(e.target.checked)}
                />
                <label className="form-check-label text-muted" htmlFor="lp-unused-ok">
                  Allow unused minutes in the total teaching time
                </label>
              </div>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
