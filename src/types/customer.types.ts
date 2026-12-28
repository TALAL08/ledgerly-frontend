export interface CustomerDto {
  id: string;
  name: string;
  company: string | null;
  phone: string | null;
  status: "Active" | "Inactive";
  /** What was owed when the record was added; fixed afterwards. */
  openingBalance: number;
  /** Opening balance plus orders, minus payments. */
  balanceDue: number;
  lastActivityAt: string | null;
}

export type CustomerUpdateRequest = Pick<CustomerDto, "name" | "company" | "phone" | "status">;

/** `balanceDue` becomes the opening balance. */
export type CustomerCreateRequest = CustomerUpdateRequest & { balanceDue: number };
