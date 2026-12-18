import { describe, it, expect, beforeEach, afterEach, vi } from 'vitest';
import {
  setModalDraftKeeps, modalCloseQuestion,
  showModal,
  closeModal,
  isModalOpen,
  showToast,
  closeAllDropdowns,
  setDropdownKeyHandler,
  getDropdownKeyHandler,
  registerDropdownClickOutside,
  extractErrorMessage,
  showApiError,
  isModalDirty,
  markModalDirty,
  closeInlineDropdownsFromEscape,
  clearModalDirty,
  focusModalFirstField,
  showMentionWarnings,
} from './ui.js';
import { enhanceSelect, isSelectPickerOpen } from './select-picker.js';

describe('showModal', () => {
  beforeEach(() => {
    document.body.innerHTML = '<div id="modal-overlay" class="hidden"></div>';
  });

  it('removes hidden class from modal overlay', () => {
    showModal();
    expect(
      document.getElementById('modal-overlay').classList.contains('hidden')
    ).toBe(false);
  });
});

describe('isModalOpen', () => {
  it('returns false when modal is hidden', () => {
    document.body.innerHTML = '<div id="modal-overlay" class="hidden"></div>';
    expect(isModalOpen()).toBe(false);
  });

  it('returns true when modal is visible', () => {
    document.body.innerHTML = '<div id="modal-overlay"></div>';
    expect(isModalOpen()).toBe(true);
  });
});

describe('closeModal', () => {
  beforeEach(() => {
    document.body.innerHTML = '<div id="modal-overlay"></div>';
  });

  it('closes a picker opened from the modal (CHT-2119)', () => {
    document.body.innerHTML = '<div id="modal-overlay"><div class="modal"><select id="s" data-picker><option value="a">A</option></select></div></div>';
    enhanceSelect(document.getElementById('s')).click();
    expect(isSelectPickerOpen()).toBe(true);
    closeModal();
    expect(isSelectPickerOpen()).toBe(false);
    expect(document.querySelector('.picker-popover')).toBeNull();
  });

  it('adds hidden class to modal overlay', () => {
    closeModal();
    expect(
      document.getElementById('modal-overlay').classList.contains('hidden')
    ).toBe(true);
  });
});

// CHT-1231: Escape from a field closes the modal only when this says nothing
// the user entered would be lost.
describe('modalCloseQuestion (CHT-1488)', () => {
  beforeEach(() => {
    document.body.innerHTML = '<div id="modal-overlay" class="hidden"><div class="modal"><div id="modal-content"></div></div></div>';
  });

  it('says changes are lost when the dialog keeps no draft', () => {
    showModal();
    expect(modalCloseQuestion()).toBe('Close this dialog? Your changes will be lost.');
  });

  it('names what a drafting dialog keeps, and that the rest is lost', () => {
    showModal();
    setModalDraftKeeps('the title and description');
    expect(modalCloseQuestion()).toBe(
      'Close this dialog? The title and description will be kept as a draft; anything else you changed will be lost.');
  });

  it('forgets the draft note when the next dialog opens', () => {
    showModal();
    setModalDraftKeeps('the title and description');
    closeModal();
    showModal();
    expect(modalCloseQuestion()).toBe('Close this dialog? Your changes will be lost.');
  });
});

