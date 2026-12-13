import { createClient } from '@/lib/supabase/server'
import type { Profile } from '@/lib/database.types'
import { assertCanAccessProperty } from '@/lib/services/properties'
import { escapeHtml, renderBookingEmailTemplate } from '@/lib/email/templates'
import { getSystemTemplates, BLANK_TEMPLATE_ID } from '@/lib/email/template-service'
import type { EmailMessageType } from '@/lib/email/mailing.types'
import { loadOfferEmailData } from '@/lib/email/offer-email-data'
import { getTemplateRenderer } from '@/lib/email/property-templates'

/**
 * Builds the mail for a stay exactly as it will be sent. The send route and
 * the preview route both call this, so the preview never differs from what
 * the guest receives.
 */

export interface ComposeStayEmailInput {
  profile: Profile
  stayId: string
  templateId: string
  message?: string
  /** Origin the mail's images are loaded from (the app's own public URL). */
  assetBaseUrl: string
}

export type ComposeStayEmailResult =
  | {
      ok: true
      html: string
      text: string
      /** The template's own subject; the composer may override it. */
      subject: string
      emailType: EmailMessageType
      templateType: string | null
      organizationId: string
      reservationId: string
      propertyName: string
      replyTo?: string
    }
  | { ok: false; status: number; error: string }

function appendNoteToHtml(html: string, note: string): string {
  const noteHtml = `
    <tr>
      <td style="padding:0 28px 28px;">
        <div style="border-top:1px solid #e5e7eb;padding-top:20px;font-size:14px;line-height:1.7;color:#4b5563;">
          ${escapeHtml(note).replace(/\n/g, '<br>')}
        </div>
      </td>
    </tr>`
  return html.replace('<!-- Footer -->', `${noteHtml}\n          <!-- Footer -->`)
}

const COUNTRY_NAMES: Record<string, string> = {
  AT: 'Österreich', DE: 'Deutschland', CH: 'Schweiz',
  IT: 'Italien', FR: 'Frankreich', LI: 'Liechtenstein',
  SI: 'Slowenien', SK: 'Slowakei', CZ: 'Tschechien',
  HU: 'Ungarn', PL: 'Polen', HR: 'Kroatien',
}

