"use client";

import React, { useMemo, useRef, useState } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { useSessionWorkspace } from "@/lib/workspace/session-store";
import {
  exportResourceAsJson,
  exportWorkspaceAsJson,
  parseImportedWorkspaceOrResourceFile,
  reconcileImportedResources,
} from "@/lib/workspace/file-io";
import { TeacherResource } from "@/lib/contracts/resource";

function resourceSummaryLine(r: TeacherResource): string {
  if (r.type === "question_paper") {
    const qCount = r.sections.reduce((s, sec) => s + sec.questions.length, 0);
    return `${r.totalMarks} marks · ${qCount} questions · ${r.sections.length} sections`;
  }
  if (r.type === "answer_key") {
    return `${r.items.length} answers · Linked to: ${r.sourcePaperTitle}`;
  }
  const mins = r.lessons.reduce((s, l) => s + l.durationMinutes, 0);
  return `${r.lessons.length} sessions · ${mins} min · ${r.planningMode.replace("_", "-")}`;
}
import { OriginBadge, StatusBadge, TypeBadge } from "@/components/common/StatusBadges";
import { EmptyState } from "@/components/common/EmptyState";
import { ResourceStatus, ResourceType } from "@/lib/contracts/common";
import { formatDateTime } from "@/lib/utils/format";

function getHref(type: ResourceType, id: string): string {
  if (type === "question_paper") return `/question-papers/${id}`;
  if (type === "answer_key") return `/answer-keys/${id}`;
  return `/lesson-plans/${id}`;
}

