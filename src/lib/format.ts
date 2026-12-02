const vndFormatter = new Intl.NumberFormat('vi-VN', {
  maximumFractionDigits: 0,
});

/**
 * Format integer VND amount (BIGINT in DB).
 * Example: 120000 -> "120.000đ", -45000 -> "-45.000đ"
 */
export function formatVnd(amount: number | null | undefined): string {
  if (amount === null || amount === undefined || Number.isNaN(amount)) {
    return '0đ';
  }
  return `${vndFormatter.format(Math.round(amount))}đ`;
}

/**
 * Format decimal rate (NUMERIC(5,4) in DB, e.g. 0.1500 -> "15,00%").
 */
export function formatPercent(rate: number | null | undefined, digits = 2): string {
  if (rate === null || rate === undefined || Number.isNaN(rate)) {
    return '0%';
  }
  return `${(rate * 100).toFixed(digits).replace('.', ',')}%`;
}

/**
 * Format ISO 8601 timestamp into Asia/Ho_Chi_Minh (UTC+7) dd/MM/yyyy HH:mm
 */
export function formatDateTimeVN(iso: string | null | undefined): string {
  if (!iso) return '—';
  const date = new Date(iso);
  if (Number.isNaN(date.getTime())) return iso;
  return new Intl.DateTimeFormat('vi-VN', {
    timeZone: 'Asia/Ho_Chi_Minh',
    day: '2-digit',
    month: '2-digit',
    year: 'numeric',
    hour: '2-digit',
    minute: '2-digit',
    hour12: false,
  }).format(date);
}

/**
 * Format YYYY-MM-DD date string to dd/MM/yyyy
 */
export function formatDateVN(dateStr: string | null | undefined): string {
  if (!dateStr) return '—';
  const parts = dateStr.slice(0, 10).split('-');
  if (parts.length !== 3) return dateStr;
  return `${parts[2]}/${parts[1]}/${parts[0]}`;
}

/**
 * Format short date dd/MM for chart X axis
 */
export function formatShortDateVN(dateStr: string): string {
  const parts = dateStr.slice(0, 10).split('-');
  if (parts.length !== 3) return dateStr;
  return `${parts[2]}/${parts[1]}`;
}

/**
 * Safely render user/actor fields whether returned as a string or
 * as a Prisma relation object { id, username, full_name }.
 */
export function formatActorName(
  actor: string | { id?: string; username?: string; full_name?: string; name?: string } | null | undefined,
): string {
  if (!actor) return '—';
  if (typeof actor === 'string') return actor;
  return actor.full_name || actor.name || actor.username || actor.id || '—';
}
