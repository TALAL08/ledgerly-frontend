import { useQuery } from "@tanstack/react-query";
import type { ReactNode } from "react";

import { Field, TextInput } from "@/components/workspace/record-form";
import { customerService } from "@/services/customer/customerService";
import { vendorService } from "@/services/vendor/vendorService";
import { formatAmount } from "@/utils/format";

const lockedClasses = "cursor-not-allowed bg-muted text-muted-foreground shadow-none";

/** The opening balance is always the first ledger entry. */
async function fetchOpeningBalance(kind: "customer" | "vendor", id: string): Promise<number> {
  const service = kind === "customer" ? customerService : vendorService;
  const ledger = await service.getLedger(id, { page: 1, pageSize: 1 });
  const entry = ledger.items.find((item) => item.reference === "OPENING");
  if (!entry) throw new Error("The ledger has no opening balance entry.");
  return entry.debit - entry.credit;
}

/** A saved customer's or vendor's balances. Shown but not editable, unless given `openingField`. */
export function LockedBalanceFields({
  kind,
  id,
  openingBalance,
  balance,
  openingField,
}: {
  kind: "customer" | "vendor";
  id: string;
  /** Missing when the backend is older than this screen; then read from the ledger. */
  openingBalance: number | undefined;
  balance: number;
  /** The input to show while the opening balance can still be corrected. */
  openingField: ReactNode | undefined;
}) {
  const orders = kind === "customer" ? "sales" : "purchases";
  const order = kind === "customer" ? "sale" : "purchase";
  const fromLedger = useQuery({
    queryKey: [`${kind}s`, "opening-balance", id],
    queryFn: () => fetchOpeningBalance(kind, id),
    enabled: openingBalance === undefined,
  });
  const opening = openingBalance ?? fromLedger.data;
  const openingText =
    opening !== undefined
      ? formatAmount(opening)
      : fromLedger.isError
        ? "Couldn't load. Open the ledger to see it."
        : "Loading…";
  return (
    <>
      {openingField ?? (
        <Field
          hint={`Can only be edited before the first ${order} or payment. After that, changing it would change every balance in the ${kind}'s ledger.`}
          id={`${kind}-opening-balance`}
          label="Opening balance"
        >
          <TextInput
            aria-describedby={`${kind}-opening-balance-hint`}
            className={lockedClasses}
            disabled
            id={`${kind}-opening-balance`}
            value={openingText}
          />
        </Field>
      )}
      <Field
        hint={`Can't be edited: it is worked out as opening balance + ${orders} − payments. To change it, add or correct a ${order} or payment.`}
        id={`${kind}-total-balance`}
        label="Total balance"
      >
        <TextInput
          aria-describedby={`${kind}-total-balance-hint`}
          className={lockedClasses}
          disabled
          id={`${kind}-total-balance`}
          value={formatAmount(balance)}
        />
      </Field>
    </>
  );
}
