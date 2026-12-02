import { useState, type FormEvent } from 'react';
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { AlertTriangle, Check, Copy, KeyRound, Plus, ShieldOff } from 'lucide-react';
import { toast } from 'sonner';
import { apiTokensApi } from '@/api/endpoints';
import { formatActorName, formatDateTimeVN } from '@/lib/format';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { Label } from '@/components/ui/label';
import { Badge } from '@/components/ui/badge';
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from '@/components/ui/card';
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

export function ApiTokensPage() {
  const queryClient = useQueryClient();
  const [createOpen, setCreateOpen] = useState(false);
  const [tokenName, setTokenName] = useState('');
  const [plainTokenModal, setPlainTokenModal] = useState<string | null>(null);
  const [copied, setCopied] = useState(false);

  const { data: tokens = [], isLoading } = useQuery({
    queryKey: ['api-tokens'],
    queryFn: apiTokensApi.list,
  });

  const createMutation = useMutation({
    mutationFn: apiTokensApi.create,
    onSuccess: (res) => {
      queryClient.invalidateQueries({ queryKey: ['api-tokens'] });
      setCreateOpen(false);
      setTokenName('');
      setPlainTokenModal(res.plain_token);
      setCopied(false);
      toast.success('Đã tạo API Token mới thành công');
    },
    onError: () => toast.error('Không thể tạo API Token'),
  });

  const revokeMutation = useMutation({
    mutationFn: apiTokensApi.revoke,
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ['api-tokens'] });
      toast.success('Đã thu hồi API Token');
    },
    onError: () => toast.error('Thu hồi token thất bại'),
  });

  function handleCreate(e: FormEvent) {
    e.preventDefault();
    if (!tokenName.trim()) return;
    createMutation.mutate({ name: tokenName.trim() });
  }

  async function handleCopy() {
    if (!plainTokenModal) return;
    await navigator.clipboard.writeText(plainTokenModal);
    setCopied(true);
    toast.success('Đã sao chép token vào clipboard');
    setTimeout(() => setCopied(false), 2500);
  }

  return (
    <div className="space-y-6">
      <div className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
        <div>
          <h2 className="text-xl font-bold tracking-tight text-slate-900">
            Quản lý API Token (Chrome Extension)
          </h2>
          <p className="text-sm text-muted-foreground">
            Cấp và thu hồi Bearer Token cho Chrome Extension đồng bộ dữ liệu từ TikTok Seller Center.
          </p>
        </div>
        <Button onClick={() => setCreateOpen(true)}>
          <Plus className="h-4 w-4" />
          Tạo API Token mới
        </Button>
      </div>

      <Card>
        <CardHeader>
          <CardTitle className="flex items-center gap-2">
            <KeyRound className="h-4 w-4 text-slate-600" />
            Danh sách Token
          </CardTitle>
          <CardDescription>
            Token chỉ lưu dạng mã băm SHA-256 trên máy chủ và chỉ hiển thị phần tiền tố (
            <code>token_prefix</code>).
          </CardDescription>
        </CardHeader>
        <CardContent>
          <div className="rounded-lg border">
            <Table>
              <TableHeader>
                <TableRow className="hover:bg-transparent">
                  <TableHead>Tên thiết bị / Ghi chú</TableHead>
                  <TableHead>Tiền tố Token</TableHead>
                  <TableHead>Trạng thái</TableHead>
                  <TableHead>Lần dùng cuối</TableHead>
                  <TableHead>Ngày tạo</TableHead>
                  <TableHead className="text-right">Thao tác</TableHead>
                </TableRow>
              </TableHeader>
              <TableBody>
                {isLoading ? (
                  <TableRow>
                    <TableCell colSpan={6} className="h-20 text-center text-muted-foreground">
                      Đang tải danh sách token...
                    </TableCell>
                  </TableRow>
                ) : tokens.length === 0 ? (
                  <TableRow>
                    <TableCell colSpan={6} className="h-20 text-center text-muted-foreground">
                      Chưa có API Token nào được tạo.
                    </TableCell>
                  </TableRow>
                ) : (
                  tokens.map((tok) => {
                    const isRevoked = !!tok.revoked_at;
                    return (
                      <TableRow key={tok.id}>
                        <TableCell>
                          <div className="font-medium text-slate-900">{tok.name}</div>
                          <div className="text-xs text-muted-foreground">
                            Tạo bởi {formatActorName(tok.created_by)}
                          </div>
                        </TableCell>
                        <TableCell>
                          <code className="rounded bg-slate-100 px-2 py-1 font-mono text-xs text-slate-800">
                            {tok.token_prefix}••••••••
                          </code>
                        </TableCell>
                        <TableCell>
                          {isRevoked ? (
                            <Badge variant="destructive">Đã thu hồi</Badge>
                          ) : (
                            <Badge variant="success">Đang hoạt động</Badge>
                          )}
                        </TableCell>
                        <TableCell className="text-xs text-slate-600">
                          {formatDateTimeVN(tok.last_used_at)}
                        </TableCell>
                        <TableCell className="text-xs text-slate-600">
                          {formatDateTimeVN(tok.created_at)}
                        </TableCell>
                        <TableCell className="text-right">
                          {!isRevoked ? (
                            <Button
                              variant="outline"
                              size="sm"
                              className="border-rose-200 text-rose-700 hover:bg-rose-50 hover:text-rose-800"
                              disabled={revokeMutation.isPending}
                              onClick={() => {
                                if (
                                  window.confirm(
                                    `Thu hồi token "${tok.name}"? Chrome Extension đang dùng token này sẽ bị chặn ngay lập tức.`,
                                  )
                                ) {
                                  revokeMutation.mutate(tok.id);
                                }
                              }}
                            >
                              <ShieldOff className="h-3.5 w-3.5" />
                              Thu hồi
                            </Button>
                          ) : (
                            <span className="text-xs text-muted-foreground">
                              {formatDateTimeVN(tok.revoked_at)}
                            </span>
                          )}
                        </TableCell>
                      </TableRow>
                    );
                  })
                )}
              </TableBody>
            </Table>
          </div>
        </CardContent>
      </Card>

      {/* Dialog: Create Token */}
      <Dialog open={createOpen} onOpenChange={setCreateOpen}>
        <DialogContent>
          <DialogHeader>
            <DialogTitle>Tạo API Token mới</DialogTitle>
            <DialogDescription>
              Đặt tên gợi nhớ cho thiết bị hoặc nhân viên sử dụng Chrome Extension.
            </DialogDescription>
          </DialogHeader>
          <form onSubmit={handleCreate} className="space-y-4">
            <div className="space-y-1.5">
              <Label htmlFor="token-name">Tên Token</Label>
              <Input
                id="token-name"
                value={tokenName}
                onChange={(e) => setTokenName(e.target.value)}
                placeholder="VD: Chrome Extension — Máy tính kế toán"
                required
              />
            </div>
            <DialogFooter>
              <Button type="button" variant="outline" onClick={() => setCreateOpen(false)}>
                Hủy
              </Button>
              <Button type="submit" disabled={createMutation.isPending}>
                {createMutation.isPending ? 'Đang tạo...' : 'Tạo Token'}
              </Button>
            </DialogFooter>
          </form>
        </DialogContent>
      </Dialog>

      {/* Dialog: One-time Plain Token Display */}
      <Dialog
        open={!!plainTokenModal}
        onOpenChange={(open) => {
          if (!open) setPlainTokenModal(null);
        }}
      >
        <DialogContent>
          <DialogHeader>
            <DialogTitle>Sao chép API Token của bạn</DialogTitle>
            <DialogDescription>
              Dán chuỗi token này vào mục cài đặt của Chrome Extension.
            </DialogDescription>
          </DialogHeader>

          <div className="space-y-3">
            <div className="flex items-start gap-2.5 rounded-lg border border-amber-200 bg-amber-50 p-3 text-xs text-amber-900">
              <AlertTriangle className="mt-0.5 h-4 w-4 shrink-0 text-amber-600" />
              <span>
                <strong>Lưu ý bảo mật:</strong> Token gốc chỉ hiển thị{' '}
                <strong>1 lần duy nhất</strong> ngay lúc này. Sau khi đóng hộp thoại, bạn sẽ không
                thể xem lại chuỗi token này.
              </span>
            </div>

            <div className="flex items-center gap-2">
              <Input
                readOnly
                value={plainTokenModal || ''}
                className="font-mono text-xs bg-slate-50"
              />
              <Button type="button" variant="outline" onClick={handleCopy} className="shrink-0">
                {copied ? (
                  <>
                    <Check className="h-4 w-4 text-emerald-600" />
                    Đã chép
                  </>
                ) : (
                  <>
                    <Copy className="h-4 w-4" />
                    Copy
                  </>
                )}
              </Button>
            </div>
          </div>

          <DialogFooter>
            <Button onClick={() => setPlainTokenModal(null)}>Tôi đã lưu token</Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>
    </div>
  );
}
