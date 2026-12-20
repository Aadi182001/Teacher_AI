"use client";

import { useParams } from "next/navigation";
import { useSessionWorkspace } from "@/lib/workspace/session-store";
import { QuestionPaperEditor } from "@/components/question-paper/QuestionPaperEditor";
import { EmptyState } from "@/components/common/EmptyState";

export default function QuestionPaperDetailPage() {
  const params = useParams<{ id: string }>();
  const { getQuestionPaper } = useSessionWorkspace();
  const paper = getQuestionPaper(params.id);

  if (!paper) {
    return (
      <EmptyState
        icon="bi-file-earmark-x"
        title="Question paper not found in this session"
        description="Because there is no database connected yet, papers exist only in the active browser tab. Create a new paper or import a previously downloaded .json file from Session Workspace."
        primaryAction={{ label: "Create Question Paper", href: "/question-papers/new" }}
      />
    );
  }

  return <QuestionPaperEditor paper={paper} />;
}
