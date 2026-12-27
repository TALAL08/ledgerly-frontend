import { useState } from "react";

import { ListSearchInput } from "@/components/common/list-controls";
import { PartyLink, type PartyKind } from "@/components/common/party-link";
import { formatAmount } from "@/utils/format";

export interface LedgerParty {
  id: string;
  name: string;
  company: string | null;
  phone: string | null;
  balanceDue: number;
}

const copy = {
  customer: { plural: "customers", owed: "Total dues", balance: "Dues", credit: "Credit" },
  vendor: { plural: "vendors", owed: "Total payable", balance: "Payable", credit: "Advance" },
} as const;

/** Everyone with what they owe (customers) or are owed (vendors), largest first. */
export function PartyBalances({ kind, parties }: { kind: PartyKind; parties: LedgerParty[] }) {
  const text = copy[kind];
  const [search, setSearch] = useState("");
  const [showAll, setShowAll] = useState(false);

  const withBalance = parties.filter((party) => party.balanceDue !== 0);
  const words = search.trim().toLowerCase().split(/\s+/);
  const shown = (showAll ? parties : withBalance)
    .filter((party) => {
      const haystack = `${party.name} ${party.company ?? ""} ${party.phone ?? ""}`.toLowerCase();
      return words.every((word) => haystack.includes(word));
    })
    .sort((a, b) => b.balanceDue - a.balanceDue || a.name.localeCompare(b.name));
  const owed = parties.reduce((sum, party) => sum + Math.max(0, party.balanceDue), 0);

  return (
    <section className="overflow-hidden rounded-2xl border border-border/80 bg-card shadow-sm">
      <div className="flex flex-col gap-4 border-b border-border/70 p-5 sm:flex-row sm:items-end sm:justify-between">
        <div className="sm:w-80">
          <ListSearchInput
            id="ledger-party-search"
            onChange={setSearch}
            placeholder="Search by name, company or phone"
            value={search}
          />
        </div>
        <div className="flex items-center gap-5">
          <div className="flex rounded-lg border border-border p-0.5 text-[11px] font-medium">
            {[
              { all: false, label: `With ${text.balance.toLowerCase()} (${withBalance.length})` },
              { all: true, label: `All (${parties.length})` },
            ].map((option) => (
              <button
                aria-pressed={showAll === option.all}
                className={`rounded-md px-3 py-1.5 transition ${
                  showAll === option.all
                    ? "bg-primary/10 text-primary"
                    : "text-muted-foreground hover:text-foreground"
                }`}
                key={option.label}
                onClick={() => setShowAll(option.all)}
                type="button"
              >
                {option.label}
              </button>
            ))}
          </div>
          <div className="text-right">
            <p className="text-[10px] text-muted-foreground">{text.owed}</p>
            <p className="text-[15px] font-semibold tabular-nums">{formatAmount(owed)}</p>
          </div>
        </div>
      </div>
      <div className="overflow-x-auto">
        <table className="w-full min-w-[560px] text-left">
          <thead className="bg-muted/45">
            <tr className="text-[10px] font-semibold uppercase tracking-[0.1em] text-muted-foreground">
              <th className="px-5 py-3 font-semibold">Name</th>
              <th className="px-4 py-3 font-semibold">Company</th>
              <th className="px-4 py-3 font-semibold">Phone</th>
              <th className="px-5 py-3 text-right font-semibold">{text.balance}</th>
            </tr>
          </thead>
          <tbody className="divide-y divide-border/60">
            {shown.map((party) => (
              <tr className="transition hover:bg-muted/35" key={party.id}>
                <td className="px-5 py-3 text-[12px] font-semibold">
                  <PartyLink id={party.id} kind={kind}>
                    {party.name}
                  </PartyLink>
                </td>
                <td className="px-4 py-3 text-[11px] text-muted-foreground">
                  {party.company || "—"}
                </td>
                <td className="px-4 py-3 text-[11px] text-muted-foreground">
                  {party.phone || "—"}
                </td>
                <td className="px-5 py-3 text-right text-[12px] font-semibold tabular-nums">
                  {formatAmount(Math.abs(party.balanceDue))}
                  {party.balanceDue < 0 && (
                    <span className="ml-1.5 rounded-full bg-success/10 px-2 py-0.5 text-[10px] text-success">
                      {text.credit}
                    </span>
                  )}
                </td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>
      {shown.length === 0 && (
        <p className="px-6 py-14 text-center text-xs text-muted-foreground">
          {search.trim()
            ? `No ${text.plural} match “${search.trim()}”.`
            : `No ${text.plural} have an outstanding balance.`}
        </p>
      )}
    </section>
  );
}
