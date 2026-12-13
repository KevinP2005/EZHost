import type { SupabaseClient } from '@supabase/supabase-js'
import { countryName } from '@/lib/countries'

/**
 * Data for property-specific offer mails, read from a reservation and its
 * stays. Amounts are the ones EZHost already stored when the reservation was
 * created (stays.subtotal_amount, stays.local_tax_amount, stays.extras_details,
 * reservations.total_amount); this module only groups and sums them for
 * display and never prices anything itself.
 */

export interface OfferExtraLine {
  label: string
  amount: number
}

/** Identical rooms of an offer, booked under exactly the same conditions. */
export interface OfferRoomGroup {
  quantity: number
  categoryId: string | null
  categoryCode: string | null
  roomLabel: string
  checkIn: string
  checkOut: string
  nights: number
  adults: number
  children: number
  /** Age group per child, e.g. ["3-6"]. */
  childAgeGroups: string[]
  /** Guest-facing rate text of the property (properties.rate_texts), else the rate name. */
  rateLabel: string | null
  /** Price per room and night as stored on the stay. */
  nightlyRate: number | null
  /** Per room: accommodation for the whole period (stays.subtotal_amount). */
  subtotal: number
  /** Per room: local tax (stays.local_tax_amount), null when not applicable. */
  localTax: number | null
  /** Per room: extras stored on the stay. */
  extras: OfferExtraLine[]
  /** Per room: subtotal + local tax + extras. */
  roomTotal: number
}

export interface OfferEmailData {
  propertyId: string
  hotelName: string
  hotelCity: string | null
  /** Property address from EZHost; empty when not maintained. */
  hotelAddressLines: string[]
  hotelPhone: string | null
  hotelEmail: string | null
  hotelWebsite: string | null
  guest: {
    salutation: 'MR' | 'MS' | null
    title: string | null
    firstName: string
    lastName: string
    company: string | null
    addressLines: string[]
  }
  reference: string
  /** reservations.created_at (ISO) */
  createdAt: string
  timezone: string
  currency: string
  groups: OfferRoomGroup[]
  /** reservations.total_amount plus the stored local tax of every room. */
  offerTotal: number
  staffName: string | null
  /** Group conditions of the property (properties.group_offer_text); null = template default. */
  groupConditionsText: string | null
  /** Expiry of an option booking; null until EZHost models option bookings. */
  optionExpiresAt: string | null
}

interface StayRow {
  id: string
  stay_number: string
  status: string
  check_in_date: string
  check_out_date: string
  adults: number
  children: number
  room_label: string | null
  rate_code: string | null
  rate_label: string | null
  nightly_rate: number | string | null
  subtotal_amount: number | string | null
  local_tax_applicable: boolean
  local_tax_amount: number | string | null
  price_details: Record<string, unknown> | null
  extras_details: unknown
  units: { unit_category_id: string | null } | null
}

// PostgREST returns NUMERIC columns as strings.
function toNumber(value: number | string | null | undefined): number | null {
  if (value == null || value === '') return null
  const parsed = Number(value)
  return Number.isFinite(parsed) ? parsed : null
}

function nightsBetween(checkIn: string, checkOut: string) {
  return Math.max(
    Math.round((Date.parse(`${checkOut}T00:00:00Z`) - Date.parse(`${checkIn}T00:00:00Z`)) / 86_400_000),
    0,
  )
}

function splitLines(value: string | null | undefined) {
  return (value ?? '')
    .split(/\n|,/)
    .map((line) => line.trim())
    .filter(Boolean)
}

/** Street / "PLZ Ort" / country name, empty lines left out. */
function addressLines(
  street: string | null | undefined,
  postalCode: string | null | undefined,
  city: string | null | undefined,
  country: string | null | undefined,
) {
  return [
    street?.trim(),
    [postalCode?.trim(), city?.trim()].filter(Boolean).join(' '),
    countryName(country),
  ].filter((line): line is string => Boolean(line))
}

function parseExtras(value: unknown): OfferExtraLine[] {
  if (!Array.isArray(value)) return []
  return value.flatMap((entry) => {
    if (!entry || typeof entry !== 'object') return []
    const { label, amount, price } = entry as { label?: unknown; amount?: unknown; price?: unknown }
    const stored = toNumber((amount ?? price) as number | string | null)
    return typeof label === 'string' && stored != null ? [{ label, amount: stored }] : []
  })
}

/** The category the room was booked in; the unit's current category only as fallback. */
function stayCategoryId(stay: StayRow) {
  const booked = stay.price_details?.category_id
  return typeof booked === 'string' ? booked : stay.units?.unit_category_id ?? null
}

function stayIndex(stayNumber: string) {
  return Number(stayNumber.split('-').pop()) || 0
}

/**
 * Groups stays into identical rooms. Rooms are only merged when every
 * condition that shows up in the mail matches: category, period, occupancy,
 * child ages, rate, prices, local tax and extras.
 */
