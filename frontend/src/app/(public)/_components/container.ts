/** Shared horizontal layout constraints for landing sections. */
export const container = 'mx-auto w-full max-w-345 px-5 md:px-8';

/** Container with the heading on the left and its rows on the right. */
export const splitContainer = `${container} grid gap-10 lg:grid-cols-[minmax(0,5fr)_minmax(0,7fr)] lg:gap-16`;

/** Vertical rhythm shared by the landing sections. */
export const sectionSpacing = 'py-18 md:py-28';

/** Serif heading of a landing section, without its colour on dark grounds. */
export const sectionTitleBase =
  'font-display text-display-sm font-normal tracking-[-0.005em] text-balance md:text-display-md';

/** Serif heading of a landing section on a light ground. */
export const sectionTitle = `${sectionTitleBase} text-ink`;
