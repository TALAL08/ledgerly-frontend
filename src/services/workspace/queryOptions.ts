import { queryOptions } from "@tanstack/react-query";

import { auditService } from "@/services/audit/auditService";
import { categoryService } from "@/services/category/categoryService";
import { dashboardService } from "@/services/dashboard/dashboardService";
import { customerService } from "@/services/customer/customerService";
import { paymentService } from "@/services/payment/paymentService";
import { productService } from "@/services/product/productService";
import { purchaseService } from "@/services/purchase/purchaseService";
import { reportService } from "@/services/reports/reportService";
import type { ListParams } from "@/types/common.types";
import type { TransactionReportType } from "@/types/report.types";
import { settingsService } from "@/services/settings/settingsService";
import { salesService } from "@/services/sales/salesService";
import { vendorService } from "@/services/vendor/vendorService";
import { userService } from "@/services/user/userService";

const staleTime = 30_000;

export const dashboardQueryOptions = () =>
  queryOptions({
    queryKey: ["dashboard", "summary"],
    queryFn: () => dashboardService.getSummary(),
    staleTime,
  });

export const customerPageQueryOptions = () =>
  queryOptions({
    queryKey: ["customers", "page"],
    queryFn: () => customerService.getPageData(),
    staleTime,
  });

export const vendorPageQueryOptions = () =>
  queryOptions({
    queryKey: ["vendors", "page"],
    queryFn: () => vendorService.getPageData(),
    staleTime,
  });

export const categoriesQueryOptions = () =>
  queryOptions({
    queryKey: ["categories"],
    queryFn: () => categoryService.getAll(),
    staleTime,
  });

export const productPageQueryOptions = () =>
  queryOptions({
    queryKey: ["products", "page"],
    queryFn: () => productService.getPageData(),
    staleTime,
  });

export const salesPageQueryOptions = () =>
  queryOptions({
    queryKey: ["sales", "page"],
    queryFn: () => salesService.getPageData(),
    staleTime,
  });

export const purchasePageQueryOptions = () =>
  queryOptions({
    queryKey: ["purchases", "page"],
    queryFn: () => purchaseService.getPageData(),
    staleTime,
  });

export const paymentPageQueryOptions = () =>
  queryOptions({
    queryKey: ["payments", "page"],
    queryFn: () => paymentService.getPageData(),
    staleTime,
  });

export const settingsQueryOptions = () =>
  queryOptions({
    queryKey: ["settings"],
    queryFn: () => settingsService.get(),
    staleTime,
  });

export const auditPageQueryOptions = (params: ListParams = { page: 1, pageSize: 20 }) =>
  queryOptions({
    queryKey: ["audit-logs", "page", params],
    queryFn: () => auditService.getAll(params),
    staleTime,
  });

export const usersListQueryOptions = () =>
  queryOptions({
    queryKey: ["users", "list"],
    queryFn: () => userService.list(),
    staleTime,
  });

export const userProfileQueryOptions = () =>
  queryOptions({
    queryKey: ["users", "current"],
    queryFn: () => userService.getCurrent(),
    staleTime,
  });

export const productPurchasesQueryOptions = (
  productId: string | undefined,
  from: string,
  to: string,
) =>
  queryOptions({
    queryKey: ["reports", "product-purchases", productId ?? "all", from, to],
    queryFn: () =>
      reportService.getProductPurchases({
        productId,
        from: from || undefined,
        to: to || undefined,
      }),
    staleTime,
  });

export const transactionReportQueryOptions = (
  type: TransactionReportType,
  from: string,
  to: string,
) =>
  queryOptions({
    queryKey: ["reports", "transactions", type, from, to],
    queryFn: () => reportService.getTransactions(type, from, to),
    staleTime,
  });
