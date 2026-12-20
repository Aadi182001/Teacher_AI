"use client";

import {
  RESOURCE_ORIGIN_LABELS,
  RESOURCE_STATUS_LABELS,
  RESOURCE_TYPE_LABELS,
  ResourceOrigin,
  ResourceStatus,
  ResourceType,
} from "@/lib/contracts/common";

export function TypeBadge({ type }: { type: ResourceType }) {
  const styles: Record<ResourceType, string> = {
    question_paper: "text-bg-primary bg-opacity-10 text-primary border border-primary border-opacity-25",
    answer_key: "text-bg-success bg-opacity-10 text-success border border-success border-opacity-25",
    lesson_plan: "text-bg-info bg-opacity-10 text-info-emphasis border border-info border-opacity-25",
  };
  return <span className={`badge fw-semibold ${styles[type]}`}>{RESOURCE_TYPE_LABELS[type]}</span>;
}

export function StatusBadge({ status }: { status: ResourceStatus }) {
  const styles: Record<ResourceStatus, string> = {
    draft: "text-bg-warning bg-opacity-25 text-warning-emphasis border border-warning border-opacity-50",
    reviewed: "text-bg-success bg-opacity-10 text-success border border-success border-opacity-25",
    archived: "text-bg-secondary bg-opacity-10 text-secondary border border-secondary border-opacity-25",
  };
  return <span className={`badge fw-semibold ${styles[status]}`}>{RESOURCE_STATUS_LABELS[status]}</span>;
}

export function OriginBadge({ origin }: { origin: ResourceOrigin }) {
  const styles: Record<ResourceOrigin, string> = {
    manual: "bg-light text-secondary border",
    ai_generated: "bg-primary-subtle text-primary-emphasis border border-primary-subtle",
    sample_demo: "bg-warning-subtle text-warning-emphasis border border-warning-subtle",
  };
  return (
    <span className={`badge fw-medium ${styles[origin]}`}>
      {RESOURCE_ORIGIN_LABELS[origin]}
    </span>
  );
}
