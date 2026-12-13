import { z } from 'zod'
import { RATE_OPTIONS } from '@/lib/rates'

const optionalText = (max: number) =>
  z.string().trim().max(max).transform((value) => value || null)

const rateCodes = RATE_OPTIONS.map((rate) => rate.id) as [string, ...string[]]

/** Contact data and rate texts of a property, as edited in Settings → Properties. */
export const updatePropertyContactSchema = z.object({
  address: optionalText(200),
  postal_code: optionalText(20),
  city: optionalText(120),
  country: z.string().regex(/^([A-Z]{2})?$/).transform((value) => value || null),
  phone: optionalText(40),
  email: z.string().trim().email().or(z.literal('')).transform((value) => value || null),
  website: z.string().trim().url().or(z.literal('')).transform((value) => value || null),
  /** Only known rate codes; empty texts are dropped. */
  rate_texts: z
    .partialRecord(z.enum(rateCodes), z.string().trim().max(500))
    .transform((texts) => Object.fromEntries(Object.entries(texts).filter(([, text]) => text))),
})

// The group offer text is a separate optional field so the form can leave it
// out for properties without a group offer template.
export const updatePropertySettingsSchema = updatePropertyContactSchema.extend({
  /** Limited HTML, sanitised when the mail is rendered (group-conditions.ts). */
  group_offer_text: z.string().max(20000).transform((value) => value.trim() || null).optional(),
})

export type UpdatePropertyContactInput = z.input<typeof updatePropertyContactSchema>
