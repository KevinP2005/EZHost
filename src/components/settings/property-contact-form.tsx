'use client'

import { useState } from 'react'
import { useRouter } from 'next/navigation'
import { toast } from 'sonner'
import { Button } from '@/components/ui/button'
import { Input } from '@/components/ui/input'
import { Label } from '@/components/ui/label'
import { Textarea } from '@/components/ui/textarea'
import { COUNTRY_CODES, countryName } from '@/lib/countries'
import { RATE_OPTIONS } from '@/lib/rates'
import type { UpdatePropertyContactInput } from '@/lib/schemas/properties'
import { RUMER_HOF_PROPERTY_ID } from '@/lib/email/property-templates/ids'
import { DEFAULT_GROUP_CONDITIONS } from '@/lib/email/property-templates/rumer-hof/group-conditions'

interface PropertyContact {
  id: string
  address: string | null
  postal_code?: string | null
  city: string | null
  country: string | null
  phone?: string | null
  email?: string | null
  website?: string | null
  rate_texts?: Record<string, string> | null
  group_offer_text?: string | null
}

/** Properties with a group offer mail template. */
const GROUP_OFFER_DEFAULTS: Record<string, string> = {
  [RUMER_HOF_PROPERTY_ID]: DEFAULT_GROUP_CONDITIONS,
}

const SELECT_CLASS =
  'flex h-9 w-full rounded-md border border-input bg-background px-3 py-1 text-sm focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring'

/** Contact data (mail footer and header) and guest-facing rate texts (offer mails) of one property. */
export function PropertyContactForm({ property }: { property: PropertyContact }) {
  const router = useRouter()
  const [saving, setSaving] = useState(false)
  const [values, setValues] = useState<UpdatePropertyContactInput>({
    address: property.address ?? '',
    postal_code: property.postal_code ?? '',
    city: property.city ?? '',
    country: property.country ?? '',
    phone: property.phone ?? '',
    email: property.email ?? '',
    website: property.website ?? '',
    rate_texts: Object.fromEntries(RATE_OPTIONS.map((rate) => [rate.id, property.rate_texts?.[rate.id] ?? ''])),
  })
  const groupDefault = GROUP_OFFER_DEFAULTS[property.id]
  const [groupText, setGroupText] = useState(property.group_offer_text ?? groupDefault ?? '')

  function set<K extends keyof UpdatePropertyContactInput>(field: K, value: UpdatePropertyContactInput[K]) {
    setValues((current) => ({ ...current, [field]: value }))
  }

  async function save() {
    setSaving(true)
    try {
      const res = await fetch(`/api/properties/${property.id}`, {
        method: 'PATCH',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify(groupDefault ? { ...values, group_offer_text: groupText } : values),
      })
      const payload = await res.json()
      if (!res.ok) {
        throw new Error(typeof payload.error === 'string' ? payload.error : 'Please check the highlighted values (email, website).')
      }
      toast.success('Property saved')
      router.refresh()
    } catch (err: unknown) {
      toast.error(err instanceof Error ? err.message : 'Could not save')
    } finally {
      setSaving(false)
    }
  }

  return (
    <div className="space-y-5 border-t pt-4">
      <div className="space-y-3">
        <p className="text-sm font-medium">Address &amp; contact</p>
        <p className="text-xs text-muted-foreground">Shown in the header and footer of guest emails.</p>
        <div className="space-y-1.5">
          <Label htmlFor={`street-${property.id}`}>Street and number</Label>
          <Input id={`street-${property.id}`} value={values.address} onChange={(e) => set('address', e.target.value)} />
        </div>
        <div className="grid grid-cols-[120px_minmax(0,1fr)] gap-3">
          <div className="space-y-1.5">
            <Label htmlFor={`zip-${property.id}`}>Postal code</Label>
            <Input id={`zip-${property.id}`} value={values.postal_code} onChange={(e) => set('postal_code', e.target.value)} />
          </div>
          <div className="space-y-1.5">
            <Label htmlFor={`city-${property.id}`}>City</Label>
            <Input id={`city-${property.id}`} value={values.city} onChange={(e) => set('city', e.target.value)} />
          </div>
        </div>
        <div className="space-y-1.5">
          <Label htmlFor={`country-${property.id}`}>Country</Label>
          <select id={`country-${property.id}`} className={SELECT_CLASS} value={values.country} onChange={(e) => set('country', e.target.value)}>
            <option value="">Select country</option>
            {COUNTRY_CODES.map((code) => (
              <option key={code} value={code}>{countryName(code, 'en')}</option>
            ))}
          </select>
        </div>
        <div className="grid gap-3 md:grid-cols-3">
          <div className="space-y-1.5">
            <Label htmlFor={`phone-${property.id}`}>Phone</Label>
            <Input id={`phone-${property.id}`} value={values.phone} placeholder="+43 …" onChange={(e) => set('phone', e.target.value)} />
          </div>
          <div className="space-y-1.5">
            <Label htmlFor={`email-${property.id}`}>Email</Label>
            <Input id={`email-${property.id}`} type="email" value={values.email} onChange={(e) => set('email', e.target.value)} />
          </div>
          <div className="space-y-1.5">
            <Label htmlFor={`web-${property.id}`}>Website</Label>
            <Input id={`web-${property.id}`} type="url" value={values.website} placeholder="https://…" onChange={(e) => set('website', e.target.value)} />
          </div>
        </div>
      </div>

      <div className="space-y-3">
        <p className="text-sm font-medium">Rate texts</p>
        <p className="text-xs text-muted-foreground">
          Shown to the guest in offer emails instead of the rate name, e.g. &quot;Übernachtung mit Frühstück, kostenfreies Storno bis 7 Tage vor Anreise (18:00 Uhr)&quot;. Empty = rate name.
        </p>
        {RATE_OPTIONS.map((rate) => (
          <div key={rate.id} className="space-y-1.5">
            <Label htmlFor={`rate-${property.id}-${rate.id}`}>{rate.label}</Label>
            <Textarea
              id={`rate-${property.id}-${rate.id}`}
              rows={2}
              value={values.rate_texts[rate.id] ?? ''}
              onChange={(e) => set('rate_texts', { ...values.rate_texts, [rate.id]: e.target.value })}
            />
          </div>
        ))}
      </div>

      {groupDefault ? (
        <div className="space-y-3">
          <p className="text-sm font-medium">Group offer conditions</p>
          <p className="text-xs text-muted-foreground">
            Shown in the group offer email. Allowed: &lt;p&gt;, &lt;ul&gt;, &lt;li&gt;, &lt;strong&gt;, &lt;em&gt;, &lt;br&gt;; anything else appears as plain text. Do not ask guests to send card details by email.
          </p>
          <Textarea
            id={`group-${property.id}`}
            rows={14}
            className="font-mono text-xs"
            value={groupText}
            onChange={(e) => setGroupText(e.target.value)}
          />
          <Button type="button" variant="outline" size="sm" onClick={() => setGroupText(groupDefault)}>
            Reset to template text
          </Button>
        </div>
      ) : null}

      <Button type="button" size="sm" onClick={save} disabled={saving}>
        {saving ? 'Saving…' : 'Save property'}
      </Button>
    </div>
  )
}
