import { describe, expect, it } from "vitest";

import { formatAmount } from "@/utils/format";

describe("business workspace presentation helpers", () => {
  it("uses Pakistani rupees as the default display currency", () => {
    expect(formatAmount(1234.5)).toBe("PKR 1,234.5");
  });
});
