import { useEffect, useState, type FormEvent } from 'react';
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import {
  AlertTriangle,
  BookOpen,
  Calculator,
  ClipboardList,
  ShieldAlert,
  Wrench,
} from 'lucide-react';
import { toast } from 'sonner';
import { ordersApi } from '@/api/endpoints';
import { useAuth } from '@/contexts/AuthContext';
import {
  formatActorName,
  formatDateTimeVN,
  formatDateVN,
  formatPercent,
  formatVnd,
} from '@/lib/format';
import type { LedgerEntryType, OrderStatus } from '@/types/api';
import { Badge } from '@/components/ui/badge';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { Label } from '@/components/ui/label';
import {
  Sheet,
  SheetContent,
  SheetDescription,
  SheetHeader,
  SheetTitle,
} from '@/components/ui/sheet';
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
} from '@/components/ui/dialog';
import {
  Table,
  TableBody,
  TableCell,
  TableHead,
  TableHeader,
  TableRow,
} from '@/components/ui/table';

interface OrderDetailDrawerProps {
  orderId: string | null;
  onClose: () => void;
}

export function renderOrderStatusBadge(status: OrderStatus) {
  switch (status) {
    case 'COMPLETED':
      return <Badge variant="success">Hoàn tất (COMPLETED)</Badge>;
    case 'SHIPPING':
      return <Badge variant="info">Đang giao (SHIPPING)</Badge>;
    case 'RETURNED':
      return <Badge variant="destructive">Hoàn hàng (RETURNED)</Badge>;
  }
}

function renderEntryTypeLabel(type: LedgerEntryType) {
  switch (type) {
    case 'ORDER_RECOGNITION':
      return 'Ghi nhận đơn';
    case 'RETURN_REVERSAL':
      return 'Đảo hoàn hàng';
    case 'RETURN_COST_ONLY':
      return 'Phí ship hoàn';
    case 'MANUAL_ADJUSTMENT':
      return 'Điều chỉnh tay';
  }
}

