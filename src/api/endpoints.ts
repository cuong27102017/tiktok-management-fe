import { apiClient } from '@/api/client';
import type {
  ApiToken,
  Category,
  CogsHistoryEntry,
  CreateApiTokenRequest,
  CreateApiTokenResponse,
  CreateCategoryRequest,
  DashboardQueryParams,
  DashboardResponse,
  LoginRequest,
  LoginResponse,
  OrderDetail,
  OrderOverrideRequest,
  OrdersQueryParams,
  OrderSummary,
  PaginatedResponse,
  PaginationMeta,
  Product,
  RefreshResponse,
  Sku,
  UpdateCategoryRequest,
  UpdateSkuCategoryRequest,
  UpdateSkuCogsRequest,
  UserProfile,
} from '@/types/api';

/**
 * Unwraps common NestJS response envelopes such as { data: T } or { success: true, data: T }.
 */
function unwrapObject<T>(payload: unknown): T {
  if (payload && typeof payload === 'object' && !Array.isArray(payload) && 'data' in payload) {
    const inner = (payload as { data: unknown }).data;
    if (inner !== undefined && inner !== null) {
      return inner as T;
    }
  }
  return payload as T;
}

/**
 * Unwraps list responses whether returned as a raw array T[],
 * paginated { items: T[], total } / { data: T[], meta }, or { data: { items: T[] } }.
 */
function unwrapList<T>(payload: unknown): T[] {
  if (Array.isArray(payload)) return payload as T[];
  if (!payload || typeof payload !== 'object') return [];

  const obj = payload as Record<string, unknown>;
  const candidateKeys = [
    'items',
    'data',
    'results',
    'rows',
    'orders',
    'skus',
    'products',
    'categories',
    'promotions',
    'logs',
    'tokens',
  ];

  for (const key of candidateKeys) {
    const val = obj[key];
    if (Array.isArray(val)) return val as T[];
  }

  if (obj.data && typeof obj.data === 'object' && !Array.isArray(obj.data)) {
    const nested = obj.data as Record<string, unknown>;
    for (const key of candidateKeys) {
      const val = nested[key];
      if (Array.isArray(val)) return val as T[];
    }
  }

  return [];
}

// --- Auth ---
export const authApi = {
  login: (payload: LoginRequest) =>
    apiClient.post('/api/v1/auth/login', payload).then((r) => unwrapObject<LoginResponse>(r.data)),
  refresh: () =>
    apiClient.post('/api/v1/auth/refresh').then((r) => unwrapObject<RefreshResponse>(r.data)),
  logout: () => apiClient.post('/api/v1/auth/logout').then((r) => r.data),
  me: () => apiClient.get('/api/v1/auth/me').then((r) => unwrapObject<UserProfile>(r.data)),
};

// --- API Tokens ---
export const apiTokensApi = {
  list: () =>
    apiClient.get('/api/v1/settings/api-tokens').then((r) => unwrapList<ApiToken>(r.data)),
  create: (payload: CreateApiTokenRequest) =>
    apiClient
      .post('/api/v1/settings/api-tokens', payload)
      .then((r) => unwrapObject<CreateApiTokenResponse>(r.data)),
  revoke: (id: string) =>
    apiClient
      .delete(`/api/v1/settings/api-tokens/${id}`)
      .then((r) => unwrapObject<{ id: string; revoked_at: string }>(r.data)),
};

