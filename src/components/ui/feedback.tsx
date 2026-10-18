"use client";

import React, { useEffect, useRef, useState, useSyncExternalStore, useId } from "react";
import { createPortal } from "react-dom";
import { AlertCircle, AlertTriangle, CheckCircle2, Inbox, Info, Loader2, RefreshCw, X } from "lucide-react";
import axios from "axios";

export type ToastKind = "success" | "error" | "info" | "warning";

export interface ToastMessage {
  id: number;
  kind: ToastKind;
  message: string;
}

let messages: ToastMessage[] = [];
let nextId = 0;
const listeners = new Set<() => void>();
const emptyMessages: ToastMessage[] = [];

export interface ConfirmOptions {
  title?: string;
  message: string;
  confirmLabel?: string;
  cancelLabel?: string;
  variant?: "danger" | "default";
}

interface ConfirmationRequest {
  title: string;
  message: string;
  confirmLabel: string;
  cancelLabel: string;
  variant: "danger" | "default";
  resolve: (confirmed: boolean) => void;
}

let confirmations: ConfirmationRequest[] = [];
const emptyConfirmations: ConfirmationRequest[] = [];

const subscribe = (listener: () => void) => {
  listeners.add(listener);
  return () => {
    listeners.delete(listener);
  };
};

const emit = () => listeners.forEach((listener) => listener());

export function dismiss(id: number) {
  messages = messages.filter((item) => item.id !== id);
  emit();
}

function notify(kind: ToastKind, message: string) {
  const id = ++nextId;
  messages = [...messages.slice(-4), { id, kind, message }];
  emit();
  const timeout = kind === "error" ? 8000 : 4500;
  setTimeout(() => dismiss(id), timeout);
}

export const toast = {
  success: (message: string) => notify("success", message),
  error: (message: string) => notify("error", message),
  info: (message: string) => notify("info", message),
  warning: (message: string) => notify("warning", message),
};

export function confirmAction(optionsOrMessage: string | ConfirmOptions): Promise<boolean> {
  const opts = typeof optionsOrMessage === "string" ? { message: optionsOrMessage } : optionsOrMessage;
  return new Promise((resolve) => {
    confirmations = [
      ...confirmations,
      {
        title: opts.title || "Confirm Action",
        message: opts.message,
        confirmLabel: opts.confirmLabel || "Confirm",
        cancelLabel: opts.cancelLabel || "Cancel",
        variant: opts.variant || "danger",
        resolve,
      },
    ];
    emit();
  });
}

function resolveConfirmation(confirmed: boolean) {
  const request = confirmations[0];
  confirmations = confirmations.slice(1);
  emit();
  request?.resolve(confirmed);
}

export function getErrorMessage(error: unknown, fallback = "Something went wrong. Please try again."): string {
  if (axios.isAxiosError(error)) {
    if (error.code === "ECONNABORTED" || error.code === "ETIMEDOUT") {
      return "The request timed out. Please check your connection and try again.";
    }
    const detail = error.response?.data?.detail;
    if (typeof detail === "string") return detail;
    if (Array.isArray(detail)) {
      return detail.map((item) => (typeof item?.msg === "string" ? item.msg : "Invalid input")).join(". ");
    }
    if (error.response?.data?.message) {
      return String(error.response.data.message);
    }
    if (!error.response) {
      return "Unable to reach the server. Please verify your backend connection.";
    }
  }
  if (error instanceof Error) {
    return error.message;
  }
  return fallback;
}

