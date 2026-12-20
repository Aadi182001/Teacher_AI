import Link from "next/link";

interface EmptyStateProps {
  icon: string;
  title: string;
  description: string;
  primaryAction?: { label: string; href: string };
  secondaryAction?: React.ReactNode;
}

export function EmptyState({
  icon,
  title,
  description,
  primaryAction,
  secondaryAction,
}: EmptyStateProps) {
  return (
    <div className="tai-card p-4 p-md-5 text-center">
      <div
        className="tai-icon-badge bg-light text-secondary border mx-auto mb-3"
        style={{ width: 56, height: 56, fontSize: "1.5rem" }}
        aria-hidden="true"
      >
        <i className={`bi ${icon}`} />
      </div>
      <h2 className="h5 fw-semibold mb-1">{title}</h2>
      <p className="text-muted small mx-auto mb-3" style={{ maxWidth: 460 }}>
        {description}
      </p>
      <div className="d-flex flex-wrap justify-content-center gap-2">
        {primaryAction && (
          <Link href={primaryAction.href} className="btn btn-primary btn-sm px-3">
            {primaryAction.label}
          </Link>
        )}
        {secondaryAction}
      </div>
    </div>
  );
}
