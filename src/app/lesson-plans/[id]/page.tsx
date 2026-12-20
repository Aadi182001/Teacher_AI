"use client";

import { useParams } from "next/navigation";
import { useSessionWorkspace } from "@/lib/workspace/session-store";
import { LessonPlanEditor } from "@/components/lesson-plan/LessonPlanEditor";
import { EmptyState } from "@/components/common/EmptyState";

export default function LessonPlanDetailPage() {
  const params = useParams<{ id: string }>();
  const { getLessonPlan } = useSessionWorkspace();
  const plan = getLessonPlan(params.id);

  if (!plan) {
    return (
      <EmptyState
        icon="bi-journal-x"
        title="Lesson plan not found in this session"
        description="Resources exist only in the active browser tab until database persistence is added. Create a new plan or import a previously downloaded .json file."
        primaryAction={{ label: "Create Lesson Plan", href: "/lesson-plans/new" }}
      />
    );
  }

  return <LessonPlanEditor plan={plan} />;
}