export function ToastProvider({ children }: { children: React.ReactNode }) {
  const items = useSyncExternalStore(subscribe, () => messages, () => emptyMessages);
  const requests = useSyncExternalStore(subscribe, () => confirmations, () => emptyConfirmations);
  const [toastTarget, setToastTarget] = useState<HTMLElement | null>(null);

  useEffect(() => {
    const updateTarget = () => {
      const openDialog = Array.from(document.querySelectorAll("dialog[open]")).at(-1) as HTMLElement | undefined;
      setToastTarget(openDialog || document.body);
    };
    const observer = new MutationObserver(updateTarget);
    observer.observe(document.body, { subtree: true, childList: true, attributes: true, attributeFilter: ["open"] });
    queueMicrotask(updateTarget);
    return () => observer.disconnect();
  }, []);

  const getToastIcon = (kind: ToastKind) => {
    switch (kind) {
      case "success":
        return <CheckCircle2 size={18} className="text-emerald-400 shrink-0 mt-0.5" />;
      case "error":
        return <AlertCircle size={18} className="text-rose-400 shrink-0 mt-0.5" />;
      case "warning":
        return <AlertTriangle size={18} className="text-amber-400 shrink-0 mt-0.5" />;
      case "info":
      default:
        return <Info size={18} className="text-cyan-400 shrink-0 mt-0.5" />;
    }
  };

  const viewport = (
    <div className="toast-stack" aria-label="Notifications" role="region">
      {items.map((item) => (
        <div
          key={item.id}
          className={`toast toast-${item.kind} flex items-start gap-3 p-4 rounded-xl border bg-[#141a20]/95 backdrop-blur-md shadow-2xl text-slate-100 text-sm animate-fade-in-up`}
          role={item.kind === "error" ? "alert" : "status"}
        >
          {getToastIcon(item.kind)}
          <p className="flex-1 m-0 break-words leading-relaxed text-[13px]">{item.message}</p>
          <button
            type="button"
            className="text-slate-400 hover:text-slate-100 p-0.5 rounded transition"
            aria-label="Dismiss notification"
            onClick={() => dismiss(item.id)}
          >
            <X size={15} />
          </button>
        </div>
      ))}
    </div>
  );

  return (
    <>
      {children}
      <Modal open={requests.length > 0} title={requests[0]?.title || "Confirm Action"} onClose={() => resolveConfirmation(false)}>
        <div className="confirmation-content space-y-4 p-5">
          <p className="text-slate-300 text-sm leading-relaxed">{requests[0]?.message}</p>
          <div className="dialog-footer flex justify-end gap-3 pt-4 border-t border-slate-800">
            <button
              autoFocus
              type="button"
              className="btn-secondary px-4 py-2 text-xs rounded-lg font-medium text-slate-300 hover:text-slate-100 bg-slate-900 border border-slate-800 cursor-pointer transition-colors"
              onClick={() => resolveConfirmation(false)}
            >
              {requests[0]?.cancelLabel || "Cancel"}
            </button>
            <button
              type="button"
              className={`px-4 py-2 text-xs rounded-lg font-bold cursor-pointer transition-colors ${
                requests[0]?.variant === "default"
                  ? "bg-emerald-500 hover:bg-emerald-400 text-slate-950"
                  : "bg-rose-600 hover:bg-rose-500 text-white"
              }`}
              onClick={() => resolveConfirmation(true)}
            >
              {requests[0]?.confirmLabel || "Confirm"}
            </button>
          </div>
        </div>
      </Modal>
      {toastTarget && createPortal(viewport, toastTarget)}
    </>
  );
}

export function LoadingState({ label, message = "Loading data…" }: { label?: string; message?: string }) {
  const displayLabel = label || message;
  return (
    <div className="loading-state flex flex-col gap-4 p-6 rounded-xl bg-[#0f1418]/60 border border-slate-800/80" role="status" aria-live="polite">
      <span className="inline-flex items-center gap-2.5 text-xs font-semibold uppercase tracking-wider text-emerald-400">
        <Loader2 className="animate-spin" size={17} />
        {displayLabel}
      </span>
      <div className="skeleton h-4 w-1/3 rounded bg-slate-800/60" />
      <div className="skeleton h-16 w-full rounded-lg bg-slate-800/40" />
      <div className="skeleton h-16 w-full rounded-lg bg-slate-800/40" />
    </div>
  );
}

