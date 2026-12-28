export interface VendorDto {
  id: string;
  name: string;
  company: string | null;
  phone: string | null;
  status: "Active" | "Inactive";
  /** What was owed when the record was added; fixed afterwards. */
  openingBalance: number;
  /** Opening balance plus orders, minus payments. */
  balanceDue: number;
}

export type VendorUpdateRequest = Pick<VendorDto, "name" | "company" | "phone" | "status">;

/** `balanceDue` becomes the opening balance. */
export type VendorCreateRequest = VendorUpdateRequest & { balanceDue: number };
