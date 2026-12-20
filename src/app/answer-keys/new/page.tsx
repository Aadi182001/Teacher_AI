import { Suspense } from "react";
import Link from "next/link";
import { AnswerKeySetupForm } from "@/components/answer-key/AnswerKeySetupForm";

export default function NewAnswerKeyPage() {
  return (
    <div className="d-flex flex-column gap-3">
      <div>
        <Link href="/answer-keys" className="small text-decoration-none text-muted">
          <i className="bi bi-arrow-left me-1" />
          Back to Answer Keys
        </Link>
        <h1 className="h4 fw-bold text-tai-primary mt-1 mb-1">Create Answer Key</h1>
        <p className="text-muted small mb-0">
          Link directly to a Question Paper in your session to keep question wording, numbering,
          and maximum marks synchronized.
        </p>
      </div>
      <Suspense fallback={<div className="tai-card p-4 small text-muted">Loading setup form…</div>}>
        <AnswerKeySetupForm />
      </Suspense>
    </div>
  );
}
