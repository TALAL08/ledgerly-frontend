export interface CustomerDto {
  id: string;
  name: string;
  company: string | null;
  phone: string | null;
  status: "Active" | "Inactive";
  balanceDue: number;
  lastActivityAt: string | null;
}

export type CustomerCreateRequest = Omit<CustomerDto, "id">;
