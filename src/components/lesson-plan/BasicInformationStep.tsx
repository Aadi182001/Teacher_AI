"use client";

import React from "react";
import {
  PLANNING_MODE_LABELS,
  PlanningMode,
  STUDENT_LEVEL_LABELS,
  StudentLevel,
  TEACHING_METHOD_LABELS,
  TeachingMethod,
} from "@/lib/contracts/lesson-plan";
import {
  CurriculumChapter,
  CurriculumEntry,
  SUPPORTED_BOARDS,
  SUPPORTED_CLASSES,
  SUPPORTED_SUBJECTS,
} from "@/lib/curriculum/pilot-curriculum";

const MODE_DESCRIPTIONS: Record<PlanningMode, string> = {
  daily: "One single class period",
  weekly: "Plan across a school week",
  monthly: "Plan across a calendar month",
  chapter_wise: "Break a chapter into periods",
};

interface BasicInformationStepProps {
  title: string;
  setTitle: (v: string) => void;
  board: string;
  setBoard: (v: string) => void;
  academicYear: string;
  setAcademicYear: (v: string) => void;
  classLevel: string;
  setClassLevel: (v: string) => void;
  subject: string;
  setSubject: (v: string) => void;
  chapterOrTopic: string;
  setChapterOrTopic: (v: string) => void;
  selectedTopicsText: string;
  setSelectedTopicsText: (v: string) => void;
  parsedTopics: string[];
  planningMode: PlanningMode;
  onModeChange: (mode: PlanningMode) => void;
  language: "English" | "Marathi";
  setLanguage: (lang: "English" | "Marathi") => void;
  studentLevel: StudentLevel;
  setStudentLevel: (level: StudentLevel) => void;
  teachingMethods: TeachingMethod[];
  onToggleMethod: (method: TeachingMethod) => void;
  curriculum?: CurriculumEntry;
  validationError: string | null;
  onNext: () => void;
}

