import { useState } from 'react';
import { Link } from 'react-router-dom';
import { useQuery } from '@tanstack/react-query';
import {
  Bar,
  BarChart,
  CartesianGrid,
  ReferenceLine,
  ResponsiveContainer,
  Tooltip,
  XAxis,
  YAxis,
} from 'recharts';
import { AlertTriangle, ArrowRight, TrendingDown, TrendingUp, Wallet } from 'lucide-react';
import { reportsApi } from '@/api/endpoints';
import { formatDateVN, formatPercent, formatShortDateVN, formatVnd } from '@/lib/format';
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from '@/components/ui/card';
import { Input } from '@/components/ui/input';
import { Label } from '@/components/ui/label';
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from '@/components/ui/select';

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
  const [endDate, setEndDate] = useState('2026-12-03');
  const [groupBy, setGroupBy] = useState<'day' | 'month'>('day');

  const { data, isLoading } = useQuery({
    queryKey: ['dashboard', startDate, endDate, groupBy],
    queryFn: () =>
      reportsApi.getDashboard({
        start_date: startDate,
        end_date: endDate,
        group_by: groupBy,
      }),
  });

  const series = Array.isArray(data?.series) ? data.series : [];

  const totalRevenue = (data?.actual?.revenue ?? 0) + (data?.expected?.revenue ?? 0);
  const totalProfit = (data?.actual?.net_profit ?? 0) + (data?.expected?.net_profit ?? 0);
  const totalOrders = (data?.actual?.order_count ?? 0) + (data?.expected?.order_count ?? 0);
  const profitMargin = totalRevenue > 0 ? totalProfit / totalRevenue : 0;

  const chartData = series.map((pt) => ({
    period: pt.period,
    label: groupBy === 'day' ? formatShortDateVN(pt.period) : pt.period,
    revenue: (pt.actual_revenue ?? 0) + (pt.expected_revenue ?? 0),
    profit: (pt.actual_profit ?? 0) + (pt.expected_profit ?? 0),
  }));

  return (
    <div className="space-y-6">
      {/* Header & Filters */}
      <div className="flex flex-col gap-4 lg:flex-row lg:items-end lg:justify-between">
        <div>
          <h2 className="text-xl font-bold tracking-tight text-slate-900">
            Tổng quan Doanh thu & Lợi nhuận
          </h2>
          <p className="text-sm text-muted-foreground">
            Theo dõi tổng doanh thu và lợi nhuận ròng theo múi giờ Việt Nam (UTC+7).
          </p>
        </div>

        <div className="grid grid-cols-2 gap-2.5 sm:flex sm:flex-wrap sm:items-end">
          <div className="space-y-1">
            <Label className="text-xs text-muted-foreground">Từ ngày</Label>
            <Input
              type="date"
              value={startDate}
              onChange={(e) => setStartDate(e.target.value)}
              className="h-9 w-full sm:w-[150px]"
            />
          </div>
          <div className="space-y-1">
            <Label className="text-xs text-muted-foreground">Đến ngày</Label>
            <Input
              type="date"
              value={endDate}
              onChange={(e) => setEndDate(e.target.value)}
              className="h-9 w-full sm:w-[150px]"
            />
          </div>
          <div className="col-span-2 space-y-1 sm:col-span-1">
            <Label className="text-xs text-muted-foreground">Nhóm theo</Label>
            <Select value={groupBy} onValueChange={(v) => setGroupBy(v as 'day' | 'month')}>
              <SelectTrigger className="h-9 w-full sm:w-[130px]">
                <SelectValue />
              </SelectTrigger>
              <SelectContent>
                <SelectItem value="day">Theo ngày</SelectItem>
                <SelectItem value="month">Theo tháng</SelectItem>
              </SelectContent>
            </Select>
          </div>
        </div>
      </div>

      {/* Zero COGS Warning Banner */}
      {data && (data.zero_cogs_order_count ?? 0) > 0 && (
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

      {/* KPI Cards: Revenue & Profit only */}
      <div className="grid gap-4 sm:grid-cols-2">
        <Card>
          <CardHeader className="flex flex-row items-center justify-between pb-2">
            <CardTitle className="text-sm font-medium text-slate-600">Tổng Doanh thu</CardTitle>
            <Wallet className="h-4 w-4 text-slate-400" />
          </CardHeader>
          <CardContent>
            <div
              className={`text-3xl font-bold tabular-nums tracking-tight ${
                totalRevenue < 0 ? 'text-rose-600' : 'text-slate-900'
              }`}
            >
              {isLoading ? '...' : formatVnd(totalRevenue)}
            </div>
            <p className="mt-1.5 text-xs text-muted-foreground">
              {totalOrders > 0
                ? `${totalOrders} đơn hàng trong kỳ`
                : `Kỳ báo cáo: ${formatDateVN(startDate)} – ${formatDateVN(endDate)}`}
            </p>
          </CardContent>
        </Card>

        <Card>
          <CardHeader className="flex flex-row items-center justify-between pb-2">
            <CardTitle className="text-sm font-medium text-slate-600">Tổng Lợi nhuận</CardTitle>
            {totalProfit >= 0 ? (
              <TrendingUp className="h-4 w-4 text-emerald-600" />
            ) : (
              <TrendingDown className="h-4 w-4 text-rose-600" />
            )}
          </CardHeader>
          <CardContent>
            <div
              className={`text-3xl font-bold tabular-nums tracking-tight ${
                totalProfit < 0 ? 'text-rose-600' : 'text-emerald-700'
              }`}
            >
              {isLoading ? '...' : formatVnd(totalProfit)}
            </div>
            <p className="mt-1.5 text-xs text-muted-foreground">
              Biên lợi nhuận: {formatPercent(profitMargin)}
            </p>
          </CardContent>
        </Card>
      </div>

      {/* Charts: Revenue & Profit */}
      <div className="grid gap-6 lg:grid-cols-2">
        <Card>
          <CardHeader>
            <CardTitle>Biểu đồ Doanh thu</CardTitle>
            <CardDescription>
              Doanh thu ghi nhận theo {groupBy === 'day' ? 'ngày' : 'tháng'} (UTC+7).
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
                    formatter={(value: number) => [formatVnd(value), 'Doanh thu']}
                    contentStyle={{
                      borderRadius: '8px',
                      borderColor: '#e2e8f0',
                      fontSize: '12px',
                    }}
                  />
                  <Bar dataKey="revenue" name="Doanh thu" fill="#0f172a" radius={[4, 4, 0, 0]} />
                </BarChart>
              </ResponsiveContainer>
            )}
          </CardContent>
        </Card>

        <Card>
          <CardHeader>
            <CardTitle>Biểu đồ Lợi nhuận</CardTitle>
            <CardDescription>
              Lợi nhuận ròng ghi nhận theo {groupBy === 'day' ? 'ngày' : 'tháng'} (UTC+7).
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
                    formatter={(value: number) => [formatVnd(value), 'Lợi nhuận']}
                    contentStyle={{
                      borderRadius: '8px',
                      borderColor: '#e2e8f0',
                      fontSize: '12px',
                    }}
                  />
                  <Bar dataKey="profit" name="Lợi nhuận" fill="#10b981" radius={[4, 4, 0, 0]} />
                </BarChart>
              </ResponsiveContainer>
            )}
          </CardContent>
        </Card>
      </div>
    </div>
  );
}
