/**
 * Per-property guest rules: child age groups and local tax.
 *
 * Shared by the booking flow (client) and the reservation service (server),
 * so the preview a receptionist sees and the amount that gets stored are
 * computed by the same function. Stored in
 * guest_registration_settings.local_tax_rules (JSONB) of the property.
 */

export interface LocalTaxRule {
  /** Amount per paying guest and night. */
  amountPerPersonNight: number
  /** true: guests booked as children (any age group) pay no local tax. */
  childrenExempt: boolean
}

export interface PropertyGuestRules {
  /** Age groups offered for children, e.g. ["0-2", "3-6", "7-15"]. */
  childAgeGroups: string[]
  /** null when local tax is not configured or disabled for the property. */
  localTax: LocalTaxRule | null
}

export const DEFAULT_CHILD_AGE_GROUPS = ['0-2', '3-6', '7-15']

export const DEFAULT_GUEST_RULES: PropertyGuestRules = {
  childAgeGroups: DEFAULT_CHILD_AGE_GROUPS,
  localTax: null,
}

/** Shape of guest_registration_settings.local_tax_rules. */
interface StoredRules {
  amount_per_person_night?: unknown
  children_exempt?: unknown
  child_age_groups?: unknown
}

export function parseGuestRules(
  row: { local_tax_enabled: boolean; local_tax_rules: unknown } | null | undefined,
): PropertyGuestRules {
  if (!row) return DEFAULT_GUEST_RULES

  const rules = (row.local_tax_rules ?? {}) as StoredRules
  const groups = Array.isArray(rules.child_age_groups)
    ? rules.child_age_groups.filter((group): group is string => typeof group === 'string' && group.trim() !== '')
    : []
  const amount = Number(rules.amount_per_person_night)

  return {
    childAgeGroups: groups.length > 0 ? groups : DEFAULT_CHILD_AGE_GROUPS,
    localTax:
      row.local_tax_enabled && Number.isFinite(amount) && amount >= 0
        ? { amountPerPersonNight: amount, childrenExempt: rules.children_exempt !== false }
        : null,
  }
}

/** Local tax for one room; null when the property has no local tax rule. */
export function localTaxForRoom(
  occupancy: { adults: number; children: number; nights: number },
  rule: LocalTaxRule | null,
): number | null {
  if (!rule) return null
  const payingGuests = occupancy.adults + (rule.childrenExempt ? 0 : occupancy.children)
  return Math.round(payingGuests * occupancy.nights * rule.amountPerPersonNight * 100) / 100
}
