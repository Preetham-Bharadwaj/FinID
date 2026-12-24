import '@testing-library/jest-dom/vitest';
import { afterEach } from 'vitest';
import { queryClient } from '../src/lib/queryClient.js';
import { setSession } from '../src/lib/session.js';

// jsdom has no dialogs, scrolling or layout.
window.scrollTo = () => {};
HTMLDialogElement.prototype.showModal ??= function showModal() { this.open = true; };
HTMLDialogElement.prototype.close ??= function close() { this.open = false; };
globalThis.ResizeObserver ??= class { observe() {} unobserve() {} disconnect() {} };

afterEach(() => {
  setSession(null);
  queryClient.clear();
});
