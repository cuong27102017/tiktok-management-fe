// ============================================================================
// Core Domain & API Contracts (aligned with Engineering Spec v1.0)
// - Monetary values: integer VND (BIGINT in PostgreSQL)
// - Percentages / Rates: decimal 0..1 (NUMERIC(5,4), e.g., 0.1500 = 15.00%)
// - Timestamps: ISO 8601 with +07:00 (Asia/Ho_Chi_Minh)
// ============================================================================

export type Permission =
  | 'settings:read'
  | 'settings:write'
  | 'sync:read'
  | 'sync:write'
  | 'catalog:read'
  | 'catalog:write'
  | 'cogs:read'
  | 'cogs:write'
  | 'promotions:read'
  | 'orders:read'
  | 'orders:override'
  | 'reports:read';

export interface UserProfile {
  id: string;
  username: string;
  full_name: string;
  role: 'ADMIN' | 'STAFF' | 'VIEWER';
  permissions: Permission[];
}

export interface LoginRequest {
  username: string;
  password: string;
}

export interface LoginResponse {
  access_token: string;
  user: UserProfile;
}

export interface RefreshResponse {
  access_token: string;
}

// --- API Tokens ---
export interface ApiToken {
  id: string;
  name: string;
  token_prefix: string;
  created_by: string;
  created_at: string;
  last_used_at: string | null;
  revoked_at: string | null;
}

export interface CreateApiTokenRequest {
  name: string;
}

export interface CreateApiTokenResponse {
  token: ApiToken;
  plain_token: string; // Shown once only
}

// --- Catalog: Categories, Products, SKUs ---
export interface Category {
  id: string;
  code: string;
  name: string;
  description: string | null;
  default_commission_rate: number; // e.g., 0.0800 = 8.00%
  sku_count: number;
  created_at: string;
}

export interface CreateCategoryRequest {
  code: string;
  name: string;
  description?: string;
  default_commission_rate: number;
}

export interface UpdateCategoryRequest {
  name?: string;
  description?: string;
  default_commission_rate?: number;
}

export interface Product {
  id: string;
  platform_product_id: string;
  name: string;
  is_active: boolean;
  sku_count: number;
  updated_at: string;
}

export interface Sku {
  id: string;
  product_id: string;
  product_name: string;
  platform_product_id: string;
  platform_sku_id: string | null;
  seller_sku: string;
  variant_name: string;
  variant_attributes: Record<string, string>;
  category_id: string | null;
  category_name: string | null;
  listed_price: number; // VND integer
  current_cogs: number; // VND integer
  is_active: boolean;
  updated_at: string;
}

export interface UpdateSkuCategoryRequest {
  category_id: string;
}

export interface UpdateSkuCogsRequest {
  cogs_amount: number;
  note?: string;
}

export interface CogsHistoryEntry {
  id: string;
  sku_id: string;
  previous_cogs: number;
  cogs_amount: number;
  note: string | null;
  changed_by: string;
  created_at: string;
}

// --- Fee Settings ---
export interface CategoryCommissionSetting {
  category_id: string;
  category_name: string;
  commission_rate: number; // NUMERIC(5,4)
}

export interface FeeConfigVersion {
  id: string;
  version_number: number;
  is_active: boolean;
  effective_from: string;
  transaction_fee_rate: number; // e.g. 0.0500 (5%)
  processing_fee: number; // VND integer
  packaging_fee: number; // VND integer
  other_program_rate: number; // e.g. 0.0300 (3% Freeship Xtra)
  other_program_fixed: number; // VND integer
  category_commissions: CategoryCommissionSetting[];
  note: string | null;
  created_by: string;
  created_at: string;
}

export interface FeeSettingsResponse {
  active: FeeConfigVersion;
  history: FeeConfigVersion[];
}

export interface CreateFeeConfigRequest {
  transaction_fee_rate: number;
  processing_fee: number;
  packaging_fee: number;
  other_program_rate: number;
  other_program_fixed: number;
  category_commissions: Array<{
    category_id: string;
    commission_rate: number;
  }>;
  note?: string;
}

// --- Orders & Financial Ledger ---
export type OrderStatus = 'SHIPPING' | 'COMPLETED' | 'RETURNED';
export type LedgerScope = 'EXPECTED' | 'ACTUAL';
export type LedgerEntryType =
  | 'ORDER_RECOGNITION'
  | 'RETURN_REVERSAL'
  | 'RETURN_COST_ONLY'
  | 'MANUAL_ADJUSTMENT';

export interface OrderItem {
  id: string;
  sku_id: string;
  platform_sku_id: string | null;
  seller_sku: string;
  raw_sku_name: string;
  category_id: string;
  category_name: string;
  quantity: number;
  actual_unit_price: number;
  unit_cogs_snapshot: number;
  commission_rate_snapshot: number;
  line_revenue: number;
  line_cogs: number;
  line_commission_fee: number;
}