// --- Catalog ---
export const catalogApi = {
  listCategories: () =>
    apiClient.get('/api/v1/categories').then((r) => unwrapList<Category>(r.data)),
  createCategory: (payload: CreateCategoryRequest) =>
    apiClient.post('/api/v1/categories', payload).then((r) => unwrapObject<Category>(r.data)),
  updateCategory: (id: string, payload: UpdateCategoryRequest) =>
    apiClient
      .patch(`/api/v1/categories/${id}`, payload)
      .then((r) => unwrapObject<Category>(r.data)),
  listProducts: () => apiClient.get('/api/v1/products').then((r) => unwrapList<Product>(r.data)),
  listSkus: () => apiClient.get('/api/v1/skus').then((r) => unwrapList<Sku>(r.data)),
  updateSkuCategory: (id: string, payload: UpdateSkuCategoryRequest) =>
    apiClient
      .patch(`/api/v1/skus/${id}/category`, payload)
      .then((r) => unwrapObject<Sku>(r.data)),
  updateSkuCogs: (id: string, payload: UpdateSkuCogsRequest) =>
    apiClient.post(`/api/v1/skus/${id}/cogs`, payload).then((r) => unwrapObject<Sku>(r.data)),
  getSkuCogsHistory: (id: string) =>
    apiClient
      .get(`/api/v1/skus/${id}/cogs-history`)
      .then((r) => unwrapList<CogsHistoryEntry>(r.data)),
};

// --- Orders ---
function normalizeOrderItem(raw: Record<string, unknown>) {
  const cat = (raw.category as Record<string, unknown> | null | undefined) || null;
  return {
    id: String(raw.id ?? ''),
    sku_id: String(raw.sku_id ?? ''),
    platform_sku_id: (raw.platform_sku_id as string | null) ?? null,
    seller_sku: String(raw.seller_sku ?? ''),
    raw_sku_name: String(raw.raw_sku_name ?? ''),
    category_id: String(raw.category_id ?? cat?.id ?? ''),
    category_name: String(raw.category_name ?? cat?.name ?? '—'),
    quantity: Number(raw.quantity ?? 0),
    actual_unit_price: Number(raw.actual_unit_price ?? 0),
    unit_cogs_snapshot: Number(raw.unit_cogs_snapshot ?? 0),
    commission_rate_snapshot: Number(raw.commission_rate_snapshot ?? 0),
    line_revenue: Number(raw.line_revenue ?? 0),
    line_cogs: Number(raw.line_cogs ?? 0),
    line_commission_fee: Number(raw.line_commission_fee ?? 0),
  };
}

function normalizeOrderSummary(raw: Record<string, unknown>): OrderSummary {
  const rawItems = Array.isArray(raw.items) ? (raw.items as Record<string, unknown>[]) : [];
  const items = rawItems.map(normalizeOrderItem);

  const skuCodes = Array.isArray(raw.sku_codes)
    ? (raw.sku_codes as string[])
    : Array.from(new Set(items.map((i) => i.seller_sku).filter(Boolean)));

  const categoryIds = Array.isArray(raw.category_ids)
    ? (raw.category_ids as string[])
    : Array.from(new Set(items.map((i) => i.category_id).filter(Boolean)));

  const totalRevenue = Number(raw.total_revenue ?? raw.revenue_total ?? 0);
  const totalCogs = Number(raw.total_cogs ?? raw.cogs_total ?? 0);
  const commissionFee = Number(raw.commission_fee ?? raw.commission_fee_total ?? 0);
  const transactionFee = Number(raw.transaction_fee ?? raw.transaction_fee_total ?? 0);
  const fixedFees = Number(raw.fixed_fees ?? raw.fixed_fee_total ?? 0);
  const returnShippingCost = Number(raw.return_shipping_cost ?? 0);
  const totalFees =
    raw.total_fees !== undefined && raw.total_fees !== null
      ? Number(raw.total_fees)
      : commissionFee + transactionFee + fixedFees + returnShippingCost;

  return {
    id: String(raw.id ?? ''),
    platform_order_id: String(raw.platform_order_id ?? ''),
    status: (raw.status as OrderSummary['status']) ?? 'SHIPPING',
    ordered_at: String(raw.ordered_at ?? ''),
    completed_at: (raw.completed_at as string | null) ?? null,
    refunded_at: (raw.refunded_at as string | null) ?? null,
    return_reason: (raw.return_reason as string | null) ?? null,
    item_count: Number(raw.item_count ?? items.length),
    sku_codes: skuCodes,
    category_ids: categoryIds,
    total_revenue: totalRevenue,
    gross_amount:
      raw.gross_amount !== undefined && raw.gross_amount !== null
        ? Number(raw.gross_amount)
        : null,
    total_cogs: totalCogs,
    commission_fee: commissionFee,
    transaction_fee: transactionFee,
    fixed_fees: fixedFees,
    total_fees: totalFees,
    return_shipping_cost: returnShippingCost,
    net_profit: Number(raw.net_profit ?? 0),
    has_zero_cogs: Boolean(raw.has_zero_cogs ?? raw.has_zero_cogs_warning ?? false),
    is_manual_override: Boolean(raw.is_manual_override ?? false),
  };
}

