import { requireRole } from '@/lib/auth'
import { createClient } from '@/lib/supabase/server'
import { SettingsView } from '@/components/settings/settings-view'
import { getPropertyScope } from '@/lib/services/properties'
import type { Metadata } from 'next'

export const metadata: Metadata = { title: 'Settings' }

interface Props {
  searchParams: Promise<{ property?: string }>
}

export default async function SettingsPage({ searchParams }: Props) {
  const profile = await requireRole(['SUPER_ADMIN', 'ORG_ADMIN'])
  const supabase = await createClient()
  const params = await searchParams

  // Super admins have no organization of their own: use the one of the
  // accommodation picked in the top bar, like the other dashboard pages.
  const organizationId = profile.organization_id
    ?? (await getPropertyScope(profile, params.property))?.organizationId
    ?? null

  if (!organizationId) {
    return <p className="text-muted-foreground text-sm">Select an accommodation in the top bar to manage its settings.</p>
  }

  const [{ data: org }, { data: properties }, { data: teamMembers }] = await Promise.all([
    supabase.from('organizations').select('*').eq('id', organizationId).single(),
    supabase.from('properties').select('*').eq('organization_id', organizationId),
    supabase.from('profiles').select('id, name, email, role, status').eq('organization_id', organizationId).order('name'),
  ])

  return (
    <SettingsView
      organization={org}
      properties={properties ?? []}
      teamMembers={teamMembers ?? []}
    />
  )
}