export function OrderDetailDrawer({ orderId, onClose }: OrderDetailDrawerProps) {
  const queryClient = useQueryClient();
  const { hasPermission } = useAuth();
  const canOverride = hasPermission('orders:override');

  const { data: order, isLoading } = useQuery({
    queryKey: ['order-detail', orderId],
    queryFn: () => ordersApi.getById(orderId!),
    enabled: !!orderId,
  });

  // Override modal state
  const [overrideOpen, setOverrideOpen] = useState(false);
  const [revInput, setRevInput] = useState('');
  const [cogsInput, setCogsInput] = useState('');
  const [commInput, setCommInput] = useState('');
  const [transInput, setTransInput] = useState('');
  const [fixedInput, setFixedInput] = useState('');
  const [returnShipInput, setReturnShipInput] = useState('');
  const [reason, setReason] = useState('');

  useEffect(() => {
    if (!order || !overrideOpen) return;
    setRevInput(String(order.total_revenue));
    setCogsInput(String(order.total_cogs));
    setCommInput(String(order.commission_fee));
    setTransInput(String(order.transaction_fee));
    setFixedInput(String(order.fixed_fees));
    setReturnShipInput(String(order.return_shipping_cost));
    setReason('');
  }, [order, overrideOpen]);

  const overrideMutation = useMutation({
    mutationFn: () =>
      ordersApi.override(orderId!, {
        total_revenue: Math.round(Number(revInput || 0)),
        total_cogs: Math.round(Number(cogsInput || 0)),
        commission_fee: Math.round(Number(commInput || 0)),
        transaction_fee: Math.round(Number(transInput || 0)),
        fixed_fees: Math.round(Number(fixedInput || 0)),
        return_shipping_cost: Math.round(Number(returnShipInput || 0)),
        reason: reason.trim(),
      }),
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ['order-detail', orderId] });
      queryClient.invalidateQueries({ queryKey: ['orders'] });
      queryClient.invalidateQueries({ queryKey: ['dashboard'] });
      setOverrideOpen(false);
      toast.success('Đã lưu điều chỉnh thủ công và ghi bút toán MANUAL_ADJUSTMENT');
    },
    onError: () => toast.error('Không thể lưu điều chỉnh thủ công'),
  });

  const previewNetProfit =
    Number(revInput || 0) -
    Number(cogsInput || 0) -
    Number(commInput || 0) -
    Number(transInput || 0) -
    Number(fixedInput || 0) -
    Number(returnShipInput || 0);

  function handleOverrideSubmit(e: FormEvent) {
    e.preventDefault();
    if (!reason.trim()) return;
    overrideMutation.mutate();
  }

  return (
    <>
      <Sheet
        open={!!orderId}
        onOpenChange={(open) => {
          if (!open) onClose();
        }}
      >
        <SheetContent className="overflow-y-auto p-0">
          <SheetHeader className="sticky top-0 z-10 bg-white">
            <div className="flex flex-wrap items-center gap-2 pr-8">
              <SheetTitle className="font-mono text-base">
                Đơn #{order?.platform_order_id || '...'}
              </SheetTitle>
              {order && renderOrderStatusBadge(order.status)}
              {order?.has_zero_cogs && (
                <Badge variant="warning">
                  <AlertTriangle className="h-3 w-3" />
                  Giá vốn = 0đ
                </Badge>
              )}
              {order?.is_manual_override && <Badge variant="secondary">Đã sửa tay</Badge>}
            </div>
            <SheetDescription>
              Đặt lúc {formatDateTimeVN(order?.ordered_at)}
              {order?.completed_at ? ` · Hoàn tất ${formatDateTimeVN(order.completed_at)}` : ''}
              {order?.refunded_at ? ` · Hoàn đơn ${formatDateTimeVN(order.refunded_at)}` : ''}
            </SheetDescription>
          </SheetHeader>

          {isLoading || !order ? (
            <div className="p-8 text-center text-sm text-muted-foreground">
              Đang tải chi tiết đơn hàng...
            </div>
          ) : (
            <div className="space-y-6 p-6">
              {/* Manual Override Action Bar */}
              <div className="flex flex-wrap items-center justify-between gap-3 rounded-lg border bg-slate-50 p-3.5">
                <div className="text-xs text-slate-600">
                  {order.is_manual_override ? (
                    <span className="flex items-center gap-1.5 text-slate-800">
                      <ShieldAlert className="h-4 w-4 text-amber-600" />
                      Đơn đang khóa giá/phí (<code>is_manual_override = true</code>). Các lần sync
                      sau chỉ cập nhật trạng thái đơn.
                    </span>
                  ) : (
                    <span>Số liệu được tính tự động theo Snapshot COGS & Biểu phí tại thời điểm sync.</span>
                  )}
                </div>
                {canOverride && (
                  <Button size="sm" variant="outline" onClick={() => setOverrideOpen(true)}>
                    <Wrench className="h-3.5 w-3.5" />
                    Sửa tay (Override)
                  </Button>
                )}
              </div>

              {order.return_reason && (
                <div className="rounded-lg border border-rose-200 bg-rose-50 px-3.5 py-2.5 text-xs text-rose-800">
                  <strong>Lý do hoàn đơn:</strong> {order.return_reason}
                </div>
              )}

              {/* 1. SKU Line Items */}
              <div className="space-y-2.5">
                <h4 className="text-sm font-semibold text-slate-900">
                  Chi tiết sản phẩm ({(order.items || []).length} dòng SKU)
                </h4>
                <div className="rounded-lg border">
                  <Table>
                    <TableHeader>
                      <TableRow>
                        <TableHead>SKU</TableHead>
                        <TableHead className="text-right">SL</TableHead>
                        <TableHead className="text-right">Giá bán</TableHead>
                        <TableHead className="text-right">COGS snap</TableHead>
                        <TableHead className="text-right">Hoa hồng</TableHead>
                      </TableRow>
                    </TableHeader>
                    <TableBody>
                      {(order.items || []).map((item) => (
                        <TableRow key={item.id}>
                          <TableCell>
                            <div className="font-mono text-xs font-semibold text-slate-900">
                              {item.seller_sku}
                            </div>
                            <div className="text-xs text-slate-600">{item.raw_sku_name}</div>
                            <div className="text-[11px] text-muted-foreground">
                              {item.category_name}
                            </div>
                          </TableCell>
                          <TableCell className="text-right tabular-nums">{item.quantity}</TableCell>
                          <TableCell className="text-right tabular-nums">
                            {formatVnd(item.actual_unit_price)}
                          </TableCell>
                          <TableCell className="text-right tabular-nums">
                            {item.unit_cogs_snapshot === 0 ? (
                              <Badge variant="warning" className="text-[10px]">
                                Giá vốn = 0đ
                              </Badge>
                            ) : (
                              formatVnd(item.unit_cogs_snapshot)
                            )}
                          </TableCell>
                          <TableCell className="text-right text-xs tabular-nums">
                            <div>{formatVnd(item.line_commission_fee)}</div>
                            <div className="text-[11px] text-muted-foreground">
                              ({formatPercent(item.commission_rate_snapshot)})
                            </div>
                          </TableCell>
                        </TableRow>
                      ))}
                    </TableBody>
                  </Table>
                </div>
              </div>

              {/* 2. Formula Breakdown */}
              <div className="space-y-2.5">
                <h4 className="flex items-center gap-1.5 text-sm font-semibold text-slate-900">
                  <Calculator className="h-4 w-4 text-slate-500" />
                  Chi tiết công thức tính Lãi / Lỗ
                </h4>
                <div className="divide-y rounded-lg border bg-white text-sm">
                  <div className="flex items-center justify-between px-4 py-2.5">
                    <span className="text-slate-600">Doanh thu đơn hàng (R_order)</span>
                    <span className="font-semibold tabular-nums text-slate-900">
                      {formatVnd(order.total_revenue)}
                    </span>
                  </div>
                  <div className="flex items-center justify-between px-4 py-2.5">
                    <span className="text-slate-600">(-) Giá vốn hàng bán (C_order)</span>
                    <span className="tabular-nums text-slate-800">
                      -{formatVnd(order.total_cogs)}
                    </span>
                  </div>
                  <div className="flex items-center justify-between px-4 py-2.5">
                    <span className="text-slate-600">(-) Hoa hồng sàn (F_comm)</span>
                    <span className="tabular-nums text-slate-800">
                      -{formatVnd(order.commission_fee)}
                    </span>
                  </div>
                  <div className="flex items-center justify-between px-4 py-2.5">
                    <span className="text-slate-600">
                      (-) Phí giao dịch (F_trans · {formatPercent(order.transaction_fee_rate_snap)})
                    </span>
                    <span className="tabular-nums text-slate-800">
                      -{formatVnd(order.transaction_fee)}
                    </span>
                  </div>
                  <div className="px-4 py-2.5">
                    <div className="flex items-center justify-between">
                      <span className="text-slate-600">(-) Tổng phí cố định & CT khác (F_fixed)</span>
                      <span className="tabular-nums text-slate-800">
                        -{formatVnd(order.fixed_fees)}
                      </span>
                    </div>
                    <div className="mt-1 flex flex-wrap gap-x-4 gap-y-0.5 text-[11px] text-muted-foreground">
                      <span>Xử lý: {formatVnd(order.processing_fee_snap)}</span>
                      <span>Đóng gói: {formatVnd(order.packaging_fee_snap)}</span>
                      <span>CT khác: {formatVnd(order.other_program_fee_snap)}</span>
                    </div>
                  </div>
                  <div className="flex items-center justify-between px-4 py-2.5">
                    <span className="text-slate-600">(-) Phí vận chuyển hoàn hàng</span>
                    <span className="tabular-nums text-rose-700">
                      -{formatVnd(order.return_shipping_cost)}
                    </span>
                  </div>
                  <div className="flex items-center justify-between bg-slate-50 px-4 py-3">
                    <span className="font-semibold text-slate-900">Lợi nhuận ròng (P_order)</span>
                    <span
                      className={`text-base font-bold tabular-nums ${
                        order.net_profit < 0 ? 'text-rose-600' : 'text-emerald-700'
                      }`}
                    >
                      {formatVnd(order.net_profit)}
                    </span>
                  </div>
                </div>
              </div>

              {/* 3. Financial Ledger History */}
              <div className="space-y-2.5">
                <h4 className="flex items-center gap-1.5 text-sm font-semibold text-slate-900">
                  <BookOpen className="h-4 w-4 text-slate-500" />
                  Lịch sử bút toán sổ cái ({(order.ledger_entries || []).length})
                </h4>
                <div className="rounded-lg border">
                  <Table>
                    <TableHeader>
                      <TableRow>
                        <TableHead>Ngày ghi nhận</TableHead>
                        <TableHead>Loại / Scope</TableHead>
                        <TableHead className="text-right">Doanh thu Δ</TableHead>
                        <TableHead className="text-right">Lợi nhuận Δ</TableHead>
                      </TableRow>
                    </TableHeader>
                    <TableBody>
                      {(order.ledger_entries || []).map((le) => (
                        <TableRow
                          key={le.id}
                          className={le.is_voided ? 'bg-slate-50/80 opacity-60' : undefined}
                        >
                          <TableCell className="text-xs whitespace-nowrap">
                            <div className="font-medium">{formatDateVN(le.recognized_date)}</div>
                            {le.is_voided && (
                              <Badge variant="outline" className="mt-1 text-[10px]">
                                Đã hủy (voided)
                              </Badge>
                            )}
                          </TableCell>
                          <TableCell className="text-xs">
                            <div className="flex flex-wrap items-center gap-1">
                              <span className="font-medium">
                                {renderEntryTypeLabel(le.entry_type)}
                              </span>
                              <Badge
                                variant={le.scope === 'ACTUAL' ? 'success' : 'info'}
                                className="px-1.5 py-0 text-[10px]"
                              >
                                {le.scope}
                              </Badge>
                            </div>
                            {le.note && (
                              <div className="mt-0.5 text-[11px] text-muted-foreground">
                                {le.note}
                              </div>
                            )}
                          </TableCell>
                          <TableCell
                            className={`text-right text-xs tabular-nums ${
                              le.is_voided ? 'line-through' : ''
                            }`}
                          >
                            {formatVnd(le.revenue_delta)}
                          </TableCell>
                          <TableCell
                            className={`text-right text-xs font-semibold tabular-nums ${
                              le.is_voided
                                ? 'line-through text-slate-400'
                                : le.profit_delta < 0
                                  ? 'text-rose-600'
                                  : 'text-emerald-700'
                            }`}
                          >
                            {le.profit_delta > 0 ? `+${formatVnd(le.profit_delta)}` : formatVnd(le.profit_delta)}
                          </TableCell>
                        </TableRow>
                      ))}
                    </TableBody>
                  </Table>
                </div>
              </div>

              {/* 4. Audit Logs */}
              {(order.audit_logs || []).length > 0 && (
                <div className="space-y-2.5">
                  <h4 className="flex items-center gap-1.5 text-sm font-semibold text-slate-900">
                    <ClipboardList className="h-4 w-4 text-slate-500" />
                    Nhật ký điều chỉnh thủ công (Audit Logs)
                  </h4>
                  <div className="space-y-2">
                    {(order.audit_logs || []).map((log) => (
                      <div key={log.id} className="rounded-lg border bg-slate-50 p-3 text-xs">
                        <div className="flex items-center justify-between text-slate-500">
                          <span className="font-medium text-slate-800">
                            {formatActorName(log.changed_by)}
                          </span>
                          <span>{formatDateTimeVN(log.created_at)}</span>
                        </div>
                        <p className="mt-1 text-slate-700">Lý do: {log.reason}</p>
                        <div className="mt-1.5 flex flex-wrap gap-2">
                          {Object.entries(log.changes).map(([field, diff]) => (
                            <span
                              key={field}
                              className="rounded border bg-white px-2 py-0.5 font-mono text-[11px]"
                            >
                              {field}: {formatVnd(Number(diff.old))} → {formatVnd(Number(diff.new))}
                            </span>
                          ))}
                        </div>
                      </div>
                    ))}
                  </div>
                </div>
              )}
            </div>
          )}
        </SheetContent>
      </Sheet>

      {/* Manual Override Modal */}
      <Dialog open={overrideOpen} onOpenChange={setOverrideOpen}>
        <DialogContent className="max-w-lg">
          <DialogHeader>
            <DialogTitle>Điều chỉnh thủ công đơn #{order?.platform_order_id}</DialogTitle>
            <DialogDescription>
              Hệ thống sẽ đánh dấu <code>is_manual_override = true</code>, lưu nhật ký kiểm toán và
              sinh bút toán chênh lệch <code>MANUAL_ADJUSTMENT</code>.
            </DialogDescription>
          </DialogHeader>

          <form onSubmit={handleOverrideSubmit} className="space-y-4">
            <div className="grid grid-cols-2 gap-3">
              <div className="space-y-1">
                <Label htmlFor="ov-rev">Doanh thu (VNĐ)</Label>
                <Input
                  id="ov-rev"
                  type="number"
                  value={revInput}
                  onChange={(e) => setRevInput(e.target.value)}
                  required
                />
              </div>
              <div className="space-y-1">
                <Label htmlFor="ov-cogs">Giá vốn COGS (VNĐ)</Label>
                <Input
                  id="ov-cogs"
                  type="number"
                  value={cogsInput}
                  onChange={(e) => setCogsInput(e.target.value)}
                  required
                />
              </div>
              <div className="space-y-1">
                <Label htmlFor="ov-comm">Hoa hồng sàn (VNĐ)</Label>
                <Input
                  id="ov-comm"
                  type="number"
                  value={commInput}
                  onChange={(e) => setCommInput(e.target.value)}
                  required
                />
              </div>
              <div className="space-y-1">
                <Label htmlFor="ov-trans">Phí giao dịch (VNĐ)</Label>
                <Input
                  id="ov-trans"
                  type="number"
                  value={transInput}
                  onChange={(e) => setTransInput(e.target.value)}
                  required
                />
              </div>
              <div className="space-y-1">
                <Label htmlFor="ov-fixed">Tổng phí cố định (VNĐ)</Label>
                <Input
                  id="ov-fixed"
                  type="number"
                  value={fixedInput}
                  onChange={(e) => setFixedInput(e.target.value)}
                  required
                />
              </div>
              <div className="space-y-1">
                <Label htmlFor="ov-ret">Phí ship hoàn hàng (VNĐ)</Label>
                <Input
                  id="ov-ret"
                  type="number"
                  value={returnShipInput}
                  onChange={(e) => setReturnShipInput(e.target.value)}
                  required
                />
              </div>
            </div>

            <div className="flex items-center justify-between rounded-lg border bg-slate-50 px-3.5 py-2.5 text-sm">
              <span className="text-slate-600">Lợi nhuận sau điều chỉnh:</span>
              <span
                className={`font-bold tabular-nums ${
                  previewNetProfit < 0 ? 'text-rose-600' : 'text-emerald-700'
                }`}
              >
                {formatVnd(previewNetProfit)}
              </span>
            </div>

            <div className="space-y-1.5">
              <Label htmlFor="ov-reason">Lý do điều chỉnh (bắt buộc)</Label>
              <Input
                id="ov-reason"
                value={reason}
                onChange={(e) => setReason(e.target.value)}
                placeholder="VD: Cập nhật phí ship hoàn theo phiếu đối soát vận chuyển"
                required
              />
            </div>

            <DialogFooter>
              <Button type="button" variant="outline" onClick={() => setOverrideOpen(false)}>
                Hủy
              </Button>
              <Button type="submit" disabled={overrideMutation.isPending}>
                {overrideMutation.isPending ? 'Đang lưu...' : 'Xác nhận điều chỉnh'}
              </Button>
            </DialogFooter>
          </form>
        </DialogContent>
      </Dialog>
    </>
  );
}