describe('isModalDirty', () => {
  beforeEach(() => {
    document.body.innerHTML = `
      <div id="modal-overlay" class="hidden"><div id="modal-content">
        <select id="proj"><option value="">Pick</option><option value="p1">P1</option></select>
        <select id="pre"><option value="a">A</option><option value="b" selected>B</option></select>
        <input type="text" id="title">
        <input type="text" id="named" value="seed">
        <textarea id="desc"></textarea>
        <input type="checkbox" id="flag">
        <input type="hidden" id="status" value="backlog">
      </div></div>`;
    showModal();
  });

  it('is clean for a freshly opened modal', () => {
    expect(isModalDirty()).toBe(false);
  });

  it.each([
    ['typed text', () => { document.getElementById('title').value = 'x'; }],
    ['edited prefilled text', () => { document.getElementById('named').value = 'other'; }],
    ['textarea', () => { document.getElementById('desc').value = 'x'; }],
    ['select with no default', () => { document.getElementById('proj').value = 'p1'; }],
    ['select with a default', () => { document.getElementById('pre').value = 'a'; }],
    ['checkbox', () => { document.getElementById('flag').checked = true; }],
  ])('is dirty after a change to a %s', (_name, change) => {
    change();
    expect(isModalDirty()).toBe(true);
  });

  it('ignores hidden inputs, whose default tracks their value', () => {
    document.getElementById('status').value = 'todo';
    expect(isModalDirty()).toBe(false);
  });

  it('is dirty after markModalDirty, until the next modal opens', () => {
    markModalDirty();
    expect(isModalDirty()).toBe(true);
    showModal();
    expect(isModalDirty()).toBe(false);
  });

  it('clearModalDirty clears the mark', () => {
    markModalDirty();
    clearModalDirty();
    expect(isModalDirty()).toBe(false);
  });

  it('focusModalFirstField skips hidden inputs', () => {
    document.getElementById('modal-overlay').classList.remove('hidden');
    focusModalFirstField();
    expect(document.activeElement.id).toBe('title');
  });

  it('focusModalFirstField falls back to a select when there is no text field', () => {
    document.getElementById('modal-content').innerHTML = '<select id="only"><option>a</option><option>b</option></select>';
    focusModalFirstField();
    expect(document.activeElement.id).toBe('only');
  });

  it('closeModal clears the mark', () => {
    markModalDirty();
    closeModal();
    expect(isModalDirty()).toBe(false);
  });

  it('is clean with no modal content', () => {
    document.body.innerHTML = '';
    expect(isModalDirty()).toBe(false);
  });
});

describe('closeInlineDropdownsFromEscape (CHT-1231)', () => {
  beforeEach(() => {
    document.body.innerHTML = `
      <div id="modal-overlay"><div id="modal-content">
        <input type="hidden" id="h"><input type="text" id="title">
        <button id="tool">Status</button>
      </div></div>
      <div class="inline-dropdown"><input class="label-create-input"></div>`;
  });

  it('returns focus to the modal when it was inside the dropdown', () => {
    document.querySelector('.label-create-input').focus();
    closeInlineDropdownsFromEscape();
    expect(document.querySelector('.inline-dropdown')).toBeNull();
    expect(document.activeElement.id).toBe('title');
  });

  it('leaves focus alone when it was outside the dropdown', () => {
    document.getElementById('tool').focus();
    closeInlineDropdownsFromEscape();
    expect(document.querySelector('.inline-dropdown')).toBeNull();
    expect(document.activeElement.id).toBe('tool');
  });

  it('does not grab focus when no modal is open', () => {
    document.getElementById('modal-overlay').classList.add('hidden');
    document.querySelector('.label-create-input').focus();
    closeInlineDropdownsFromEscape();
    expect(document.activeElement).toBe(document.body);
  });
});

