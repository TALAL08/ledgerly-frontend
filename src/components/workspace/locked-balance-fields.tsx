import { Field, TextInput } from "@/components/workspace/record-form";
import { formatAmount } from "@/utils/format";

const lockedClasses = "cursor-not-allowed bg-muted text-muted-foreground shadow-none";

/** A saved customer's or vendor's balances, shown but not editable. */
export function LockedBalanceFields({
  kind,
  openingBalance,
  balance,
}: {
  kind: "customer" | "vendor";
  openingBalance: number;
  balance: number;
}) {
  const orders = kind === "customer" ? "sales" : "purchases";
  return (
    <>
      <Field
        hint={`Can't be edited: the ${kind}'s ledger starts from this amount, so changing it would change every balance after it.`}
        id={`${kind}-opening-balance`}
        label="Opening balance"
      >
        <TextInput
          aria-describedby={`${kind}-opening-balance-hint`}
          className={lockedClasses}
          disabled
          id={`${kind}-opening-balance`}
          value={formatAmount(openingBalance)}
        />
      </Field>
      <Field
        hint={`Can't be edited: it is worked out as opening balance + ${orders} − payments. To change it, add or correct a ${orders.slice(0, -1)} or payment.`}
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
