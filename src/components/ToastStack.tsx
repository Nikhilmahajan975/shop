import { X } from 'lucide-react';
import type { ToastMessage } from '../types';

interface ToastStackProps {
  toasts: ToastMessage[];
  onDismiss: (id: string) => void;
}

export function ToastStack({ toasts, onDismiss }: ToastStackProps) {
  if (toasts.length === 0) return null;

  return (
    <div
      className="fixed right-5 bottom-5 z-50 flex flex-col gap-2 no-print"
      aria-live="polite"
    >
      {toasts.map((toast) => {
        const toneText =
          toast.tone === 'error'
            ? 'text-[#B91C1C]'
            : toast.tone === 'success'
              ? 'text-[#15803D]'
              : 'text-[#0F172A]';
        return (
          <div
            key={toast.id}
            className="flex min-w-[260px] max-w-sm items-center justify-between gap-4 rounded-lg border border-[#CBD5E1] bg-white px-4 py-3 text-sm"
          >
            <span className={`font-medium ${toneText}`}>{toast.message}</span>
            <button
              type="button"
              onClick={() => onDismiss(toast.id)}
              className="text-[#64748B] transition-colors hover:text-[#0F172A] shrink-0 cursor-pointer"
              aria-label="Dismiss notification"
            >
              <X className="h-4 w-4" />
            </button>
          </div>
        );
      })}
    </div>
  );
}
