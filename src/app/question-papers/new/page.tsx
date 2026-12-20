import Link from "next/link";
import { QuestionPaperSetupForm } from "@/components/question-paper/QuestionPaperSetupForm";

export default function NewQuestionPaperPage() {
  return (
    <div className="d-flex flex-column gap-3">
      <div>
        <Link href="/question-papers" className="small text-decoration-none text-muted">
          <i className="bi bi-arrow-left me-1" />
          Back to Question Papers
        </Link>
        <h1 className="h4 fw-bold text-tai-primary mt-1 mb-1">Create Question Paper</h1>
        <p className="text-muted small mb-0">
          Follow the guided workflow: Basic Info → Chapters & Notes → Blueprint → Review & Generate.
        </p>
      </div>
      <QuestionPaperSetupForm />
    </div>
  );
}
