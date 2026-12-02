import { useEffect, useState, type FormEvent } from 'react';
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { CheckCircle2, Eye, History, Info, Plus } from 'lucide-react';
import { toast } from 'sonner';
import { catalogApi, feesApi } from '@/api/endpoints';
import { formatActorName, formatDateTimeVN, formatPercent, formatVnd } from '@/lib/format';
import type { FeeConfigVersion } from '@/types/api';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { Label } from '@/components/ui/label';
import { Badge } from '@/components/ui/badge';
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from '@/components/ui/card';
import {
  Dialog,
  DialogContent,
  DialogDescription,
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

export function FeeSettingsPage() {
  const queryClient = useQueryClient();

  const { data: feeData, isLoading } = useQuery({
    queryKey: ['fee-settings'],
    queryFn: feesApi.getAll,
  });

  const { data: categories = [] } = useQuery({
    queryKey: ['categories'],
    queryFn: catalogApi.listCategories,
  });

  // Form state (percentages displayed as 0..100 for user ergonomics, converted to 0..1 on submit)
  const [transactionPct, setTransactionPct] = useState('5');
  const [processingFee, setProcessingFee] = useState('3000');
  const [packagingFee, setPackagingFee] = useState('4500');
  const [otherProgramPct, setOtherProgramPct] = useState('3');
  const [otherProgramFixed, setOtherProgramFixed] = useState('1000');
  const [categoryRates, setCategoryRates] = useState<Record<string, string>>({});
  const [note, setNote] = useState('');
  const [viewingVersion, setViewingVersion] = useState<FeeConfigVersion | null>(null);

  useEffect(() => {
    if (!feeData?.active) return;
    const active = feeData.active;
    setTransactionPct(String(Number((active.transaction_fee_rate * 100).toFixed(2))));
    setProcessingFee(String(active.processing_fee));
    setPackagingFee(String(active.packaging_fee));
    setOtherProgramPct(String(Number((active.other_program_rate * 100).toFixed(2))));
    setOtherProgramFixed(String(active.other_program_fixed));

    const map: Record<string, string> = {};
    const activeCommissions = Array.isArray(active.category_commissions)
      ? active.category_commissions
      : [];
    for (const cat of categories) {
      const found = activeCommissions.find((c) => c.category_id === cat.id);
      const rate = found ? found.commission_rate : cat.default_commission_rate;
      map[cat.id] = String(Number((rate * 100).toFixed(2)));
    }
    setCategoryRates(map);
  }, [feeData?.active, categories]);

  const createMutation = useMutation({
    mutationFn: feesApi.createVersion,
    onSuccess: (created) => {
      queryClient.invalidateQueries({ queryKey: ['fee-settings'] });
      setNote('');
      toast.success(`Đã kích hoạt biểu phí phiên bản v${created.version_number}`);
    },
    onError: () => toast.error('Lưu cấu hình biểu phí thất bại'),
  });

  function handleSubmit(e: FormEvent) {
    e.preventDefault();
    const payload = {
      transaction_fee_rate: Number((parseFloat(transactionPct || '0') / 100).toFixed(4)),
      processing_fee: Math.max(0, Math.round(Number(processingFee || 0))),
      packaging_fee: Math.max(0, Math.round(Number(packagingFee || 0))),
      other_program_rate: Number((parseFloat(otherProgramPct || '0') / 100).toFixed(4)),
      other_program_fixed: Math.max(0, Math.round(Number(otherProgramFixed || 0))),
      category_commissions: categories.map((cat) => ({
        category_id: cat.id,
        commission_rate: Number((parseFloat(categoryRates[cat.id] || '0') / 100).toFixed(4)),
      })),
      note: note.trim() || undefined,
    };
    createMutation.mutate(payload);
  }

  return (
    <div className="space-y-6">
      <div>
        <h2 className="text-xl font-bold tracking-tight text-slate-900">
          Cấu hình Biểu phí Sàn TikTok Shop
        </h2>
        <p className="text-sm text-muted-foreground">
          Quản lý tỷ lệ phí giao dịch, phí cố định và hoa hồng theo nhóm ngành hàng.
        </p>
      </div>

      <div className="flex items-start gap-2.5 rounded-lg border border-blue-200 bg-blue-50/70 p-3.5 text-xs text-blue-900">
        <Info className="mt-0.5 h-4 w-4 shrink-0 text-blue-600" />
        <span>
          Mỗi lần lưu sẽ tạo một <strong>phiên bản biểu phí mới (Active)</strong> và{' '}
          <strong>chỉ áp dụng cho các đơn hàng mới đồng bộ về sau</strong>. Các đơn hàng cũ giữ
          nguyên snapshot phí tại thời điểm ghi nhận để đảm bảo toàn vẹn sổ cái.
        </span>
      </div>

      <div className="grid gap-6 lg:grid-cols-12">
        {/* Left: Create New Fee Config Version */}
        <Card className="lg:col-span-7">
          <CardHeader>
            <div className="flex items-center justify-between">
              <div>
                <CardTitle>Tạo phiên bản biểu phí mới</CardTitle>
                <CardDescription className="mt-1">
                  Đang khởi tạo từ phiên bản hiện hành{' '}
                  {feeData?.active ? `v${feeData.active.version_number}` : '—'}
                </CardDescription>
              </div>
              {feeData?.active && (
                <Badge variant="success">
                  <CheckCircle2 className="h-3.5 w-3.5" />
                  Đang áp dụng: v{feeData.active.version_number}
                </Badge>
              )}
            </div>
          </CardHeader>

          <CardContent>
            <form onSubmit={handleSubmit} className="space-y-5">
              <div className="grid gap-4 sm:grid-cols-2">
                <div className="space-y-1.5">
                  <Label htmlFor="transactionPct">Phí giao dịch (%)</Label>
                  <Input
                    id="transactionPct"
                    type="number"
                    step="0.01"
                    min="0"
                    max="100"
                    value={transactionPct}
                    onChange={(e) => setTransactionPct(e.target.value)}
                    required
                  />
                </div>

                <div className="space-y-1.5">
                  <Label htmlFor="otherProgramPct">Phí chương trình khác — % (Freeship Xtra...)</Label>
                  <Input
                    id="otherProgramPct"
                    type="number"
                    step="0.01"
                    min="0"
                    max="100"
                    value={otherProgramPct}
                    onChange={(e) => setOtherProgramPct(e.target.value)}
                    required
                  />
                </div>

                <div className="space-y-1.5">
                  <Label htmlFor="processingFee">Phí xử lý đơn (VNĐ)</Label>
                  <Input
                    id="processingFee"
                    type="number"
                    step="100"
                    min="0"
                    value={processingFee}
                    onChange={(e) => setProcessingFee(e.target.value)}
                    required
                  />
                </div>

                <div className="space-y-1.5">
                  <Label htmlFor="packagingFee">Chi phí đóng gói (VNĐ)</Label>
                  <Input
                    id="packagingFee"
                    type="number"
                    step="100"
                    min="0"
                    value={packagingFee}
                    onChange={(e) => setPackagingFee(e.target.value)}
                    required
                  />
                </div>

                <div className="space-y-1.5 sm:col-span-2">
                  <Label htmlFor="otherProgramFixed">Phí chương trình cố định / đơn (VNĐ)</Label>
                  <Input
                    id="otherProgramFixed"
                    type="number"
                    step="100"
                    min="0"
                    value={otherProgramFixed}
                    onChange={(e) => setOtherProgramFixed(e.target.value)}
                    required
                  />
                </div>
              </div>

              <div className="space-y-2.5">
                <Label className="text-sm font-semibold text-slate-900">
                  Hoa hồng sàn theo Nhóm ngành hàng (%)
                </Label>
                <div className="divide-y rounded-lg border bg-slate-50/50">
                  {categories.map((cat) => (
                    <div
                      key={cat.id}
                      className="flex items-center justify-between gap-4 px-3.5 py-2.5"
                    >
                      <div className="min-w-0">
                        <div className="text-sm font-medium text-slate-800">{cat.name}</div>
                        <div className="text-xs text-muted-foreground">{cat.code}</div>
                      </div>
                      <div className="flex items-center gap-1.5">
                        <Input
                          type="number"
                          step="0.01"
                          min="0"
                          max="100"
                          className="w-24 text-right tabular-nums"
                          value={categoryRates[cat.id] ?? ''}
                          onChange={(e) =>
                            setCategoryRates((prev) => ({ ...prev, [cat.id]: e.target.value }))
                          }
                          required
                        />
                        <span className="text-xs text-muted-foreground">%</span>
                      </div>
                    </div>
                  ))}
                </div>
              </div>

              <div className="space-y-1.5">
                <Label htmlFor="fee-note">Ghi chú thay đổi</Label>
                <Input
                  id="fee-note"
                  value={note}
                  onChange={(e) => setNote(e.target.value)}
                  placeholder="VD: TikTok điều chỉnh phí hoa hồng ngành Trang sức từ 01/12"
                />
              </div>

              <div className="flex justify-end">
                <Button type="submit" disabled={createMutation.isPending}>
                  <Plus className="h-4 w-4" />
                  {createMutation.isPending ? 'Đang lưu...' : 'Lưu & Kích hoạt phiên bản mới'}
                </Button>
              </div>
            </form>
          </CardContent>
        </Card>

        {/* Right: Version History (Read-only) */}
        <Card className="lg:col-span-5">
          <CardHeader>
            <CardTitle className="flex items-center gap-2">
              <History className="h-4 w-4 text-slate-600" />
              Lịch sử phiên bản biểu phí
            </CardTitle>
            <CardDescription>Nhấn vào biểu tượng xem để đối chiếu biểu phí cũ.</CardDescription>
          </CardHeader>
          <CardContent>
            {isLoading ? (
              <div className="py-10 text-center text-sm text-muted-foreground">Đang tải...</div>
            ) : (
              <div className="space-y-3">
                {(Array.isArray(feeData?.history) ? feeData.history : []).map((ver) => (
                  <div
                    key={ver.id}
                    className="rounded-lg border bg-white p-3.5 transition-colors hover:bg-slate-50/70"
                  >
                    <div className="flex items-center justify-between gap-2">
                      <div className="flex items-center gap-2">
                        <span className="font-semibold text-slate-900">
                          Phiên bản v{ver.version_number}
                        </span>
                        {ver.is_active ? (
                          <Badge variant="success">Đang áp dụng</Badge>
                        ) : (
                          <Badge variant="secondary">Lưu trữ</Badge>
                        )}
                      </div>
                      <Button
                        variant="ghost"
                        size="sm"
                        onClick={() => setViewingVersion(ver)}
                      >
                        <Eye className="h-4 w-4" />
                        Chi tiết
                      </Button>
                    </div>
                    <div className="mt-2 grid grid-cols-2 gap-1.5 text-xs text-slate-600">
                      <div>Phí GD: {formatPercent(ver.transaction_fee_rate)}</div>
                      <div>CT khác: {formatPercent(ver.other_program_rate)}</div>
                      <div>Xử lý: {formatVnd(ver.processing_fee)}</div>
                      <div>Đóng gói: {formatVnd(ver.packaging_fee)}</div>
                    </div>
                    {ver.note && (
                      <p className="mt-2 text-xs text-slate-500 italic">“{ver.note}”</p>
                    )}
                    <div className="mt-2 text-[11px] text-muted-foreground">
                      Hiệu lực từ {formatDateTimeVN(ver.effective_from)} ·{' '}
                      {formatActorName(ver.created_by)}
                    </div>
                  </div>
                ))}
              </div>
            )}
          </CardContent>
        </Card>
      </div>

      {/* Read-only Version Detail Dialog */}
      <Dialog
        open={!!viewingVersion}
        onOpenChange={(open) => {
          if (!open) setViewingVersion(null);
        }}
      >
        <DialogContent className="max-w-xl">
          <DialogHeader>
            <DialogTitle>
              Chi tiết Biểu phí v{viewingVersion?.version_number}{' '}
              {viewingVersion?.is_active ? '(Đang áp dụng)' : '(Chỉ xem)'}
            </DialogTitle>
            <DialogDescription>
              Hiệu lực từ {formatDateTimeVN(viewingVersion?.effective_from)} · Tạo bởi{' '}
              {formatActorName(viewingVersion?.created_by)}
            </DialogDescription>
          </DialogHeader>

          {viewingVersion && (
            <div className="space-y-4 text-sm">
              <div className="grid grid-cols-2 gap-3 rounded-lg border bg-slate-50 p-3.5">
                <div>
                  <div className="text-xs text-muted-foreground">Phí giao dịch</div>
                  <div className="font-semibold tabular-nums">
                    {formatPercent(viewingVersion.transaction_fee_rate)}
                  </div>
                </div>
                <div>
                  <div className="text-xs text-muted-foreground">Phí chương trình khác</div>
                  <div className="font-semibold tabular-nums">
                    {formatPercent(viewingVersion.other_program_rate)} +{' '}
                    {formatVnd(viewingVersion.other_program_fixed)}
                  </div>
                </div>
                <div>
                  <div className="text-xs text-muted-foreground">Phí xử lý đơn</div>
                  <div className="font-semibold tabular-nums">
                    {formatVnd(viewingVersion.processing_fee)}
                  </div>
                </div>
                <div>
                  <div className="text-xs text-muted-foreground">Chi phí đóng gói</div>
                  <div className="font-semibold tabular-nums">
                    {formatVnd(viewingVersion.packaging_fee)}
                  </div>
                </div>
              </div>

              <div>
                <div className="mb-2 text-xs font-semibold uppercase tracking-wide text-slate-500">
                  Hoa hồng theo Nhóm ngành hàng
                </div>
                <div className="rounded-lg border">
                  <Table>
                    <TableHeader>
                      <TableRow>
                        <TableHead>Nhóm ngành hàng</TableHead>
                        <TableHead className="text-right">Tỷ lệ hoa hồng</TableHead>
                      </TableRow>
                    </TableHeader>
                    <TableBody>
                      {(Array.isArray(viewingVersion.category_commissions)
                        ? viewingVersion.category_commissions
                        : []
                      ).map((cc) => (
                        <TableRow key={cc.category_id}>
                          <TableCell>{cc.category_name}</TableCell>
                          <TableCell className="text-right font-medium tabular-nums">
                            {formatPercent(cc.commission_rate)}
                          </TableCell>
                        </TableRow>
                      ))}
                    </TableBody>
                  </Table>
                </div>
              </div>

              {viewingVersion.note && (
                <div className="text-xs text-slate-600">
                  <strong>Ghi chú:</strong> {viewingVersion.note}
                </div>
              )}
            </div>
          )}
        </DialogContent>
      </Dialog>
    </div>
  );
}
