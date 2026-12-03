import { useCallback, useEffect, useMemo, useRef, useState, type FormEvent, type KeyboardEvent } from 'react';
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import type { ColumnDef } from '@tanstack/react-table';
import {
  AlertTriangle,
  Check,
  Edit3,
  FolderPlus,
  History,
  Loader2,
  Pencil,
  Search,
  X,
} from 'lucide-react';
import { toast } from 'sonner';
import { catalogApi } from '@/api/endpoints';
import { formatActorName, formatDateTimeVN, formatPercent, formatVnd } from '@/lib/format';
import type { Category, Sku } from '@/types/api';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { Label } from '@/components/ui/label';
import { Badge } from '@/components/ui/badge';
import { DataTable } from '@/components/ui/data-table';
import { Tabs, TabsContent, TabsList, TabsTrigger } from '@/components/ui/tabs';
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from '@/components/ui/select';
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

interface InlineCogsCellProps {
  sku: Sku;
  onSave: (skuId: string, cogsAmount: number) => Promise<unknown>;
}

function InlineCogsCell({ sku, onSave }: InlineCogsCellProps) {
  const [isEditing, setIsEditing] = useState(false);
  const [draft, setDraft] = useState(String(sku.current_cogs));
  const [isSaving, setIsSaving] = useState(false);
  const inputRef = useRef<HTMLInputElement>(null);

  useEffect(() => {
    if (isEditing) {
      inputRef.current?.focus();
      inputRef.current?.select();
    }
  }, [isEditing]);

  useEffect(() => {
    if (!isEditing) {
      setDraft(String(sku.current_cogs));
    }
  }, [sku.current_cogs, isEditing]);

  function startEditing() {
    setDraft(String(sku.current_cogs));
    setIsEditing(true);
  }

  function cancelEditing() {
    setDraft(String(sku.current_cogs));
    setIsEditing(false);
  }

  async function commitEdit() {
    if (isSaving) return;
    const trimmed = draft.trim();
    const parsed = Number(trimmed);
    if (trimmed === '' || Number.isNaN(parsed) || parsed < 0) {
      toast.error('Giá vốn phải là số lớn hơn hoặc bằng 0');
      return;
    }
    const nextValue = Math.round(parsed);
    if (nextValue === sku.current_cogs) {
      setIsEditing(false);
      return;
    }

    setIsSaving(true);
    try {
      await onSave(sku.id, nextValue);
      setIsEditing(false);
    } catch {
      // Error toast is already handled by mutation onError
    } finally {
      setIsSaving(false);
    }
  }

  function handleKeyDown(e: KeyboardEvent<HTMLInputElement>) {
    if (e.key === 'Enter') {
      e.preventDefault();
      void commitEdit();
    } else if (e.key === 'Escape') {
      e.preventDefault();
      cancelEditing();
    }
  }

  if (isEditing) {
    return (
      <div className="flex items-center gap-1" onClick={(e) => e.stopPropagation()}>
        <Input
          ref={inputRef}
          type="number"
          min="0"
          step="500"
          value={draft}
          onChange={(e) => setDraft(e.target.value)}
          onKeyDown={handleKeyDown}
          disabled={isSaving}
          aria-label={`Giá vốn cho ${sku.seller_sku}`}
          className="h-8 w-[120px] px-2 text-right text-sm tabular-nums"
        />
        <Button
          type="button"
          size="icon"
          variant="ghost"
          className="h-7 w-7 text-emerald-600 hover:bg-emerald-50 hover:text-emerald-700"
          onClick={() => void commitEdit()}
          disabled={isSaving}
          title="Lưu (Enter)"
        >
          {isSaving ? (
            <Loader2 className="h-3.5 w-3.5 animate-spin" />
          ) : (
            <Check className="h-4 w-4" />
          )}
        </Button>
        <Button
          type="button"
          size="icon"
          variant="ghost"
          className="h-7 w-7 text-slate-500 hover:bg-slate-100 hover:text-slate-700"
          onClick={cancelEditing}
          disabled={isSaving}
          title="Hủy (Esc)"
        >
          <X className="h-4 w-4" />
        </Button>
      </div>
    );
  }

  const isZero = sku.current_cogs === 0;
  return (
    <button
      type="button"
      onClick={(e) => {
        e.stopPropagation();
        startEditing();
      }}
      title="Nhấn để sửa giá vốn trực tiếp"
      className="group -mx-2 inline-flex cursor-pointer items-center gap-1.5 rounded-md px-2 py-1 text-left transition-colors hover:bg-slate-100"
    >
      {isZero ? (
        <Badge variant="warning">
          <AlertTriangle className="h-3 w-3" />
          Giá vốn = 0đ
        </Badge>
      ) : (
        <span className="font-semibold tabular-nums text-slate-900">
          {formatVnd(sku.current_cogs)}
        </span>
      )}
      <Pencil className="h-3 w-3 text-slate-400 opacity-0 transition-opacity group-hover:opacity-100" />
    </button>
  );
}

