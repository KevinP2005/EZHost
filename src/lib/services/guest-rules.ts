import { createClient } from '@/lib/supabase/server'
import { parseGuestRules, type PropertyGuestRules } from '@/lib/guest-rules'

/** Child age groups and local tax rule of a property (defaults when none are configured). */
export async function getPropertyGuestRules(propertyId: string): Promise<PropertyGuestRules> {
  const supabase = await createClient()
  const { data, error } = await supabase
    .from('guest_registration_settings')
    .select('local_tax_enabled, local_tax_rules')
    .eq('property_id', propertyId)
    .eq('enabled', true)
    .order('created_at', { ascending: false })
    .limit(1)
    .maybeSingle()

  if (error) throw new Error(error.message)
  return parseGuestRules(data)
}
