import { NextResponse } from 'next/server'
import { z } from 'zod'

import { getProfile } from '@/lib/auth'
import { hasEmailPermission } from '@/lib/email/permissions'
import { EMAIL_PERMISSIONS } from '@/lib/email/mailing.types'
import { composeStayEmail } from '@/lib/email/compose-stay-email'

// Renders a mail without sending it. Uses the same composer as the send
// route, so the preview is exactly what the guest would receive.

const previewSchema = z.object({
  template_id: z.string().min(1),
  message: z.string().optional(),
})

export async function POST(request: Request, { params }: { params: Promise<{ id: string }> }) {
  const profile = await getProfile()
  if (!profile) return NextResponse.json({ error: 'Unauthorized' }, { status: 401 })

  if (!hasEmailPermission(profile.role, EMAIL_PERMISSIONS.USE_TEMPLATES)) {
    return NextResponse.json({ error: 'Forbidden' }, { status: 403 })
  }

  const { id: stayId } = await params
  const parsed = previewSchema.safeParse(await request.json())
  if (!parsed.success) {
    return NextResponse.json({ error: parsed.error.flatten() }, { status: 400 })
  }

  const composed = await composeStayEmail({
    profile,
    stayId,
    templateId: parsed.data.template_id,
    message: parsed.data.message,
    assetBaseUrl: new URL(request.url).origin,
  })
  if (!composed.ok) return NextResponse.json({ error: composed.error }, { status: composed.status })

  return NextResponse.json({ subject: composed.subject, html: composed.html })
}