export async function composeStayEmail(input: ComposeStayEmailInput): Promise<ComposeStayEmailResult> {
  const { profile, stayId, templateId, message } = input
  const supabase = await createClient()

  const { data: stay, error: stayError } = await supabase
    .from('stays')
    .select(`
      id, organization_id, property_id, reservation_id, check_in_date, check_out_date,
      arrival_time, departure_time, adults, children, room_label,
      nightly_rate, subtotal_amount, extras_amount,
      local_tax_applicable, local_tax_amount,
      units(name),
      properties(id, name, organization_id, address, city, country),
      reservations(reservation_number, total_amount, currency, guests!primary_guest_id(first_name, last_name, email))
    `)
    .eq('id', stayId)
    .single()

  if (stayError || !stay) return { ok: false, status: 404, error: 'Stay not found.' }

  let property: Awaited<ReturnType<typeof assertCanAccessProperty>>
  try {
    property = await assertCanAccessProperty(profile, stay.property_id)
  } catch {
    return { ok: false, status: 403, error: 'Access denied.' }
  }

  const { data: org } = await supabase
    .from('organizations')
    .select('email, phone')
    .eq('id', stay.organization_id)
    .single()
  const replyTo = org?.email?.trim() || undefined

  const base = {
    organizationId: stay.organization_id as string,
    reservationId: stay.reservation_id as string,
    propertyName: property.name,
    replyTo,
  }

  if (templateId === BLANK_TEMPLATE_ID) {
    const bodyText = message?.trim() ?? ''
    return {
      ok: true,
      ...base,
      html: `<!doctype html><html><body style="font-family:Arial,sans-serif;font-size:15px;line-height:1.7;color:#1f2937;padding:24px;">${escapeHtml(bodyText).replace(/\n/g, '<br>')}</body></html>`,
      text: bodyText,
      subject: '',
      emailType: 'MANUAL',
      templateType: null,
    }
  }

  // Property-scoped templates are only found for their own property.
  const tmpl = getSystemTemplates(stay.property_id).find((t) => t.id === templateId)
  if (!tmpl) return { ok: false, status: 400, error: 'Template nicht gefunden.' }

  if (tmpl.type !== 'BOOKING_CONFIRMATION' && tmpl.type !== 'OFFER') {
    return { ok: false, status: 400, error: 'Dieses Template wird noch nicht unterstützt.' }
  }

  if (tmpl.property_id) {
    const renderer = getTemplateRenderer(tmpl.id)
    if (!renderer) return { ok: false, status: 400, error: 'Template nicht gefunden.' }

    const data = await loadOfferEmailData(supabase, stay.reservation_id, profile.name)
    const rendered = renderer(data, { assetBaseUrl: input.assetBaseUrl, note: message })
    return {
      ok: true,
      ...base,
      html: rendered.html,
      text: rendered.text,
      subject: rendered.subject,
      emailType: tmpl.type,
      templateType: tmpl.id,
    }
  }

  const reservation = stay.reservations as unknown as {
    reservation_number: string
    total_amount: number | null
    currency: string
    guests: { first_name: string; last_name: string; email: string | null } | null
  } | null
  const guest = reservation?.guests ?? null
  const nights = Math.round(
    (new Date(stay.check_out_date).getTime() - new Date(stay.check_in_date).getTime()) / 86400000,
  )
  const stayProperties = stay.properties as unknown as {
    name: string; address: string | null; city: string | null; country: string | null
  } | null
  const stayUnit = stay.units as unknown as { name: string } | null

  const rawCountry = stayProperties?.country?.trim() ?? null
  const countryDisplay = rawCountry
    ? (COUNTRY_NAMES[rawCountry.toUpperCase()] ?? rawCountry)
    : null

  const hotelAddressParts = [
    stayProperties?.address,
    stayProperties?.city,
    countryDisplay,
  ].filter(Boolean)

  const rendered = renderBookingEmailTemplate(
    tmpl.type === 'OFFER' ? 'OFFER' : 'BOOKING_CONFIRMATION',
    {
      guestName: guest ? `${guest.first_name} ${guest.last_name}`.trim() : 'Gast',
      hotelName: stayProperties?.name ?? property.name,
      hotelAddress: hotelAddressParts.length > 0 ? hotelAddressParts.join('\n') : undefined,
      hotelPhone: org?.phone?.trim() || undefined,
      checkIn: stay.check_in_date,
      checkOut: stay.check_out_date,
      checkoutTime: stay.departure_time ?? undefined,
      nights,
      adultsCount: stay.adults,
      childrenCount: stay.children,
      roomName: stay.room_label ?? stayUnit?.name ?? 'Zimmer',
      nightlyRate: stay.nightly_rate != null ? Number(stay.nightly_rate) : undefined,
      subtotalAmount: stay.subtotal_amount != null ? Number(stay.subtotal_amount) : undefined,
      extrasAmount: stay.extras_amount != null ? Number(stay.extras_amount) : undefined,
      localTaxAmount:
        stay.local_tax_applicable && stay.local_tax_amount != null
          ? Number(stay.local_tax_amount)
          : undefined,
      totalPrice: Number(reservation?.total_amount ?? 0),
      currency: reservation?.currency ?? 'EUR',
      bookingReference: reservation?.reservation_number ?? stay.id,
      arrivalTime: stay.arrival_time ?? undefined,
      hotelEmail: replyTo,
      paid: false,
    },
  )

  let html = rendered.html
  let text = rendered.text
  if (message?.trim()) {
    html = appendNoteToHtml(html, message.trim())
    text += `\n\n---\n${message.trim()}`
  }

  return {
    ok: true,
    ...base,
    html,
    text,
    subject: rendered.subject,
    emailType: tmpl.type,
    templateType: tmpl.id,
  }
}
