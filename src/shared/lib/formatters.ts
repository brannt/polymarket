/**
 * Parse date strings safely. Date-only strings like "2025-12-31" are parsed
 * as UTC midnight by `new Date()`, which can display as the wrong date in
 * local timezones. We treat them as noon UTC to avoid off-by-one day errors.
 */
function parseDate(iso: string): Date {
  if (/^\d{4}-\d{2}-\d{2}$/.test(iso)) {
    return new Date(iso + "T12:00:00Z");
  }
  return new Date(iso);
}

export function formatCurrency(value: number | null | undefined) {
  if (value == null) return "n/a";
  return new Intl.NumberFormat("en-US", {
    style: "currency",
    currency: "USD",
    maximumFractionDigits: 2,
  }).format(value);
}

export function formatPrice(value: number | null | undefined): string {
  if (value == null) return "\u2014";
  return value.toFixed(2);
}

export function formatSpread(value: number | null | undefined): string {
  if (value == null) return "\u2014";
  const cents = value * 100;
  return `${cents.toFixed(1)}\u00A2`;
}

export function formatLiquidity(value: number | null | undefined): string {
  if (value == null) return "\u2014";
  if (value >= 1_000_000) return `$${(value / 1_000_000).toFixed(1)}M`;
  if (value >= 1_000) return `$${(value / 1_000).toFixed(0)}K`;
  return `$${value.toFixed(0)}`;
}

export function formatVolume(value: number | null | undefined): string {
  return formatLiquidity(value);
}

export function formatTimeToExpiry(hours: number | null | undefined): string {
  if (hours == null) return "\u2014";
  if (hours < 1) return "<1h";
  if (hours < 24) return `${hours}h`;
  const days = Math.floor(hours / 24);
  const rem = hours % 24;
  if (days >= 30) return `${Math.floor(days / 30)}mo`;
  if (rem === 0) return `${days}d`;
  return `${days}d ${rem}h`;
}

export function formatDate(iso: string | null | undefined): string {
  if (!iso) return "\u2014";
  const d = parseDate(iso);
  if (isNaN(d.getTime())) return "\u2014";
  return d.toLocaleDateString("en-US", {
    month: "short",
    day: "numeric",
    hour: "numeric",
    minute: "2-digit",
  });
}

export function formatRelativeTime(iso: string | null | undefined): string {
  if (!iso) return "\u2014";
  const d = parseDate(iso);
  if (isNaN(d.getTime())) return "\u2014";
  const diffMs = Date.now() - d.getTime();
  const mins = Math.floor(diffMs / 60_000);
  if (mins < 1) return "just now";
  if (mins < 60) return `${mins}m ago`;
  const hrs = Math.floor(diffMs / 3_600_000);
  if (hrs < 24) return `${hrs}h ago`;
  const days = Math.floor(diffMs / 86_400_000);
  if (days < 7) return `${days}d ago`;
  return formatDate(iso);
}

export function formatExpiryDate(iso: string | null | undefined): string {
  if (!iso) return "\u2014";
  const d = parseDate(iso);
  if (isNaN(d.getTime())) return "\u2014";
  return d.toLocaleDateString("en-US", {
    month: "short",
    day: "numeric",
    year: "numeric",
  });
}

export function computeTimeToExpiryHours(expiryTime: string | null): number | null {
  if (!expiryTime) return null;
  const expiry = parseDate(expiryTime).getTime();
  if (Number.isNaN(expiry)) return null;
  const hours = (expiry - Date.now()) / (1000 * 60 * 60);
  return Math.max(0, Math.round(hours));
}