// CHT-1215: the primary modal (used by every create/edit flow in the app)
// had no focus trap and never returned focus to whatever opened it, unlike
// the mobile sidebar's already-shipped pattern (CHT-883). Mirrors
// mobile-sidebar.test.js's "Mobile sidebar focus management" suite.
describe('Modal focus management (CHT-1215)', () => {
  let triggerBtn;

  beforeEach(() => {
    document.body.innerHTML = `
      <button id="open-modal-btn">Open</button>
      <div id="modal-overlay" class="modal-overlay hidden">
        <div class="modal">
          <div class="modal-header">
            <h3 id="modal-title">Modal</h3>
            <button class="modal-close">&times;</button>
          </div>
          <div id="modal-content" class="modal-body">
            <input type="text" id="field-1" />
            <input type="text" id="field-2" />
          </div>
        </div>
      </div>
    `;
    triggerBtn = document.getElementById('open-modal-btn');
  });

  it('returns focus to whatever triggered the modal when it closes', () => {
    triggerBtn.focus();
    showModal();
    closeModal();
    expect(document.activeElement).toBe(triggerBtn);
  });

  it('does not throw if the trigger element was removed from the DOM before close', () => {
    triggerBtn.focus();
    showModal();
    triggerBtn.remove();
    expect(() => closeModal()).not.toThrow();
  });

  it('does not move focus if nothing was focused before the modal opened', () => {
    document.body.focus?.();
    showModal();
    // jsdom defaults document.activeElement to <body> — closing shouldn't error
    expect(() => closeModal()).not.toThrow();
  });

  it('redirects focus into the modal when Tab is pressed from outside it', () => {
    showModal();
    triggerBtn.focus(); // simulate focus still outside (auto-focus timer hasn't landed)

    const event = new KeyboardEvent('keydown', { key: 'Tab', bubbles: true, cancelable: true });
    document.dispatchEvent(event);

    expect(document.activeElement).toBe(document.querySelector('.modal-close'));
    expect(event.defaultPrevented).toBe(true);
  });

  it('traps focus forward at the last focusable element in the modal', () => {
    showModal();
    document.getElementById('field-2').focus();

    const event = new KeyboardEvent('keydown', { key: 'Tab', bubbles: true, cancelable: true });
    document.dispatchEvent(event);

    expect(document.activeElement).toBe(document.querySelector('.modal-close'));
  });

  it('traps focus backward at the first focusable element in the modal', () => {
    showModal();
    document.querySelector('.modal-close').focus();

    const event = new KeyboardEvent('keydown', { key: 'Tab', shiftKey: true, bubbles: true, cancelable: true });
    document.dispatchEvent(event);

    expect(document.activeElement).toBe(document.getElementById('field-2'));
  });

  it('does not trap Tab when the modal is hidden', () => {
    const input = document.getElementById('field-1');
    input.focus();

    const event = new KeyboardEvent('keydown', { key: 'Tab', bubbles: true, cancelable: true });
    document.dispatchEvent(event);

    expect(event.defaultPrevented).toBe(false);
    expect(document.activeElement).toBe(input);
  });

  // Layering: ui.js's modal trap and sidebar.js's mobile-sidebar trap are
  // both permanent document-level Tab listeners (each guards itself with its
  // own "am I actually open" check), so only the one whose surface is
  // actually open should claim the keystroke.
  describe('composes with the mobile sidebar focus trap (both listeners live)', () => {
    let toggleSidebar;
    let closeSidebar;

    beforeEach(async () => {
      ({ toggleSidebar, closeSidebar } = await import('./sidebar.js'));
      document.body.classList.remove('sidebar-open');
      document.body.innerHTML += `
        <button id="hamburger-btn"></button>
        <aside class="sidebar"><a href="#">Nav</a></aside>
      `;
    });

    afterEach(() => {
      closeSidebar();
    });

    it('modal trap governs when only the modal is open', () => {
      showModal();
      document.getElementById('field-2').focus();

      const event = new KeyboardEvent('keydown', { key: 'Tab', bubbles: true, cancelable: true });
      document.dispatchEvent(event);

      expect(document.activeElement).toBe(document.querySelector('.modal-close'));
    });

    it('sidebar trap governs when only the sidebar is open', () => {
      toggleSidebar(); // opens, focuses first sidebar link
      const link = document.querySelector('.sidebar a');
      expect(document.activeElement).toBe(link);

      const event = new KeyboardEvent('keydown', { key: 'Tab', bubbles: true, cancelable: true });
      document.dispatchEvent(event);

      // Only one focusable in the sidebar — Tab wraps back to it, not to
      // anything in the (hidden) modal
      expect(document.activeElement).toBe(link);
    });

    // CHT-1215 review finding 4: opening a modal from the sidebar (its
    // "New Issue" button) leaves BOTH open. The sidebar trap used to run
    // after the modal's, see focus inside the modal as "outside the
    // sidebar", and yank it back into the sidebar on every Tab — hijacking
    // Tab out of the modal entirely. The modal is the topmost layer (same
    // priority Escape encodes: modal > sidebar), so its trap must govern.
    describe('when sidebar AND modal are both open', () => {
      it('modal trap governs Tab: focus cycles within the modal, not yanked to the sidebar', () => {
        toggleSidebar(); // sidebar open, focus on sidebar link
        showModal(); // modal opens on top; sidebar stays open
        expect(document.body.classList.contains('sidebar-open')).toBe(true);

        document.getElementById('field-2').focus(); // last focusable in modal
        const event = new KeyboardEvent('keydown', { key: 'Tab', bubbles: true, cancelable: true });
        document.dispatchEvent(event);

        expect(document.activeElement).toBe(document.querySelector('.modal-close'));
        expect(document.querySelector('.sidebar').contains(document.activeElement)).toBe(false);
      });

      it('modal trap governs Shift+Tab too', () => {
        toggleSidebar();
        showModal();

        document.querySelector('.modal-close').focus(); // first focusable in modal
        const event = new KeyboardEvent('keydown', { key: 'Tab', shiftKey: true, bubbles: true, cancelable: true });
        document.dispatchEvent(event);

        expect(document.activeElement).toBe(document.getElementById('field-2'));
      });

      it('sidebar trap re-engages after the modal closes with the sidebar still open', () => {
        toggleSidebar();
        const link = document.querySelector('.sidebar a');
        showModal();
        closeModal();
        expect(document.body.classList.contains('sidebar-open')).toBe(true);

        link.focus();
        const event = new KeyboardEvent('keydown', { key: 'Tab', bubbles: true, cancelable: true });
        document.dispatchEvent(event);

        // Single focusable in the sidebar — its trap wraps back to it
        expect(document.activeElement).toBe(link);
      });
    });
  });
});

