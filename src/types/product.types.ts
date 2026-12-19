export interface ProductDto {
  id: string;
  name: string;
  sku: string;
  category: string;
  stockQuantity: number;
  reorderLevel: number;
  unitPrice: number;
  status: "In stock" | "Low stock" | "Out of stock" | '-';
}

export type ProductCreateRequest = Omit<ProductDto, "id">;
