import Link from "next/link";
import { LessonPlanSetupForm } from "@/components/lesson-plan/LessonPlanSetupForm";

export default function NewLessonPlanPage() {
  return (
    <div className="d-flex flex-column gap-3">
      <div>
        <Link href="/lesson-plans" className="small text-decoration-none text-muted">
          <i className="bi bi-arrow-left me-1" />
          Back to Lesson Plans
        </Link>
        <h1 className="h4 fw-bold text-tai-primary mt-1 mb-1">Create Lesson Plan</h1>
        <p className="text-muted small mb-0">
          Choose planning mode, curriculum topic, and available teaching time to draft an editable
          classroom plan.
        </p>
      </div>
      <LessonPlanSetupForm />
    </div>
  );
}
