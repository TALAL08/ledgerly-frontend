export interface CustomerDto {
  id: string;
  name: string;
  company: string | null;
  phone: string | null;
  status: "Active" | "Inactive";
  /** What was owed when the record was added; fixed afterwards. Backends before Dec 28 2026 leave it out. */
  openingBalance?: number;
  /** Opening balance plus orders, minus payments. */
  balanceDue: number;
  lastActivityAt: string | null;
}

export type CustomerUpdateRequest = Pick<CustomerDto, "name" | "company" | "phone" | "status"> & {
  /** Only for backends that don't send `openingBalance`: they require the unchanged balance. */
  balanceDue?: number;
};

/** `balanceDue` becomes the opening balance. */
export type CustomerCreateRequest = CustomerUpdateRequest & { balanceDue: number };
