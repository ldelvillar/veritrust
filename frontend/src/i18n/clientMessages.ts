import type { Messages } from 'next-intl';

// Namespaces the public pages' client components use, as the rest is rendered on the server.
const PUBLIC_CLIENT_NAMESPACES = [
  'common',
  'nav',
  'notFound',
  'contactForm',
  'demoForm',
] as const satisfies (keyof Messages)[];

/** The part of the messages that public pages send to the browser. */
export function pickClientMessages(messages: Messages): Partial<Messages> {
  return Object.fromEntries(
    PUBLIC_CLIENT_NAMESPACES.map(name => [name, messages[name]])
  );
}
