/**
 * UI utilities for Chaotic frontend
 * Modal, toast notifications, and dropdown management
 */

import { closeSelectPicker } from './select-picker.js';

let currentDropdownKeyHandler = null;

// Shared focusable-element selector for the modal focus trap (CHT-1215),
// same set sidebar.js already uses for its own trap (CHT-883).
const MODAL_FOCUSABLE_SELECTOR = 'a[href], button:not([disabled]), input:not([disabled]), select:not([disabled]), textarea:not([disabled]), [tabindex]:not([tabindex="-1"])';

// Element that had focus before the modal opened, so closeModal() can give
// it back (CHT-1215) — every create/edit modal across the app funnels
// through showModal()/closeModal(), so this is the one place to fix it.
let modalTriggerElement = null;

/**
 * Show the modal overlay
 */
// Set by modals whose state lives outside their form controls (the
// create-issue toolbar writes hidden inputs, whose defaultValue tracks value,
// and keeps labels in module state), so isModalDirty() can see it (CHT-1231).
let modalMarkedDirty = false;
// What the open modal keeps if it is closed unsaved, as a phrase for the
// close question, or null when it keeps nothing (CHT-1488, PR #595 review).
let modalDraftKeeps = null;

/**
 * Record what the open modal saves as a draft (e.g. "the title and
 * description"), so closing it unsaved can say so.
 */
export function setModalDraftKeeps(what) {
  modalDraftKeeps = what || null;
}

/**
 * The question to ask before closing a modal the user typed into: what is
 * lost, and what (if anything) is kept as a draft.
 */
export function modalCloseQuestion() {
  return modalDraftKeeps
    ? `Close this dialog? ${modalDraftKeeps[0].toUpperCase()}${modalDraftKeeps.slice(1)} will be kept as a draft; anything else you changed will be lost.`
    : 'Close this dialog? Your changes will be lost.';
}

/**
 * Record that the open modal holds user-entered state its visible form
 * controls don't show.
 */
export function markModalDirty() {
  modalMarkedDirty = true;
}

/**
 * Forget markModalDirty() after the modal resets its own form in place
 * ("Create & New").
 */
export function clearModalDirty() {
  modalMarkedDirty = false;
}

/**
 * Focus the open modal's first visible field, if any (CHT-1231).
 */
export function focusModalFirstField() {
  // A text field first; a dialog with only a select gets the select.
  (document.querySelector('#modal-content input:not([type="hidden"]), #modal-content textarea')
    || document.querySelector('#modal-content select'))?.focus();
}

/**
 * Whether the open modal holds anything the user entered: a markModalDirty()
 * call, or a visible form control whose value differs from its initial one.
 * Used to decide whether Escape from a field may close the modal (CHT-1231).
 * @returns {boolean}
 */
export function isModalDirty() {
  if (modalMarkedDirty) return true;
  const content = document.getElementById('modal-content');
  if (!content) return false;
  for (const el of content.querySelectorAll('input, textarea, select')) {
    if (el.tagName === 'SELECT') {
      const options = Array.from(el.options);
      if (el.multiple) {
        if (options.some(o => o.selected !== o.defaultSelected)) return true;
      } else {
        // With no `selected` attribute the browser selects the first option.
        const initial = Math.max(0, options.findIndex(o => o.defaultSelected));
        if (options.length && el.selectedIndex !== initial) return true;
      }
    } else if (el.type === 'hidden') {
      continue;
    } else if (el.type === 'checkbox' || el.type === 'radio') {
      if (el.checked !== el.defaultChecked) return true;
    } else if (el.value !== el.defaultValue) {
      return true;
    }
  }
  return false;
}

export function showModal() {
  modalDraftKeeps = null;
  modalTriggerElement = document.activeElement;
  modalMarkedDirty = false;
  document.getElementById('modal-overlay').classList.remove('hidden');
  // Auto-focus first input after animation
  setTimeout(() => {
    try {
      const firstInput = document.querySelector('#modal-content input, #modal-content textarea');
      if (firstInput) firstInput.focus();
    } catch { /* DOM may be torn down in tests */ }
  }, 50);
}

/**
 * Hide the modal overlay
 */
export function closeModal() {
  modalDraftKeeps = null;
  closeAllDropdowns();
  // A picker opened from the modal must not outlive it: Cmd+Enter and
  // Cmd+K pass through an open picker and close the modal (CHT-2119).
  closeSelectPicker({ restoreFocus: false });
  modalMarkedDirty = false;
  document.getElementById('modal-overlay').classList.add('hidden');
  document.querySelector('.modal')?.classList.remove('modal-wide');

  // CHT-1215: return focus to whatever opened the modal, instead of leaving
  // it on document.body (unlike the mobile sidebar, which already does this).
  if (modalTriggerElement && document.contains(modalTriggerElement) && typeof modalTriggerElement.focus === 'function') {
    modalTriggerElement.focus();
  } else if (modalTriggerElement?.classList?.contains('reassign-back-btn')) {
    // The issue page redraws itself behind the dialog, this button with it.
    document.querySelector('.reassign-back-btn')?.focus({ preventScroll: true });
  } else if (modalTriggerElement?.dataset?.entryId) {
    // So does an Inbox row, when what it says has changed (CHT-2398).
    const { action, entryId } = modalTriggerElement.dataset;
    [...document.querySelectorAll('[data-entry-id]')]
      .find(el => el.dataset.entryId === entryId && el.dataset.action === action)?.focus({ preventScroll: true });
  }
  modalTriggerElement = null;
}

