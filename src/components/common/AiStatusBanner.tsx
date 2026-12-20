"use client";

import { useSessionWorkspace } from "@/lib/workspace/session-store";

export function AiStatusBanner({ compact = false }: { compact?: boolean }) {
  const { aiStatus, aiStatusLoading, refreshAiStatus } = useSessionWorkspace();

  if (aiStatusLoading) return null;

  if (aiStatus?.configured) {
    if (compact) return null;
    return (
      <div className="alert alert-success d-flex align-items-center justify-content-between gap-2 py-2 px-3 small mb-3">
        <div>
          <i className="bi bi-check-circle-fill me-2" aria-hidden="true" />
          Server-side AI connected via <strong>{aiStatus.activeProvider}</strong>{" "}
          (<code className="small">{aiStatus.activeModel}</code>). All generated outputs open as
          editable drafts requiring teacher review.
        </div>
      </div>
    );
  }

  return (
    <div className="alert alert-warning d-flex flex-wrap align-items-start justify-content-between gap-2 py-2 px-3 small mb-3">
      <div>
        <i className="bi bi-exclamation-triangle-fill me-2" aria-hidden="true" />
        <strong>AI provider not configured yet.</strong> To enable live AI draft generation, add{" "}
        <code>GEMINI_API_KEY</code>, <code>OPENAI_API_KEY</code>, or{" "}
        <code>ANTHROPIC_API_KEY</code> to <code>.env.local</code> and restart the server. You can
        still create blank templates or load sample drafts to edit, validate, and export real DOCX/PDF
        documents.
      </div>
      <button
        type="button"
        className="btn btn-sm btn-outline-dark py-0 px-2"
        onClick={() => void refreshAiStatus()}
      >
        Recheck
      </button>
    </div>
  );
}
