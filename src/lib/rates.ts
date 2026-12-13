/**
 * Booking rates. Fixed in code until rates become configurable per property;
 * the id is stored on each stay as `rate_code`. Properties can store a
 * guest-facing text per rate in `properties.rate_texts` (used in offer mails).
 */
export interface RateOption {
  id: string
  label: string
  description: string
  /** Offset from the category's base price per night. */
  modifier: number
}

// Non-cancellable has no known discount yet, so it starts at the regular
// price; staff can override it per booking.
export const RATE_OPTIONS: RateOption[] = [
  { id: 'standard', label: 'Standard', description: 'Regular rate', modifier: 0 },
  { id: 'breakfast', label: 'Breakfast', description: 'Breakfast included', modifier: 22 },
  { id: 'non-cancellable', label: 'Non-cancellable', description: 'No free cancellation', modifier: 0 },
  { id: 'special-rate', label: 'Special Rate', description: 'Limited offer', modifier: -18 },
]
