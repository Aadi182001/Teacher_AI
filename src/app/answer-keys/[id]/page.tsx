"use client";

import { useParams } from "next/navigation";
import { useSessionWorkspace } from "@/lib/workspace/session-store";
import { AnswerKeyEditor } from "@/components/answer-key/AnswerKeyEditor";
import { EmptyState } from "@/components/common/EmptyState";

export default function AnswerKeyDetailPage() {
  const params = useParams<{ id: string }>();
  const { getAnswerKey } = useSessionWorkspace();
  const ak = getAnswerKey(params.id);

  if (!ak) {
    return (
      <EmptyState
        icon="bi-key"
        title="Answer key not found in this session"
        description="Resources live in memory for the current tab only. Create a new answer key or import a previously downloaded .json file."
        primaryAction={{ label: "Create Answer Key", href: "/answer-keys/new" }}
      />
    );
  }

  return <AnswerKeyEditor answerKey={ak} />;
}
