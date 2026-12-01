export function dayKey(date: Date) {
  if (!Number.isFinite(date.getTime())) return '1970-01-01'
  const two = (value: number) => String(value).padStart(2, '0')
  return `${date.getFullYear()}-${two(date.getMonth() + 1)}-${two(date.getDate())}`
}

export function validDay(value: unknown): value is string {
  if (typeof value !== 'string' || !/^\d{4}-\d{2}-\d{2}$/.test(value)) return false
  const date = new Date(value + 'T12:00:00')
  return Number.isFinite(date.getTime()) && dayKey(date) === value
}

export function journalDay(entry: { day?: string; updated: number }) {
  return entry.day ?? dayKey(new Date(entry.updated))
}
