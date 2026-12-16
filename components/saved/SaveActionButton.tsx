"use client";

import { authUnavailableMessage } from "@/lib/auth/status";

type SaveActionButtonProps = {
  label: string;
  disabledLabel?: string;
  className?: string;
};

export function SaveActionButton({
  label,
  disabledLabel,
  className,
}: SaveActionButtonProps) {
  return (
    <button
      type="button"
      onClick={() => alert(authUnavailableMessage)}
      className={
        className ??
        "inline-flex h-10 items-center justify-center rounded-md border border-border-strong px-3 text-sm font-medium text-primary transition hover:bg-card-subtle focus:outline-none focus:ring-2 focus:ring-info   "
      }
      aria-label={disabledLabel ?? label}
    >
      {label}
    </button>
  );
}
