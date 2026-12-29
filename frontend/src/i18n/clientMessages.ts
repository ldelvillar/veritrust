import type { Messages } from 'next-intl';

type Namespace = keyof Messages;

// Namespaces the public pages' client components use, as the rest is rendered on the server.
const PUBLIC_NAMESPACES = [
  'common',
  'nav',
  'notFound',
  'contactForm',
  'demoForm',
] as const satisfies Namespace[];

// Namespaces a report adds, sent only by the public pages that show one.
const REPORT_NAMESPACES = [
  'common',
  'report',
  'verdict',
  'pending',
] as const satisfies Namespace[];

function pick(messages: Messages, names: readonly Namespace[]) {
  return Object.fromEntries(
    names.map(name => [name, messages[name]])
  ) as Partial<Messages>;
}

/** The part of the messages that public pages send to the browser. */
export const pickClientMessages = (messages: Messages) =>
  pick(messages, PUBLIC_NAMESPACES);

/** The part of the messages a report needs in the browser. */
export const pickReportMessages = (messages: Messages) =>
  pick(messages, REPORT_NAMESPACES);
