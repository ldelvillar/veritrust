import { act, fireEvent, screen } from '@testing-library/react';
import { beforeEach, describe, expect, it, vi } from 'vitest';
import { LOCALE_COOKIE } from '@/i18n/locales';
import { renderWithIntl } from '@/test/intl';
import LanguageCard from './LanguageCard';

const updateMetadata = vi.fn();
const refresh = vi.fn();

vi.mock('next/navigation', () => ({ useRouter: () => ({ refresh }) }));

vi.mock('@clerk/nextjs', () => ({
  useUser: () => ({ user: { updateMetadata } }),
}));

const choose = (language: string) =>
  act(async () => {
    fireEvent.change(screen.getByRole('combobox', { name: 'Idioma' }), {
      target: { value: language },
    });
  });

describe('LanguageCard', () => {
  beforeEach(() => {
    updateMetadata.mockReset();
    refresh.mockReset();
    document.cookie = `${LOCALE_COOKIE}=; path=/; max-age=0`;
  });

  it('saves the language in the account, then shows the app in it', async () => {
    updateMetadata.mockResolvedValue({});
    renderWithIntl(<LanguageCard />);

    await choose('pl');

    expect(updateMetadata).toHaveBeenCalledExactlyOnceWith({
      unsafeMetadata: { language: 'pl' },
    });
    expect(document.cookie).toContain(`${LOCALE_COOKIE}=pl`);
    expect(refresh).toHaveBeenCalledOnce();
  });

  it('goes back to the current language and says so when the save fails', async () => {
    updateMetadata.mockRejectedValue(new Error('offline'));
    renderWithIntl(<LanguageCard />);

    await choose('pl');

    expect(screen.getByRole('alert')).toBeInTheDocument();
    expect(screen.getByRole('combobox')).toHaveValue('es');
    expect(document.cookie).not.toContain(LOCALE_COOKIE);
    expect(refresh).not.toHaveBeenCalled();
  });
});
