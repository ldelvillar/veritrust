import type { BillingInterval } from '@/lib/plan';

// Pro prices including VAT, as Stripe charges them, shared by the landing and /app/cuenta.
export const PRO_PRICE: Record<BillingInterval, string> = {
  month: '29€',
  year: '290€',
};

// Keys of the `planFeatures` messages, in the order they are listed.
export const FREE_FEATURES = [
  'count',
  'length',
  'types',
  'history',
  'models',
] as const;

export const PRO_FEATURES = [
  'count',
  'length',
  'types',
  'history',
  'pdf',
  'csv',
  'share',
  'mcp',
] as const;
