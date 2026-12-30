import { act, fireEvent, screen } from '@testing-library/react';
import { beforeEach, describe, expect, it, vi } from 'vitest';
import { renderWithIntl } from '@/test/intl';
import AnalysisEmailsCard from './AnalysisEmailsCard';

const updateMetadata = vi.fn();
let unsafeMetadata: Record<string, unknown>;

vi.mock('@clerk/nextjs', () => ({
  useUser: () => ({ user: { unsafeMetadata, updateMetadata } }),
}));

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
    renderWithIntl(<AnalysisEmailsCard />);
    expect(emails()).not.toBeChecked();

    await toggle();

    expect(updateMetadata).toHaveBeenCalledExactlyOnceWith({
      unsafeMetadata: { analysisEmails: true, emailLanguage: 'es' },
    });
    expect(emails()).toBeChecked();
  });

  it('turns off the emails the account had on, keeping its language', async () => {
    unsafeMetadata = { analysisEmails: true, language: 'pl' };
    renderWithIntl(<AnalysisEmailsCard />);
    expect(emails()).toBeChecked();

    await toggle();

    expect(unsafeMetadata).toMatchObject({
      analysisEmails: false,
      language: 'pl',
    });
    expect(emails()).not.toBeChecked();
  });

  it('keeps the last of two quick clicks', async () => {
    renderWithIntl(<AnalysisEmailsCard />);

    await act(async () => {
      fireEvent.click(emails());
      fireEvent.click(emails());
    });

    expect(unsafeMetadata.analysisEmails).toBe(false);
    expect(emails()).not.toBeChecked();
  });

  it('goes back and says so when the save fails', async () => {
    updateMetadata.mockRejectedValue(new Error('offline'));
    renderWithIntl(<AnalysisEmailsCard />);

    await toggle();

    expect(screen.getByRole('alert')).toBeInTheDocument();
    expect(emails()).not.toBeChecked();
  });
});
