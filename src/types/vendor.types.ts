export interface VendorDto {
  id: string;
  name: string;
  company: string | null;
  phone: string | null;
  status: "Active" | "Inactive";
  balanceDue: number;
}

export type VendorCreateRequest = Omit<VendorDto, "id">;