export interface LedgerEntry {
  id: string;
  order_id: string;
  platform_order_id: string;
  scope: LedgerScope;
  entry_type: LedgerEntryType;
  recognized_date: string; // YYYY-MM-DD (UTC+7)
  revenue_delta: number;
  cogs_delta: number;
  commission_fee_delta: number;
  transaction_fee_delta: number;
  fixed_fee_delta: number;
  return_shipping_cost_delta: number;
  profit_delta: number;
  is_voided: boolean;
  note: string | null;
  created_at: string;
}

export interface OrderAuditLog {
  id: string;
  order_id: string;
  changed_by: string;
  reason: string;
  changes: Record<string, { old: number | string; new: number | string }>;
  created_at: string;
}

export interface OrderSummary {
  id: string;
  platform_order_id: string;
  status: OrderStatus;
  ordered_at: string;
  completed_at: string | null;
  refunded_at: string | null;
  return_reason: string | null;
  item_count: number;
  sku_codes: string[];
  category_ids: string[];
  total_revenue: number;
  gross_amount?: number | null;
  total_cogs: number;
  commission_fee: number;
  transaction_fee: number;
  fixed_fees: number;
  total_fees?: number;
  return_shipping_cost: number;
  net_profit: number;
  has_zero_cogs: boolean;
  is_manual_override: boolean;
}

export interface OrderDetail extends OrderSummary {
  transaction_fee_rate_snap: number;
  processing_fee_snap: number;
  packaging_fee_snap: number;
  other_program_fee_snap: number;
  items: OrderItem[];
  ledger_entries: LedgerEntry[];
  audit_logs: OrderAuditLog[];
}

export interface OrderOverrideRequest {
  total_revenue?: number;
  total_cogs?: number;
  commission_fee?: number;
  transaction_fee?: number;
  fixed_fees?: number;
  return_shipping_cost?: number;
  reason: string;
}

export interface PaginationMeta {
  total: number;
  page: number;
  limit: number;
  total_pages: number;
}

export interface PaginatedResponse<T> {
  data: T[];
  meta: PaginationMeta;
}

export interface OrdersQueryParams {
  status?: OrderStatus | 'ALL';
  start_date?: string;
  end_date?: string;
  sku_id?: string;
  search?: string;
  page?: number;
  limit?: number;
}

// --- Promotions & Simulation ---
export interface PromotionItem {
  id: string;
  sku_id: string;
  seller_sku: string;
  product_name: string;
  variant_name: string;
  category_name: string | null;
  listed_price: number;
  promo_price: number;
  current_cogs: number;
}

export interface Promotion {
  id: string;
  platform_promo_id: string;
  name: string;
  promo_type: string;
  start_at: string;
  end_at: string;
  status: 'UPCOMING' | 'ACTIVE' | 'ENDED';
  items: PromotionItem[];
}

export interface PromotionSimulationRow {
  promotion_id: string;
  promotion_name: string;
  promo_type: string;
  sku_id: string;
  seller_sku: string;
  product_name: string;
  variant_name: string;
  category_name: string;
  listed_price: number;
  promo_price: number;
  discount_rate: number;
  current_cogs: number;
  commission_rate: number;
  commission_fee: number;
  transaction_fee: number;
  fixed_fees: number;
  total_fees: number;
  estimated_profit: number;
  profit_margin_rate: number;
  has_zero_cogs: boolean;
}

export interface PromotionSimulationResponse {
  active_fee_version: number;
  rows: PromotionSimulationRow[];
}

// --- Sync Logs ---
export type SyncEntityType = 'PRODUCTS' | 'PROMOTIONS' | 'ORDERS';

export interface SyncErrorItem {
  reference_id: string;
  error_code: 'SKU_NOT_FOUND' | 'SKU_MISSING_CATEGORY' | 'VALIDATION_ERROR' | string;
  message: string;
}

export interface SyncLog {
  id: string;
  sync_type: SyncEntityType;
  extension_version: string;
  total: number;
  success_count: number;
  failed_count: number;
  inserted: number;
  updated: number;
  error_details: SyncErrorItem[];
  triggered_by: string;
  created_at: string;
}

// --- Reports / Dashboard ---
export interface KpiSummary {
  revenue: number;
  cogs: number;
  total_fees: number;
  return_shipping_cost: number;
  net_profit: number;
  profit_margin_rate: number;
  order_count: number;
}

export interface DashboardTimePoint {
  period: string; // YYYY-MM-DD or YYYY-MM
  expected_revenue: number;
  actual_revenue: number;
  expected_profit: number;
  actual_profit: number;
  expected_fees: number;
  actual_fees: number;
  expected_cogs: number;
  actual_cogs: number;
}

export interface DashboardCategoryPoint {
  category_id: string;
  category_name: string;
  expected_revenue: number;
  actual_revenue: number;
  expected_profit: number;
  actual_profit: number;
}

export interface DashboardResponse {
  start_date: string;
  end_date: string;
  group_by: 'day' | 'month';
  expected: KpiSummary;
  actual: KpiSummary;
  series: DashboardTimePoint[];
  by_category: DashboardCategoryPoint[];
  zero_cogs_order_count: number;
}

export interface DashboardQueryParams {
  start_date: string;
  end_date: string;
  group_by: 'day' | 'month';
  category_id?: string;
}
