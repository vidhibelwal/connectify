const time = new Intl.DateTimeFormat(undefined, { hour: 'numeric', minute: '2-digit' });
const day = new Intl.DateTimeFormat(undefined, { day: 'numeric', month: 'short' });
const full = new Intl.DateTimeFormat(undefined, { day: 'numeric', month: 'long', year: 'numeric' });

const startOfDay = (d) => new Date(d.getFullYear(), d.getMonth(), d.getDate()).getTime();
const daysAgo = (value) => Math.round((startOfDay(new Date()) - startOfDay(new Date(value))) / 86_400_000);

export const formatTime = (value) => time.format(new Date(value));
export const formatDate = (value) => full.format(new Date(value));

export function formatDayLabel(value) {
  const days = daysAgo(value);
  if (days === 0) return 'Today';
  if (days === 1) return 'Yesterday';
  return formatDate(value);
}

export function formatListTime(value) {
  const days = daysAgo(value);
  if (days === 0) return formatTime(value);
  if (days === 1) return 'Yesterday';
  return day.format(new Date(value));
}

export function formatPresence({ isOnline, lastSeen }) {
  if (isOnline) return 'Online';
  if (!lastSeen) return 'Offline';
  const days = daysAgo(lastSeen);
  const when = days === 0 ? 'today' : days === 1 ? 'yesterday' : `on ${day.format(new Date(lastSeen))}`;
  return `Last seen ${when} at ${formatTime(lastSeen)}`;
}
