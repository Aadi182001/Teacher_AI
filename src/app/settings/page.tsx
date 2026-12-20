"use client";

import React, { useState } from "react";
import { useSessionWorkspace } from "@/lib/workspace/session-store";
import {
  SUPPORTED_BOARDS,
  SUPPORTED_CLASSES,
  SUPPORTED_SUBJECTS,
} from "@/lib/curriculum/pilot-curriculum";
import {
  DEFAULT_TEACHER_SETTINGS,
  TeacherSettings,
  teacherSettingsSchema,
} from "@/lib/contracts/settings";

export default function SettingsPage() {
  const { settings, updateSettings, aiStatus, refreshAiStatus } = useSessionWorkspace();
  const [form, setForm] = useState<TeacherSettings>(settings);
  const [errors, setErrors] = useState<string[]>([]);
  const [savedNotice, setSavedNotice] = useState(false);

  const toggleSubject = (subject: string) => {
    setForm((prev) => {
      const exists = prev.subjects.includes(subject);
      const next = exists
        ? prev.subjects.filter((s) => s !== subject)
        : [...prev.subjects, subject];
      return { ...prev, subjects: next };
    });
    setSavedNotice(false);
  };

  const handleSave = (event: React.FormEvent) => {
    event.preventDefault();
    setErrors([]);
    setSavedNotice(false);

    const parsed = teacherSettingsSchema.safeParse(form);
    if (!parsed.success) {
      setErrors(parsed.error.issues.map((i) => `${i.path.join(".") || "field"}: ${i.message}`));
      return;
    }

    updateSettings(parsed.data);
    setSavedNotice(true);
  };

  return (
    <div className="d-flex flex-column gap-3" style={{ maxWidth: 880 }}>
      <div>
        <h1 className="h4 fw-bold text-tai-primary mb-1">Settings</h1>
        <p className="text-muted small mb-0">
          Set your name, school, and default options used when making papers, answer keys, and lesson plans.
        </p>
      </div>

      <div className="alert alert-light border small py-2 px-3 mb-0">
        <i className="bi bi-info-circle text-tai-primary me-2" aria-hidden="true" />
        Settings apply until you close or refresh this page.
      </div>

      <form onSubmit={handleSave} className="d-flex flex-column gap-3">
        {errors.length > 0 && (
          <div className="alert alert-danger small py-2 px-3 mb-0" role="alert">
            <ul className="mb-0 ps-3">
              {errors.map((err, i) => (
                <li key={i}>{err}</li>
              ))}
            </ul>
          </div>
        )}

        {savedNotice && (
          <div className="alert alert-success small py-2 px-3 mb-0" role="status">
            <i className="bi bi-check-circle-fill me-2" aria-hidden="true" />
            Preferences applied to the current session.
          </div>
        )}

        <div className="tai-card p-4">
          <h2 className="h6 fw-bold mb-3">Teacher Profile & Defaults</h2>
          <div className="row g-3">
            <div className="col-md-6">
              <label className="form-label small fw-semibold" htmlFor="teacherName">
                Display Name
              </label>
              <input
                id="teacherName"
                type="text"
                className="form-control"
                value={form.teacherName}
                onChange={(e) => {
                  setForm({ ...form, teacherName: e.target.value });
                  setSavedNotice(false);
                }}
              />
            </div>
            <div className="col-md-6">
              <label className="form-label small fw-semibold" htmlFor="schoolName">
                School Name (printed on headers)
              </label>
              <input
                id="schoolName"
                type="text"
                className="form-control"
                placeholder="e.g., Sunrise Public School"
                value={form.schoolName}
                onChange={(e) => {
                  setForm({ ...form, schoolName: e.target.value });
                  setSavedNotice(false);
                }}
              />
            </div>
            <div className="col-md-3">
              <label className="form-label small fw-semibold" htmlFor="defaultBoard">
                Default Board
              </label>
              <select
                id="defaultBoard"
                className="form-select"
                value={form.defaultBoard}
                onChange={(e) => setForm({ ...form, defaultBoard: e.target.value })}
              >
                {SUPPORTED_BOARDS.map((b) => (
                  <option key={b} value={b}>
                    {b}
                  </option>
                ))}
              </select>
            </div>
            <div className="col-md-3">
              <label className="form-label small fw-semibold" htmlFor="defaultClass">
                Default Class
              </label>
              <select
                id="defaultClass"
                className="form-select"
                value={form.defaultClass}
                onChange={(e) => setForm({ ...form, defaultClass: e.target.value })}
              >
                {SUPPORTED_CLASSES.map((c) => (
                  <option key={c} value={c}>
                    {c}
                  </option>
                ))}
              </select>
            </div>
            <div className="col-md-3">
              <label className="form-label small fw-semibold" htmlFor="academicYear">
                Academic Year
              </label>
              <input
                id="academicYear"
                type="text"
                className="form-control"
                placeholder="2026-27"
                value={form.academicYear}
                onChange={(e) => {
                  setForm({ ...form, academicYear: e.target.value });
                  setSavedNotice(false);
                }}
              />
            </div>
            <div className="col-md-3">
              <label className="form-label small fw-semibold" htmlFor="preferredLanguage">
                Preferred Language
              </label>
              <select
                id="preferredLanguage"
                className="form-select"
                value={form.preferredLanguage}
                onChange={(e) =>
                  setForm({
                    ...form,
                    preferredLanguage: e.target.value as "English" | "Marathi",
                  })
                }
              >
                <option value="English">English (Pilot)</option>
                <option value="Marathi">Marathi (DOCX OK)</option>
              </select>
            </div>
            <div className="col-12">
              <div className="form-label small fw-semibold">Default Subjects</div>
              <div className="d-flex flex-wrap gap-2">
                {SUPPORTED_SUBJECTS.map((subject) => {
                  const selected = form.subjects.includes(subject);
                  return (
                    <button
                      key={subject}
                      type="button"
                      className={`btn btn-sm ${
                        selected ? "btn-primary" : "btn-outline-secondary"
                      }`}
                      onClick={() => toggleSubject(subject)}
                    >
                      {selected && <i className="bi bi-check me-1" aria-hidden="true" />}
                      {subject}
                    </button>
                  );
                })}
              </div>
            </div>
          </div>
        </div>

        <div className="tai-card p-4">
          <h2 className="h6 fw-bold mb-3">Document Export Preferences (DOCX & PDF)</h2>
          <div className="row g-3">
            <div className="col-md-4">
              <label className="form-label small fw-semibold" htmlFor="pageSize">
                Page Size
              </label>
              <select
                id="pageSize"
                className="form-select"
                value={form.exportPreferences.pageSize}
                onChange={(e) =>
                  setForm({
                    ...form,
                    exportPreferences: {
                      ...form.exportPreferences,
                      pageSize: e.target.value as "A4" | "Letter",
                    },
                  })
                }
              >
                <option value="A4">A4 (210 × 297 mm)</option>
                <option value="Letter">US Letter (8.5 × 11 in)</option>
              </select>
            </div>
            <div className="col-md-8">
              <label className="form-label small fw-semibold" htmlFor="footerNote">
                Document Footer Note
              </label>
              <input
                id="footerNote"
                type="text"
                className="form-control"
                value={form.exportPreferences.footerNote}
                onChange={(e) =>
                  setForm({
                    ...form,
                    exportPreferences: {
                      ...form.exportPreferences,
                      footerNote: e.target.value,
                    },
                  })
                }
              />
            </div>
            <div className="col-12 d-flex flex-column gap-2">
              <div className="form-check">
                <input
                  id="includeSchoolHeader"
                  type="checkbox"
                  className="form-check-input"
                  checked={form.exportPreferences.includeSchoolHeader}
                  onChange={(e) =>
                    setForm({
                      ...form,
                      exportPreferences: {
                        ...form.exportPreferences,
                        includeSchoolHeader: e.target.checked,
                      },
                    })
                  }
                />
                <label className="form-check-label small" htmlFor="includeSchoolHeader">
                  Show school name header on exported papers and plans
                </label>
              </div>
              <div className="form-check">
                <input
                  id="includeDraftWatermark"
                  type="checkbox"
                  className="form-check-input"
                  checked={form.exportPreferences.includeDraftWatermark}
                  onChange={(e) =>
                    setForm({
                      ...form,
                      exportPreferences: {
                        ...form.exportPreferences,
                        includeDraftWatermark: e.target.checked,
                      },
                    })
                  }
                />
                <label className="form-check-label small" htmlFor="includeDraftWatermark">
                  Include “DRAFT — TEACHER REVIEW REQUIRED” banner on unreviewed drafts
                </label>
              </div>
              <div className="form-check">
                <input
                  id="includeAnswerLines"
                  type="checkbox"
                  className="form-check-input"
                  checked={form.exportPreferences.includeAnswerLines}
                  onChange={(e) =>
                    setForm({
                      ...form,
                      exportPreferences: {
                        ...form.exportPreferences,
                        includeAnswerLines: e.target.checked,
                      },
                    })
                  }
                />
                <label className="form-check-label small" htmlFor="includeAnswerLines">
                  Print ruled answer lines beneath non-MCQ questions in Question Paper exports
                </label>
              </div>
              <div className="form-check">
                <input
                  id="includeMarkingSummary"
                  type="checkbox"
                  className="form-check-input"
                  checked={form.exportPreferences.includeMarkingSummary}
                  onChange={(e) =>
                    setForm({
                      ...form,
                      exportPreferences: {
                        ...form.exportPreferences,
                        includeMarkingSummary: e.target.checked,
                      },
                    })
                  }
                />
                <label className="form-check-label small" htmlFor="includeMarkingSummary">
                  Include point-wise marking criteria table in Answer Key exports
                </label>
              </div>
            </div>
          </div>
        </div>

        <div className="d-flex flex-wrap gap-2">
          <button type="submit" className="btn btn-primary px-4">
            Save Settings
          </button>
          <button
            type="button"
            className="btn btn-outline-secondary"
            onClick={() => {
              setForm(DEFAULT_TEACHER_SETTINGS);
              setSavedNotice(false);
            }}
          >
            Reset Defaults
          </button>
        </div>
      </form>

      {/* Simple drafting status */}
      <div className="tai-card p-4">
        <div className="d-flex align-items-center justify-content-between mb-1">
          <h2 className="h6 fw-bold mb-0">Automatic Drafting Status</h2>
          <button
            type="button"
            className="btn btn-sm btn-outline-secondary"
            onClick={() => void refreshAiStatus()}
          >
            Recheck
          </button>
        </div>
        <div className="small text-muted">
          {aiStatus?.configured ? (
            <span className="text-success fw-semibold">
              <i className="bi bi-check-circle-fill me-1" aria-hidden="true" />
              Ready to draft papers, answer keys, and lesson plans.
            </span>
          ) : (
            <span className="text-warning-emphasis fw-semibold">
              <i className="bi bi-exclamation-circle me-1" aria-hidden="true" />
              Currently unavailable — contact your school administrator to turn it on.
            </span>
          )}
        </div>
      </div>
    </div>
  );
}
