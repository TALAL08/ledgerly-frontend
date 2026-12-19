import { useState } from "react";

export function useDeleteRecord() {
  const [target, setTarget] = useState<{ id: string; label: string } | null>(null);
  return {
    target,
    open: target !== null,
    openFor: (id: string, label: string) => setTarget({ id, label }),
    close: () => setTarget(null),
  };
}
