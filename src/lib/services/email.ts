import { createClient } from '@/lib/supabase/server'
import type { BookingStatus, Reservation, Stay } from '@/lib/database.types'
import {
  renderBookingEmailTemplate,
  type BookingEmailTemplateData,
  type BookingEmailType,
} from '@/lib/email/templates'
import { loadOfferEmailData } from '@/lib/email/offer-email-data'
import { getPropertyOfferRenderer } from '@/lib/email/property-templates'

interface SendBookingEmailInput {
  organizationId: string
  stay: Stay
  reservation: Reservation
  guestName: string
  recipient: string
  hotelName: string
  roomName: string
  bookingStatus: BookingStatus
  /** Name of the user creating the booking, for property templates with a signature. */
  staffName?: string
  /** Origin the mail's images are loaded from (the app's own public URL). */
  assetBaseUrl?: string
}

export interface SendBookingEmailResult {
  ok: boolean
  warning?: string
}

interface ResendSuccess {
  id?: string
}

function calculateNights(checkIn: string, checkOut: string) {
  const start = new Date(`${checkIn}T00:00:00`)
  const end = new Date(`${checkOut}T00:00:00`)
  const millisecondsPerDay = 1000 * 60 * 60 * 24

  return Math.max(Math.round((end.getTime() - start.getTime()) / millisecondsPerDay), 0)
}

function toErrorMessage(error: unknown) {
  if (error instanceof Error) return error.message
  if (typeof error === 'string') return error
  return 'Unknown email delivery error'
}

function resolveEmailType(bookingStatus: BookingStatus): BookingEmailType {
  return bookingStatus === 'OFFER' ? 'OFFER' : 'BOOKING_CONFIRMATION'
}

function formatFromAddress(propertyName: string, emailAddress: string) {
  const displayName = `${propertyName} via EZHost`
    .replace(/[\r\n<>]/g, ' ')
    .replace(/\s+/g, ' ')
    .trim()

  return `${displayName} <${emailAddress}>`
}

async function recordEmailDelivery(input: {
  organizationId: string
  reservationId: string
  recipient: string
  emailType: BookingEmailType
  resendEmailId?: string
  status: 'SENT' | 'FAILED'
  errorMessage?: string
}) {
  const supabase = await createClient()
  const { error } = await supabase.from('email_deliveries').insert({
    organization_id: input.organizationId,
    reservation_id: input.reservationId,
    recipient: input.recipient,
    email_type: input.emailType,
    resend_email_id: input.resendEmailId ?? null,
    status: input.status,
    sent_at: input.status === 'SENT' ? new Date().toISOString() : null,
    error_message: input.errorMessage ?? null,
  })

  if (error) throw new Error(error.message)
}

async function getOrganizationReplyTo(organizationId: string) {
  const supabase = await createClient()
  const { data, error } = await supabase
    .from('organizations')
    .select('email')
    .eq('id', organizationId)
    .single()

  if (error) throw new Error(error.message)

  return data.email?.trim() || undefined
}

async function sendResendEmail(input: {
  from: string
  to: string
  replyTo?: string
  subject: string
  html: string
  text: string
}) {
  const apiKey = process.env.RESEND_API_KEY
  if (!apiKey) throw new Error('RESEND_API_KEY is not configured.')

  const response = await fetch('https://api.resend.com/emails', {
    method: 'POST',
    headers: {
      Authorization: `Bearer ${apiKey}`,
      'Content-Type': 'application/json',
    },
    body: JSON.stringify({
      from: input.from,
      to: input.to,
      reply_to: input.replyTo,
      subject: input.subject,
      html: input.html,
      text: input.text,
    }),
  })

  const payload = await response.json().catch(() => null) as ResendSuccess | { message?: string } | null

  if (!response.ok) {
    const message = payload && 'message' in payload && payload.message
      ? payload.message
      : `Resend request failed with status ${response.status}.`
    throw new Error(message)
  }

  return payload && 'id' in payload ? payload.id : undefined
}

export async function sendBookingEmail(input: SendBookingEmailInput): Promise<SendBookingEmailResult> {
  const emailType = resolveEmailType(input.bookingStatus)
  const warning = input.bookingStatus === 'OFFER'
    ? 'Offer saved, but the email could not be sent.'
    : 'Booking saved, but the confirmation email could not be sent.'

  try {
    const fromEmail = process.env.RESEND_FROM_EMAIL
    if (!fromEmail) throw new Error('RESEND_FROM_EMAIL is not configured.')
    const from = formatFromAddress(input.hotelName, fromEmail)
    const replyTo = await getOrganizationReplyTo(input.organizationId)

    const templateData: BookingEmailTemplateData = {
      guestName: input.guestName,
      hotelName: input.hotelName,
      checkIn: input.stay.check_in_date,
      checkOut: input.stay.check_out_date,
      nights: calculateNights(input.stay.check_in_date, input.stay.check_out_date),
      adultsCount: input.stay.adults,
      childrenCount: input.stay.children,
      roomName: input.roomName,
      subtotalAmount: input.stay.subtotal_amount != null ? Number(input.stay.subtotal_amount) : undefined,
      extrasAmount: input.stay.extras_amount != null ? Number(input.stay.extras_amount) : undefined,
      totalPrice: Number(input.reservation.total_amount ?? 0),
      currency: input.reservation.currency,
      bookingReference: input.reservation.reservation_number,
      arrivalTime: input.stay.arrival_time ?? undefined,
      hotelEmail: replyTo,
    }
    // A property with its own offer template (e.g. Rumer Hof) gets that one;
    // every other property keeps the generic EZHost template.
    const propertyRenderer = emailType === 'OFFER' && input.assetBaseUrl
      ? getPropertyOfferRenderer(input.reservation.property_id)
      : null
    const template = propertyRenderer
      ? propertyRenderer(
          await loadOfferEmailData(await createClient(), input.reservation.id, input.staffName ?? null),
          { assetBaseUrl: input.assetBaseUrl! },
        )
      : renderBookingEmailTemplate(emailType, templateData)
    const resendEmailId = await sendResendEmail({
      from,
      to: input.recipient,
      replyTo,
      subject: template.subject,
      html: template.html,
      text: template.text,
    })

    try {
      await recordEmailDelivery({
        organizationId: input.organizationId,
        reservationId: input.reservation.id,
        recipient: input.recipient,
        emailType,
        resendEmailId,
        status: 'SENT',
      })
    } catch (logError) {
      console.error('Failed to record email delivery status', logError)
    }

    return { ok: true }
  } catch (error) {
    const errorMessage = toErrorMessage(error)

    try {
      await recordEmailDelivery({
        organizationId: input.organizationId,
        reservationId: input.reservation.id,
        recipient: input.recipient,
        emailType,
        status: 'FAILED',
        errorMessage,
      })
    } catch (logError) {
      console.error('Failed to record email delivery status', logError)
    }

    console.error('Failed to send booking email', error)
    return { ok: false, warning }
  }
}
