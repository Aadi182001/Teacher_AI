"use client";

import { useSessionWorkspace } from "@/lib/workspace/session-store";

export function AiStatusBanner({ compact = false }: { compact?: boolean }) {
  const { aiStatus, aiStatusLoading, refreshAiStatus } = useSessionWorkspace();

  if (aiStatusLoading) return null;

  if (aiStatus?.configured) {
    if (compact) return null;
    return null;
  }

  return (
    <div className="alert alert-warning d-flex flex-wrap align-items-center justify-content-between gap-2 py-2 px-3 small mb-3">
      <div>
        <i className="bi bi-exclamation-triangle-fill me-2" aria-hidden="true" />
        Automatic drafting is currently unavailable. You can still type and edit everything
        manually, or ask your school administrator to turn it on.
      </div>
      <button
        type="button"
        className="btn btn-sm btn-outline-dark py-0 px-2"
        onClick={() => void refreshAiStatus()}
      >
        Try again
      </button>
    </div>
  );
}
