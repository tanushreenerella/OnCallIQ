export function sampleLocalDays(count, now = new Date()) {
  return Array.from({ length: count }, (_, index) => {
    if (index === 0) return new Date(now);
    const sample = new Date(now);
    sample.setDate(sample.getDate() + index);
    return sample;
  });
}

export function formatDayLabel(date, today = false) {
  if (today) return 'Today';
  return new Intl.DateTimeFormat('en-GB', {
    weekday: 'short', day: '2-digit', month: 'short',
  }).format(date);
}