export default function ResourcesPage() {
  const router = useRouter();
  const fileInputRef = useRef<HTMLInputElement>(null);
  const {
    resources,
    upsertResource,
    duplicateResource,
    renameResource,
    setResourceStatus,
    deleteResource,
    clearSession,
  } = useSessionWorkspace();

  const [query, setQuery] = useState("");
  const [typeFilter, setTypeFilter] = useState<"all" | ResourceType>("all");
  const [statusFilter, setStatusFilter] = useState<"all" | ResourceStatus>("all");
  const [sortBy, setSortBy] = useState<"updated" | "title">("updated");
  const [editingId, setEditingId] = useState<string | null>(null);
  const [editingTitle, setEditingTitle] = useState("");
  const [importMessage, setImportMessage] = useState<{ tone: "success" | "danger"; text: string } | null>(null);

  const filtered = useMemo(() => {
    const q = query.trim().toLowerCase();
    return resources
      .filter((r) => (typeFilter === "all" ? true : r.type === typeFilter))
      .filter((r) => (statusFilter === "all" ? true : r.status === statusFilter))
      .filter((r) => {
        if (!q) return true;
        return (
          r.title.toLowerCase().includes(q) ||
          r.subject.toLowerCase().includes(q) ||
          r.classLevel.toLowerCase().includes(q) ||
          r.board.toLowerCase().includes(q)
        );
      })
      .sort((a, b) =>
        sortBy === "title"
          ? a.title.localeCompare(b.title)
          : b.updatedAt.localeCompare(a.updatedAt),
      );
  }, [resources, query, typeFilter, statusFilter, sortBy]);

  const handleImportJson = async (event: React.ChangeEvent<HTMLInputElement>) => {
    const file = event.target.files?.[0];
    event.target.value = "";
    if (!file) return;
    setImportMessage(null);
    try {
      const imported = await parseImportedWorkspaceOrResourceFile(file);
      const { toAdd, remappedCount } = reconcileImportedResources(resources, imported);
      toAdd.forEach((res) => upsertResource(res));
      const copyNote =
        remappedCount > 0
          ? ` (${remappedCount} duplicate ID${remappedCount > 1 ? "s" : ""} imported as new cop${remappedCount > 1 ? "ies" : "y"} so existing items were not overwritten.)`
          : "";
      setImportMessage({
        tone: "success",
        text:
          toAdd.length === 1
            ? `Imported "${toAdd[0].title}" into the current browser session.${copyNote}`
            : `Restored ${toAdd.length} resources into the current browser session.${copyNote}`,
      });
    } catch (err) {
      setImportMessage({
        tone: "danger",
        text: err instanceof Error ? err.message : "Failed to import JSON file.",
      });
    }
  };

  const commitRename = (id: string) => {
    if (editingTitle.trim()) {
      renameResource(id, editingTitle.trim());
    }
    setEditingId(null);
    setEditingTitle("");
  };

  return (
    <div className="d-flex flex-column gap-3">
      <div className="d-flex flex-wrap align-items-center justify-content-between gap-2">
        <div>
          <h1 className="h4 fw-bold text-tai-primary mb-1">Session Workspace</h1>
          <p className="text-muted small mb-0">
            Search, organize, import, and export resources held in memory for this browser tab.
            No database is connected yet.
          </p>
        </div>
        <div className="d-flex flex-wrap gap-2">
          <input
            ref={fileInputRef}
            type="file"
            accept="application/json,.json"
            className="d-none"
            onChange={(e) => void handleImportJson(e)}
          />
          <button
            type="button"
            className="btn btn-sm btn-outline-primary"
            onClick={() => fileInputRef.current?.click()}
          >
            <i className="bi bi-upload me-1" aria-hidden="true" />
            Import JSON
          </button>
          {resources.length > 0 && (
            <button
              type="button"
              className="btn btn-sm btn-outline-secondary"
              onClick={() => {
                exportWorkspaceAsJson(resources);
                setImportMessage({
                  tone: "success",
                  text: `Downloaded JSON backup for all ${resources.length} session resource(s).`,
                });
              }}
            >
              <i className="bi bi-download me-1" aria-hidden="true" />
              Backup All ({resources.length})
            </button>
          )}
          {resources.length > 0 && (
            <button
              type="button"
              className="btn btn-sm btn-outline-danger"
              onClick={() => {
                if (window.confirm("Clear all temporary session resources? Unexported drafts will be lost.")) {
                  clearSession();
                }
              }}
            >
              <i className="bi bi-trash3 me-1" aria-hidden="true" />
              Clear Session
            </button>
          )}
        </div>
      </div>

      <div className="alert alert-light border d-flex align-items-start gap-2 py-2 px-3 small mb-0">
        <i className="bi bi-clock-history text-warning-emphasis mt-1 flex-shrink-0" aria-hidden="true" />
        <div>
          <strong>Session-only storage:</strong> Items stay in memory for this browser tab only.
          Reloading or closing this tab clears unexported drafts — use <strong>Backup All</strong>{" "}
          or per-item <strong>DOCX / PDF / JSON</strong> downloads to keep permanent copies.
        </div>
      </div>

      {importMessage && (
        <div className={`alert alert-${importMessage.tone} py-2 px-3 small mb-0`} role="alert">
          {importMessage.text}
        </div>
      )}

      {/* Filter bar */}
      <div className="tai-card p-3">
        <div className="row g-2 align-items-center">
          <div className="col-md-5">
            <input
              type="search"
              className="form-control form-control-sm"
              placeholder="Search by title, subject, board, or class…"
              value={query}
              onChange={(e) => setQuery(e.target.value)}
              aria-label="Search resources"
            />
          </div>
          <div className="col-6 col-md-3">
            <select
              className="form-select form-select-sm"
              value={typeFilter}
              onChange={(e) => setTypeFilter(e.target.value as "all" | ResourceType)}
              aria-label="Filter by type"
            >
              <option value="all">All Types</option>
              <option value="question_paper">Question Papers</option>
              <option value="answer_key">Answer Keys</option>
              <option value="lesson_plan">Lesson Plans</option>
            </select>
          </div>
          <div className="col-6 col-md-2">
            <select
              className="form-select form-select-sm"
              value={statusFilter}
              onChange={(e) => setStatusFilter(e.target.value as "all" | ResourceStatus)}
              aria-label="Filter by status"
            >
              <option value="all">All Statuses</option>
              <option value="draft">Draft</option>
              <option value="reviewed">Reviewed</option>
              <option value="archived">Archived</option>
            </select>
          </div>
          <div className="col-md-2">
            <select
              className="form-select form-select-sm"
              value={sortBy}
              onChange={(e) => setSortBy(e.target.value as "updated" | "title")}
              aria-label="Sort resources"
            >
              <option value="updated">Sort: Recent</option>
              <option value="title">Sort: Title</option>
            </select>
          </div>
        </div>
      </div>

      {filtered.length === 0 ? (
        <EmptyState
          icon="bi-folder2-open"
          title={resources.length === 0 ? "Your session workspace is empty" : "No matching resources"}
          description={
            resources.length === 0
              ? "Create a new Question Paper, Answer Key, or Lesson Plan — or import a previously downloaded TEACHER AI .json file."
              : "Adjust your search text or filters to see other resources in this session."
          }
          primaryAction={{ label: "Create Question Paper", href: "/question-papers/new" }}
          secondaryAction={
            <button
              type="button"
              className="btn btn-sm btn-outline-secondary"
              onClick={() => fileInputRef.current?.click()}
            >
              Import JSON File
            </button>
          }
        />
      ) : (
        <div className="tai-card overflow-hidden">
          <div className="table-responsive">
            <table className="table table-hover align-middle mb-0 small">
              <thead className="table-light">
                <tr>
                  <th className="ps-3">Resource</th>
                  <th>Type</th>
                  <th>Context</th>
                  <th>Status</th>
                  <th>Updated</th>
                  <th className="text-end pe-3">Actions</th>
                </tr>
              </thead>
              <tbody>
                {filtered.map((r) => (
                  <tr key={r.id}>
                    <td className="ps-3" style={{ minWidth: 230 }}>
                      {editingId === r.id ? (
                        <div className="d-flex gap-1">
                          <input
                            type="text"
                            className="form-control form-control-sm"
                            value={editingTitle}
                            onChange={(e) => setEditingTitle(e.target.value)}
                            onKeyDown={(e) => {
                              if (e.key === "Enter") commitRename(r.id);
                              if (e.key === "Escape") setEditingId(null);
                            }}
                            autoFocus
                          />
                          <button
                            type="button"
                            className="btn btn-sm btn-primary"
                            onClick={() => commitRename(r.id)}
                          >
                            Save
                          </button>
                        </div>
                      ) : (
                        <div>
                          <Link
                            href={getHref(r.type, r.id)}
                            className="fw-semibold text-dark text-decoration-none"
                          >
                            {r.title}
                          </Link>
                          <div className="text-muted mt-1" style={{ fontSize: "0.75rem" }}>
                            {resourceSummaryLine(r)}
                          </div>
                          <div className="mt-1">
                            <OriginBadge origin={r.origin} />
                          </div>
                        </div>
                      )}
                    </td>
                    <td>
                      <TypeBadge type={r.type} />
                    </td>
                    <td className="text-muted">
                      {r.board} · {r.classLevel}
                      <div>{r.subject}</div>
                    </td>
                    <td>
                      <StatusBadge status={r.status} />
                    </td>
                    <td className="text-muted text-nowrap">{formatDateTime(r.updatedAt)}</td>
                    <td className="text-end pe-3">
                      <div className="btn-group btn-group-sm" role="group" aria-label="Resource actions">
                        <Link href={getHref(r.type, r.id)} className="btn btn-outline-primary">
                          Open
                        </Link>
                        <button
                          type="button"
                          className="btn btn-outline-secondary"
                          title="Rename"
                          onClick={() => {
                            setEditingId(r.id);
                            setEditingTitle(r.title);
                          }}
                        >
                          <i className="bi bi-pencil" />
                        </button>
                        <button
                          type="button"
                          className="btn btn-outline-secondary"
                          title="Duplicate"
                          onClick={() => {
                            const copy = duplicateResource(r.id);
                            if (copy) router.push(getHref(copy.type, copy.id));
                          }}
                        >
                          <i className="bi bi-copy" />
                        </button>
                        <button
                          type="button"
                          className="btn btn-outline-secondary"
                          title={r.status === "archived" ? "Unarchive" : "Archive"}
                          onClick={() =>
                            setResourceStatus(r.id, r.status === "archived" ? "draft" : "archived")
                          }
                        >
                          <i className={`bi ${r.status === "archived" ? "bi-arrow-counterclockwise" : "bi-archive"}`} />
                        </button>
                        <button
                          type="button"
                          className="btn btn-outline-secondary"
                          title="Download JSON backup"
                          onClick={() => exportResourceAsJson(r)}
                        >
                          <i className="bi bi-download" />
                        </button>
                        <button
                          type="button"
                          className="btn btn-outline-danger"
                          title="Delete from session"
                          onClick={() => deleteResource(r.id)}
                        >
                          <i className="bi bi-trash" />
                        </button>
                      </div>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </div>
      )}
    </div>
  );
}
