import { describe, expect, it } from "vitest";

import { matchParty } from "@/components/workspace/party-select";

const score = (search: string, ...keywords: string[]) => matchParty("id", search, keywords);

describe("matchParty", () => {
  it("matches words in any order across name and company, ignoring case", () => {
    expect(score("traders ALI", "Ali Khan", "Khan Traders")).toBeGreaterThan(0);
  });

  it("does not match scattered letters", () => {
    expect(score("akn", "Ali Khan")).toBe(0);
  });

  it("ranks names that start with the search first", () => {
    expect(score("ali", "Ali Khan")).toBeGreaterThan(score("ali", "Khan Ali"));
  });
});