describe('showToast', () => {
  beforeEach(() => {
    vi.useFakeTimers();
    document.body.innerHTML = '<div id="toast-container"></div>';
  });

  afterEach(() => {
    vi.useRealTimers();
  });

  it('creates a toast element with message', () => {
    showToast('Test message');
    const toast = document.querySelector('.toast');
    expect(toast).not.toBeNull();
    expect(toast.querySelector('.toast-message').textContent).toBe('Test message');
  });

  it('applies success class by default', () => {
    showToast('Success!');
    const toast = document.querySelector('.toast');
    expect(toast.classList.contains('toast-success')).toBe(true);
  });

  it('applies error class when specified', () => {
    showToast('Error!', 'error');
    const toast = document.querySelector('.toast');
    expect(toast.classList.contains('toast-error')).toBe(true);
  });

  it('removes a short success toast after 3 seconds', () => {
    showToast('Temporary');
    const toast = document.querySelector('.toast');
    expect(toast).not.toBeNull();

    vi.advanceTimersByTime(3000);
    // Toast gets exit animation class, then removes on animationend
    expect(toast.classList.contains('toast-exit')).toBe(true);
    toast.dispatchEvent(new Event('animationend'));
    expect(document.querySelector('.toast')).toBeNull();
  });

  // CHT-1224: fixed 3s regardless of message length/type meant a long
  // error toast got the exact same window as a short "Saved!" success.
  describe('dismiss delay scaling (CHT-1224)', () => {
    it('does not dismiss a short success toast before 3s', () => {
      showToast('Saved!', 'success');
      const toast = document.querySelector('.toast');
      vi.advanceTimersByTime(2999);
      expect(toast.classList.contains('toast-exit')).toBe(false);
    });

    it('gives error toasts a longer minimum floor than success toasts', () => {
      showToast('x', 'error'); // 1-char message — length alone wouldn't justify 5s
      const toast = document.querySelector('.toast');
      vi.advanceTimersByTime(3000);
      expect(toast.classList.contains('toast-exit')).toBe(false);
      vi.advanceTimersByTime(2000);
      expect(toast.classList.contains('toast-exit')).toBe(true);
    });

    it('gives warning toasts the same longer floor as error toasts', () => {
      showToast('x', 'warning');
      const toast = document.querySelector('.toast');
      vi.advanceTimersByTime(3000);
      expect(toast.classList.contains('toast-exit')).toBe(false);
      vi.advanceTimersByTime(2000);
      expect(toast.classList.contains('toast-exit')).toBe(true);
    });

    it('scales the delay up for a long message', () => {
      const longMessage = 'A'.repeat(300); // long joined FastAPI validation error
      showToast(longMessage, 'error');
      const toast = document.querySelector('.toast');
      vi.advanceTimersByTime(9999);
      expect(toast.classList.contains('toast-exit')).toBe(false);
      vi.advanceTimersByTime(1);
      // Capped at 10s even for very long messages
      expect(toast.classList.contains('toast-exit')).toBe(true);
    });
  });

  // CHT-1224: no way to dismiss early or re-read a toast before it vanished.
  describe('manual dismiss (CHT-1224)', () => {
    it('renders a close button', () => {
      showToast('Test message');
      const toast = document.querySelector('.toast');
      expect(toast.querySelector('.toast-close')).not.toBeNull();
    });

    it('dismisses immediately on close-button click, without waiting for the timer', () => {
      showToast('Test message');
      const toast = document.querySelector('.toast');
      toast.querySelector('.toast-close').click();
      expect(toast.classList.contains('toast-exit')).toBe(true);
    });

    it('does not error if the auto-dismiss timer already fired before a click', () => {
      showToast('Test message');
      const toast = document.querySelector('.toast');
      vi.advanceTimersByTime(3000);
      expect(() => toast.querySelector('.toast-close').click()).not.toThrow();
    });
  });

  // CHT-1224: hovering pauses the countdown so a toast a user is actively
  // reading doesn't vanish out from under them.
  describe('pause-on-hover (CHT-1224)', () => {
    it('pauses the countdown on mouseenter', () => {
      showToast('Saved!', 'success');
      const toast = document.querySelector('.toast');

      vi.advanceTimersByTime(2000);
      toast.dispatchEvent(new Event('mouseenter'));
      vi.advanceTimersByTime(5000); // well past the original 3s window
      expect(toast.classList.contains('toast-exit')).toBe(false);
    });

    it('resumes the remaining countdown on mouseleave', () => {
      showToast('Saved!', 'success');
      const toast = document.querySelector('.toast');

      vi.advanceTimersByTime(2000); // 1s remaining of the original 3s
      toast.dispatchEvent(new Event('mouseenter'));
      vi.advanceTimersByTime(5000); // paused — nothing happens
      toast.dispatchEvent(new Event('mouseleave'));

      vi.advanceTimersByTime(999);
      expect(toast.classList.contains('toast-exit')).toBe(false);
      vi.advanceTimersByTime(2);
      expect(toast.classList.contains('toast-exit')).toBe(true);
    });
  });
});

