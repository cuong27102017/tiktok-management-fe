import { apiClient } from '@/api/client';
import type {
  ApiToken,
  Category,
  CogsHistoryEntry,
  CreateApiTokenRequest,
  CreateApiTokenResponse,
  CreateCategoryRequest,
  CreateFeeConfigRequest,
  DashboardQueryParams,
  DashboardResponse,
  FeeConfigVersion,
  FeeSettingsResponse,
  LoginRequest,
  LoginResponse,
  OrderDetail,
  OrderOverrideRequest,
  OrdersQueryParams,
  OrderSummary,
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

// --- Fee Settings ---
export const feesApi = {
  getAll: () =>
    apiClient.get('/api/v1/settings/fees').then((r) => unwrapObject<FeeSettingsResponse>(r.data)),
  createVersion: (payload: CreateFeeConfigRequest) =>
    apiClient
      .post('/api/v1/settings/fees', payload)
      .then((r) => unwrapObject<FeeConfigVersion>(r.data)),
};

// --- Orders ---
export const ordersApi = {
  list: (params?: OrdersQueryParams) =>
    apiClient
      .get('/api/v1/orders', {
        params: {
          status: params?.status && params.status !== 'ALL' ? params.status : undefined,
          start_date: params?.start_date || undefined,
          end_date: params?.end_date || undefined,
          sku_id: params?.sku_id && params?.sku_id !== 'ALL' ? params.sku_id : undefined,
          search: params?.search || undefined,
        },
      })
      .then((r) => unwrapList<OrderSummary>(r.data)),
  getById: (id: string) =>
    apiClient.get(`/api/v1/orders/${id}`).then((r) => unwrapObject<OrderDetail>(r.data)),
  override: (id: string, payload: OrderOverrideRequest) =>
    apiClient
      .patch(`/api/v1/orders/${id}/override`, payload)
      .then((r) => unwrapObject<OrderDetail>(r.data)),
};

// --- Reports / Dashboard ---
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
      .then((r) => unwrapObject<DashboardResponse>(r.data)),
};
