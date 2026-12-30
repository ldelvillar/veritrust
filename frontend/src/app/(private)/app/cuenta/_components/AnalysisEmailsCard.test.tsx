import { act, fireEvent, screen } from '@testing-library/react';
import type { ReactNode } from 'react';
import { beforeEach, describe, expect, it, vi } from 'vitest';
import { renderWithIntl } from '@/test/intl';
import AnalysisEmailsProvider from '@/components/AnalysisEmailsProvider';
import AnalysisEmailsCard from './AnalysisEmailsCard';

const updateMetadata = vi.fn();
let unsafeMetadata: Record<string, unknown>;

vi.mock('@clerk/nextjs', () => ({
  useUser: () => ({ user: { unsafeMetadata, updateMetadata } }),
}));

const App = ({ page = <AnalysisEmailsCard /> }: { page?: ReactNode }) => (
  <AnalysisEmailsProvider>{page}</AnalysisEmailsProvider>
);

const emails = () => screen.getByRole('switch', { name: 'Avisos por correo' });

const toggle = () => act(async () => void fireEvent.click(emails()));

describe('AnalysisEmailsCard', () => {
  beforeEach(() => {
    unsafeMetadata = {};
    updateMetadata.mockReset();
    updateMetadata.mockImplementation(async update => {
      unsafeMetadata = { ...unsafeMetadata, ...update.unsafeMetadata };
    });
  });

  it('is off until the user turns it on, and saves the page language for them', async () => {
    renderWithIntl(<App />);
    expect(emails()).not.toBeChecked();

    await toggle();

    expect(updateMetadata).toHaveBeenCalledExactlyOnceWith({
      unsafeMetadata: { analysisEmails: true, emailLanguage: 'es' },
    });
    expect(emails()).toBeChecked();
  });

  it('turns off the emails the account had on, keeping its language', async () => {
    unsafeMetadata = { analysisEmails: true, language: 'pl' };
    renderWithIntl(<App />);
    expect(emails()).toBeChecked();

    await toggle();

    expect(unsafeMetadata).toMatchObject({
      analysisEmails: false,
      language: 'pl',
    });
    expect(emails()).not.toBeChecked();
  });

  it('keeps the last of two quick clicks', async () => {
    renderWithIntl(<App />);

    await act(async () => {
      fireEvent.click(emails());
      fireEvent.click(emails());
    });

    expect(unsafeMetadata.analysisEmails).toBe(false);
    expect(emails()).not.toBeChecked();
  });

  it('goes back and says so when the save fails, even on another page', async () => {
    let fail = () => {};
    updateMetadata.mockImplementation(
      () => new Promise((_, reject) => (fail = () => reject(new Error())))
    );
    const { rerender } = renderWithIntl(<App />);
    await toggle();
    expect(emails()).toBeChecked();

    rerender(<App page="Historial" />);
    fail();
    expect(await screen.findByRole('alert')).toHaveTextContent(
      'avisos por correo'
    );
    rerender(<App />);
    expect(emails()).not.toBeChecked();

    fireEvent.click(screen.getByRole('button', { name: 'Cerrar' }));
    expect(screen.queryByRole('alert')).toBeNull();
  });

  it.each([
    [{ analysisEmails: true, emailLanguage: 'de' }, 'es'],
    [{ analysisEmails: true, emailLanguage: 'de', language: 'pl' }, 'de'],
    [{ analysisEmails: false, emailLanguage: 'de' }, 'de'],
  ])(
    'with %j, visiting the app in Spanish leaves the emails in %s',
    async (account, emailLanguage) => {
      unsafeMetadata = account;

      await act(async () => void renderWithIntl(<App />));

      expect(unsafeMetadata.emailLanguage).toBe(emailLanguage);
    }
  );
});