describe('closeAllDropdowns', () => {
  beforeEach(() => {
    document.body.innerHTML = `
      <div class="inline-dropdown">Dropdown 1</div>
      <div class="inline-dropdown">Dropdown 2</div>
      <div class="other-element">Not a dropdown</div>
    `;
  });

  it('removes all inline dropdowns', () => {
    expect(document.querySelectorAll('.inline-dropdown').length).toBe(2);
    closeAllDropdowns();
    expect(document.querySelectorAll('.inline-dropdown').length).toBe(0);
  });

  it('preserves other elements', () => {
    closeAllDropdowns();
    expect(document.querySelector('.other-element')).not.toBeNull();
  });

  it('removes keyboard handler if set', () => {
    const handler = vi.fn();
    setDropdownKeyHandler(handler);
    closeAllDropdowns();
    expect(getDropdownKeyHandler()).toBeNull();
  });
});

describe('setDropdownKeyHandler', () => {
  it('sets and gets handler', () => {
    const handler = vi.fn();
    setDropdownKeyHandler(handler);
    expect(getDropdownKeyHandler()).toBe(handler);
  });

  it('replaces previous handler', () => {
    const handler1 = vi.fn();
    const handler2 = vi.fn();
    setDropdownKeyHandler(handler1);
    setDropdownKeyHandler(handler2);
    expect(getDropdownKeyHandler()).toBe(handler2);
  });

  it('clears handler when passed null', () => {
    const handler = vi.fn();
    setDropdownKeyHandler(handler);
    setDropdownKeyHandler(null);
    expect(getDropdownKeyHandler()).toBeNull();
  });
});