function normalizeOrderDetail(raw: Record<string, unknown>): OrderDetail {
  const summary = normalizeOrderSummary(raw);
  const rawItems = Array.isArray(raw.items) ? (raw.items as Record<string, unknown>[]) : [];
  return {
    ...summary,
    transaction_fee_rate_snap: Number(raw.transaction_fee_rate_snap ?? 0),
    processing_fee_snap: Number(raw.processing_fee_snap ?? 0),
    packaging_fee_snap: Number(raw.packaging_fee_snap ?? 0),
    other_program_fee_snap: Number(raw.other_program_fee_snap ?? 0),
    items: rawItems.map(normalizeOrderItem),
    ledger_entries: Array.isArray(raw.ledger_entries)
      ? (raw.ledger_entries as OrderDetail['ledger_entries'])
      : [],
    audit_logs: Array.isArray(raw.audit_logs)
      ? (raw.audit_logs as OrderDetail['audit_logs'])
      : [],
  };
}

export const ordersApi = {
  list: (params?: OrdersQueryParams): Promise<PaginatedResponse<OrderSummary>> =>
    apiClient
      .get('/api/v1/orders', {
        params: {
          status: params?.status && params.status !== 'ALL' ? params.status : undefined,
          start_date: params?.start_date || undefined,
          end_date: params?.end_date || undefined,
          sku_id: params?.sku_id && params?.sku_id !== 'ALL' ? params.sku_id : undefined,
          search: params?.search || undefined,
          page: params?.page,
          limit: params?.limit,
        },
      })
      .then((r) => {
        const items = unwrapList<Record<string, unknown>>(r.data).map(normalizeOrderSummary);
        const rawMeta =
          r.data && typeof r.data === 'object' && 'meta' in r.data
            ? (r.data.meta as Partial<PaginationMeta>)
            : undefined;
        const limit = Number(rawMeta?.limit ?? params?.limit ?? Math.max(items.length, 20));
        const total = Number(rawMeta?.total ?? items.length);
        const page = Number(rawMeta?.page ?? params?.page ?? 1);
        const total_pages = Number(
          rawMeta?.total_pages ?? Math.max(1, Math.ceil(total / Math.max(limit, 1))),
        );
        return {
          data: items,
          meta: { total, page, limit, total_pages },
        };
      }),
  getById: (id: string) =>
    apiClient
      .get(`/api/v1/orders/${id}`)
      .then((r) => normalizeOrderDetail(unwrapObject<Record<string, unknown>>(r.data))),
  override: (id: string, payload: OrderOverrideRequest) =>
    apiClient
      .patch(`/api/v1/orders/${id}/override`, payload)
      .then((r) => normalizeOrderDetail(unwrapObject<Record<string, unknown>>(r.data))),
};

