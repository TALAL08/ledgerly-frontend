export interface ProductDto {
  id: string;
  name: string;
  sku: string;
  /** Null only on older products that were never given one. */
  categoryId: string | null;
  /** Category name, or "" without one. */
  category: string;
  stockQuantity: number;
  reorderLevel: number;
  unitPrice: number;
  status: "In stock" | "Low stock" | "Out of stock" | "-";
}

export type ProductCreateRequest = Omit<ProductDto, "id" | "category">;