describe('registerDropdownClickOutside', () => {
  beforeEach(() => {
    vi.useFakeTimers();
    document.body.innerHTML = `
      <div class="inline-dropdown" id="test-dropdown">
        <input type="text" id="dropdown-input">
        <button id="dropdown-button">Click me</button>
      </div>
      <button id="outside-button">Outside</button>
    `;
  });

  afterEach(() => {
    vi.useRealTimers();
  });

  it('closes dropdown when clicking outside', () => {
    const dropdown = document.getElementById('test-dropdown');
    registerDropdownClickOutside(dropdown);

    // Advance timers to register the click handler
    vi.advanceTimersByTime(0);

    // Click outside
    document.getElementById('outside-button').click();

    expect(document.querySelector('.inline-dropdown')).toBeNull();
  });

  it('closes dropdown when clicking outside with multiSelect=false', () => {
    const dropdown = document.getElementById('test-dropdown');
    registerDropdownClickOutside(dropdown, { multiSelect: false });

    vi.advanceTimersByTime(0);
    document.getElementById('outside-button').click();

    expect(document.querySelector('.inline-dropdown')).toBeNull();
  });

  it('keeps it open for a click in the ignored element, and closes for another click inside (CHT-2149)', () => {
    const dropdown = document.getElementById('test-dropdown');
    registerDropdownClickOutside(dropdown, { ignore: document.getElementById('dropdown-input') });

    vi.advanceTimersByTime(0);
    document.getElementById('dropdown-input').click();
    expect(document.querySelector('.inline-dropdown')).not.toBeNull();

    document.getElementById('dropdown-button').click();
    expect(document.querySelector('.inline-dropdown')).toBeNull();
  });

  it('keeps dropdown open when clicking inside with multiSelect=true', () => {
    const dropdown = document.getElementById('test-dropdown');
    registerDropdownClickOutside(dropdown, { multiSelect: true });

    vi.advanceTimersByTime(0);

    // Click inside the dropdown
    document.getElementById('dropdown-button').click();

    // Dropdown should still exist
    expect(document.querySelector('.inline-dropdown')).not.toBeNull();
  });

  it('closes dropdown when clicking outside with multiSelect=true', () => {
    const dropdown = document.getElementById('test-dropdown');
    registerDropdownClickOutside(dropdown, { multiSelect: true });

    vi.advanceTimersByTime(0);

    // Click outside
    document.getElementById('outside-button').click();

    expect(document.querySelector('.inline-dropdown')).toBeNull();
  });

  it('returns a cleanup function', () => {
    const dropdown = document.getElementById('test-dropdown');
    const cleanup = registerDropdownClickOutside(dropdown);

    expect(typeof cleanup).toBe('function');
  });

  it('cleanup function prevents handler from firing', () => {
    const dropdown = document.getElementById('test-dropdown');
    const cleanup = registerDropdownClickOutside(dropdown);

    vi.advanceTimersByTime(0);

    // Clean up before clicking
    cleanup();

    // Click outside
    document.getElementById('outside-button').click();

    // Dropdown should still exist because handler was removed
    expect(document.querySelector('.inline-dropdown')).not.toBeNull();
  });
});