// Focus trap for the primary modal (CHT-1215), mirroring sidebar.js's
// pattern (CHT-883): keep Tab from leaving the modal into un-inerted
// background content while it's open.
document.addEventListener('keydown', (e) => {
  if (e.key !== 'Tab') return;

  const overlay = document.getElementById('modal-overlay');
  if (!overlay || overlay.classList.contains('hidden')) return;

  const modal = overlay.querySelector('.modal') || overlay;
  const focusable = modal.querySelectorAll(MODAL_FOCUSABLE_SELECTOR);
  if (focusable.length === 0) return;

  const first = focusable[0];
  const last = focusable[focusable.length - 1];

  // If focus is somehow outside the modal, redirect into it
  if (!modal.contains(document.activeElement)) {
    e.preventDefault();
    first.focus();
    return;
  }

  if (e.shiftKey && document.activeElement === first) {
    e.preventDefault();
    last.focus();
  } else if (!e.shiftKey && document.activeElement === last) {
    e.preventDefault();
    first.focus();
  }
});

/**
 * Check if a modal is currently open
 * @returns {boolean}
 */
export function isModalOpen() {
  const overlay = document.getElementById('modal-overlay');
  return overlay ? !overlay.classList.contains('hidden') : false;
}

/**
 * Show a toast notification.
 *
 * CHT-1224: previously a fixed 3s for every message, regardless of length or
 * type, with no way to dismiss early or re-read after it vanished. Now:
 * - the auto-dismiss delay scales with message length (capped), with a
 *   longer floor for error/warning toasts users are more likely to need to
 *   actually read and act on;
 * - a manual close (x) button dismisses immediately;
 * - hovering pauses the countdown so a toast a user is actively reading
 *   doesn't vanish out from under them.
 * @param {string} message - Message to display
 * @param {'success'|'error'|'warning'|'info'} type - Toast type
 * @returns {HTMLElement} The toast element
 */
export function showToast(message, type = 'success') {
  const container = document.getElementById('toast-container');
  const toast = document.createElement('div');
  toast.className = `toast toast-${type}`;
  // #toast-container is a polite live region (role="status"); an error
  // interrupts instead (CHT-1743).
  if (type === 'error') toast.setAttribute('role', 'alert');

  const textEl = document.createElement('span');
  textEl.className = 'toast-message';
  textEl.textContent = message;
  toast.appendChild(textEl);

  const closeBtn = document.createElement('button');
  closeBtn.type = 'button';
  closeBtn.className = 'toast-close';
  closeBtn.setAttribute('aria-label', 'Dismiss');
  closeBtn.textContent = '×';
  toast.appendChild(closeBtn);

  container.appendChild(toast);

  const dismiss = () => {
    toast.classList.add('toast-exit');
    toast.addEventListener('animationend', () => toast.remove(), { once: true });
    // Fallback removal if animationend never fires (e.g. CSS not loaded)
    setTimeout(() => { if (toast.parentNode) toast.remove(); }, 500);
  };

  // Error/warning toasts get a longer floor; every toast's delay also scales
  // with message length (capped at 10s so a very long validation-error list
  // still eventually clears on its own).
  const baseDelay = (type === 'error' || type === 'warning') ? 5000 : 3000;
  const delay = Math.min(10000, Math.max(baseDelay, message.length * 50));

  let remaining = delay;
  let startedAt = Date.now();
  let timer = setTimeout(dismiss, delay);

  closeBtn.addEventListener('click', () => {
    clearTimeout(timer);
    dismiss();
  });

  toast.addEventListener('mouseenter', () => {
    clearTimeout(timer);
    remaining -= (Date.now() - startedAt);
  });
  toast.addEventListener('mouseleave', () => {
    startedAt = Date.now();
    timer = setTimeout(dismiss, Math.max(remaining, 500));
  });

  return toast;
}

/**
 * Show the `warnings` a comment-create response carries (CHT-1743): every
 * @handle that reached nobody, unknown or ambiguous (an ambiguous one names
 * the unique handles to use instead; CHT-1735), plus any recipient-cap
 * notice. All of one comment's warnings go in ONE warning toast, a line
 * each, so a comment with many bad handles cannot stack toasts off-screen.
 * Server text goes through showToast, which sets textContent, so it is
 * never parsed as HTML. A profile save's `warnings` (a new name that moved
 * an @handle, CHT-1778) and an answered ritual's (the ticket or sprint
 * that did not move, CHT-2425) are shown the same way.
 * @param {Object|null|undefined} created - What the server answered to a comment, an issue, a profile save or a ritual
 * @returns {number} How many warnings were shown
 */
