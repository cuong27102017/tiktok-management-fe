import { http, HttpResponse, delay } from 'msw';
import {
  initialApiTokens,
  initialCategories,
  initialCogsHistory,
  initialFeeVersions,
  initialOrders,
  initialProducts,
  initialPromotions,
  initialSkus,
  initialSyncLogs,
  mockAdminUser,
} from '@/mocks/data';
import type {
  ApiToken,
  Category,
  CogsHistoryEntry,
  CreateApiTokenRequest,
  CreateCategoryRequest,
  CreateFeeConfigRequest,
  DashboardCategoryPoint,
  DashboardResponse,
  DashboardTimePoint,
  FeeConfigVersion,
  KpiSummary,
  LedgerEntry,
  LoginRequest,
  OrderDetail,
  OrderOverrideRequest,
  OrderSummary,
  PromotionSimulationRow,
  Sku,
  UpdateCategoryRequest,
  UpdateSkuCategoryRequest,
  UpdateSkuCogsRequest,
} from '@/types/api';

// In-memory mutable state for interactive mock session
let categories: Category[] = structuredClone(initialCategories);
let skus: Sku[] = structuredClone(initialSkus);
const products = structuredClone(initialProducts);
const cogsHistory: Record<string, CogsHistoryEntry[]> = structuredClone(initialCogsHistory);
let feeVersions: FeeConfigVersion[] = structuredClone(initialFeeVersions);
let apiTokens: ApiToken[] = structuredClone(initialApiTokens);
const promotions = structuredClone(initialPromotions);
let orders: OrderDetail[] = structuredClone(initialOrders);
const syncLogs = structuredClone(initialSyncLogs);

const MOCK_AUTH_KEY = 'inoxtik_mock_logged_in';

function nowIsoVN(): string {
  const now = new Date();
  const vnTime = new Date(now.getTime() + 7 * 60 * 60 * 1000);
  return vnTime.toISOString().replace('Z', '+07:00').slice(0, 19) + '+07:00';
}

function toOrderSummary(order: OrderDetail): OrderSummary {
  const {
    transaction_fee_rate_snap: _a,
    processing_fee_snap: _b,
    packaging_fee_snap: _c,
    other_program_fee_snap: _d,
    items: _e,
    ledger_entries: _f,
    audit_logs: _g,
    ...summary
  } = order;
  return summary;
}

function emptyKpi(): KpiSummary {
  return {
    revenue: 0,
    cogs: 0,
    total_fees: 0,
    return_shipping_cost: 0,
    net_profit: 0,
    profit_margin_rate: 0,
    order_count: 0,
  };
}

