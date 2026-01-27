export const VENDOR_CATEGORIES = [
  { name: 'Venues', slug: 'venues', icon: 'Building2', description: 'Find the perfect venue for your dream wedding' },
  { name: 'Catering', slug: 'catering', icon: 'UtensilsCrossed', description: 'Delicious food for your special day' },
  { name: 'Photography', slug: 'photography', icon: 'Camera', description: 'Capture every precious moment' },
  { name: 'Decoration', slug: 'decoration', icon: 'Sparkles', description: 'Transform your venue into a wonderland' },
  { name: 'Makeup', slug: 'makeup', icon: 'Palette', description: 'Look stunning on your special day' },
  { name: 'Mehendi', slug: 'mehendi', icon: 'Hand', description: 'Beautiful mehendi designs for brides' },
  { name: 'DJ & Band', slug: 'dj-band', icon: 'Music', description: 'Entertainment that keeps the party going' },
  { name: 'Event Planners', slug: 'event-planners', icon: 'Calendar', description: 'Let experts plan your perfect wedding' },
  { name: 'Car Rentals', slug: 'car-rentals', icon: 'Car', description: 'Arrive in style on your big day' },
  { name: 'Invitations', slug: 'invitations', icon: 'Mail', description: 'Beautiful wedding invitations' },
] as const;

export const BOOKING_STATUSES = {
  pending: { label: 'Pending', color: 'bg-yellow-100 text-yellow-800' },
  confirmed: { label: 'Confirmed', color: 'bg-green-100 text-green-800' },
  completed: { label: 'Completed', color: 'bg-blue-100 text-blue-800' },
  cancelled: { label: 'Cancelled', color: 'bg-red-100 text-red-800' },
} as const;

export const PAYMENT_STATUSES = {
  unpaid: { label: 'Unpaid', color: 'bg-red-100 text-red-800' },
  partial: { label: 'Partially Paid', color: 'bg-yellow-100 text-yellow-800' },
  paid: { label: 'Paid', color: 'bg-green-100 text-green-800' },
} as const;

export const RSVP_STATUSES = {
  pending: { label: 'Pending', color: 'bg-gray-100 text-gray-800' },
  confirmed: { label: 'Confirmed', color: 'bg-green-100 text-green-800' },
  declined: { label: 'Declined', color: 'bg-red-100 text-red-800' },
  maybe: { label: 'Maybe', color: 'bg-yellow-100 text-yellow-800' },
} as const;

export const PRICE_RANGES = [
  { label: 'Budget', value: 'budget', min: 0, max: 50000 },
  { label: 'Standard', value: 'standard', min: 50000, max: 200000 },
  { label: 'Premium', value: 'premium', min: 200000, max: 500000 },
  { label: 'Luxury', value: 'luxury', min: 500000, max: null },
] as const;