export function showMentionWarnings(created) {
  const raw = Array.isArray(created?.warnings) ? created.warnings : [];
  const warnings = raw.filter(w => typeof w === 'string' && w);
  if (warnings.length === 0) return 0;
  const toast = showToast(warnings.join('\n'), 'warning');
  toast?.classList.add('toast-multiline');
  return warnings.length;
}

/**
 * Extract a human-readable message from an error.
 * Handles: plain Error objects, structured API errors with .detail,
 * FastAPI validation error arrays, and nested {message: ...} objects.
 * @param {Error|Object} error
 * @returns {string}
 */
export function extractErrorMessage(error) {
    if (!error) return 'An unknown error occurred';

    // FastAPI validation errors, [{loc: [...], msg: "...", type: "..."}],
    // come first: api.js gives them only the generic message "An error
    // occurred", which hid the server's reason (CHT-2003).
    if (Array.isArray(error.detail)) {
        // Pydantic prefixes a plain ValueError's text with "Value error, ".
        const msgs = error.detail
            .map(d => (d && typeof d.msg === 'string' ? d.msg.replace(/^Value error, /, '') : ''))
            .filter(Boolean);
        if (msgs.length) return msgs.join('; ');
    }

    // Standard Error with a string message
    if (typeof error.message === 'string' && error.message) {
        return error.message;
    }

    // Structured detail (attached by api.js)
    const detail = error.detail;
    if (detail) {
        if (typeof detail === 'string') return detail;
        if (typeof detail === 'object' && detail.message) return detail.message;
    }

    return 'An unknown error occurred';
}

/**
 * Show a toast for an API/action error with consistent formatting.
 * CHT-1224: appends a (network)/(server) tag when api.js's error shape lets
 * us tell them apart, so a flaky connection doesn't read as an app bug and
 * vice versa. Errors with neither (e.g. plain thrown Errors in tests, or
 * errors from code that doesn't go through api.js) render exactly as before.
 * @param {string} context - What was being attempted (e.g. "load issues", "delete agent")
 * @param {Error|Object} error - The caught error
 */
export function showApiError(context, error) {
    const msg = extractErrorMessage(error);
    const tag = error?.isNetworkError ? ' (network)' : (error?.status >= 500 ? ' (server)' : '');
    showToast(`Failed to ${context}: ${msg}${tag}`, 'error');
}

/**
 * Close all open inline dropdowns
 */
export function closeAllDropdowns() {
  document.querySelectorAll('.inline-dropdown').forEach((d) => d.remove());
  if (currentDropdownKeyHandler) {
    document.removeEventListener('keydown', currentDropdownKeyHandler);
    currentDropdownKeyHandler = null;
  }
}

/**
 * Close inline dropdowns in response to Escape (CHT-1231). If focus was
 * inside one (the label-create input), removing it would drop focus to
 * <body>, where the next Escape closes the modal unchecked; hand focus back
 * to the open modal's first field instead.
 */
export function closeInlineDropdownsFromEscape() {
  const active = document.activeElement;
  const focusWasInside = !!active?.closest?.('.inline-dropdown');
  closeAllDropdowns();
  if (focusWasInside && isModalOpen()) {
    focusModalFirstField();
  }
}

/**
 * Set the current dropdown keyboard handler
 * @param {Function|null} handler - Keyboard event handler
 */
export function setDropdownKeyHandler(handler) {
  if (currentDropdownKeyHandler) {
    document.removeEventListener('keydown', currentDropdownKeyHandler);
  }
  currentDropdownKeyHandler = handler;
  if (handler) {
    document.addEventListener('keydown', handler);
  }
}

/**
 * Get the current dropdown keyboard handler
 * @returns {Function|null}
 */
export function getDropdownKeyHandler() {
  return currentDropdownKeyHandler;
}

/**
 * Register a click-outside handler for a dropdown.
 * Closes the dropdown when clicking outside of it.
 *
 * @param {HTMLElement} dropdown - The dropdown element
 * @param {Object} options - Configuration options
 * @param {boolean} options.multiSelect - If true, clicks inside the dropdown don't close it
 *                                        (for multi-select dropdowns like labels)
 * @returns {Function} Cleanup function to remove the handler
 */
export function registerDropdownClickOutside(dropdown, options = {}) {
  const { multiSelect = false, ignore = null } = options;

  const handler = (e) => {
    // Closed another way (a key) meanwhile: this click is not outside the
    // menu that is open now.
    if (!dropdown.isConnected) {
      document.removeEventListener('click', handler, true);
      return;
    }
    // For multi-select dropdowns, don't close when clicking inside
    if (multiSelect && dropdown.contains(e.target)) {
      return;
    }
    // Nor for a click in an element that takes input, such as a search
    // box (CHT-2149).
    if (ignore && ignore.contains(e.target)) {
      return;
    }
    closeAllDropdowns();
    document.removeEventListener('click', handler, true);
  };

  // Capture phase ensures we detect all clicks regardless of intermediate handlers.
  // setTimeout defers registration so the current click doesn't immediately trigger it.
  setTimeout(() => document.addEventListener('click', handler, true), 0);

  // Return cleanup function
  return () => document.removeEventListener('click', handler, true);
}

