import { useState } from 'react';
import { Link } from 'react-router-dom';
import { useQuery } from '@tanstack/react-query';
import {
  Bar,
  BarChart,
  CartesianGrid,
  Legend,
  ReferenceLine,
  ResponsiveContainer,
  Tooltip,
  XAxis,
  YAxis,
} from 'recharts';
import {
  AlertTriangle,
  ArrowRight,
  Coins,
  Package,
  TrendingDown,
  TrendingUp,
  Wallet,
} from 'lucide-react';
import { catalogApi, reportsApi } from '@/api/endpoints';
import { formatPercent, formatShortDateVN, formatVnd } from '@/lib/format';
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from '@/components/ui/card';
import { Input } from '@/components/ui/input';
import { Label } from '@/components/ui/label';
import { Badge } from '@/components/ui/badge';
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from '@/components/ui/select';
import {
  Table,
  TableBody,
  TableCell,
  TableHead,
  TableHeader,
  TableRow,
} from '@/components/ui/table';

function formatAxisVnd(value: number) {
  if (Math.abs(value) >= 1_000_000) {
    return `${(value / 1_000_000).toFixed(1)}tr`;
  }
  if (Math.abs(value) >= 1_000) {
    return `${Math.round(value / 1_000)}k`;
  }
  return String(value);
}

