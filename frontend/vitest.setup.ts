import '@testing-library/jest-dom/vitest';
import { cleanup } from '@testing-library/react';
import fc from 'fast-check';
import { afterEach } from 'vitest';

// CI replays the same examples every run, so a property fails there only on a change, never on a fresh draw.
if (process.env.CI) fc.configureGlobal({ seed: 0 });

// jsdom has no modal dialogs, so these only toggle the attribute; the e2e tests cover focus.
HTMLDialogElement.prototype.showModal = function () {
  this.open = true;
};
HTMLDialogElement.prototype.close = function () {
  this.open = false;
};

afterEach(() => {
  cleanup();
});
