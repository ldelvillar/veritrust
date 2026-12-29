export const SIGN_IN_URL = '/iniciar-sesion';
export const SIGN_UP_URL = '/registro';
export const AFTER_AUTH_URL = '/app/analisis';

/** Sign-up page that then sends the new user to `href`. */
export const signUpThen = (href: string) =>
  `${SIGN_UP_URL}?redirect_url=${encodeURIComponent(href)}`;
