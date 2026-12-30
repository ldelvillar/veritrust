// The longest values POST /contact accepts (backend/app/schemas/contact.py).
export const CONTACT_LIMITS = {
  name: 120,
  email: 254,
  subject: 200,
  message: 5000,
  metadata: 500,
} as const;