describe('extractErrorMessage', () => {
  it('returns message from standard Error', () => {
    expect(extractErrorMessage(new Error('something broke'))).toBe('something broke');
  });

  it('returns message from error with string detail', () => {
    const error = new Error('msg');
    error.detail = 'detailed reason';
    // message takes priority
    expect(extractErrorMessage(error)).toBe('msg');
  });

  it('returns detail.message from structured error', () => {
    const error = { detail: { message: 'Sprint is in limbo' } };
    expect(extractErrorMessage(error)).toBe('Sprint is in limbo');
  });

  it('handles FastAPI validation error arrays', () => {
    const error = { detail: [{ loc: ['body', 'name'], msg: 'field required', type: 'value_error' }] };
    expect(extractErrorMessage(error)).toBe('field required');
  });

  it('joins multiple validation errors', () => {
    const error = {
      detail: [
        { msg: 'field required' },
        { msg: 'must be positive' },
      ],
    };
    expect(extractErrorMessage(error)).toBe('field required; must be positive');
  });

  it('returns fallback for null/undefined', () => {
    expect(extractErrorMessage(null)).toBe('An unknown error occurred');
    expect(extractErrorMessage(undefined)).toBe('An unknown error occurred');
  });

  it('returns fallback for empty error object', () => {
    expect(extractErrorMessage({})).toBe('An unknown error occurred');
  });
});

describe('showApiError', () => {
  beforeEach(() => {
    document.body.innerHTML = '<div id="toast-container"></div>';
  });

  it('shows formatted toast with context and message', () => {
    showApiError('load issues', new Error('Network error'));
    const toast = document.querySelector('.toast-error');
    expect(toast).not.toBeNull();
    expect(toast.querySelector('.toast-message').textContent).toBe('Failed to load issues: Network error');
  });

  it('handles structured errors', () => {
    showApiError('update sprint', { detail: { message: 'Sprint is in limbo' } });
    const toast = document.querySelector('.toast-error');
    expect(toast.querySelector('.toast-message').textContent).toBe('Failed to update sprint: Sprint is in limbo');
  });

  // CHT-1224: api.js now flags network failures (isNetworkError, no .status)
  // distinctly from HTTP errors (.status set) — showApiError surfaces that
  // distinction instead of rendering them identically.
  it('tags a network error distinctly', () => {
    const error = new Error('Network error - check your connection');
    error.isNetworkError = true;
    showApiError('load issues', error);
    const toast = document.querySelector('.toast-error');
    expect(toast.querySelector('.toast-message').textContent).toBe('Failed to load issues: Network error - check your connection (network)');
  });

  it('tags a 5xx server error distinctly', () => {
    const error = new Error('Internal error');
    error.status = 500;
    showApiError('load issues', error);
    const toast = document.querySelector('.toast-error');
    expect(toast.querySelector('.toast-message').textContent).toBe('Failed to load issues: Internal error (server)');
  });

  it('does not tag a 4xx error', () => {
    const error = new Error('Not found');
    error.status = 404;
    showApiError('load issue', error);
    const toast = document.querySelector('.toast-error');
    expect(toast.querySelector('.toast-message').textContent).toBe('Failed to load issue: Not found');
  });
});

