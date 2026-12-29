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

// Error codes the public forms can get, as the rest belong to the signed-in app.
const PUBLIC_ERRORS = [
  'CONTACT_SEND_FAILED',
  'RATE_LIMIT',
  'VALIDATION',
  'INTERNAL',
] as const satisfies (keyof Messages['apiError'])[];

// Namespaces a report adds, sent only by the public pages that show one.
const REPORT_NAMESPACES = [
  'common',
  'report',
  'verdict',
  'pending',
] as const satisfies Namespace[];

// Namespaces the home page's client components add.
const HOME_NAMESPACES = [
  'homeClient',
  'homeExample',
  'planName',
  'planFeatures',
  'verdict',
] as const satisfies Namespace[];

// Namespaces only the server or the public pages read, so the app does not send them.
const NOT_IN_APP_NAMESPACES = [
  'help',
  'home',
  'homeClient',
  'homeExample',
  'example',
  'contact',
  'contactForm',
  'demo',
  'demoForm',
  'footer',
  'site',
] as const satisfies Namespace[];

function pick<T extends object, K extends keyof T>(
  source: T,
  keys: readonly K[]
) {
  return Object.fromEntries(keys.map(key => [key, source[key]])) as Pick<T, K>;
}

/** The part of the messages that public pages send to the browser. */
export const pickClientMessages = (messages: Messages) => ({
  ...pick(messages, PUBLIC_NAMESPACES),
  apiError: pick(messages.apiError, PUBLIC_ERRORS),
});

/** The part of the messages a report needs in the browser. */
export const pickReportMessages = (messages: Messages) =>
  pick(messages, REPORT_NAMESPACES);

/** The part of the messages the home page's sections need in the browser. */
export const pickHomeMessages = (messages: Messages) => ({
  ...pick(messages, HOME_NAMESPACES),
  report: pick(messages.report, ['stance', 'copy']),
});

/** The part of the messages the signed-in app sends to the browser. */
export const pickAppMessages = (messages: Messages) =>
  Object.fromEntries(
    Object.entries(messages).filter(
      ([name]) => !NOT_IN_APP_NAMESPACES.some(excluded => excluded === name)
    )
  ) as Partial<Messages>;