// --- Reports / Dashboard ---
function normalizeKpi(raw: Record<string, unknown> | null | undefined) {
  const obj = raw || {};
  const revenue = Number(obj.revenue ?? 0);
  const netProfit = Number(obj.net_profit ?? 0);
  return {
    revenue,
    cogs: Number(obj.cogs ?? 0),
    total_fees: Number(obj.total_fees ?? 0),
    return_shipping_cost: Number(obj.return_shipping_cost ?? 0),
    net_profit: netProfit,
    profit_margin_rate:
      obj.profit_margin_rate !== undefined
        ? Number(obj.profit_margin_rate)
        : revenue > 0
          ? netProfit / revenue
          : 0,
    order_count: Number(obj.order_count ?? 0),
  };
}

function normalizeDashboard(raw: Record<string, unknown>): DashboardResponse {
  const filters = (raw.filters as Record<string, unknown> | undefined) || {};
  const summary = raw.summary as Record<string, Record<string, unknown>> | undefined;

  // Real backend returns { summary: { expected (= actual + in_transit), actual, in_transit } }
  // Use actual + in_transit so summing actual + expected never double-counts completed orders.
  const actualRaw = summary ? summary.actual : (raw.actual as Record<string, unknown> | undefined);
  const expectedRaw = summary
    ? (summary.in_transit ?? summary.expected)
    : (raw.expected as Record<string, unknown> | undefined);

  const rawSeries = Array.isArray(raw.series) ? (raw.series as Record<string, unknown>[]) : [];
  const series = rawSeries.map((pt) => {
    const ptActual = pt.actual as Record<string, unknown> | undefined;
    const ptInTransit = pt.in_transit as Record<string, unknown> | undefined;
    const ptExpected = pt.expected as Record<string, unknown> | undefined;

    if (ptActual || ptInTransit || ptExpected) {
      const exp = ptInTransit ?? ptExpected ?? {};
      const act = ptActual ?? {};
      return {
        period: String(pt.period ?? ''),
        expected_revenue: Number(exp.revenue ?? 0),
        actual_revenue: Number(act.revenue ?? 0),
        expected_profit: Number(exp.net_profit ?? 0),
        actual_profit: Number(act.net_profit ?? 0),
        expected_fees: Number(exp.total_fees ?? 0),
        actual_fees: Number(act.total_fees ?? 0),
        expected_cogs: Number(exp.cogs ?? 0),
        actual_cogs: Number(act.cogs ?? 0),
      };
    }

    return {
      period: String(pt.period ?? ''),
      expected_revenue: Number(pt.expected_revenue ?? 0),
      actual_revenue: Number(pt.actual_revenue ?? 0),
      expected_profit: Number(pt.expected_profit ?? 0),
      actual_profit: Number(pt.actual_profit ?? 0),
      expected_fees: Number(pt.expected_fees ?? 0),
      actual_fees: Number(pt.actual_fees ?? 0),
      expected_cogs: Number(pt.expected_cogs ?? 0),
      actual_cogs: Number(pt.actual_cogs ?? 0),
    };
  });

  return {
    start_date: String(raw.start_date ?? filters.start_date ?? ''),
    end_date: String(raw.end_date ?? filters.end_date ?? ''),
    group_by: ((raw.group_by ?? filters.group_by) as 'day' | 'month') ?? 'day',
    expected: normalizeKpi(expectedRaw),
    actual: normalizeKpi(actualRaw),
    series,
    by_category: Array.isArray(raw.by_category)
      ? (raw.by_category as DashboardResponse['by_category'])
      : [],
    zero_cogs_order_count: Number(raw.zero_cogs_order_count ?? 0),
  };
}

export const reportsApi = {
  getDashboard: (params: DashboardQueryParams) =>
    apiClient
      .get('/api/v1/reports/dashboard', {
        params: {
          start_date: params.start_date,
          end_date: params.end_date,
          group_by: params.group_by,
          category_id:
            params.category_id && params.category_id !== 'ALL' ? params.category_id : undefined,
        },
      })
      .then((r) => normalizeDashboard(unwrapObject<Record<string, unknown>>(r.data))),
};