export function DashboardPage() {
  const [startDate, setStartDate] = useState('2026-11-26');
  const [endDate, setEndDate] = useState('2026-12-01');
  const [groupBy, setGroupBy] = useState<'day' | 'month'>('day');
  const [categoryId, setCategoryId] = useState('ALL');

  const { data: rawCategories } = useQuery({
    queryKey: ['categories'],
    queryFn: catalogApi.listCategories,
  });
  const categories = Array.isArray(rawCategories) ? rawCategories : [];

  const { data, isLoading } = useQuery({
    queryKey: ['dashboard', startDate, endDate, groupBy, categoryId],
    queryFn: () =>
      reportsApi.getDashboard({
        start_date: startDate,
        end_date: endDate,
        group_by: groupBy,
        category_id: categoryId,
      }),
  });

  const series = Array.isArray(data?.series) ? data.series : [];
  const byCategory = Array.isArray(data?.by_category) ? data.by_category : [];

  const chartData = series.map((pt) => ({
    ...pt,
    label: groupBy === 'day' ? formatShortDateVN(pt.period) : pt.period,
  }));

  const kpiCards = [
    {
      title: 'Doanh thu',
      icon: Wallet,
      actual: data?.actual?.revenue ?? 0,
      expected: data?.expected?.revenue ?? 0,
      actualSub: `${data?.actual?.order_count ?? 0} đơn thực nhận`,
      expectedSub: `${data?.expected?.order_count ?? 0} đơn đang giao`,
    },
    {
      title: 'Giá vốn hàng bán (COGS)',
      icon: Package,
      actual: data?.actual?.cogs ?? 0,
      expected: data?.expected?.cogs ?? 0,
      actualSub: 'Snapshot theo từng SKU',
      expectedSub: 'Dự kiến theo đơn SHIPPING',
    },
    {
      title: 'Tổng phí sàn & vận hành',
      icon: Coins,
      actual: data?.actual?.total_fees ?? 0,
      expected: data?.expected?.total_fees ?? 0,
      actualSub: `Gồm ship hoàn: ${formatVnd(data?.actual?.return_shipping_cost ?? 0)}`,
      expectedSub: 'Hoa hồng + Phí GD + Đóng gói',
    },
    {
      title: 'Lợi nhuận ròng',
      icon: (data?.actual?.net_profit ?? 0) >= 0 ? TrendingUp : TrendingDown,
      actual: data?.actual?.net_profit ?? 0,
      expected: data?.expected?.net_profit ?? 0,
      actualSub: `Biên thực: ${formatPercent(data?.actual?.profit_margin_rate ?? 0)}`,
      expectedSub: `Biên dự kiến: ${formatPercent(data?.expected?.profit_margin_rate ?? 0)}`,
      highlightProfit: true,
    },
  ];

  return (
    <div className="space-y-6">
      {/* Header & Filters */}
      <div className="flex flex-col gap-4 lg:flex-row lg:items-end lg:justify-between">
        <div>
          <h2 className="text-xl font-bold tracking-tight text-slate-900">
            Tổng quan Doanh thu & Lợi nhuận
          </h2>
          <p className="text-sm text-muted-foreground">
            Số liệu hạch toán từ sổ cái <code>financial_ledger_entries</code> theo múi giờ Việt Nam
            (UTC+7), so sánh song song Thực nhận (ACTUAL) và Dự kiến (EXPECTED).
          </p>
        </div>

        <div className="grid grid-cols-2 gap-2.5 sm:flex sm:flex-wrap sm:items-end">
          <div className="space-y-1">
            <Label className="text-xs text-muted-foreground">Từ ngày</Label>
            <Input
              type="date"
              value={startDate}
              onChange={(e) => setStartDate(e.target.value)}
              className="h-9 w-full sm:w-[145px]"
            />
          </div>
          <div className="space-y-1">
            <Label className="text-xs text-muted-foreground">Đến ngày</Label>
            <Input
              type="date"
              value={endDate}
              onChange={(e) => setEndDate(e.target.value)}
              className="h-9 w-full sm:w-[145px]"
            />
          </div>
          <div className="space-y-1">
            <Label className="text-xs text-muted-foreground">Nhóm theo</Label>
            <Select value={groupBy} onValueChange={(v) => setGroupBy(v as 'day' | 'month')}>
              <SelectTrigger className="h-9 w-full sm:w-[125px]">
                <SelectValue />
              </SelectTrigger>
              <SelectContent>
                <SelectItem value="day">Theo ngày</SelectItem>
                <SelectItem value="month">Theo tháng</SelectItem>
              </SelectContent>
            </Select>
          </div>
          <div className="space-y-1">
            <Label className="text-xs text-muted-foreground">Ngành hàng</Label>
            <Select value={categoryId} onValueChange={setCategoryId}>
              <SelectTrigger className="h-9 w-full sm:w-[180px]">
                <SelectValue placeholder="Tất cả" />
              </SelectTrigger>
              <SelectContent>
                <SelectItem value="ALL">Tất cả ngành hàng</SelectItem>
                {categories.map((cat) => (
                  <SelectItem key={cat.id} value={cat.id}>
                    {cat.name}
                  </SelectItem>
                ))}
              </SelectContent>
            </Select>
          </div>
        </div>
      </div>

      {/* Zero COGS Warning Banner */}
      {data && data.zero_cogs_order_count > 0 && (
        <div className="flex flex-col justify-between gap-2 rounded-lg border border-amber-200 bg-amber-50 px-4 py-3 text-xs text-amber-900 sm:flex-row sm:items-center">
          <div className="flex items-center gap-2">
            <AlertTriangle className="h-4 w-4 shrink-0 text-amber-600" />
            <span>
              Có <strong>{data.zero_cogs_order_count} đơn hàng</strong> đang ghi nhận{' '}
              <strong>Giá vốn = 0đ</strong> (có thể làm lợi nhuận cao hơn thực tế).
            </span>
          </div>
          <Link
            to="/orders"
            className="inline-flex items-center gap-1 font-semibold text-amber-900 underline-offset-2 hover:underline"
          >
            Kiểm tra Đơn hàng
            <ArrowRight className="h-3.5 w-3.5" />
          </Link>
        </div>
      )}

      {/* KPI Cards */}
      <div className="grid gap-4 sm:grid-cols-2 xl:grid-cols-4">
        {kpiCards.map((kpi) => {
          const Icon = kpi.icon;
          const actualNeg = kpi.actual < 0;
          const expectedNeg = kpi.expected < 0;
          return (
            <Card key={kpi.title}>
              <CardHeader className="flex flex-row items-center justify-between pb-2">
                <CardTitle className="text-sm font-medium text-slate-600">{kpi.title}</CardTitle>
                <Icon className="h-4 w-4 text-slate-400" />
              </CardHeader>
              <CardContent className="space-y-3">
                <div>
                  <div className="flex items-center gap-1.5">
                    <Badge variant="success" className="px-1.5 py-0 text-[10px]">
                      ACTUAL
                    </Badge>
                    <span className="text-[11px] text-muted-foreground">{kpi.actualSub}</span>
                  </div>
                  <div
                    className={`mt-1 text-2xl font-bold tabular-nums tracking-tight ${
                      kpi.highlightProfit
                        ? actualNeg
                          ? 'text-rose-600'
                          : 'text-emerald-700'
                        : actualNeg
                          ? 'text-rose-600'
                          : 'text-slate-900'
                    }`}
                  >
                    {isLoading ? '...' : formatVnd(kpi.actual)}
                  </div>
                </div>

                <div className="border-t pt-2.5">
                  <div className="flex items-center justify-between text-xs">
                    <span className="inline-flex items-center gap-1 text-muted-foreground">
                      <Badge variant="info" className="px-1.5 py-0 text-[10px]">
                        EXPECTED
                      </Badge>
                      {kpi.expectedSub}
                    </span>
                  </div>
                  <div
                    className={`mt-1 text-base font-semibold tabular-nums ${
                      expectedNeg ? 'text-rose-600' : 'text-slate-700'
                    }`}
                  >
                    {isLoading ? '...' : formatVnd(kpi.expected)}
                  </div>
                </div>
              </CardContent>
            </Card>
          );
        })}
      </div>

      {/* Charts: Side-by-side EXPECTED vs ACTUAL */}
      <div className="grid gap-6 lg:grid-cols-2">
        {/* Net Profit Chart (supports negative bars clearly) */}
        <Card>
          <CardHeader>
            <CardTitle>Lợi nhuận ròng: Thực nhận (ACTUAL) vs Dự kiến (EXPECTED)</CardTitle>
            <CardDescription>
              Giá trị âm hiển thị khi bút toán hoàn đơn (RETURN_REVERSAL) vượt doanh thu ngày.
            </CardDescription>
          </CardHeader>
          <CardContent className="h-[320px]">
            {isLoading ? (
              <div className="flex h-full items-center justify-center text-sm text-muted-foreground">
                Đang tải biểu đồ...
              </div>
            ) : chartData.length === 0 ? (
              <div className="flex h-full items-center justify-center text-sm text-muted-foreground">
                Không có dữ liệu trong khoảng thời gian đã chọn.
              </div>
            ) : (
              <ResponsiveContainer width="100%" height="100%">
                <BarChart data={chartData} margin={{ top: 10, right: 12, left: 0, bottom: 0 }}>
                  <CartesianGrid strokeDasharray="3 3" stroke="#e2e8f0" />
                  <XAxis dataKey="label" tick={{ fontSize: 12, fill: '#64748b' }} />
                  <YAxis
                    tickFormatter={formatAxisVnd}
                    tick={{ fontSize: 12, fill: '#64748b' }}
                    width={60}
                  />
                  <ReferenceLine y={0} stroke="#0f172a" strokeWidth={1.2} />
                  <Tooltip
                    formatter={(value: number, name: string) => [formatVnd(value), name]}
                    contentStyle={{
                      borderRadius: '8px',
                      borderColor: '#e2e8f0',
                      fontSize: '12px',
                    }}
                  />
                  <Legend wrapperStyle={{ fontSize: '12px' }} />
                  <Bar
                    dataKey="actual_profit"
                    name="Lợi nhuận ACTUAL"
                    fill="#10b981"
                    radius={[4, 4, 0, 0]}
                  />
                  <Bar
                    dataKey="expected_profit"
                    name="Lợi nhuận EXPECTED"
                    fill="#3b82f6"
                    radius={[4, 4, 0, 0]}
                  />
                </BarChart>
              </ResponsiveContainer>
            )}
          </CardContent>
        </Card>

        {/* Revenue Chart */}
        <Card>
          <CardHeader>
            <CardTitle>Doanh thu: Thực nhận (ACTUAL) vs Dự kiến (EXPECTED)</CardTitle>
            <CardDescription>
              So sánh doanh thu đơn hoàn tất và đơn đang giao theo ngày ghi nhận (UTC+7).
            </CardDescription>
          </CardHeader>
          <CardContent className="h-[320px]">
            {isLoading ? (
              <div className="flex h-full items-center justify-center text-sm text-muted-foreground">
                Đang tải biểu đồ...
              </div>
            ) : chartData.length === 0 ? (
              <div className="flex h-full items-center justify-center text-sm text-muted-foreground">
                Không có dữ liệu trong khoảng thời gian đã chọn.
              </div>
            ) : (
              <ResponsiveContainer width="100%" height="100%">
                <BarChart data={chartData} margin={{ top: 10, right: 12, left: 0, bottom: 0 }}>
                  <CartesianGrid strokeDasharray="3 3" stroke="#e2e8f0" />
                  <XAxis dataKey="label" tick={{ fontSize: 12, fill: '#64748b' }} />
                  <YAxis
                    tickFormatter={formatAxisVnd}
                    tick={{ fontSize: 12, fill: '#64748b' }}
                    width={60}
                  />
                  <ReferenceLine y={0} stroke="#0f172a" strokeWidth={1.2} />
                  <Tooltip
                    formatter={(value: number, name: string) => [formatVnd(value), name]}
                    contentStyle={{
                      borderRadius: '8px',
                      borderColor: '#e2e8f0',
                      fontSize: '12px',
                    }}
                  />
                  <Legend wrapperStyle={{ fontSize: '12px' }} />
                  <Bar
                    dataKey="actual_revenue"
                    name="Doanh thu ACTUAL"
                    fill="#0f172a"
                    radius={[4, 4, 0, 0]}
                  />
                  <Bar
                    dataKey="expected_revenue"
                    name="Doanh thu EXPECTED"
                    fill="#94a3b8"
                    radius={[4, 4, 0, 0]}
                  />
                </BarChart>
              </ResponsiveContainer>
            )}
          </CardContent>
        </Card>
      </div>

      {/* Category Breakdown Table */}
      <Card>
        <CardHeader>
          <CardTitle>Phân bổ theo Nhóm ngành hàng</CardTitle>
          <CardDescription>
            Hiệu quả doanh thu và lợi nhuận ròng từng dòng sản phẩm Trang sức Inox.
          </CardDescription>
        </CardHeader>
        <CardContent>
          <div className="rounded-lg border">
            <Table>
              <TableHeader>
                <TableRow className="hover:bg-transparent">
                  <TableHead>Nhóm ngành hàng</TableHead>
                  <TableHead className="text-right">Doanh thu ACTUAL</TableHead>
                  <TableHead className="text-right">Lợi nhuận ACTUAL</TableHead>
                  <TableHead className="text-right">Doanh thu EXPECTED</TableHead>
                  <TableHead className="text-right">Lợi nhuận EXPECTED</TableHead>
                </TableRow>
              </TableHeader>
              <TableBody>
                {byCategory.map((row) => (
                  <TableRow key={row.category_id}>
                    <TableCell className="font-medium text-slate-900">{row.category_name}</TableCell>
                    <TableCell className="text-right tabular-nums">
                      {formatVnd(row.actual_revenue)}
                    </TableCell>
                    <TableCell
                      className={`text-right font-semibold tabular-nums ${
                        row.actual_profit < 0 ? 'text-rose-600' : 'text-emerald-700'
                      }`}
                    >
                      {formatVnd(row.actual_profit)}
                    </TableCell>
                    <TableCell className="text-right tabular-nums text-slate-600">
                      {formatVnd(row.expected_revenue)}
                    </TableCell>
                    <TableCell
                      className={`text-right font-medium tabular-nums ${
                        row.expected_profit < 0 ? 'text-rose-600' : 'text-blue-700'
                      }`}
                    >
                      {formatVnd(row.expected_profit)}
                    </TableCell>
                  </TableRow>
                ))}
              </TableBody>
            </Table>
          </div>
        </CardContent>
      </Card>
    </div>
  );
}
