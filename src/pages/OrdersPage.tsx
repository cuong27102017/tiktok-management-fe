import { useEffect, useMemo, useState } from 'react';
import { keepPreviousData, useQuery } from '@tanstack/react-query';
import type { ColumnDef } from '@tanstack/react-table';
import { AlertTriangle, Eye, Search, Wrench } from 'lucide-react';
import { catalogApi, ordersApi } from '@/api/endpoints';
import { formatDateTimeVN, formatVnd } from '@/lib/format';
import type { OrderStatus, OrderSummary } from '@/types/api';
import { DataTable } from '@/components/ui/data-table';
import { Badge } from '@/components/ui/badge';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from '@/components/ui/select';
import {
  OrderDetailDrawer,
  renderOrderStatusBadge,
} from '@/components/orders/OrderDetailDrawer';

export function OrdersPage() {
  const [status, setStatus] = useState<OrderStatus | 'ALL'>('ALL');
  const [startDate, setStartDate] = useState('');
  const [endDate, setEndDate] = useState('');
  const [skuId, setSkuId] = useState('ALL');
  const [search, setSearch] = useState('');
  const [page, setPage] = useState(1);
  const pageSize = 20;
  const [selectedOrderId, setSelectedOrderId] = useState<string | null>(null);

  useEffect(() => {
    setPage(1);
  }, [status, startDate, endDate, skuId, search]);

  const { data: skus = [] } = useQuery({
    queryKey: ['skus'],
    queryFn: catalogApi.listSkus,
  });

  const { data: ordersResponse, isLoading } = useQuery({
    queryKey: ['orders', status, startDate, endDate, skuId, search, page, pageSize],
    queryFn: () =>
      ordersApi.list({
        status,
        start_date: startDate || undefined,
        end_date: endDate || undefined,
        sku_id: skuId,
        search: search || undefined,
        page,
        limit: pageSize,
      }),
    placeholderData: keepPreviousData,
  });

  const orders = ordersResponse?.data ?? [];
  const meta = ordersResponse?.meta ?? {
    total: orders.length,
    page,
    limit: pageSize,
    total_pages: 1,
  };

  const zeroCogsCount = orders.filter((o) => o.has_zero_cogs).length;

  const columns: ColumnDef<OrderSummary>[] = useMemo(
    () => [
      {
        accessorKey: 'platform_order_id',
        header: 'Mã đơn hàng',
        cell: ({ row }) => {
          const ord = row.original;
          return (
            <div className="min-w-[190px]">
              <div className="font-mono text-xs font-semibold text-slate-900">
                {ord.platform_order_id}
              </div>
              <div className="mt-0.5 text-[11px] text-muted-foreground">
                Đặt: {formatDateTimeVN(ord.ordered_at)}
              </div>
              <div className="mt-1 flex flex-wrap gap-1">
                {ord.has_zero_cogs && (
                  <Badge variant="warning" className="text-[10px]">
                    <AlertTriangle className="h-3 w-3" />
                    Giá vốn = 0đ
                  </Badge>
                )}
                {ord.is_manual_override && (
                  <Badge variant="secondary" className="text-[10px]">
                    <Wrench className="h-2.5 w-2.5" />
                    Sửa tay
                  </Badge>
                )}
              </div>
            </div>
          );
        },
      },
      {
        accessorKey: 'status',
        header: 'Trạng thái',
        cell: ({ row }) => renderOrderStatusBadge(row.original.status),
      },
      {
        id: 'skus',
        header: 'SKU',
        enableSorting: false,
        cell: ({ row }) => (
          <div className="flex max-w-[200px] flex-wrap gap-1">
            {(Array.isArray(row.original.sku_codes) ? row.original.sku_codes : []).map((code) => (
              <span
                key={code}
                className="rounded bg-slate-100 px-1.5 py-0.5 font-mono text-[11px] text-slate-700"
              >
                {code}
              </span>
            ))}
          </div>
        ),
      },
      {
        accessorKey: 'total_revenue',
        header: 'Doanh thu',
        cell: ({ row }) => (
          <div className="font-medium tabular-nums text-slate-900">
            {formatVnd(row.original.total_revenue)}
          </div>
        ),
      },
      {
        accessorKey: 'total_cogs',
        header: 'Giá vốn',
        cell: ({ row }) => (
          <div
            className={`tabular-nums ${
              row.original.has_zero_cogs ? 'font-medium text-amber-700' : 'text-slate-700'
            }`}
          >
            {formatVnd(row.original.total_cogs)}
          </div>
        ),
      },
      {
        id: 'total_fees',
        header: 'Tổng phí',
        accessorFn: (row) =>
          row.total_fees ??
          row.commission_fee + row.transaction_fee + row.fixed_fees + row.return_shipping_cost,
        cell: ({ row }) => {
          const o = row.original;
          const totalFees =
            o.total_fees ??
            o.commission_fee + o.transaction_fee + o.fixed_fees + o.return_shipping_cost;
          return <div className="tabular-nums text-slate-700">{formatVnd(totalFees)}</div>;
        },
      },
      {
        accessorKey: 'net_profit',
        header: 'Lợi nhuận ròng',
        cell: ({ row }) => {
          const val = row.original.net_profit;
          return (
            <div
              className={`font-semibold tabular-nums ${
                val < 0 ? 'text-rose-600' : 'text-emerald-700'
              }`}
            >
              {formatVnd(val)}
            </div>
          );
        },
      },
      {
        id: 'action',
        header: '',
        enableSorting: false,
        cell: ({ row }) => (
          <Button
            variant="ghost"
            size="sm"
            onClick={(e) => {
              e.stopPropagation();
              setSelectedOrderId(row.original.id);
            }}
          >
            <Eye className="h-4 w-4" />
            Chi tiết
          </Button>
        ),
      },
    ],
    [],
  );

  return (
    <div className="space-y-6">
      <div className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
        <div>
          <h2 className="text-xl font-bold tracking-tight text-slate-900">Quản lý Đơn hàng</h2>
          <p className="text-sm text-muted-foreground">
            Nhấn vào từng đơn để xem công thức breakdown phí/lãi, lịch sử bút toán và điều chỉnh thủ
            công.
          </p>
        </div>
        {zeroCogsCount > 0 && (
          <Badge variant="warning" className="w-fit py-1">
            <AlertTriangle className="h-3.5 w-3.5" />
            {zeroCogsCount} đơn có Giá vốn = 0đ
          </Badge>
        )}
      </div>

      {/* Filter bar */}
      <div className="grid grid-cols-1 gap-3 rounded-xl border bg-white p-4 sm:grid-cols-2 lg:grid-cols-12">
        <div className="relative min-w-0 sm:col-span-2 lg:col-span-4">
          <Search className="pointer-events-none absolute left-3 top-2.5 h-4 w-4 text-slate-400" />
          <Input
            value={search}
            onChange={(e) => setSearch(e.target.value)}
            placeholder="Tìm mã đơn TikTok hoặc mã SKU..."
            className="pl-9"
          />
        </div>

        <div className="min-w-0 lg:col-span-2">
          <Select value={status} onValueChange={(v) => setStatus(v as OrderStatus | 'ALL')}>
            <SelectTrigger>
              <SelectValue placeholder="Trạng thái" />
            </SelectTrigger>
            <SelectContent>
              <SelectItem value="ALL">Tất cả trạng thái</SelectItem>
              <SelectItem value="SHIPPING">Đang giao (SHIPPING)</SelectItem>
              <SelectItem value="COMPLETED">Hoàn tất (COMPLETED)</SelectItem>
              <SelectItem value="RETURNED">Hoàn hàng (RETURNED)</SelectItem>
            </SelectContent>
          </Select>
        </div>

        <div className="min-w-0 lg:col-span-2">
          <Select value={skuId} onValueChange={setSkuId}>
            <SelectTrigger>
              <SelectValue placeholder="Lọc theo SKU" />
            </SelectTrigger>
            <SelectContent>
              <SelectItem value="ALL">Tất cả SKU</SelectItem>
              {skus.map((sku) => (
                <SelectItem key={sku.id} value={sku.id}>
                  {sku.seller_sku}
                </SelectItem>
              ))}
            </SelectContent>
          </Select>
        </div>

        <div className="min-w-0 lg:col-span-2">
          <Input
            type="date"
            value={startDate}
            onChange={(e) => setStartDate(e.target.value)}
            title="Từ ngày"
            aria-label="Từ ngày"
            className="w-full min-w-0"
          />
        </div>

        <div className="min-w-0 lg:col-span-2">
          <Input
            type="date"
            value={endDate}
            onChange={(e) => setEndDate(e.target.value)}
            title="Đến ngày"
            aria-label="Đến ngày"
            className="w-full min-w-0"
          />
        </div>
      </div>

      {isLoading ? (
        <div className="rounded-xl border bg-white py-16 text-center text-sm text-muted-foreground">
          Đang tải danh sách đơn hàng...
        </div>
      ) : (
        <DataTable
          columns={columns}
          data={orders}
          onRowClick={(row) => setSelectedOrderId(row.id)}
          emptyMessage="Không có đơn hàng nào khớp bộ lọc."
          serverPagination={{
            page: meta.page,
            pageSize: meta.limit,
            total: meta.total,
            totalPages: meta.total_pages,
            onPageChange: setPage,
          }}
        />
      )}

      <OrderDetailDrawer orderId={selectedOrderId} onClose={() => setSelectedOrderId(null)} />
    </div>
  );
}
