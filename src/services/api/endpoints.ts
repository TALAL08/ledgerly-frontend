export const endpoints = {
  auth: {
    login: "/auth/login",
    refreshToken: "/auth/refresh-token",
    logout: "/auth/logout",
  },
  customers: {
    list: "/customers",
    byId: (id: string) => `/customers/${id}`,
    ledger: (id: string) => `/customers/${id}/ledger`,
    statement: (id: string) => `/customers/${id}/statement`,
  },
  vendors: {
    list: "/vendors",
    byId: (id: string) => `/vendors/${id}`,
    ledger: (id: string) => `/vendors/${id}/ledger`,
    statement: (id: string) => `/vendors/${id}/statement`,
  },
  categories: {
    list: "/categories",
    byId: (id: string) => `/categories/${id}`,
  },
  products: {
    list: "/products",
    byId: (id: string) => `/products/${id}`,
  },
  sales: {
    list: "/sales",
    byId: (id: string) => `/sales/${id}`,
    payments: (id: string) => `/sales/${id}/payments`,
  },
  purchases: {
    list: "/purchases",
    byId: (id: string) => `/purchases/${id}`,
    payments: (id: string) => `/purchases/${id}/payments`,
    receive: (id: string) => `/purchases/${id}/receive`,
  },
  payments: {
    list: "/payments",
    byId: (id: string) => `/payments/${id}`,
  },
  dashboard: {
    summary: "/dashboard/summary",
  },
  reports: {
    sales: "/reports/sales",
    purchases: "/reports/purchases",
    outstanding: "/reports/outstanding",
    transactions: "/reports/transactions",
    productPurchases: "/reports/product-purchases",
  },
  settings: "/settings",
  users: {
    list: "/users",
    current: "/users/me",
  },
  auditLogs: "/audit-logs",
} as const;