// CHT-1743: @handles that reached nobody, from a comment-create response.
describe('showMentionWarnings', () => {
  beforeEach(() => {
    vi.useFakeTimers();
    document.body.innerHTML = '<div id="toast-container"></div>';
  });

  afterEach(() => {
    vi.useRealTimers();
  });

  it('shows all warnings in one toast, a line each, in order', () => {
    const n = showMentionWarnings({
      warnings: [
        '@sam is ambiguous; nobody was notified. Use one of: @sam-lee, @sam-ortiz.',
        '@nobody matches nobody who can be mentioned here; nobody was notified.',
      ],
    });
    expect(n).toBe(2);
    const toasts = document.querySelectorAll('.toast');
    expect(toasts).toHaveLength(1);
    expect(toasts[0].classList.contains('toast-warning')).toBe(true);
    expect(toasts[0].classList.contains('toast-multiline')).toBe(true);
    expect(toasts[0].querySelector('.toast-message').textContent).toBe(
      '@sam is ambiguous; nobody was notified. Use one of: @sam-lee, @sam-ortiz.\n'
      + '@nobody matches nobody who can be mentioned here; nobody was notified.',
    );
  });

  it('keeps the server maximum (12 warnings) in a single toast', () => {
    const warnings = Array.from({ length: 10 }, (_, i) => `@ghost${i} matches nobody who can be mentioned here; nobody was notified.`);
    warnings.push('3 more @handles reached nobody.');
    warnings.push('This comment mentions 60 members; only the first 50 were notified.');
    expect(showMentionWarnings({ warnings })).toBe(12);
    expect(document.querySelectorAll('.toast')).toHaveLength(1);
    expect(document.querySelector('.toast-message').textContent.split('\n')).toEqual(warnings);
  });

  it('shows nothing for a response without warnings', () => {
    expect(showMentionWarnings({ id: 'c1' })).toBe(0);
    expect(showMentionWarnings({ warnings: [] })).toBe(0);
    expect(showMentionWarnings(null)).toBe(0);
    expect(showMentionWarnings(undefined)).toBe(0);
    expect(showMentionWarnings({ warnings: 'not a list' })).toBe(0);
    expect(document.querySelectorAll('.toast')).toHaveLength(0);
  });

  it('skips non-string and empty entries', () => {
    expect(showMentionWarnings({ warnings: ['', null, 42, { a: 1 }, '@x is ambiguous'] })).toBe(1);
    expect(document.querySelectorAll('.toast')).toHaveLength(1);
    expect(document.querySelector('.toast-message').textContent).toBe('@x is ambiguous');
  });

  it('shows nothing when every entry is invalid', () => {
    expect(showMentionWarnings({ warnings: ['', null, 7] })).toBe(0);
    expect(document.querySelectorAll('.toast')).toHaveLength(0);
  });

  it('renders server text as text, never as HTML', () => {
    showMentionWarnings({ warnings: ['@<img src=x onerror="window.__pwned=1"> matches nobody'] });
    const msg = document.querySelector('.toast-message');
    expect(msg.querySelector('img')).toBeNull();
    expect(msg.textContent).toBe('@<img src=x onerror="window.__pwned=1"> matches nobody');
    expect(window.__pwned).toBeUndefined();
  });
});

// CHT-1743: toasts are announced to assistive technology.
describe('toast accessibility', () => {
  beforeEach(() => {
    vi.useFakeTimers();
    document.body.innerHTML = '<div id="toast-container" role="status" aria-live="polite"></div>';
  });

  afterEach(() => {
    vi.useRealTimers();
  });

  it('marks error toasts as alerts', () => {
    showToast('Boom', 'error');
    expect(document.querySelector('.toast').getAttribute('role')).toBe('alert');
  });

  it('leaves other toasts to the polite live region', () => {
    showToast('Saved', 'success');
    showToast('Careful', 'warning');
    for (const t of document.querySelectorAll('.toast')) {
      expect(t.getAttribute('role')).toBeNull();
    }
  });

  it('returns the toast element', () => {
    const t = showToast('Hi');
    expect(t).toBe(document.querySelector('.toast'));
  });
});

describe('toast container markup (CHT-1743)', () => {
  it.each(['templates/index.html'])('%s declares a polite live region', async (file) => {
    const { readFileSync } = await import('node:fs');
    const { resolve } = await import('node:path');
    const html = readFileSync(resolve(__dirname, '..', file), 'utf8');
    expect(html).toContain('<div id="toast-container" role="status" aria-live="polite"></div>');
  });
});

describe('extractErrorMessage with field validation errors (CHT-2003)', async () => {
  const { extractErrorMessage } = await import('./ui.js');
  it('shows the server reason, not the generic message api.js sets', () => {
    const error = new Error('An error occurred');
    error.status = 422;
    error.detail = [{ loc: ['body', 'avatar_url'], msg: 'An avatar URL must use https, not http.' }];
    expect(extractErrorMessage(error)).toBe('An avatar URL must use https, not http.');
  });
  it('drops pydantic\'s "Value error, " prefix', () => {
    const error = new Error('An error occurred');
    error.detail = [{ msg: 'Value error, A name must not be blank.' }];
    expect(extractErrorMessage(error)).toBe('A name must not be blank.');
  });
  it('falls back to the message when the list has no msg', () => {
    const error = new Error('An error occurred');
    error.detail = [{}];
    expect(extractErrorMessage(error)).toBe('An error occurred');
  });
});