export function CatalogPage() {
  const queryClient = useQueryClient();

  const { data: skus = [], isLoading: skusLoading } = useQuery({
    queryKey: ['skus'],
    queryFn: catalogApi.listSkus,
  });

  const { data: categories = [] } = useQuery({
    queryKey: ['categories'],
    queryFn: catalogApi.listCategories,
  });

  // Filters
  const [search, setSearch] = useState('');
  const [categoryFilter, setCategoryFilter] = useState('ALL');
  const [alertFilter, setAlertFilter] = useState<'ALL' | 'ZERO_COGS' | 'MISSING_CAT'>('ALL');

  // Modals
  const [editingCogsSku, setEditingCogsSku] = useState<Sku | null>(null);
  const [newCogsValue, setNewCogsValue] = useState('');
  const [newCogsNote, setNewCogsNote] = useState('');

  const [historySku, setHistorySku] = useState<Sku | null>(null);
  const { data: cogsHistory = [], isLoading: historyLoading } = useQuery({
    queryKey: ['cogs-history', historySku?.id],
    queryFn: () => catalogApi.getSkuCogsHistory(historySku!.id),
    enabled: !!historySku,
  });

  // Category Create/Edit modal
  const [catDialogOpen, setCatDialogOpen] = useState(false);
  const [editingCat, setEditingCat] = useState<Category | null>(null);
  const [catCode, setCatCode] = useState('');
  const [catName, setCatName] = useState('');
  const [catDesc, setCatDesc] = useState('');
  const [catRatePct, setCatRatePct] = useState('8');

  const updateCatMutation = useMutation({
    mutationFn: ({ skuId, categoryId }: { skuId: string; categoryId: string }) =>
      catalogApi.updateSkuCategory(skuId, { category_id: categoryId }),
    onSuccess: (updated) => {
      queryClient.invalidateQueries({ queryKey: ['skus'] });
      queryClient.invalidateQueries({ queryKey: ['categories'] });
      toast.success(`Đã gán ngành hàng "${updated.category_name}" cho ${updated.seller_sku}`);
    },
    onError: () => toast.error('Gán ngành hàng thất bại'),
  });

  const updateCogsMutation = useMutation({
    mutationFn: ({ skuId, cogsAmount, note }: { skuId: string; cogsAmount: number; note?: string }) =>
      catalogApi.updateSkuCogs(skuId, { cogs_amount: cogsAmount, note }),
    onSuccess: (updated) => {
      queryClient.invalidateQueries({ queryKey: ['skus'] });
      queryClient.invalidateQueries({ queryKey: ['cogs-history', updated.id] });
      setEditingCogsSku(null);
      toast.success(`Đã cập nhật giá vốn ${updated.seller_sku}: ${formatVnd(updated.current_cogs)}`);
    },
    onError: () => toast.error('Cập nhật giá vốn thất bại'),
  });

  const saveCategoryMutation = useMutation({
    mutationFn: async () => {
      const rate = Number((parseFloat(catRatePct || '0') / 100).toFixed(4));
      if (editingCat) {
        return catalogApi.updateCategory(editingCat.id, {
          name: catName.trim(),
          description: catDesc.trim(),
          default_commission_rate: rate,
        });
      }
      return catalogApi.createCategory({
        code: catCode.trim().toUpperCase(),
        name: catName.trim(),
        description: catDesc.trim(),
        default_commission_rate: rate,
      });
    },
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ['categories'] });
      queryClient.invalidateQueries({ queryKey: ['skus'] });
      setCatDialogOpen(false);
      toast.success(editingCat ? 'Đã cập nhật nhóm ngành hàng' : 'Đã thêm nhóm ngành hàng mới');
    },
    onError: () => toast.error('Lưu nhóm ngành hàng thất bại'),
  });

  const filteredSkus = useMemo(() => {
    return skus.filter((sku) => {
      if (categoryFilter === 'UNASSIGNED' && sku.category_id !== null) return false;
      if (
        categoryFilter !== 'ALL' &&
        categoryFilter !== 'UNASSIGNED' &&
        sku.category_id !== categoryFilter
      ) {
        return false;
      }
      if (alertFilter === 'ZERO_COGS' && sku.current_cogs !== 0) return false;
      if (alertFilter === 'MISSING_CAT' && sku.category_id !== null) return false;

      if (search.trim()) {
        const q = search.toLowerCase().trim();
        const match =
          sku.seller_sku.toLowerCase().includes(q) ||
          sku.product_name.toLowerCase().includes(q) ||
          sku.variant_name.toLowerCase().includes(q) ||
          (sku.platform_sku_id || '').includes(q);
        if (!match) return false;
      }
      return true;
    });
  }, [skus, search, categoryFilter, alertFilter]);

  const missingCatCount = skus.filter((s) => !s.category_id).length;
  const zeroCogsCount = skus.filter((s) => s.current_cogs === 0).length;

  function openCogsDialog(sku: Sku) {
    setEditingCogsSku(sku);
    setNewCogsValue(String(sku.current_cogs));
    setNewCogsNote('');
  }

  function handleCogsSubmit(e: FormEvent) {
    e.preventDefault();
    if (!editingCogsSku) return;
    updateCogsMutation.mutate({
      skuId: editingCogsSku.id,
      cogsAmount: Math.max(0, Math.round(Number(newCogsValue || 0))),
      note: newCogsNote.trim() || undefined,
    });
  }

  function openCreateCategory() {
    setEditingCat(null);
    setCatCode('');
    setCatName('');
    setCatDesc('');
    setCatRatePct('8');
    setCatDialogOpen(true);
  }

  function openEditCategory(cat: Category) {
    setEditingCat(cat);
    setCatCode(cat.code);
    setCatName(cat.name);
    setCatDesc(cat.description || '');
    setCatRatePct(String(Number((cat.default_commission_rate * 100).toFixed(2))));
    setCatDialogOpen(true);
  }

  const { mutateAsync: updateCogsAsync } = updateCogsMutation;

  const handleInlineCogsSave = useCallback(
    (skuId: string, cogsAmount: number) => updateCogsAsync({ skuId, cogsAmount }),
    [updateCogsAsync],
  );

  const columns: ColumnDef<Sku>[] = useMemo(
    () => [
      {
        accessorKey: 'seller_sku',
        header: 'SKU & Sản phẩm',
        cell: ({ row }) => {
          const sku = row.original;
          return (
            <div className="min-w-[220px]">
              <div className="flex items-center gap-2">
                <span className="font-mono text-xs font-semibold text-slate-900">
                  {sku.seller_sku}
                </span>
                {!sku.category_id && (
                  <Badge variant="destructive" className="text-[10px]">
                    Thiếu ngành hàng
                  </Badge>
                )}
              </div>
              <div className="mt-0.5 text-sm font-medium text-slate-800">{sku.product_name}</div>
              <div className="text-xs text-muted-foreground">
                Phân loại: {sku.variant_name}
                {sku.platform_sku_id ? ` · ID: ${sku.platform_sku_id}` : ''}
              </div>
            </div>
          );
        },
      },
      {
        id: 'variant_attributes',
        header: 'Thuộc tính biến thể',
        enableSorting: false,
        cell: ({ row }) => {
          const entries = Object.entries(row.original.variant_attributes || {});
          if (entries.length === 0) return <span className="text-xs text-muted-foreground">—</span>;
          return (
            <div className="flex flex-wrap gap-1">
              {entries.map(([k, v]) => (
                <span
                  key={k}
                  className="inline-flex rounded bg-slate-100 px-1.5 py-0.5 text-[11px] text-slate-700"
                >
                  <span className="text-slate-400">{k}:</span>&nbsp;{v}
                </span>
              ))}
            </div>
          );
        },
      },
      {
        accessorKey: 'category_name',
        header: 'Nhóm ngành hàng',
        cell: ({ row }) => {
          const sku = row.original;
          return (
            <Select
              value={sku.category_id || '__NONE__'}
              onValueChange={(val) => {
                if (val === '__NONE__') return;
                updateCatMutation.mutate({ skuId: sku.id, categoryId: val });
              }}
            >
              <SelectTrigger
                className={`h-8 w-[180px] text-xs ${
                  !sku.category_id ? 'border-rose-300 bg-rose-50/60 text-rose-700' : ''
                }`}
              >
                <SelectValue placeholder="Chọn ngành hàng..." />
              </SelectTrigger>
              <SelectContent>
                {!sku.category_id && (
                  <SelectItem value="__NONE__" disabled>
                    -- Chưa gán ngành hàng --
                  </SelectItem>
                )}
                {categories.map((cat) => (
                  <SelectItem key={cat.id} value={cat.id}>
                    {cat.name}
                  </SelectItem>
                ))}
              </SelectContent>
            </Select>
          );
        },
      },
      {
        accessorKey: 'listed_price',
        header: 'Giá niêm yết',
        cell: ({ row }) => (
          <div className="font-medium tabular-nums text-slate-900">
            {formatVnd(row.original.listed_price)}
          </div>
        ),
      },
      {
        accessorKey: 'current_cogs',
        header: 'Giá vốn (COGS)',
        cell: ({ row }) => (
          <InlineCogsCell sku={row.original} onSave={handleInlineCogsSave} />
        ),
      },
      {
        id: 'actions',
        header: 'Thao tác',
        enableSorting: false,
        cell: ({ row }) => {
          const sku = row.original;
          return (
            <div className="flex items-center gap-1.5">
              <Button variant="outline" size="sm" onClick={() => openCogsDialog(sku)}>
                <Edit3 className="h-3.5 w-3.5" />
                Sửa COGS
              </Button>
              <Button
                variant="ghost"
                size="sm"
                title="Xem lịch sử thay đổi giá vốn"
                onClick={() => setHistorySku(sku)}
              >
                <History className="h-4 w-4" />
              </Button>
            </div>
          );
        },
      },
    ],
    [categories, updateCatMutation, handleInlineCogsSave],
  );

  return (
    <div className="space-y-6">
      <div className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
        <div>
          <h2 className="text-xl font-bold tracking-tight text-slate-900">
            Danh mục Sản phẩm, SKU & Giá vốn
          </h2>
          <p className="text-sm text-muted-foreground">
            Gán nhóm ngành hàng để tính hoa hồng chính xác và quản lý lịch sử giá vốn (COGS).
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-2">
          {missingCatCount > 0 && (
            <Badge
              variant="destructive"
              className="cursor-pointer py-1"
              onClick={() =>
                setAlertFilter((prev) => (prev === 'MISSING_CAT' ? 'ALL' : 'MISSING_CAT'))
              }
            >
              <AlertTriangle className="h-3.5 w-3.5" />
              {missingCatCount} SKU chưa gán ngành hàng
            </Badge>
          )}
          {zeroCogsCount > 0 && (
            <Badge
              variant="warning"
              className="cursor-pointer py-1"
              onClick={() =>
                setAlertFilter((prev) => (prev === 'ZERO_COGS' ? 'ALL' : 'ZERO_COGS'))
              }
            >
              <AlertTriangle className="h-3.5 w-3.5" />
              {zeroCogsCount} SKU có Giá vốn = 0đ
            </Badge>
          )}
        </div>
      </div>

      <Tabs defaultValue="skus">
        <TabsList>
          <TabsTrigger value="skus">Danh sách SKU ({skus.length})</TabsTrigger>
          <TabsTrigger value="categories">Nhóm ngành hàng ({categories.length})</TabsTrigger>
        </TabsList>

        {/* Tab 1: SKUs */}
        <TabsContent value="skus" className="space-y-4">
          <div className="flex flex-col gap-3 rounded-xl border bg-white p-4 sm:flex-row sm:items-center">
            <div className="relative flex-1">
              <Search className="pointer-events-none absolute left-3 top-2.5 h-4 w-4 text-slate-400" />
              <Input
                value={search}
                onChange={(e) => setSearch(e.target.value)}
                placeholder="Tìm theo mã SKU, tên sản phẩm, phân loại..."
                className="pl-9"
              />
            </div>

            <Select value={categoryFilter} onValueChange={setCategoryFilter}>
              <SelectTrigger className="w-full sm:w-[210px]">
                <SelectValue placeholder="Tất cả ngành hàng" />
              </SelectTrigger>
              <SelectContent>
                <SelectItem value="ALL">Tất cả ngành hàng</SelectItem>
                <SelectItem value="UNASSIGNED">Chưa gán ngành hàng</SelectItem>
                {categories.map((cat) => (
                  <SelectItem key={cat.id} value={cat.id}>
                    {cat.name}
                  </SelectItem>
                ))}
              </SelectContent>
            </Select>

            {alertFilter !== 'ALL' && (
              <Button variant="ghost" size="sm" onClick={() => setAlertFilter('ALL')}>
                Bỏ lọc cảnh báo
              </Button>
            )}
          </div>

          {skusLoading ? (
            <div className="rounded-xl border bg-white py-16 text-center text-sm text-muted-foreground">
              Đang tải danh sách SKU...
            </div>
          ) : (
            <DataTable
              columns={columns}
              data={filteredSkus}
              emptyMessage="Không tìm thấy SKU nào khớp bộ lọc."
            />
          )}
        </TabsContent>

        {/* Tab 2: Categories */}
        <TabsContent value="categories" className="space-y-4">
          <div className="flex justify-end">
            <Button onClick={openCreateCategory}>
              <FolderPlus className="h-4 w-4" />
              Thêm nhóm ngành hàng
            </Button>
          </div>
          <div className="rounded-lg border bg-white">
            <Table>
              <TableHeader>
                <TableRow className="hover:bg-transparent">
                  <TableHead>Mã nhóm</TableHead>
                  <TableHead>Tên nhóm ngành hàng</TableHead>
                  <TableHead>Hoa hồng mặc định</TableHead>
                  <TableHead>Số lượng SKU</TableHead>
                  <TableHead className="text-right">Thao tác</TableHead>
                </TableRow>
              </TableHeader>
              <TableBody>
                {categories.map((cat) => (
                  <TableRow key={cat.id}>
                    <TableCell>
                      <code className="rounded bg-slate-100 px-2 py-0.5 font-mono text-xs">
                        {cat.code}
                      </code>
                    </TableCell>
                    <TableCell>
                      <div className="font-medium text-slate-900">{cat.name}</div>
                      {cat.description && (
                        <div className="text-xs text-muted-foreground">{cat.description}</div>
                      )}
                    </TableCell>
                    <TableCell className="font-medium tabular-nums">
                      {formatPercent(cat.default_commission_rate)}
                    </TableCell>
                    <TableCell className="tabular-nums">{cat.sku_count} SKU</TableCell>
                    <TableCell className="text-right">
                      <Button variant="outline" size="sm" onClick={() => openEditCategory(cat)}>
                        <Pencil className="h-3.5 w-3.5" />
                        Sửa
                      </Button>
                    </TableCell>
                  </TableRow>
                ))}
              </TableBody>
            </Table>
          </div>
        </TabsContent>
      </Tabs>

      {/* Dialog: Edit COGS */}
      <Dialog
        open={!!editingCogsSku}
        onOpenChange={(open) => {
          if (!open) setEditingCogsSku(null);
        }}
      >
        <DialogContent>
          <DialogHeader>
            <DialogTitle>Cập nhật giá vốn (COGS)</DialogTitle>
            <DialogDescription>
              {editingCogsSku?.seller_sku} — {editingCogsSku?.product_name} (
              {editingCogsSku?.variant_name})
            </DialogDescription>
          </DialogHeader>
          <form onSubmit={handleCogsSubmit} className="space-y-4">
            <div className="rounded-lg border bg-slate-50 px-3.5 py-2.5 text-xs text-slate-600">
              Giá vốn hiện tại:{' '}
              <strong className="text-slate-900">{formatVnd(editingCogsSku?.current_cogs)}</strong>.
              Thay đổi này sẽ ghi vào lịch sử <code>cogs_history</code> và chỉ áp dụng cho đơn hàng
              mới.
            </div>
            <div className="space-y-1.5">
              <Label htmlFor="cogs-amount">Giá vốn mới (VNĐ)</Label>
              <Input
                id="cogs-amount"
                type="number"
                min="0"
                step="500"
                value={newCogsValue}
                onChange={(e) => setNewCogsValue(e.target.value)}
                required
              />
            </div>
            <div className="space-y-1.5">
              <Label htmlFor="cogs-note">Ghi chú (tùy chọn)</Label>
              <Input
                id="cogs-note"
                value={newCogsNote}
                onChange={(e) => setNewCogsNote(e.target.value)}
                placeholder="VD: Nhập lô hàng mới tháng 12"
              />
            </div>
            <DialogFooter>
              <Button type="button" variant="outline" onClick={() => setEditingCogsSku(null)}>
                Hủy
              </Button>
              <Button type="submit" disabled={updateCogsMutation.isPending}>
                {updateCogsMutation.isPending ? 'Đang lưu...' : 'Lưu giá vốn'}
              </Button>
            </DialogFooter>
          </form>
        </DialogContent>
      </Dialog>

      {/* Dialog: COGS History */}
      <Dialog
        open={!!historySku}
        onOpenChange={(open) => {
          if (!open) setHistorySku(null);
        }}
      >
        <DialogContent className="max-w-xl">
          <DialogHeader>
            <DialogTitle>Lịch sử thay đổi Giá vốn (COGS)</DialogTitle>
            <DialogDescription>
              {historySku?.seller_sku} — {historySku?.product_name} ({historySku?.variant_name})
            </DialogDescription>
          </DialogHeader>
          {historyLoading ? (
            <div className="py-8 text-center text-sm text-muted-foreground">Đang tải...</div>
          ) : cogsHistory.length === 0 ? (
            <div className="py-8 text-center text-sm text-muted-foreground">
              Chưa có lịch sử cập nhật giá vốn nào cho SKU này.
            </div>
          ) : (
            <div className="rounded-lg border">
              <Table>
                <TableHeader>
                  <TableRow>
                    <TableHead>Thời điểm (UTC+7)</TableHead>
                    <TableHead className="text-right">Giá cũ</TableHead>
                    <TableHead className="text-right">Giá mới</TableHead>
                    <TableHead>Ghi chú / Người sửa</TableHead>
                  </TableRow>
                </TableHeader>
                <TableBody>
                  {cogsHistory.map((h) => (
                    <TableRow key={h.id}>
                      <TableCell className="text-xs whitespace-nowrap">
                        {formatDateTimeVN(h.created_at)}
                      </TableCell>
                      <TableCell className="text-right text-xs tabular-nums text-muted-foreground">
                        {formatVnd(h.previous_cogs)}
                      </TableCell>
                      <TableCell className="text-right font-semibold tabular-nums text-slate-900">
                        {formatVnd(h.cogs_amount)}
                      </TableCell>
                      <TableCell className="text-xs">
                        <div>{h.note || '—'}</div>
                        <div className="text-[11px] text-muted-foreground">
                          {formatActorName(h.changed_by)}
                        </div>
                      </TableCell>
                    </TableRow>
                  ))}
                </TableBody>
              </Table>
            </div>
          )}
        </DialogContent>
      </Dialog>

      {/* Dialog: Create / Edit Category */}
      <Dialog open={catDialogOpen} onOpenChange={setCatDialogOpen}>
        <DialogContent>
          <DialogHeader>
            <DialogTitle>
              {editingCat ? 'Cập nhật Nhóm ngành hàng' : 'Thêm Nhóm ngành hàng mới'}
            </DialogTitle>
          </DialogHeader>
          <form
            onSubmit={(e) => {
              e.preventDefault();
              saveCategoryMutation.mutate();
            }}
            className="space-y-4"
          >
            <div className="space-y-1.5">
              <Label htmlFor="cat-code">Mã nhóm (Code)</Label>
              <Input
                id="cat-code"
                value={catCode}
                onChange={(e) => setCatCode(e.target.value)}
                placeholder="VD: DAY_CHUYEN"
                disabled={!!editingCat}
                required
              />
            </div>
            <div className="space-y-1.5">
              <Label htmlFor="cat-name">Tên nhóm ngành hàng</Label>
              <Input
                id="cat-name"
                value={catName}
                onChange={(e) => setCatName(e.target.value)}
                placeholder="VD: Dây chuyền Inox"
                required
              />
            </div>
            <div className="space-y-1.5">
              <Label htmlFor="cat-rate">Tỷ lệ hoa hồng mặc định (%)</Label>
              <Input
                id="cat-rate"
                type="number"
                step="0.01"
                min="0"
                max="100"
                value={catRatePct}
                onChange={(e) => setCatRatePct(e.target.value)}
                required
              />
            </div>
            <div className="space-y-1.5">
              <Label htmlFor="cat-desc">Mô tả</Label>
              <Input
                id="cat-desc"
                value={catDesc}
                onChange={(e) => setCatDesc(e.target.value)}
                placeholder="Mô tả ngắn..."
              />
            </div>
            <DialogFooter>
              <Button type="button" variant="outline" onClick={() => setCatDialogOpen(false)}>
                Hủy
              </Button>
              <Button type="submit" disabled={saveCategoryMutation.isPending}>
                {saveCategoryMutation.isPending ? 'Đang lưu...' : 'Lưu'}
              </Button>
            </DialogFooter>
          </form>
        </DialogContent>
      </Dialog>
    </div>
  );
}
