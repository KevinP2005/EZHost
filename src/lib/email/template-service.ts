import type { EmailTemplateDefinition } from './mailing.types'
import { RUMER_HOF_GROUP_OFFER_TEMPLATE_ID, RUMER_HOF_OFFER_TEMPLATE_ID, RUMER_HOF_PROPERTY_ID } from './property-templates/ids'

export const BLANK_TEMPLATE_ID = 'blank'

// System templates are defined here in code, not stored in the DB.
// When property-scoped custom templates are introduced, add a DB fetch
// in getAvailableTemplates() and merge the two lists.
const SYSTEM_TEMPLATES: EmailTemplateDefinition[] = [
  {
    id: 'system:booking_confirmation',
    name: 'Buchungsbestätigung',
    type: 'BOOKING_CONFIRMATION',
    defaultSubject: 'Buchungsbestätigung – {{hotelName}}',
    description: 'Offizielle Buchungsbestätigung mit allen Buchungsdaten.',
    source: 'SYSTEM',
    language: 'de',
    property_id: null,
    active: true,
    requires_booking_data: true,
  },
  {
    id: 'system:offer',
    name: 'Angebot',
    type: 'OFFER',
    defaultSubject: 'Ihr Angebot von {{hotelName}}',
    description: 'Unverbindliches Angebot mit allen Buchungsdaten.',
    source: 'SYSTEM',
    language: 'de',
    property_id: null,
    active: true,
    requires_booking_data: true,
  },
  {
    // Only offered for the Rumer Hof; rendered by property-templates/rumer-hof.
    id: RUMER_HOF_OFFER_TEMPLATE_ID,
    name: 'Angebot (Rumer Hof)',
    type: 'OFFER',
    defaultSubject: 'Ihr persönliches Angebot | Hotel Rumer Hof',
    description: 'Angebotsmail im Design des Rumer Hof mit allen Zimmern der Reservierung.',
    source: 'SYSTEM',
    language: 'de',
    property_id: RUMER_HOF_PROPERTY_ID,
    active: true,
    requires_booking_data: true,
  },
  {
    // Chosen by staff only: several rooms alone do not make an offer a group offer.
    id: RUMER_HOF_GROUP_OFFER_TEMPLATE_ID,
    name: 'Gruppenangebot (Rumer Hof)',
    type: 'OFFER',
    defaultSubject: 'Ihr persönliches Angebot | Hotel Rumer Hof',
    description: 'Gruppenangebot im Design des Rumer Hof: Preise pro Gästegruppe und Gruppenkonditionen.',
    source: 'SYSTEM',
    language: 'de',
    property_id: RUMER_HOF_PROPERTY_ID,
    active: true,
    requires_booking_data: true,
  },
]

export const BLANK_TEMPLATE: EmailTemplateDefinition = {
  id: BLANK_TEMPLATE_ID,
  name: 'Leere E-Mail',
  type: 'BLANK',
  defaultSubject: '',
  description: 'Freie E-Mail — Betreff und Inhalt selbst verfassen.',
  source: 'SYSTEM',
  language: 'de',
  property_id: null,
  active: true,
  requires_booking_data: false,
}

/** Active templates for a property: the general ones plus those scoped to it. */
export function getSystemTemplates(propertyId?: string | null): EmailTemplateDefinition[] {
  return SYSTEM_TEMPLATES.filter(
    (t) => t.active && (t.property_id === null || t.property_id === propertyId),
  )
}

/**
 * Returns all templates available for a given property and language.
 * Currently returns system templates only.
 * Future: merge with custom templates from the DB.
 */
export async function getAvailableTemplates(
  propertyId?: string | null,
  _language?: string,
): Promise<EmailTemplateDefinition[]> {
  return getSystemTemplates(propertyId)
}

export function resolveSubject(template: EmailTemplateDefinition, hotelName: string): string {
  return template.defaultSubject.replace('{{hotelName}}', hotelName)
}
