import type { ReactNode } from "react";

import { ProductLink } from "@/components/common/product-link";
import type { ReportItemDto } from "@/types/report.types";
import { formatAmount, formatKg } from "@/utils/format";

export const itemKg = (item: ReportItemDto): string =>
  item.weightKg > 0 ? formatKg(item.weightKg) : "—";

export const itemPrice = (item: ReportItemDto): string =>
  `${formatAmount(item.price)} ${item.priceUnit === "kg" ? "/kg" : "/unit"}`;

/** Product, kg and price table cells; a bill with several products gets one line per product. */
export function ItemCells({ items }: { items: ReportItemDto[] }) {
  const lines = (render: (item: ReportItemDto) => ReactNode) =>
    items.map((item, index) => (
      <span className="block whitespace-nowrap leading-5" key={index}>
        {render(item)}
      </span>
    ));
  return (
    <>
      <td className="px-4 py-3 text-[12px]">
        {lines((item) => (
          <ProductLink id={item.productId}>{item.product}</ProductLink>
        ))}
      </td>
      <td className="px-4 py-3 text-right text-[12px] tabular-nums">{lines(itemKg)}</td>
      <td className="px-4 py-3 text-right text-[12px] tabular-nums">{lines(itemPrice)}</td>
    </>
  );
}

export function ItemHeadings() {
  return (
    <>
      <th className="px-4 py-3 font-semibold">Product</th>
      <th className="px-4 py-3 text-right font-semibold">Kg</th>
      <th className="px-4 py-3 text-right font-semibold">Price</th>
    </>
  );
}
