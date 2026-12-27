export interface CategoryDto {
  id: string;
  name: string;
  /** How many products use it; a category in use cannot be deleted. */
  productCount: number;
}
