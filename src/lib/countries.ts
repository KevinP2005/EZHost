/**
 * Countries for guest and property addresses, stored as ISO 3166-1 alpha-2.
 * Names come from Intl, so any valid code works; the list only decides what
 * the address forms offer (neighbouring markets first).
 */
export const COUNTRY_CODES = [
  'AT', 'DE', 'CH', 'IT', 'LI',
  'BE', 'BG', 'CZ', 'DK', 'EE', 'ES', 'FI', 'FR', 'GB', 'GR', 'HR', 'HU', 'IE', 'IS',
  'LT', 'LU', 'LV', 'MT', 'NL', 'NO', 'PL', 'PT', 'RO', 'RS', 'SE', 'SI', 'SK', 'UA',
  'TR', 'IL', 'AE', 'CN', 'IN', 'JP', 'KR', 'AU', 'NZ', 'CA', 'US', 'BR', 'ZA',
] as const

const namesByLocale = new Map<string, Intl.DisplayNames>()

/** "AT" → "Österreich" (de) / "Austria" (en). Unknown values come back unchanged. */
export function countryName(code: string | null | undefined, locale = 'de'): string | null {
  const value = code?.trim()
  if (!value) return null
  if (!/^[A-Za-z]{2}$/.test(value)) return value
  let names = namesByLocale.get(locale)
  if (!names) {
    names = new Intl.DisplayNames([locale], { type: 'region' })
    namesByLocale.set(locale, names)
  }
  try {
    return names.of(value.toUpperCase()) ?? value
  } catch {
    return value
  }
}
