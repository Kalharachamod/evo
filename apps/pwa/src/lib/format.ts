const DAY = 86_400_000;

const startOfDay = (d: Date) => new Date(d.getFullYear(), d.getMonth(), d.getDate()).getTime();

export function dayDiff(iso: string, from = new Date()) {
  return Math.round((startOfDay(new Date(iso)) - startOfDay(from)) / DAY);
}

export function formatTime(iso: string) {
  return new Date(iso).toLocaleTimeString('en-GB', { hour: 'numeric', minute: '2-digit', hour12: true }).toUpperCase();
}

export function formatDate(iso: string, opts: Intl.DateTimeFormatOptions = { month: 'short', day: 'numeric' }) {
  return new Date(iso).toLocaleDateString('en-GB', opts);
}

/** "Today, 5:00 PM", "Tomorrow, 8:00 AM", "Nov 21, 6:00 AM" */
export function formatWhen(iso: string) {
  const d = dayDiff(iso);
  const time = formatTime(iso);
  if (d === 0) return `Today, ${time}`;
  if (d === 1) return `Tomorrow, ${time}`;
  if (d === -1) return `Yesterday, ${time}`;
  return `${formatDate(iso)}, ${time}`;
}

export function timeAgo(iso: string) {
  const mins = Math.round((Date.now() - new Date(iso).getTime()) / 60000);
  if (mins < 1) return 'just now';
  if (mins < 60) return `${mins} min ago`;
  const hrs = Math.round(mins / 60);
  if (hrs < 24) return `${hrs} hour${hrs > 1 ? 's' : ''} ago`;
  const days = Math.round(hrs / 24);
  if (days === 1) return 'Yesterday';
  return formatDate(iso);
}

export const lkr = (n: number) => `LKR ${Math.round(n).toLocaleString('en-US')}`;

export const pct = (n: number) => `${Math.round(n)}%`;

export function greetingKey(date = new Date()) {
  const h = date.getHours();
  if (h < 12) return 'greet.morning' as const;
  if (h < 17) return 'greet.afternoon' as const;
  return 'greet.evening' as const;
}

export function daysSince(iso: string) {
  return Math.max(0, -dayDiff(iso));
}
