/**
 * One business timezone for everything a person reads as a date: the year in a quote reference
 * and the dates in lists. Mirrors Quote::BUSINESS_TIMEZONE on the server (R14-data-05), so client
 * and server name the same year and date whatever the browser's own timezone is.
 */
export const BUSINESS_TIMEZONE = 'Africa/Casablanca'

export function businessYear(d: Date): number {
  return Number(new Intl.DateTimeFormat('en', { timeZone: BUSINESS_TIMEZONE, year: 'numeric' }).format(d))
}

export function formatBusinessDate(iso: string): string {
  return new Date(iso).toLocaleDateString('fr-MA', { timeZone: BUSINESS_TIMEZONE })
}