export const handlers = [
  // ==========================================================================
  // AUTH
  // ==========================================================================
  http.post('*/api/v1/auth/login', async ({ request }) => {
    await delay(250);
    const body = (await request.json()) as LoginRequest;
    if (!body.username || !body.password) {
      return HttpResponse.json(
        { message: 'Vui lòng nhập đầy đủ tên đăng nhập và mật khẩu.' },
        { status: 400 },
      );
    }
    if (body.username !== 'admin' || body.password !== 'admin123') {
      return HttpResponse.json(
        { message: 'Tên đăng nhập hoặc mật khẩu không chính xác. (Demo: admin / admin123)' },
        { status: 401 },
      );
    }
    localStorage.setItem(MOCK_AUTH_KEY, '1');
    return HttpResponse.json({
      access_token: 'mock-jwt-access-token-' + Date.now(),
      user: mockAdminUser,
    });
  }),

  http.post('*/api/v1/auth/refresh', async () => {
    await delay(100);
    if (localStorage.getItem(MOCK_AUTH_KEY) !== '1') {
      return HttpResponse.json({ message: 'Refresh token hết hạn' }, { status: 401 });
    }
    return HttpResponse.json({
      access_token: 'mock-jwt-refreshed-' + Date.now(),
    });
  }),

  http.post('*/api/v1/auth/logout', async () => {
    await delay(100);
    localStorage.removeItem(MOCK_AUTH_KEY);
    return HttpResponse.json({ ok: true });
  }),

  http.get('*/api/v1/auth/me', async () => {
    await delay(100);
    if (localStorage.getItem(MOCK_AUTH_KEY) !== '1') {
      return HttpResponse.json({ message: 'Unauthorized' }, { status: 401 });
    }
    return HttpResponse.json(mockAdminUser);
  }),

  // ==========================================================================
  // API TOKENS
  // ==========================================================================
  http.get('*/api/v1/settings/api-tokens', async () => {
    await delay(150);
    return HttpResponse.json(apiTokens);
  }),

  http.post('*/api/v1/settings/api-tokens', async ({ request }) => {
    await delay(200);
    const body = (await request.json()) as CreateApiTokenRequest;
    const randHex = Array.from({ length: 32 }, () =>
      Math.floor(Math.random() * 16).toString(16),
    ).join('');
    const plainToken = `ttx_live_${randHex}`;
    const newToken: ApiToken = {
      id: `tok-${Date.now()}`,
      name: body.name.trim(),
      token_prefix: plainToken.slice(0, 15),
      created_by: mockAdminUser.full_name,
      created_at: nowIsoVN(),
      last_used_at: null,
      revoked_at: null,
    };
    apiTokens = [newToken, ...apiTokens];
    return HttpResponse.json({ token: newToken, plain_token: plainToken }, { status: 201 });
  }),

  http.delete('*/api/v1/settings/api-tokens/:id', async ({ params }) => {
    await delay(150);
    const { id } = params as { id: string };
    const revokedAt = nowIsoVN();
    apiTokens = apiTokens.map((t) => (t.id === id ? { ...t, revoked_at: revokedAt } : t));
    return HttpResponse.json({ id, revoked_at: revokedAt });
  }),

  // ==========================================================================
  // CATALOG (Categories, Products, SKUs, COGS)
  // ==========================================================================
  http.get('*/api/v1/categories', async () => {
    await delay(120);
    const updated = categories.map((c) => ({
      ...c,
      sku_count: skus.filter((s) => s.category_id === c.id).length,
    }));
    return HttpResponse.json(updated);
  }),

  http.post('*/api/v1/categories', async ({ request }) => {
    await delay(200);
    const body = (await request.json()) as CreateCategoryRequest;
    const newCat: Category = {
      id: `cat-${Date.now()}`,
      code: body.code.toUpperCase().trim(),
      name: body.name.trim(),
      description: body.description?.trim() || null,
      default_commission_rate: body.default_commission_rate,
      sku_count: 0,
      created_at: nowIsoVN(),
    };
    categories = [...categories, newCat];
    return HttpResponse.json(newCat, { status: 201 });
  }),

  http.patch('*/api/v1/categories/:id', async ({ params, request }) => {
    await delay(150);
    const { id } = params as { id: string };
    const body = (await request.json()) as UpdateCategoryRequest;
    let updatedCat: Category | null = null;
    categories = categories.map((c) => {
      if (c.id === id) {
        updatedCat = {
          ...c,
          name: body.name ?? c.name,
          description: body.description !== undefined ? body.description : c.description,
          default_commission_rate: body.default_commission_rate ?? c.default_commission_rate,
        };
        return updatedCat;
      }
      return c;
    });
    if (!updatedCat) {
      return HttpResponse.json({ message: 'Không tìm thấy nhóm ngành hàng' }, { status: 404 });
    }
    return HttpResponse.json(updatedCat);
  }),

  http.get('*/api/v1/products', async () => {
    await delay(120);
    return HttpResponse.json(products);
  }),

  http.get('*/api/v1/skus', async () => {
    await delay(150);
    return HttpResponse.json(skus);
  }),

  http.patch('*/api/v1/skus/:id/category', async ({ params, request }) => {
    await delay(150);
    const { id } = params as { id: string };
    const body = (await request.json()) as UpdateSkuCategoryRequest;
    const cat = categories.find((c) => c.id === body.category_id);
    if (!cat) {
      return HttpResponse.json({ message: 'Ngành hàng không hợp lệ' }, { status: 400 });
    }
    let updatedSku: Sku | null = null;
    skus = skus.map((s) => {
      if (s.id === id) {
        updatedSku = {
          ...s,
          category_id: cat.id,
          category_name: cat.name,
          updated_at: nowIsoVN(),
        };
        return updatedSku;
      }
      return s;
    });
    if (!updatedSku) {
      return HttpResponse.json({ message: 'Không tìm thấy SKU' }, { status: 404 });
    }
    return HttpResponse.json(updatedSku);
  }),

  http.post('*/api/v1/skus/:id/cogs', async ({ params, request }) => {
    await delay(180);
    const { id } = params as { id: string };
    const body = (await request.json()) as UpdateSkuCogsRequest;
    const target = skus.find((s) => s.id === id);
    if (!target) {
      return HttpResponse.json({ message: 'Không tìm thấy SKU' }, { status: 404 });
    }
    const newCogs = Math.max(0, Math.round(body.cogs_amount));
    const entry: CogsHistoryEntry = {
      id: `ch-${Date.now()}`,
      sku_id: id,
      previous_cogs: target.current_cogs,
      cogs_amount: newCogs,
      note: body.note?.trim() || null,
      changed_by: mockAdminUser.full_name,
      created_at: nowIsoVN(),
    };
    cogsHistory[id] = [entry, ...(cogsHistory[id] || [])];
    const updatedSku: Sku = {
      ...target,
      current_cogs: newCogs,
      updated_at: nowIsoVN(),
    };
    skus = skus.map((s) => (s.id === id ? updatedSku : s));
    return HttpResponse.json(updatedSku);
  }),

  http.get('*/api/v1/skus/:id/cogs-history', async ({ params }) => {
    await delay(120);
    const { id } = params as { id: string };
    return HttpResponse.json(cogsHistory[id] || []);
  }),

  // ==========================================================================
  // FEE SETTINGS
  // ==========================================================================
  http.get('*/api/v1/settings/fees', async () => {
    await delay(150);
    const active = feeVersions.find((v) => v.is_active) || feeVersions[0];
    return HttpResponse.json({
      active,
      history: feeVersions,
    });
  }),

  http.post('*/api/v1/settings/fees', async ({ request }) => {
    await delay(200);
    const body = (await request.json()) as CreateFeeConfigRequest;
    const nextVersion = Math.max(...feeVersions.map((v) => v.version_number)) + 1;
    const now = nowIsoVN();
    const newFeeConfig: FeeConfigVersion = {
      id: `fee-v${nextVersion}`,
      version_number: nextVersion,
      is_active: true,
      effective_from: now,
      transaction_fee_rate: body.transaction_fee_rate,
      processing_fee: Math.round(body.processing_fee),
      packaging_fee: Math.round(body.packaging_fee),
      other_program_rate: body.other_program_rate,
      other_program_fixed: Math.round(body.other_program_fixed),
      category_commissions: body.category_commissions.map((cc) => ({
        category_id: cc.category_id,
        category_name:
          categories.find((c) => c.id === cc.category_id)?.name || cc.category_id,
        commission_rate: cc.commission_rate,
      })),
      note: body.note?.trim() || null,
      created_by: mockAdminUser.full_name,
      created_at: now,
    };

    feeVersions = [
      newFeeConfig,
      ...feeVersions.map((v) => ({ ...v, is_active: false })),
    ];
    return HttpResponse.json(newFeeConfig, { status: 201 });
  }),

  // ==========================================================================
  // PROMOTIONS & SIMULATION
  // ==========================================================================
  http.get('*/api/v1/promotions', async () => {
    await delay(150);
    return HttpResponse.json(promotions);
  }),

  http.get('*/api/v1/promotions/simulate', async ({ request }) => {
    await delay(180);
    const url = new URL(request.url);
    const promotionId = url.searchParams.get('promotion_id');
    const activeFee = feeVersions.find((v) => v.is_active) || feeVersions[0];

    const filteredPromos = promotionId
      ? promotions.filter((p) => p.id === promotionId)
      : promotions;

    const rows: PromotionSimulationRow[] = [];
    for (const promo of filteredPromos) {
      for (const item of promo.items) {
        const liveSku = skus.find((s) => s.id === item.sku_id);
        const currentCogs = liveSku ? liveSku.current_cogs : item.current_cogs;
        const categoryId = liveSku?.category_id;
        const categoryName = liveSku?.category_name || item.category_name || 'Chưa phân loại';
        const commSetting = activeFee.category_commissions.find(
          (c) => c.category_id === categoryId,
        );
        const commRate = commSetting ? commSetting.commission_rate : 0.08;

        const revenue = item.promo_price;
        const commissionFee = Math.round(revenue * commRate);
        const transactionFee = Math.round(revenue * activeFee.transaction_fee_rate);
        const otherProgramFee =
          Math.round(revenue * activeFee.other_program_rate) + activeFee.other_program_fixed;
        const fixedFees = activeFee.processing_fee + activeFee.packaging_fee + otherProgramFee;
        const totalFees = commissionFee + transactionFee + fixedFees;
        const estimatedProfit = revenue - currentCogs - totalFees;
        const profitMarginRate = revenue > 0 ? estimatedProfit / revenue : 0;
        const discountRate =
          item.listed_price > 0 ? (item.listed_price - item.promo_price) / item.listed_price : 0;

        rows.push({
          promotion_id: promo.id,
          promotion_name: promo.name,
          promo_type: promo.promo_type,
          sku_id: item.sku_id,
          seller_sku: item.seller_sku,
          product_name: item.product_name,
          variant_name: item.variant_name,
          category_name: categoryName,
          listed_price: item.listed_price,
          promo_price: item.promo_price,
          discount_rate: discountRate,
          current_cogs: currentCogs,
          commission_rate: commRate,
          commission_fee: commissionFee,
          transaction_fee: transactionFee,
          fixed_fees: fixedFees,
          total_fees: totalFees,
          estimated_profit: estimatedProfit,
          profit_margin_rate: profitMarginRate,
          has_zero_cogs: currentCogs === 0,
        });
      }
    }

    return HttpResponse.json({
      active_fee_version: activeFee.version_number,
      rows,
    });
  }),

  // ==========================================================================
  // ORDERS & OVERRIDE
  // ==========================================================================
  http.get('*/api/v1/orders', async ({ request }) => {
    await delay(150);
    const url = new URL(request.url);
    const status = url.searchParams.get('status');
    const startDate = url.searchParams.get('start_date');
    const endDate = url.searchParams.get('end_date');
    const skuId = url.searchParams.get('sku_id');
    const search = url.searchParams.get('search')?.toLowerCase().trim();

    let result = [...orders];
    if (status && status !== 'ALL') {
      result = result.filter((o) => o.status === status);
    }
    if (startDate) {
      result = result.filter((o) => o.ordered_at.slice(0, 10) >= startDate);
    }
    if (endDate) {
      result = result.filter((o) => o.ordered_at.slice(0, 10) <= endDate);
    }
    if (skuId) {
      result = result.filter((o) => o.items.some((i) => i.sku_id === skuId));
    }
    if (search) {
      result = result.filter(
        (o) =>
          o.platform_order_id.toLowerCase().includes(search) ||
          o.sku_codes.some((code) => code.toLowerCase().includes(search)),
      );
    }

    result.sort((a, b) => b.ordered_at.localeCompare(a.ordered_at));
    return HttpResponse.json(result.map(toOrderSummary));
  }),

  http.get('*/api/v1/orders/:id', async ({ params }) => {
    await delay(120);
    const { id } = params as { id: string };
    const found = orders.find((o) => o.id === id);
    if (!found) {
      return HttpResponse.json({ message: 'Không tìm thấy đơn hàng' }, { status: 404 });
    }
    return HttpResponse.json(found);
  }),

  http.patch('*/api/v1/orders/:id/override', async ({ params, request }) => {
    await delay(200);
    const { id } = params as { id: string };
    const body = (await request.json()) as OrderOverrideRequest;
    const idx = orders.findIndex((o) => o.id === id);
    if (idx === -1) {
      return HttpResponse.json({ message: 'Không tìm thấy đơn hàng' }, { status: 404 });
    }
    if (!body.reason?.trim()) {
      return HttpResponse.json(
        { message: 'Vui lòng nhập lý do điều chỉnh thủ công.' },
        { status: 400 },
      );
    }

    const old = orders[idx];
    const nextRevenue = body.total_revenue ?? old.total_revenue;
    const nextCogs = body.total_cogs ?? old.total_cogs;
    const nextComm = body.commission_fee ?? old.commission_fee;
    const nextTrans = body.transaction_fee ?? old.transaction_fee;
    const nextFixed = body.fixed_fees ?? old.fixed_fees;
    const nextReturnShip = body.return_shipping_cost ?? old.return_shipping_cost;

    const changes: Record<string, { old: number; new: number }> = {};
    if (nextRevenue !== old.total_revenue)
      changes.total_revenue = { old: old.total_revenue, new: nextRevenue };
    if (nextCogs !== old.total_cogs) changes.total_cogs = { old: old.total_cogs, new: nextCogs };
    if (nextComm !== old.commission_fee)
      changes.commission_fee = { old: old.commission_fee, new: nextComm };
    if (nextTrans !== old.transaction_fee)
      changes.transaction_fee = { old: old.transaction_fee, new: nextTrans };
    if (nextFixed !== old.fixed_fees) changes.fixed_fees = { old: old.fixed_fees, new: nextFixed };
    if (nextReturnShip !== old.return_shipping_cost)
      changes.return_shipping_cost = { old: old.return_shipping_cost, new: nextReturnShip };

    const revDelta = nextRevenue - old.total_revenue;
    const cogsDelta = nextCogs - old.total_cogs;
    const commDelta = nextComm - old.commission_fee;
    const transDelta = nextTrans - old.transaction_fee;
    const fixedDelta = nextFixed - old.fixed_fees;
    const returnShipDelta = nextReturnShip - old.return_shipping_cost;
    const profitDelta =
      revDelta - cogsDelta - commDelta - transDelta - fixedDelta - returnShipDelta;

    const isOnlyReturnShipOnReturned =
      old.status === 'RETURNED' &&
      revDelta === 0 &&
      cogsDelta === 0 &&
      commDelta === 0 &&
      transDelta === 0 &&
      fixedDelta === 0 &&
      returnShipDelta !== 0;

    const recognizedDate =
      isOnlyReturnShipOnReturned && old.refunded_at
        ? old.refunded_at.slice(0, 10)
        : old.ordered_at.slice(0, 10);

    const scope = old.status === 'SHIPPING' ? 'EXPECTED' : 'ACTUAL';
    const now = nowIsoVN();

    const adjustmentEntry: LedgerEntry = {
      id: `le-adj-${Date.now()}`,
      order_id: old.id,
      platform_order_id: old.platform_order_id,
      scope,
      entry_type: 'MANUAL_ADJUSTMENT',
      recognized_date: recognizedDate,
      revenue_delta: revDelta,
      cogs_delta: cogsDelta,
      commission_fee_delta: commDelta,
      transaction_fee_delta: transDelta,
      fixed_fee_delta: fixedDelta,
      return_shipping_cost_delta: returnShipDelta,
      profit_delta: profitDelta,
      is_voided: false,
      note: body.reason.trim(),
      created_at: now,
    };

    const updatedOrder: OrderDetail = {
      ...old,
      total_revenue: nextRevenue,
      total_cogs: nextCogs,
      commission_fee: nextComm,
      transaction_fee: nextTrans,
      fixed_fees: nextFixed,
      return_shipping_cost: nextReturnShip,
      net_profit:
        nextRevenue - nextCogs - nextComm - nextTrans - nextFixed - nextReturnShip,
      has_zero_cogs: nextCogs === 0,
      is_manual_override: true,
      ledger_entries: [...old.ledger_entries, adjustmentEntry],
      audit_logs: [
        {
          id: `al-${Date.now()}`,
          order_id: old.id,
          changed_by: mockAdminUser.full_name,
          reason: body.reason.trim(),
          changes,
          created_at: now,
        },
        ...old.audit_logs,
      ],
    };

    orders = orders.map((o) => (o.id === id ? updatedOrder : o));
    return HttpResponse.json(updatedOrder);
  }),

  // ==========================================================================
  // SYNC LOGS
  // ==========================================================================
  http.get('*/api/v1/sync/logs', async () => {
    await delay(140);
    return HttpResponse.json(syncLogs);
  }),

  // ==========================================================================
  // DASHBOARD REPORT (queries financial_ledger_entries with UTC+7 date & skips is_voided)
  // ==========================================================================
  http.get('*/api/v1/reports/dashboard', async ({ request }) => {
    await delay(180);
    const url = new URL(request.url);
    const startDate = url.searchParams.get('start_date') || '2026-11-26';
    const endDate = url.searchParams.get('end_date') || '2026-12-01';
    const groupBy = (url.searchParams.get('group_by') || 'day') as 'day' | 'month';
    const categoryId = url.searchParams.get('category_id');

    const filteredOrders = categoryId
      ? orders.filter((o) => o.category_ids.includes(categoryId))
      : orders;

    const expected = emptyKpi();
    const actual = emptyKpi();
    const expectedOrderIds = new Set<string>();
    const actualOrderIds = new Set<string>();

    const periodMap = new Map<string, DashboardTimePoint>();
    const catMap = new Map<string, DashboardCategoryPoint>();

    for (const cat of categories) {
      if (categoryId && cat.id !== categoryId) continue;
      catMap.set(cat.id, {
        category_id: cat.id,
        category_name: cat.name,
        expected_revenue: 0,
        actual_revenue: 0,
        expected_profit: 0,
        actual_profit: 0,
      });
    }

    for (const order of filteredOrders) {
      for (const entry of order.ledger_entries) {
        if (entry.is_voided) continue;
        if (entry.recognized_date < startDate || entry.recognized_date > endDate) continue;

        const periodKey =
          groupBy === 'month' ? entry.recognized_date.slice(0, 7) : entry.recognized_date;

        if (!periodMap.has(periodKey)) {
          periodMap.set(periodKey, {
            period: periodKey,
            expected_revenue: 0,
            actual_revenue: 0,
            expected_profit: 0,
            actual_profit: 0,
            expected_fees: 0,
            actual_fees: 0,
            expected_cogs: 0,
            actual_cogs: 0,
          });
        }
        const pt = periodMap.get(periodKey)!;
        const feesDelta =
          entry.commission_fee_delta +
          entry.transaction_fee_delta +
          entry.fixed_fee_delta +
          entry.return_shipping_cost_delta;

        if (entry.scope === 'EXPECTED') {
          expected.revenue += entry.revenue_delta;
          expected.cogs += entry.cogs_delta;
          expected.total_fees += feesDelta;
          expected.return_shipping_cost += entry.return_shipping_cost_delta;
          expected.net_profit += entry.profit_delta;
          expectedOrderIds.add(order.id);

          pt.expected_revenue += entry.revenue_delta;
          pt.expected_profit += entry.profit_delta;
          pt.expected_fees += feesDelta;
          pt.expected_cogs += entry.cogs_delta;
        } else {
          actual.revenue += entry.revenue_delta;
          actual.cogs += entry.cogs_delta;
          actual.total_fees += feesDelta;
          actual.return_shipping_cost += entry.return_shipping_cost_delta;
          actual.net_profit += entry.profit_delta;
          actualOrderIds.add(order.id);

          pt.actual_revenue += entry.revenue_delta;
          pt.actual_profit += entry.profit_delta;
          pt.actual_fees += feesDelta;
          pt.actual_cogs += entry.cogs_delta;
        }

        // Attribute proportionally to order's primary category for category chart
        const primaryCatId = order.category_ids[0];
        if (primaryCatId && catMap.has(primaryCatId)) {
          const cp = catMap.get(primaryCatId)!;
          if (entry.scope === 'EXPECTED') {
            cp.expected_revenue += entry.revenue_delta;
            cp.expected_profit += entry.profit_delta;
          } else {
            cp.actual_revenue += entry.revenue_delta;
            cp.actual_profit += entry.profit_delta;
          }
        }
      }
    }

    expected.order_count = expectedOrderIds.size;
    actual.order_count = actualOrderIds.size;
    expected.profit_margin_rate = expected.revenue > 0 ? expected.net_profit / expected.revenue : 0;
    actual.profit_margin_rate = actual.revenue > 0 ? actual.net_profit / actual.revenue : 0;

    const series = Array.from(periodMap.values()).sort((a, b) =>
      a.period.localeCompare(b.period),
    );
    const byCategory = Array.from(catMap.values());
    const zeroCogsOrderCount = filteredOrders.filter((o) => o.has_zero_cogs).length;

    const payload: DashboardResponse = {
      start_date: startDate,
      end_date: endDate,
      group_by: groupBy,
      expected,
      actual,
      series,
      by_category: byCategory,
      zero_cogs_order_count: zeroCogsOrderCount,
    };

    return HttpResponse.json(payload);
  }),
];
