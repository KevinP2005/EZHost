import type { OfferEmailData } from '@/lib/email/offer-email-data'
import { renderRumerHofOffer, type RenderOfferOptions } from './rumer-hof/render'
import { renderRumerHofGroupOffer } from './rumer-hof/group'
import { RUMER_HOF_GROUP_OFFER_TEMPLATE_ID, RUMER_HOF_OFFER_TEMPLATE_ID, RUMER_HOF_PROPERTY_ID } from './ids'

/**
 * Property-specific offer mails. A property without an entry keeps the
 * generic EZHost offer template; adding another hotel means adding its
 * folder and its lines here.
 */

export { RUMER_HOF_PROPERTY_ID, RUMER_HOF_OFFER_TEMPLATE_ID, RUMER_HOF_GROUP_OFFER_TEMPLATE_ID } from './ids'

type OfferRenderer = (
  data: OfferEmailData,
  options: RenderOfferOptions,
) => { subject: string; html: string; text: string }

/** Renderer per template id (see SYSTEM_TEMPLATES in template-service.ts). */
const TEMPLATE_RENDERERS: Record<string, OfferRenderer> = {
  [RUMER_HOF_OFFER_TEMPLATE_ID]: renderRumerHofOffer,
  [RUMER_HOF_GROUP_OFFER_TEMPLATE_ID]: renderRumerHofGroupOffer,
}

/** Offer mail sent automatically when an offer is created in the booking flow. */
const DEFAULT_OFFER_RENDERERS: Record<string, OfferRenderer> = {
  [RUMER_HOF_PROPERTY_ID]: renderRumerHofOffer,
}

export function getTemplateRenderer(templateId: string): OfferRenderer | null {
  return TEMPLATE_RENDERERS[templateId] ?? null
}

export function getPropertyOfferRenderer(propertyId: string): OfferRenderer | null {
  return DEFAULT_OFFER_RENDERERS[propertyId] ?? null
}

export type { RenderOfferOptions }