export function groupOfferRooms(
  stays: StayRow[],
  categories: Map<string, { name: string; code: string | null }>,
  rateTexts: Record<string, string> = {},
): OfferRoomGroup[] {
  const groups = new Map<string, OfferRoomGroup>()

  for (const stay of stays.slice().sort((a, b) => stayIndex(a.stay_number) - stayIndex(b.stay_number))) {
    const categoryId = stayCategoryId(stay)
    const details = stay.price_details ?? {}
    const category = categoryId ? categories.get(categoryId) : undefined
    const childAgeGroups = Array.isArray(details.child_age_groups)
      ? details.child_age_groups.filter((age): age is string => typeof age === 'string')
      : []
    const subtotal = toNumber(stay.subtotal_amount) ?? 0
    const localTax = stay.local_tax_applicable ? toNumber(stay.local_tax_amount) : null
    const extras = parseExtras(stay.extras_details)
    const nightlyRate = toNumber(stay.nightly_rate)

    const group: OfferRoomGroup = {
      quantity: 1,
      categoryId,
      categoryCode: category?.code ?? null,
      roomLabel: stay.room_label ?? category?.name ?? 'Zimmer',
      checkIn: stay.check_in_date,
      checkOut: stay.check_out_date,
      nights: nightsBetween(stay.check_in_date, stay.check_out_date),
      adults: stay.adults,
      children: stay.children,
      childAgeGroups,
      rateLabel: (stay.rate_code && rateTexts[stay.rate_code]?.trim()) || stay.rate_label,
      nightlyRate,
      subtotal,
      localTax,
      extras,
      roomTotal: subtotal + (localTax ?? 0) + extras.reduce((sum, extra) => sum + extra.amount, 0),
    }

    const key = JSON.stringify([
      categoryId, group.roomLabel, group.checkIn, group.checkOut, group.adults, group.children,
      childAgeGroups, stay.rate_code, group.rateLabel, nightlyRate, subtotal, localTax, extras,
    ])
    const existing = groups.get(key)
    if (existing) existing.quantity += 1
    else groups.set(key, group)
  }

  return [...groups.values()]
}

/**
 * Loads everything an offer mail shows. Category descriptions are
 * deliberately not loaded: they hold internal staff notes. Runs with the caller's Supabase
 * client, so RLS keeps it to the caller's organization and properties.
 */
export async function loadOfferEmailData(
  supabase: SupabaseClient,
  reservationId: string,
  staffName: string | null,
): Promise<OfferEmailData> {
  const { data: reservation, error } = await supabase
    .from('reservations')
    .select(`
      id, organization_id, property_id, reservation_number, total_amount, currency, created_at,
      guests!primary_guest_id(*),
      properties(*),
      organizations(email, phone),
      stays(
        id, stay_number, status, check_in_date, check_out_date, adults, children,
        room_label, rate_code, rate_label, nightly_rate, subtotal_amount,
        local_tax_applicable, local_tax_amount, price_details, extras_details,
        units(unit_category_id)
      )
    `)
    .eq('id', reservationId)
    .single()

  if (error || !reservation) throw new Error(error?.message ?? 'Reservation not found.')

  // Selected with * so mails keep working while migration 012 is not applied yet
  // (the new columns are then simply undefined).
  const guest = reservation.guests as unknown as {
    first_name: string; last_name: string; company: string | null; address: string | null
    salutation?: string | null; title?: string | null
    postal_code?: string | null; city?: string | null; country?: string | null
  } | null
  const property = reservation.properties as unknown as {
    name: string; address: string | null; city: string | null; country: string | null; timezone: string | null
    postal_code?: string | null; phone?: string | null; email?: string | null; website?: string | null
    rate_texts?: Record<string, string> | null
    group_offer_text?: string | null
  } | null
  const organization = reservation.organizations as unknown as { email: string | null; phone: string | null } | null
  const stays = ((reservation.stays ?? []) as unknown as StayRow[])
    .filter((stay) => stay.status !== 'CANCELLED' && stay.status !== 'NO_SHOW')

  const categoryIds = [...new Set(stays.map(stayCategoryId).filter(Boolean))] as string[]
  const categories = new Map<string, { name: string; code: string | null }>()
  if (categoryIds.length > 0) {
    const { data: rows, error: categoriesError } = await supabase
      .from('unit_categories')
      .select('id, name, code')
      .in('id', categoryIds)
    if (categoriesError) throw new Error(categoriesError.message)
    for (const row of rows ?? []) categories.set(row.id, row)
  }

  const groups = groupOfferRooms(stays, categories, property?.rate_texts ?? {})
  const localTaxTotal = groups.reduce((sum, group) => sum + (group.localTax ?? 0) * group.quantity, 0)

  return {
    propertyId: reservation.property_id,
    hotelName: property?.name ?? '',
    hotelCity: property?.city?.trim() || null,
    hotelAddressLines: property?.address?.trim() ? addressLines(property.address, property.postal_code, property.city, property.country) : [],
    hotelPhone: property?.phone?.trim() || organization?.phone?.trim() || null,
    hotelEmail: property?.email?.trim() || organization?.email?.trim() || null,
    hotelWebsite: property?.website?.trim() || null,
    guest: {
      salutation: guest?.salutation === 'MR' || guest?.salutation === 'MS' ? guest.salutation : null,
      title: guest?.title?.trim() || null,
      firstName: guest?.first_name?.trim() ?? '',
      lastName: guest?.last_name?.trim() ?? '',
      company: guest?.company?.trim() || null,
      // Guests from before migration 012 only have the free-text address.
      addressLines: guest?.postal_code?.trim() || guest?.city?.trim() || guest?.country?.trim()
        ? addressLines(guest.address, guest.postal_code, guest.city, guest.country)
        : splitLines(guest?.address),
    },
    reference: reservation.reservation_number,
    createdAt: reservation.created_at,
    timezone: property?.timezone || 'Europe/Vienna',
    currency: reservation.currency ?? 'EUR',
    groups,
    offerTotal: (toNumber(reservation.total_amount) ?? 0) + localTaxTotal,
    staffName: staffName?.trim() || null,
    groupConditionsText: property?.group_offer_text?.trim() || null,
    optionExpiresAt: null,
  }
}
