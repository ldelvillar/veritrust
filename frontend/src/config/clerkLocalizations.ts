import {
  daDK,
  deDE,
  enUS,
  esES,
  frFR,
  itIT,
  nbNO,
  nlNL,
  plPL,
  svSE,
} from '@clerk/localizations';

import type { Locale } from '@/i18n/locales';

const spanish: typeof esES = {
  ...esES,
  formFieldLabel__emailAddress: 'Dirección de correo electrónico',
  formFieldLabel__lastName: 'Apellidos',
  formFieldInputPlaceholder__emailAddress: 'Introduce tu correo electrónico',
  formFieldInputPlaceholder__firstName: 'Nombre',
  formFieldInputPlaceholder__lastName: 'Apellidos',
  formFieldInputPlaceholder__password: 'Introduce tu contraseña',
  formFieldInputPlaceholder__signUpPassword: 'Introduce tu contraseña',
  signIn: {
    ...esES.signIn,
    start: {
      ...esES.signIn?.start,
      title: 'Iniciar sesión en {{applicationName}}',
      subtitle: '¡Bienvenido de nuevo! Por favor inicia sesión para continuar',
      actionText: '¿No tienes una cuenta?',
      actionLink: 'Regístrate',
    },
  },
  signUp: {
    ...esES.signUp,
    start: {
      ...esES.signUp?.start,
      subtitle: '¡Bienvenido! Por favor completa los datos para comenzar.',
      subtitleCombined:
        '¡Bienvenido! Por favor completa los datos para comenzar.',
    },
  },
};

// Clerk's own texts in each language, with our wording in Spanish.
export const clerkLocalizations: Record<Locale, typeof esES> = {
  es: spanish,
  en: enUS,
  de: deDE,
  fr: frFR,
  it: itIT,
  nl: nlNL,
  nb: nbNO,
  da: daDK,
  sv: svSE,
  pl: plPL,
};
