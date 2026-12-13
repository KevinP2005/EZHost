import { NextResponse } from 'next/server'
import { getProfile } from '@/lib/auth'
import { createClient } from '@/lib/supabase/server'
import { updatePropertySettingsSchema } from '@/lib/schemas/properties'
import { assertCanAccessProperty } from '@/lib/services/properties'
import { createActivityLog } from '@/lib/services/activity'

/** Updates a property's contact data and rate texts. Org admins only, like the properties RLS policy. */
export async function PATCH(request: Request, { params }: { params: Promise<{ id: string }> }) {
  const profile = await getProfile()
  if (!profile) return NextResponse.json({ error: 'Unauthorized' }, { status: 401 })
  if (!['SUPER_ADMIN', 'ORG_ADMIN'].includes(profile.role)) {
    return NextResponse.json({ error: 'Forbidden' }, { status: 403 })
  }

  const { id } = await params
  const parsed = updatePropertySettingsSchema.safeParse(await request.json())
  if (!parsed.success) {
    return NextResponse.json({ error: parsed.error.flatten() }, { status: 400 })
  }

  try {
    const property = await assertCanAccessProperty(profile, id)
    const supabase = await createClient()
    const { data, error } = await supabase
      .from('properties')
      .update(parsed.data)
      .eq('id', property.id)
      .eq('organization_id', property.organization_id)
      .select()
      .single()

    if (error) throw new Error(error.message)
    await createActivityLog(property.organization_id, profile.id, 'property_updated', 'property', property.id, undefined, property.id)
    return NextResponse.json(data)
  } catch (err: unknown) {
    const message = err instanceof Error ? err.message : 'Error'
    return NextResponse.json({ error: message }, { status: message === 'Property access denied' ? 403 : 500 })
  }
}
