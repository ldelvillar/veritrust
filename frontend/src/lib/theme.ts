export const THEMES = ['system', 'light', 'dark'] as const;

export type Theme = (typeof THEMES)[number];

// Theme saved in the account's Clerk metadata, or the system's when there is none we know.
export function savedTheme(
  metadata: Record<string, unknown> | undefined
): Theme {
  return THEMES.find(theme => theme === metadata?.theme) ?? 'system';
}
