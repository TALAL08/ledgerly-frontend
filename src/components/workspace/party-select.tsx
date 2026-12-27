import { Check, ChevronDown } from "lucide-react";
import { useState } from "react";

import {
  Command,
  CommandEmpty,
  CommandGroup,
  CommandInput,
  CommandItem,
  CommandList,
} from "@/components/ui/command";
import { Popover, PopoverContent, PopoverTrigger } from "@/components/ui/popover";

export interface PartyOption {
  id: string;
  name: string;
  company?: string | null;
}

// cmdk item value of the "no party" row; every other row uses the party's id, so two parties
// with the same name stay separate.
const NONE = "none";

const partyLabel = (party: PartyOption): string =>
  party.company ? `${party.name} · ${party.company}` : party.name;

/** Every typed word must appear in the name or company; names starting with the text come first. */
export function matchParty(_value: string, search: string, keywords: string[] = []): number {
  const text = keywords.join(" ").toLowerCase();
  const query = search.trim().toLowerCase();
  if (!query.split(/\s+/).every((word) => text.includes(word))) return 0;
  return text.startsWith(query) ? 1 : 0.5;
}

/** Customer, vendor or category dropdown with a search box, for lists too long to scroll through. */
export function PartySelect({
  id,
  noun,
  plural = `${noun}s`,
  parties,
  value,
  onChange,
  placeholder,
  emptyLabel,
  invalid = false,
  loading = false,
}: {
  id: string;
  noun: string;
  /** When adding an "s" to the noun is not enough. */
  plural?: string;
  parties: readonly PartyOption[];
  /** Selected party id, or "" for none. */
  value: string;
  onChange: (id: string) => void;
  /** Shown while nothing is selected. */
  placeholder: string;
  /** Adds a first row that clears the selection, e.g. "All vendors". */
  emptyLabel?: string | undefined;
  invalid?: boolean;
  loading?: boolean;
}) {
  const [open, setOpen] = useState(false);
  const selected = parties.find((party) => party.id === value);

  function choose(next: string) {
    onChange(next);
    setOpen(false);
  }

  return (
    // Modal so the list can be scrolled with the wheel when the field sits inside a dialog.
    <Popover modal onOpenChange={setOpen} open={open}>
      <PopoverTrigger asChild>
        <button
          aria-expanded={open}
          aria-haspopup="listbox"
          aria-invalid={invalid || undefined}
          className={`flex h-10 w-full items-center justify-between gap-2 rounded-lg border bg-card px-3 text-left text-sm shadow-sm outline-none transition focus:ring-2 disabled:cursor-not-allowed disabled:opacity-60 ${
            invalid
              ? "border-destructive focus:border-destructive focus:ring-destructive/25"
              : "border-input focus:border-primary focus:ring-primary/25"
          }`}
          disabled={loading}
          id={id}
          type="button"
        >
          <span className={`truncate ${selected ? "" : "text-muted-foreground"}`}>
            {loading ? `Loading ${plural}…` : selected ? partyLabel(selected) : placeholder}
          </span>
          <ChevronDown aria-hidden="true" className="shrink-0 text-muted-foreground" size={15} />
        </button>
      </PopoverTrigger>
      <PopoverContent
        align="start"
        className="w-[var(--radix-popover-trigger-width)] min-w-[240px] p-0"
      >
        <Command defaultValue={value || NONE} filter={matchParty}>
          <CommandInput aria-label={`Search ${plural}`} placeholder={`Search ${plural}…`} />
          <CommandList>
            <CommandEmpty>No {noun} found.</CommandEmpty>
            <CommandGroup>
              {emptyLabel && (
                <CommandItem keywords={[emptyLabel]} onSelect={() => choose("")} value={NONE}>
                  <span className="truncate">{emptyLabel}</span>
                  {!value && <Check aria-hidden="true" className="ml-auto" />}
                </CommandItem>
              )}
              {parties.map((party) => (
                <CommandItem
                  key={party.id}
                  keywords={[party.name, party.company ?? ""]}
                  onSelect={() => choose(party.id)}
                  value={party.id}
                >
                  <span className="truncate">{partyLabel(party)}</span>
                  {party.id === value && <Check aria-hidden="true" className="ml-auto" />}
                </CommandItem>
              ))}
            </CommandGroup>
          </CommandList>
        </Command>
      </PopoverContent>
    </Popover>
  );
}
