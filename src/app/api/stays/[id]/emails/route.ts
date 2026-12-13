import { NextResponse } from 'next/server'
import { z } from 'zod'

import { getProfile } from '@/lib/auth'
import { createClient } from '@/lib/supabase/server'
import { assertCanAccessProperty } from '@/lib/services/properties'
import { getEmailPermissions, hasEmailPermission } from '@/lib/email/permissions'
import { composeStayEmail } from '@/lib/email/compose-stay-email'
import { EMAIL_PERMISSIONS } from '@/lib/email/mailing.types'

// ─── GET: fetch email history for a stay ─────────────────────────────────────

export async function GET(_req: Request, { params }: { params: Promise<{ id: string }> }) {
  const profile = await getProfile()
  if (!profile) return NextResponse.json({ error: 'Unauthorized' }, { status: 401 })

  const { id: stayId } = await params
  const supabase = await createClient()

  const { data: stay, error: stayError } = await supabase
    .from('stays')
    .select('property_id, reservation_id, reservations(guests!primary_guest_id(email))')
    .eq('id', stayId)
    .single()

  if (stayError || !stay) return NextResponse.json({ error: 'Not found' }, { status: 404 })

  try {
    await assertCanAccessProperty(profile, stay.property_id)
  } catch {
    return NextResponse.json({ error: 'Not found' }, { status: 404 })
  }

  // Try full query (requires migration 005). Fall back to base columns if not yet applied.
  let { data: messages, error: msgError } = await supabase
    .from('email_deliveries')
    .select('*, profiles!sent_by_profile_id(id, name)')
    .eq('reservation_id', stay.reservation_id)
    .order('created_at', { ascending: false })

  if (msgError) {
    const fallback = await supabase
      .from('email_deliveries')
      .select('id, organization_id, reservation_id, recipient, email_type, resend_email_id, status, sent_at, error_message, created_at')
      .eq('reservation_id', stay.reservation_id)
      .order('created_at', { ascending: false })

    if (fallback.error) return NextResponse.json({ error: fallback.error.message }, { status: 500 })
    messages = (fallback.data ?? []).map((m) => ({
      ...m,
      subject: null,
      template_type: null,
      language: 'de',
      sent_by_profile_id: null,
      profiles: null,
    }))
    msgError = null
  }

  const guest = (stay.reservations as unknown as { guests: { email: string | null } | null } | null)?.guests ?? null
  const normalized = (messages ?? []).map((m: Record<string, unknown>) => {
    const { profiles, ...rest } = m
    const sentBy = profiles as { id: string; name: string } | null
    return { ...rest, sent_by: sentBy ?? null }
  })
  return NextResponse.json({
    messages: normalized,
    permissions: getEmailPermissions(profile.role),
    guestEmail: guest?.email ?? null,
  })
}

// ─── POST: send an email for a stay ──────────────────────────────────────────

const sendEmailSchema = z.object({
  template_id: z.string().min(1),
  recipients: z.array(z.string().email('Ungültige E-Mail-Adresse.')).min(1, 'Mindestens ein Empfänger erforderlich.'),
  subject: z.string().min(1, 'Betreff ist erforderlich.'),
  language: z.string().min(2).default('de'),
  message: z.string().optional(),
})

export async function POST(request: Request, { params }: { params: Promise<{ id: string }> }) {
  const profile = await getProfile()
  if (!profile) return NextResponse.json({ error: 'Unauthorized' }, { status: 401 })

  if (!hasEmailPermission(profile.role, EMAIL_PERMISSIONS.USE_TEMPLATES)) {
    return NextResponse.json({ error: 'Forbidden' }, { status: 403 })
  }

  const { id: stayId } = await params
  const body = await request.json()
  const parsed = sendEmailSchema.safeParse(body)
  if (!parsed.success) {
    return NextResponse.json({ error: parsed.error.flatten() }, { status: 400 })
  }

  const { template_id, recipients, subject, language, message } = parsed.data
  const recipient = recipients[0]

  // ── Build email content (same path as the preview) ───────────────────────

  const composed = await composeStayEmail({
    profile,
    stayId,
    templateId: template_id,
    message,
    assetBaseUrl: new URL(request.url).origin,
  })
  if (!composed.ok) return NextResponse.json({ error: composed.error }, { status: composed.status })

  const apiKey = process.env.RESEND_API_KEY
  const fromEmail = process.env.RESEND_FROM_EMAIL
  if (!apiKey || !fromEmail) {
    return NextResponse.json({ error: 'E-Mail-Dienst nicht konfiguriert.' }, { status: 500 })
  }

  const { html, text, emailType, templateType, replyTo } = composed

  // ── Send via Resend ───────────────────────────────────────────────────────

  const fromName = `${composed.propertyName} via EZHost`.replace(/[\r\n<>]/g, ' ').trim()
  const from = `${fromName} <${fromEmail}>`

  const resendRes = await fetch('https://api.resend.com/emails', {
    method: 'POST',
    headers: {
      Authorization: `Bearer ${apiKey}`,
      'Content-Type': 'application/json',
    },
    body: JSON.stringify({ from, to: recipients, reply_to: replyTo, subject, html, text }),
  })

  const resendBody = (await resendRes.json().catch(() => null)) as {
    id?: string
    message?: string
  } | null

  const resendEmailId = resendBody && 'id' in resendBody ? resendBody.id ?? null : null
  const status = resendRes.ok ? 'SENT' : 'FAILED'
  const errorMessage =
    !resendRes.ok
      ? (resendBody && 'message' in resendBody ? resendBody.message : null) ??
        `Resend status ${resendRes.status}`
      : null

  // ── Record delivery ───────────────────────────────────────────────────────

  const supabase = await createClient()
  await supabase.from('email_deliveries').insert({
    organization_id: composed.organizationId,
    reservation_id: composed.reservationId,
    recipient,
    subject,
    email_type: emailType,
    template_type: templateType,
    language,
    sent_by_profile_id: profile.id,
    resend_email_id: resendEmailId,
    status,
    sent_at: status === 'SENT' ? new Date().toISOString() : null,
    error_message: errorMessage,
  })

  if (!resendRes.ok) {
    return NextResponse.json({ error: errorMessage ?? 'E-Mail konnte nicht gesendet werden.' }, { status: 502 })
  }

  return NextResponse.json({ ok: true })
}
