import React from "react";
import { apiErrorMessage, isApiError } from "../../lib/api";
import { Button, Skeleton } from "../ui";

export function LoadingState({
  label = "Loading"
}: {
  label?: string;
}) {
  return (
    <div className="state-card" role="status" aria-live="polite">
      <span className="state-spinner" aria-hidden="true" />
      <span>{label}</span>
    </div>
  );
}

export function BackgroundRefetchState() {
  return (
    <p className="refetch-status" role="status" aria-live="polite">
      <span className="state-spinner state-spinner-small" aria-hidden="true" />
      Updating...
    </p>
  );
}

export function LoadingStateSkeleton() {
  return (
    <div className="skeleton-stack" role="status" aria-label="Loading content">
      <Skeleton className="skeleton-heading" />
      <Skeleton />
      <Skeleton />
      <Skeleton className="skeleton-short" />
    </div>
  );
}

export function EmptyState({
  title,
  description,
  action
}: {
  title: string;
  description: string;
  action?: { label: string; onClick: () => void };
}) {
  return (
    <section className="state-card empty-state">
      <div className="state-icon" aria-hidden="true">-</div>
      <h2>{title}</h2>
      <p>{description}</p>
      {action ? (
        <Button type="button" variant="secondary" onClick={action.onClick}>
          {action.label}
        </Button>
      ) : null}
    </section>
  );
}

export function ErrorState({
  error,
  onRetry
}: {
  error: unknown;
  onRetry?: () => void;
}) {
  const apiError = isApiError(error) ? error : null;

  return (
    <section className="state-card error-state" role="alert">
      <h2>We couldn't load this information</h2>
      <p>{apiErrorMessage(error)}</p>
      {apiError?.validationDetails.length ? (
        <ul className="validation-list">
          {apiError.validationDetails.map((issue) => (
            <li key={`${issue.location}-${issue.path}`}>
              {issue.path}: {issue.message}
            </li>
          ))}
        </ul>
      ) : null}
      {apiError?.requestId ? (
        <p className="error-reference">Reference: {apiError.requestId}</p>
      ) : null}
      {onRetry ? (
        <Button type="button" variant="secondary" onClick={onRetry}>
          Try again
        </Button>
      ) : null}
    </section>
  );
}

export function MutationFeedback({
  message,
  kind = "success"
}: {
  message: string;
  kind?: "success" | "error";
}) {
  return (
    <p
      className={`inline-feedback inline-feedback-${kind}`}
      role={kind === "error" ? "alert" : "status"}
      aria-live={kind === "error" ? "assertive" : "polite"}
    >
      {message}
    </p>
  );
}
