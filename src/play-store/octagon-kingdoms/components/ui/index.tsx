"use client";

import type { ButtonHTMLAttributes, ReactNode } from "react";

function cx(...parts: Array<string | false | null | undefined>): string {
  return parts.filter(Boolean).join(" ");
}

export function Button({
  variant = "default",
  className,
  children,
  ...props
}: ButtonHTMLAttributes<HTMLButtonElement> & {
  variant?: "default" | "primary" | "danger" | "ghost";
}) {
  return (
    <button
      type={props.type ?? "button"}
      className={cx(
        "ok-btn",
        variant === "primary" && "ok-btn-primary",
        variant === "danger" && "ok-btn-danger",
        variant === "ghost" && "ok-btn-ghost",
        className,
      )}
      {...props}
    >
      {children}
    </button>
  );
}

export function Panel({
  className,
  children,
  variant = "wood",
}: {
  className?: string;
  children: ReactNode;
  variant?: "wood" | "parchment";
}) {
  return (
    <div
      className={cx(
        variant === "parchment" ? "ok-parchment p-4" : "ok-panel p-4",
        className,
      )}
    >
      {children}
    </div>
  );
}

export function PageHeader({
  eyebrow,
  title,
  description,
  actions,
}: {
  eyebrow?: string;
  title: ReactNode;
  description?: ReactNode;
  actions?: ReactNode;
}) {
  return (
    <header className="ok-panel ok-turn-banner flex flex-wrap items-center justify-between gap-4 px-4 py-4 sm:px-5 sm:py-5">
      <div className="min-w-0 max-w-3xl">
        {eyebrow ? (
          <p className="flex items-center gap-2 text-[9px] font-bold uppercase tracking-[0.24em] text-[var(--ok-gold-dim)]">
            <span>◆</span>
            {eyebrow}
            <span>◆</span>
          </p>
        ) : null}
        <h1 className="ok-title mt-1 text-2xl font-bold sm:text-3xl">{title}</h1>
        {description ? (
          <p className="mt-1.5 text-xs leading-5 text-[var(--ok-text-dim)]">
            {description}
          </p>
        ) : null}
      </div>
      {actions ? (
        <div className="flex flex-wrap items-center gap-2">{actions}</div>
      ) : null}
    </header>
  );
}

export function SectionTitle({
  children,
  className,
}: {
  children: ReactNode;
  className?: string;
}) {
  return (
    <h2 className={cx("ok-section-title", className)}>{children}</h2>
  );
}

export function Tabs<T extends string>({
  tabs,
  value,
  onChange,
  label,
}: {
  tabs: Array<{ id: T; label: ReactNode }>;
  value: T;
  onChange: (value: T) => void;
  label?: string;
}) {
  return (
    <div role="tablist" aria-label={label} className="flex flex-wrap gap-1.5">
      {tabs.map((tab) => {
        const active = tab.id === value;
        return (
          <button
            key={tab.id}
            type="button"
            role="tab"
            aria-selected={active}
            onClick={() => onChange(tab.id)}
            className={cx("ok-btn px-3 py-1.5 text-xs", active && "ok-btn-primary")}
          >
            {tab.label}
          </button>
        );
      })}
    </div>
  );
}

export function Modal({
  open,
  title,
  onClose,
  children,
  footer,
}: {
  open: boolean;
  title: ReactNode;
  onClose?: () => void;
  children: ReactNode;
  footer?: ReactNode;
}) {
  if (!open) return null;
  return (
    <div
      className="fixed inset-0 z-50 flex items-center justify-center bg-black/70 p-4"
      role="dialog"
      aria-modal="true"
      aria-label={typeof title === "string" ? title : undefined}
    >
      <div className="ok-panel flex max-h-[90vh] w-full max-w-lg flex-col overflow-hidden">
        <div className="flex items-center justify-between gap-3 border-b border-[var(--ok-border)] px-4 py-3">
          <h2 className="ok-title text-base font-bold">{title}</h2>
          {onClose ? (
            <Button variant="ghost" onClick={onClose} aria-label="Close dialog">
              ✕
            </Button>
          ) : null}
        </div>
        <div className="ok-scroll flex-1 overflow-y-auto p-4">{children}</div>
        {footer ? (
          <div className="flex flex-wrap justify-end gap-2 border-t border-[var(--ok-border)] px-4 py-3">
            {footer}
          </div>
        ) : null}
      </div>
    </div>
  );
}

export function Field({
  label,
  hint,
  error,
  children,
  htmlFor,
}: {
  label: ReactNode;
  hint?: ReactNode;
  error?: ReactNode;
  children: ReactNode;
  htmlFor?: string;
}) {
  return (
    <div className="flex flex-col gap-0.5">
      <label className="ok-label" htmlFor={htmlFor}>
        {label}
      </label>
      {children}
      {hint ? (
        <span className="text-[11px] leading-4 text-[var(--ok-text-dim)]">{hint}</span>
      ) : null}
      {error ? (
        <span className="text-[11px] leading-4 text-red-300">{error}</span>
      ) : null}
    </div>
  );
}

export function Banner({
  kind = "info",
  children,
  action,
  role = "status",
}: {
  kind?: "info" | "error" | "warning" | "success";
  children: ReactNode;
  action?: ReactNode;
  role?: "status" | "alert";
}) {
  return (
    <div className={cx("ok-banner", `ok-banner-${kind}`)} role={role}>
      <div className="flex-1">{children}</div>
      {action}
    </div>
  );
}

export function StatPips({
  value,
  max,
  color = "#7bc96f",
  label,
}: {
  value: number;
  max: number;
  color?: string;
  label?: string;
}) {
  return (
    <span
      className="inline-flex items-center gap-0.5"
      role="img"
      aria-label={label ?? `${value} of ${max} life`}
    >
      {Array.from({ length: max }, (_, index) => (
        <span
          key={index}
          className="inline-block h-1.5 w-1.5 rounded-full border"
          style={{
            backgroundColor: index < value ? color : "transparent",
            borderColor: index < value ? "rgba(0,0,0,0.45)" : "rgba(255,255,255,0.3)",
          }}
        />
      ))}
    </span>
  );
}

export { cx };
