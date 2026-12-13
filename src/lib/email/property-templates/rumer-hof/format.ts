/** dd.mm.yyyy, as in the Rumer Hof correspondence. Date-only values stay on their calendar day. */
export function formatDate(value: string, timeZone: string) {
  const isDateOnly = /^\d{4}-\d{2}-\d{2}$/.test(value)
  return new Intl.DateTimeFormat('de-AT', {
    day: '2-digit',
    month: '2-digit',
    year: 'numeric',
    timeZone: isDateOnly ? 'UTC' : timeZone,
  }).format(new Date(isDateOnly ? `${value}T00:00:00Z` : value))
}

/** "€ 176,00" */
export function formatMoney(amount: number, currency: string) {
  return new Intl.NumberFormat('de-AT', { style: 'currency', currency }).format(amount)
}
