const PERSIAN_DIGITS = ['۰', '۱', '۲', '۳', '۴', '۵', '۶', '۷', '۸', '۹'];

export function toFaNum(num: number | string): string {
  return String(num).replace(/\d/g, (d) => PERSIAN_DIGITS[Number(d)] ?? d);
}

export function formatRelativeTimeFa(isoDate: string, fallbackLabel: string): string {
  const ts = new Date(isoDate).getTime();
  if (!Number.isFinite(ts)) return fallbackLabel;

  const diffSeconds = Math.floor((Date.now() - ts) / 1000);
  if (diffSeconds < 0) return fallbackLabel;
  if (diffSeconds < 60) return 'لحظاتی پیش';

  const diffMinutes = Math.floor(diffSeconds / 60);
  if (diffMinutes < 60) return `${toFaNum(diffMinutes)} دقیقه پیش`;

  const diffHours = Math.floor(diffMinutes / 60);
  if (diffHours < 24) return `${toFaNum(diffHours)} ساعت پیش`;

  const diffDays = Math.floor(diffHours / 24);
  if (diffDays === 1) return 'دیروز';
  if (diffDays < 7) return `${toFaNum(diffDays)} روز پیش`;

  return fallbackLabel;
}
