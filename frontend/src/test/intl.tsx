import type { ReactElement, ReactNode } from 'react';
import { render } from '@testing-library/react';
import {
  createTranslator,
  NextIntlClientProvider,
  type Messages,
  type NamespaceKeys,
  type NestedKeyOf,
} from 'next-intl';

import messages from '../../messages/es.json';

/** The app's Spanish translator, for code that takes one. */
export const spanish = <
  N extends NamespaceKeys<Messages, NestedKeyOf<Messages>>,
>(
  namespace: N
) => createTranslator({ locale: 'es', messages, namespace });

/** Provider of the app's Spanish messages, as the wrapper of a render. */
export function IntlWrapper({ children }: { children: ReactNode }) {
  return (
    <NextIntlClientProvider locale="es" messages={messages}>
      {children}
    </NextIntlClientProvider>
  );
}

/** Render a component with the app's Spanish messages. */
export function renderWithIntl(ui: ReactElement) {
  return render(ui, { wrapper: IntlWrapper });
}
