import {
  AlertDialog,
  AlertDialogAction,
  AlertDialogCancel,
  AlertDialogContent,
  AlertDialogDescription,
  AlertDialogFooter,
  AlertDialogHeader,
  AlertDialogTitle,
} from "@/components/ui/alert-dialog";
import { useState } from "react";

export function DeleteRecordDialog({
  open,
  onOpenChange,
  recordLabel,
  description = "This permanently removes the record from your workspace. This cannot be undone.",
  pending,
  error,
  onDelete,
}: {
  open: boolean;
  onOpenChange: (open: boolean) => void;
  recordLabel: string;
  /** Replaces the default warning when deleting has other effects. */
  description?: string;
  pending: boolean;
  error: string | null;
  onDelete: () => void;
}) {
  return (
    <AlertDialog open={open} onOpenChange={onOpenChange}>
      <AlertDialogContent>
        <AlertDialogHeader>
          <AlertDialogTitle className="text-[17px]">Delete {recordLabel}?</AlertDialogTitle>
          <AlertDialogDescription className="text-xs leading-5">
            {description}
          </AlertDialogDescription>
        </AlertDialogHeader>
        {error && (
          <p className="text-xs leading-5 text-destructive" role="alert">
            {error}
          </p>
        )}
        <AlertDialogFooter>
          <AlertDialogCancel disabled={pending}>Cancel</AlertDialogCancel>
          <AlertDialogAction
            className="bg-destructive text-white hover:bg-destructive/90"
            disabled={pending}
            onClick={(event) => {
              event.preventDefault();
              onDelete();
            }}
          >
            {pending ? "Deleting…" : "Delete"}
          </AlertDialogAction>
        </AlertDialogFooter>
      </AlertDialogContent>
    </AlertDialog>
  );
}

export function useDeleteRecord() {
  const [target, setTarget] = useState<{ id: string; label: string } | null>(null);
  return {
    target,
    open: target !== null,
    openFor: (id: string, label: string) => setTarget({ id, label }),
    close: () => setTarget(null),
  };
}
