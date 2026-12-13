import { z } from 'zod'

/** Form selects send '' for "none"; the DB wants NULL (CHECK constraint). */
const emptyToUndefined = (value: string | undefined) => (value ? value : undefined)

export const createGuestSchema = z.object({
  salutation: z.enum(['MR', 'MS']).or(z.literal('')).optional().transform(emptyToUndefined),
  title: z.string().max(40).optional(),
  first_name: z.string().min(1),
  last_name: z.string().min(1),
  email: z.string().email().optional().or(z.literal('')),
  phone: z.string().optional(),
  date_of_birth: z.string().optional(),
  nationality: z.string().optional(),
  /** Street line. */
  address: z.string().optional(),
  postal_code: z.string().max(20).optional(),
  city: z.string().max(120).optional(),
  country: z.string().regex(/^([A-Z]{2})?$/).optional().transform(emptyToUndefined),
  document_type: z.string().optional(),
  document_number: z.string().optional(),
  notes: z.string().optional(),
})

export type CreateGuestInput = z.infer<typeof createGuestSchema>
