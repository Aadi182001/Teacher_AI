"use client";

import { useState } from "react";
import { TeacherResource } from "@/lib/contracts/resource";
import { buildExportFilename } from "@/lib/export/filename";
import { useSessionWorkspace } from "@/lib/workspace/session-store";
import { downloadBlob, exportResourceAsJson } from "@/lib/workspace/file-io";

interface ExportActionsProps {
  resource: TeacherResource;
  disabledReason?: string;
  compact?: boolean;
}

export function ExportActions({ resource, disabledReason, compact = false }: ExportActionsProps) {
  const { settings } = useSessionWorkspace();
  const [busy, setBusy] = useState<"docx" | "pdf" | null>(null);
  const [error, setError] = useState<string | null>(null);

  const handleServerExport = async (format: "docx" | "pdf") => {
    setError(null);
    setBusy(format);
    try {
      const res = await fetch(`/api/export/${format}`, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          resource,
          preferences: settings.exportPreferences,
        }),
      });
      if (!res.ok) {
        const body = await res.json().catch(() => null);
        throw new Error(
          body?.error?.message || `Failed to generate ${format.toUpperCase()} document (HTTP ${res.status}).`,
        );
      }
      const blob = await res.blob();
      downloadBlob(blob, buildExportFilename(resource, format));
    } catch (err) {
      setError(err instanceof Error ? err.message : "Document export failed.");
    } finally {
      setBusy(null);
    }
  };

  const sizeClass = compact ? "btn-sm" : "btn-sm";

  return (
    <div className="no-print">
      <div className="d-flex flex-wrap gap-2">
        <button
          type="button"
          className={`btn ${sizeClass} btn-primary d-inline-flex align-items-center gap-1`}
          disabled={Boolean(busy) || Boolean(disabledReason)}
          title={disabledReason || "Download formatted Microsoft Word (.docx) file"}
          onClick={() => void handleServerExport("docx")}
        >
          {busy === "docx" ? (
            <span className="spinner-border spinner-border-sm" aria-hidden="true" />
          ) : (
            <i className="bi bi-file-earmark-word" aria-hidden="true" />
          )}
          <span>DOCX</span>
        </button>

        <button
          type="button"
          className={`btn ${sizeClass} btn-outline-primary d-inline-flex align-items-center gap-1`}
          disabled={Boolean(busy) || Boolean(disabledReason)}
          title={disabledReason || "Download print-ready PDF file"}
          onClick={() => void handleServerExport("pdf")}
        >
          {busy === "pdf" ? (
            <span className="spinner-border spinner-border-sm" aria-hidden="true" />
          ) : (
            <i className="bi bi-file-earmark-pdf" aria-hidden="true" />
          )}
          <span>PDF</span>
        </button>

        <button
          type="button"
          className={`btn ${sizeClass} btn-outline-secondary d-inline-flex align-items-center gap-1`}
          title="Download a backup file so you can open this work again later"
          onClick={() => exportResourceAsJson(resource)}
        >
          <i className="bi bi-download" aria-hidden="true" />
          <span>Save Backup</span>
        </button>
      </div>

      {disabledReason && (
        <div className="small text-danger mt-1">
          <i className="bi bi-lock me-1" aria-hidden="true" />
          {disabledReason}
        </div>
      )}

      {error && (
        <div className="alert alert-danger py-1 px-2 small mt-2 mb-0" role="alert">
          <i className="bi bi-exclamation-circle me-1" aria-hidden="true" />
          {error}
        </div>
      )}
    </div>
  );
}
