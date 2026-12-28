import { type ReactNode } from "react";
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
} from "@/components/ui/dialog";

export interface RecordFormDialogProps {
  open: boolean;
  onOpenChange: (open: boolean) => void;
  title: string;
  description: string;
  submitLabel: string;
  pendingLabel: string;
  pending: boolean;
  error: string | null;
  children: ReactNode;
  onSubmit: () => void;
}

export function RecordFormDialog({
  open,
  onOpenChange,
  title,
  description,
  submitLabel,
  pendingLabel,
  pending,
  error,
  children,
  onSubmit,
}: RecordFormDialogProps) {
  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent className="max-h-[92vh] max-w-lg overflow-y-auto">
        <DialogHeader>
          <DialogTitle className="text-[17px] tracking-[-0.02em]">{title}</DialogTitle>
          <DialogDescription className="text-xs leading-5">{description}</DialogDescription>
        </DialogHeader>
        {error && (
          <div
            className="flex items-start gap-2.5 rounded-xl border border-destructive/25 bg-destructive/10 px-4 py-3"
            role="alert"
          >
            <p className="text-xs leading-5 text-destructive">{error}</p>
          </div>
        )}
        <form
          className="space-y-4"
          onSubmit={(event) => {
            event.preventDefault();
            onSubmit();
          }}
        >
          {children}
          <DialogFooter className="sticky bottom-0 gap-2 bg-background pt-2">
            <button
              className="inline-flex h-10 items-center justify-center rounded-lg border border-input bg-card px-4 text-sm font-medium shadow-sm transition hover:bg-muted"
              onClick={() => onOpenChange(false)}
              type="button"
            >
              Cancel
            </button>
            <button
              className="inline-flex h-10 items-center justify-center rounded-lg bg-primary px-4 text-sm font-semibold text-primary-foreground transition hover:bg-primary/90 disabled:cursor-not-allowed disabled:opacity-60"
              disabled={pending}
              type="submit"
            >
              {pending ? pendingLabel : submitLabel}
            </button>
          </DialogFooter>
        </form>
      </DialogContent>
    </Dialog>
  );
}

export interface FieldProps {
  label: string;
  id: string;
  children: ReactNode;
  hint?: string;
}

export function Field({ label, id, children, hint }: FieldProps) {
  return (
    <div>
      <label className="mb-1.5 block text-xs font-semibold" htmlFor={id}>
        {label}
      </label>
      {children}
      {hint && (
        <p className="mt-1 text-[10px] text-muted-foreground" id={`${id}-hint`}>
          {hint}
        </p>
      )}
    </div>
  );
}

const inputClasses =
  "h-10 w-full rounded-lg border border-input bg-card px-3 text-sm shadow-sm outline-none transition focus:border-primary focus:ring-2 focus:ring-primary/25";

export function TextInput(props: React.InputHTMLAttributes<HTMLInputElement>) {
  return <input {...props} className={`${inputClasses} ${props.className ?? ""}`} />;
}

export function SelectInput(props: React.SelectHTMLAttributes<HTMLSelectElement>) {
  return <select {...props} className={`${inputClasses} ${props.className ?? ""}`} />;
}

export function fieldError(message: string | undefined): string | undefined {
  return message && message.trim() ? message : undefined;
}

export function FormFieldError({ id, message }: { id: string; message: string | undefined }) {
  if (!message) return null;
  return (
    <p className="mt-1 text-[11px] font-medium text-destructive" id={id} role="alert">
      {message}
    </p>
  );
}

export const invalidInputClasses =
  "border-destructive focus:border-destructive focus:ring-destructive/25";
