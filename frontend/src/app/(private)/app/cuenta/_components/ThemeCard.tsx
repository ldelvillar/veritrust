'use client';

import MonitorIcon from '@/assets/Monitor';
import MoonIcon from '@/assets/Moon';
import SunIcon from '@/assets/Sun';
import WarningIcon from '@/assets/Warning';
import { useTheme } from '@/hooks/useTheme';
import { THEMES, type Theme } from '@/lib/theme';

const OPTIONS: Record<Theme, { label: string; Icon: typeof SunIcon }> = {
  system: { label: 'Sistema', Icon: MonitorIcon },
  light: { label: 'Claro', Icon: SunIcon },
  dark: { label: 'Oscuro', Icon: MoonIcon },
};

export default function ThemeCard() {
  const { theme, canSave, setTheme, error } = useTheme();

  return (
    <section
      aria-labelledby="cuenta-tema-title"
      className="rounded-2xl border border-line bg-card p-6 shadow-[0_1px_2px_rgba(18,33,31,.05),0_10px_30px_rgba(18,33,31,.06)] md:p-7"
    >
      <h2
        id="cuenta-tema-title"
        className="text-lg font-bold tracking-tight text-ink"
      >
        Apariencia
      </h2>
      <p id="cuenta-tema-help" className="mt-1 text-sm font-medium text-muted">
        «Sistema» usa el tema de tu dispositivo. Guardamos tu elección en tu
        cuenta, así que la verás igual en todos tus dispositivos.
      </p>

      <div
        role="radiogroup"
        aria-labelledby="cuenta-tema-title"
        aria-describedby="cuenta-tema-help"
        className="mt-5 grid grid-cols-3 gap-2 rounded-xl border border-line bg-surface-subtle p-1"
      >
        {THEMES.map(option => {
          const { label, Icon } = OPTIONS[option];
          return (
            <label
              key={option}
              className="relative flex cursor-pointer items-center justify-center gap-2 rounded-lg px-3 py-2.5 text-sm font-bold text-muted transition hover:text-ink has-checked:bg-card has-checked:text-ink has-checked:shadow-sm has-checked:ring-1 has-checked:ring-line-strong has-focus-visible:ring-2 has-focus-visible:ring-primary/30"
            >
              <input
                type="radio"
                name="theme"
                value={option}
                checked={theme === option}
                disabled={!canSave}
                onChange={() => void setTheme(option)}
                className="absolute inset-0 cursor-pointer appearance-none rounded-lg outline-none"
              />
              <Icon className="size-4 shrink-0" aria-hidden />
              {label}
            </label>
          );
        })}
      </div>

      {error ? (
        <p
          role="alert"
          className="mt-4 flex items-start gap-2 rounded-xl bg-danger-soft px-3.5 py-3 text-sm font-semibold text-danger-ink"
        >
          <WarningIcon className="mt-px size-4 shrink-0" aria-hidden />
          {error}
        </p>
      ) : null}
    </section>
  );
}