export function PageLoading({ message = "Loading workspace…" }: { message?: string }) {
  return (
    <div className="flex flex-col items-center justify-center min-h-[55vh] gap-3.5" role="status" aria-live="polite">
      <div className="relative">
        <div className="animate-spin rounded-full h-9 w-9 border-2 border-slate-800 border-t-emerald-400" />
        <div className="absolute inset-0 m-auto h-2 w-2 rounded-full bg-emerald-400 animate-ping" />
      </div>
      <p className="text-xs font-semibold tracking-wider uppercase text-slate-400 animate-pulse">{message}</p>
    </div>
  );
}

export function ErrorState({ title = "Unable to load data", message, onRetry }: { title?: string; message: string; onRetry?: () => void }) {
  return (
    <div className="error-state flex flex-wrap items-center gap-4 p-5 rounded-xl bg-rose-950/20 border border-rose-900/40 text-rose-300" role="alert">
      <AlertCircle size={22} className="text-rose-400 shrink-0" />
      <div className="flex-1 min-w-[200px]">
        <h2 className="text-sm font-bold text-rose-200">{title}</h2>
        <p className="text-xs text-rose-300/90 mt-1 leading-relaxed">{message}</p>
      </div>
      {onRetry && (
        <button
          type="button"
          className="btn-secondary inline-flex items-center gap-2 px-3 py-1.5 text-xs rounded-lg font-semibold bg-slate-900 hover:bg-slate-800 text-slate-200 border border-slate-700 cursor-pointer"
          onClick={onRetry}
        >
          <RefreshCw size={14} />
          Try again
        </button>
      )}
    </div>
  );
}

export function EmptyState({
  title,
  description,
  action,
  icon,
}: {
  title: string;
  description?: string;
  action?: React.ReactNode;
  icon?: React.ReactNode;
}) {
  return (
    <div className="empty-state flex flex-col items-center justify-center text-center p-8 sm:p-12 rounded-2xl bg-[#0d1216]/50 border border-slate-800/80 gap-3">
      <div className="empty-icon p-3.5 rounded-2xl bg-slate-900/80 text-emerald-400 border border-slate-800/90 mb-1">
        {icon || <Inbox size={24} />}
      </div>
      <h2 className="text-base font-bold text-slate-200">{title}</h2>
      {description && <p className="text-xs text-slate-400 max-w-sm leading-relaxed">{description}</p>}
      {action && <div className="mt-2">{action}</div>}
    </div>
  );
}

export function Modal({
  open,
  onClose,
  title,
  children,
  busy = false,
}: {
  open: boolean;
  onClose: () => void;
  title: string;
  children: React.ReactNode;
  busy?: boolean;
}) {
  const ref = useRef<HTMLDialogElement>(null);
  const titleId = useId();

  useEffect(() => {
    const dialog = ref.current;
    if (!open || !dialog) return;
    const previous = document.activeElement as HTMLElement | null;
    if (!dialog.open) {
      dialog.showModal();
    }
    const overflow = document.body.style.overflow;
    document.body.style.overflow = "hidden";
    return () => {
      if (dialog.open) {
        dialog.close();
      }
      document.body.style.overflow = overflow;
      previous?.focus();
    };
  }, [open]);

  if (!open) return null;

  return (
    <dialog
      ref={ref}
      className="workspace-dialog z-50 rounded-2xl bg-[#12171c] text-slate-100 border border-slate-800/90 p-0 shadow-2xl max-w-lg w-full backdrop:bg-black/75 backdrop:backdrop-blur-sm"
      aria-labelledby={titleId}
      onCancel={(event) => {
        event.preventDefault();
        if (!busy) onClose();
      }}
    >
      <div className="dialog-header flex items-center justify-between px-6 py-4 border-b border-slate-800 bg-[#151c22]">
        <h2 id={titleId} className="text-base font-bold text-slate-100">
          {title}
        </h2>
        <button
          type="button"
          className="icon-button text-slate-400 hover:text-slate-100 p-1 rounded-lg transition"
          onClick={onClose}
          disabled={busy}
          aria-label="Close dialog"
        >
          <X size={18} />
        </button>
      </div>
      <div className="dialog-body p-6">{children}</div>
    </dialog>
  );
}