export function BasicInformationStep({
  title,
  setTitle,
  board,
  setBoard,
  academicYear,
  setAcademicYear,
  classLevel,
  setClassLevel,
  subject,
  setSubject,
  chapterOrTopic,
  setChapterOrTopic,
  selectedTopicsText,
  setSelectedTopicsText,
  parsedTopics,
  planningMode,
  onModeChange,
  language,
  setLanguage,
  studentLevel,
  setStudentLevel,
  teachingMethods,
  onToggleMethod,
  curriculum,
  validationError,
  onNext,
}: BasicInformationStepProps) {
  const matchedChapter: CurriculumChapter | undefined = curriculum?.chapters.find(
    (ch) => ch.title.toLowerCase() === chapterOrTopic.trim().toLowerCase(),
  );

  const toggleSubtopic = (topic: string) => {
    const exists = parsedTopics.some((t) => t.toLowerCase() === topic.toLowerCase());
    const next = exists
      ? parsedTopics.filter((t) => t.toLowerCase() !== topic.toLowerCase())
      : [...parsedTopics, topic];
    setSelectedTopicsText(next.join("\n"));
  };

  return (
    <div className="tai-card p-3 p-sm-4 d-flex flex-column gap-4">
      {validationError && (
        <div className="alert alert-danger py-2 px-3 small mb-0" role="alert">
          <i className="bi bi-exclamation-circle-fill me-2" aria-hidden="true" />
          {validationError}
        </div>
      )}

      {/* Academic Information */}
      <section aria-labelledby="lp-step1-academic">
        <h2 id="lp-step1-academic" className="h6 fw-bold text-tai-primary mb-3">
          Academic Information
        </h2>
        <div className="row g-3">
          <div className="col-6 col-md-3">
            <label className="form-label small fw-semibold" htmlFor="lp-board">
              Board
            </label>
            <select
              id="lp-board"
              className="form-select"
              value={board}
              onChange={(e) => setBoard(e.target.value)}
            >
              {SUPPORTED_BOARDS.map((b) => (
                <option key={b} value={b}>
                  {b}
                </option>
              ))}
            </select>
          </div>
          <div className="col-6 col-md-3">
            <label className="form-label small fw-semibold" htmlFor="lp-year">
              Academic Year
            </label>
            <input
              id="lp-year"
              type="text"
              className="form-control"
              placeholder="2026-27"
              value={academicYear}
              onChange={(e) => setAcademicYear(e.target.value)}
            />
          </div>
          <div className="col-6 col-md-3">
            <label className="form-label small fw-semibold" htmlFor="lp-class">
              Class
            </label>
            <select
              id="lp-class"
              className="form-select"
              value={classLevel}
              onChange={(e) => setClassLevel(e.target.value)}
            >
              {SUPPORTED_CLASSES.map((c) => (
                <option key={c} value={c}>
                  {c}
                </option>
              ))}
            </select>
          </div>
          <div className="col-6 col-md-3">
            <label className="form-label small fw-semibold" htmlFor="lp-subject">
              Subject
            </label>
            <select
              id="lp-subject"
              className="form-select"
              value={subject}
              onChange={(e) => setSubject(e.target.value)}
            >
              {SUPPORTED_SUBJECTS.map((s) => (
                <option key={s} value={s}>
                  {s}
                </option>
              ))}
            </select>
          </div>

          <div className="col-12 col-md-7">
            <label className="form-label small fw-semibold" htmlFor="lp-topic">
              {planningMode === "monthly" ? "Chapter(s) or Unit Focus" : "Chapter or Topic"}{" "}
              <span className="text-danger" aria-hidden="true">*</span>
            </label>
            <input
              id="lp-topic"
              type="text"
              className="form-control"
              placeholder="e.g., Life Processes"
              value={chapterOrTopic}
              list="pilot-chapter-suggestions"
              aria-required="true"
              onChange={(e) => setChapterOrTopic(e.target.value)}
            />
            {curriculum && (
              <>
                <datalist id="pilot-chapter-suggestions">
                  {curriculum.chapters.map((ch) => (
                    <option key={ch.code} value={ch.title} />
                  ))}
                </datalist>
                <div className="mt-2">
                  <label className="form-label small text-muted mb-1" htmlFor="lp-chapter-pick">
                    Or pick from {board} {classLevel} {subject} chapters:
                  </label>
                  <select
                    id="lp-chapter-pick"
                    className="form-select form-select-sm"
                    value={matchedChapter?.title ?? ""}
                    onChange={(e) => {
                      if (e.target.value) setChapterOrTopic(e.target.value);
                    }}
                  >
                    <option value="">Select a chapter…</option>
                    {curriculum.chapters.map((ch) => (
                      <option key={ch.code} value={ch.title}>
                        {ch.code}: {ch.title}
                      </option>
                    ))}
                  </select>
                </div>
              </>
            )}
          </div>

          <div className="col-12 col-md-5">
            <label className="form-label small fw-semibold" htmlFor="lp-title">
              Lesson Plan Title <span className="text-muted fw-normal">(optional)</span>
            </label>
            <input
              id="lp-title"
              type="text"
              className="form-control"
              placeholder="Auto-filled if left blank"
              value={title}
              onChange={(e) => setTitle(e.target.value)}
            />
          </div>

          {/* Subtopic selection when a curriculum chapter matches or non-daily mode */}
          {(matchedChapter?.topics.length || planningMode !== "daily") && (
            <div className="col-12">
              <div className="small fw-semibold mb-1">
                Subtopics <span className="text-muted fw-normal">(optional)</span>
              </div>
              {matchedChapter && matchedChapter.topics.length > 0 && (
                <div className="d-flex flex-wrap gap-2 mb-2">
                  {matchedChapter.topics.map((topic) => {
                    const active = parsedTopics.some(
                      (t) => t.toLowerCase() === topic.toLowerCase(),
                    );
                    return (
                      <button
                        key={topic}
                        type="button"
                        aria-pressed={active}
                        className={`btn btn-sm ${
                          active ? "btn-primary" : "btn-outline-secondary"
                        }`}
                        onClick={() => toggleSubtopic(topic)}
                      >
                        <i
                          className={`bi ${active ? "bi-check-lg" : "bi-plus"} me-1`}
                          aria-hidden="true"
                        />
                        {topic}
                      </button>
                    );
                  })}
                </div>
              )}
              {planningMode !== "daily" && (
                <textarea
                  id="lp-subtopics"
                  rows={2}
                  className="form-control form-control-sm"
                  placeholder="One subtopic per line (or tap chips above)"
                  aria-label="Selected subtopics, one per line"
                  value={selectedTopicsText}
                  onChange={(e) => setSelectedTopicsText(e.target.value)}
                />
              )}
            </div>
          )}
        </div>
      </section>

      <hr className="my-0 opacity-10" />

      {/* Planning Preferences */}
      <section aria-labelledby="lp-step1-prefs">
        <h2 id="lp-step1-prefs" className="h6 fw-bold text-tai-primary mb-3">
          Planning Preferences
        </h2>

        <div className="mb-3">
          <span className="form-label small fw-semibold d-block mb-2">Planning Mode</span>
          <div className="row g-2" role="radiogroup" aria-label="Planning mode">
            {(Object.entries(PLANNING_MODE_LABELS) as Array<[PlanningMode, string]>).map(
              ([mode, label]) => {
                const active = planningMode === mode;
                const shortTitle = label.replace(" Lesson Plan", "").replace(" Plan", "");
                return (
                  <div className="col-6 col-md-3" key={mode}>
                    <button
                      type="button"
                      role="radio"
                      aria-checked={active}
                      onClick={() => onModeChange(mode)}
                      className={`btn w-100 h-100 text-start p-2 p-sm-3 border ${
                        active
                          ? "bg-primary-subtle text-tai-primary border-primary"
                          : "bg-white text-dark border-light-subtle"
                      }`}
                      style={{ borderRadius: "0.6rem" }}
                    >
                      <div className="fw-semibold small">{shortTitle}</div>
                      <div className="text-muted" style={{ fontSize: "0.74rem" }}>
                        {MODE_DESCRIPTIONS[mode]}
                      </div>
                    </button>
                  </div>
                );
              },
            )}
          </div>
        </div>

        <div className="row g-3 mb-3">
          <div className="col-12 col-sm-6 col-md-4">
            <label className="form-label small fw-semibold" htmlFor="lp-lang">
              Preferred Language
            </label>
            <select
              id="lp-lang"
              className="form-select"
              value={language}
              onChange={(e) => setLanguage(e.target.value as "English" | "Marathi")}
            >
              <option value="English">English</option>
              <option value="Marathi">Marathi</option>
            </select>
          </div>
          <div className="col-12 col-sm-6 col-md-5">
            <label className="form-label small fw-semibold" htmlFor="lp-level">
              Student Level
            </label>
            <select
              id="lp-level"
              className="form-select"
              value={studentLevel}
              onChange={(e) => setStudentLevel(e.target.value as StudentLevel)}
            >
              {Object.entries(STUDENT_LEVEL_LABELS).map(([val, label]) => (
                <option key={val} value={val}>
                  {label}
                </option>
              ))}
            </select>
          </div>
        </div>

        <div>
          <span className="form-label small fw-semibold d-block mb-2">
            Teaching Methods <span className="text-muted fw-normal">(select one or more)</span>
          </span>
          <div className="d-flex flex-wrap gap-2">
            {(Object.entries(TEACHING_METHOD_LABELS) as Array<[TeachingMethod, string]>).map(
              ([m, label]) => {
                const active = teachingMethods.includes(m);
                return (
                  <button
                    key={m}
                    type="button"
                    aria-pressed={active}
                    className={`btn btn-sm ${active ? "btn-primary" : "btn-outline-secondary"}`}
                    onClick={() => onToggleMethod(m)}
                  >
                    {active && <i className="bi bi-check me-1" aria-hidden="true" />}
                    {label}
                  </button>
                );
              },
            )}
          </div>
        </div>
      </section>

      {/* Stage Footer Navigation */}
      <div className="d-flex flex-wrap justify-content-between align-items-center gap-2 pt-3 border-top">
        <button type="button" className="btn btn-outline-secondary" disabled>
          <i className="bi bi-arrow-left me-1" aria-hidden="true" />
          Previous
        </button>
        <button type="button" className="btn btn-primary" onClick={onNext}>
          Next: Schedule &amp; Availability
          <i className="bi bi-arrow-right ms-1" aria-hidden="true" />
        </button>
      </div>
    </div>
  );
}
