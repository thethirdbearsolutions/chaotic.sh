/**
 * Keyboard shortcuts module
 *
 * Extracts keyboard handler logic from app.js into a testable module.
 * The handler is registered as a document keydown listener.
 */

import { ISSUE_NAV_ROWS, isTextEntry } from './constants.js';

/**
 * Creates a keyboard handler with the given action callbacks.
 *
 * @param {Object} actions - Callback functions for keyboard actions
 * @param {Function} actions.closeModal - Close the current modal
 * @param {Function} actions.navigateTo - Navigate to a view (e.g., 'issues')
 * @param {Function} [actions.openProjectSwitcher] - Open the sidebar project switcher; false if it could not (CHT-2058)
 * @param {Function} actions.showCreateIssueModal - Open the create issue modal
 * @param {Function} actions.showKeyboardShortcutsHelp - Show the shortcuts help modal
 * @param {Function} actions.isModalOpen - Returns true if a modal is currently open
 * @param {Function} actions.focusSearch - Focus the issue search input
 * @param {Function} actions.closeDropdowns - Close any open dropdown menus
 * @param {Function} [actions.isInlineDropdownOpen] - Returns true if an
 *   `.inline-dropdown` popup (field pickers, incl. the create-issue toolbar's)
 *   is open. Such a popup is the topmost layer, so Escape closes it alone.
 * @param {Function} [actions.closeInlineDropdowns] - Close those popups
 * @param {Function} [actions.isModalDirty] - Returns true if the open modal
 *   holds anything the user entered. Escape closes a clean modal. A dirty
 *   one never closes on one Escape: from a field it blurs (CHT-1231);
 *   elsewhere it asks first (CHT-1488), refocusing the first field if the
 *   user stays.
 * @param {Function} [actions.focusModalField] - Focus the open modal's first field
 * @param {Function} [actions.confirmDiscardModal] - Ask whether to close a dirty modal; true to close
 * @param {Function} [actions.isDetailViewActive] - Returns true if the issue
 *   detail view is currently showing. Detail view's own hotkey listener is
 *   registered dynamically per-view (always AFTER this global one), so bare
 *   'p'/'c' here would otherwise fire first and preempt the documented
 *   detail-view actions (Priority, focus comment box) with Projects/Create.
 * @param {Function} [actions.isMenuOpen] - Returns true if a menu that
 *   Escape closes (team/user dropdowns, filter/display menus, the detail
 *   overflow menu) is open.
 * @param {Function} [actions.leaveDetailView] - Leave the issue detail view
 *   the way its Back button does. Escape calls it on issue detail when no
 *   menu is open (CHT-1873).
 * @returns {Function} The keydown event handler
 */
// A `g` chord is waiting for its second key. The list handlers run before
// the global one, so they read this and leave `g s`, `g p`, `g t`... to it
// rather than opening a field picker on the selected row (PR #984 review).
let navChordPending = false;

/** True between `g` and the key that completes (or abandons) the chord. */
export function isNavChordPending() {
    return navChordPending;
}

export function createKeyboardHandler(actions) {
    navChordPending = false;
    let waitingForNavKey = false;
    let navKeyTimeout = null;

    return function handleKeydown(e) {
        // Don't intercept system shortcuts (Cmd+C, Ctrl+V, etc.)
        if (e.metaKey || e.ctrlKey || e.altKey) {
            return;
        }

        // CHT-1231: Escape during IME composition cancels the composition;
        // it must not also close a dropdown or a modal.
        if (e.isComposing) return;

        // CHT-1231: an open inline dropdown sits above everything else
        // (including a modal), so Escape closes just the dropdown. Before,
        // the dropdown's own key handler was registered after this one, and
        // the modal branch below closed the whole create-issue modal first,
        // discarding the draft. Checked before the input-field branch so it
        // also covers inputs inside the dropdown (the label-create box).
        if (e.key === 'Escape' && actions.isInlineDropdownOpen?.()) {
            e.preventDefault();
            actions.closeInlineDropdowns();
            return;
        }

        // Don't trigger shortcuts when typing in input fields
        if (isTextEntry(e.target)) {
            if (e.key === 'Escape' && !e.defaultPrevented) {
                // CHT-1231: a modal auto-focuses its first field, so blurring
                // made Escape a no-op the first time. Close the modal when
                // nothing in it has been entered; otherwise keep the old
                // blur so one stray Escape can't throw the input away.
                if (actions.isModalOpen() && actions.isModalDirty && !actions.isModalDirty()) {
                    e.preventDefault();
                    actions.closeModal();
                } else {
                    e.target.blur();
                }
            }
            return;
        }

        const modalOpen = actions.isModalOpen();

        if (e.key === 'Escape') {
            e.preventDefault();
            if (modalOpen) {
                // CHT-1231: one stray Escape never discards a dirty modal:
                // from a field it only blurs (above). From a button or the
                // body, ask first (CHT-1488), so a keyboard user can still
                // leave; staying sends focus back to the first field.
                if (actions.isModalDirty?.()) {
                    // A held key repeats: ask once per press (PR #595 review).
                    if (e.repeat) return;
                    if (actions.confirmDiscardModal?.()) {
                        actions.closeModal();
                    } else {
                        actions.focusModalField?.();
                    }
                } else {
                    actions.closeModal();
                }
            } else if (document.body.classList.contains('sidebar-open') && actions.closeSidebar) {
                actions.closeSidebar();
            } else if (actions.leaveDetailView && actions.isDetailViewActive?.()
                && actions.isMenuOpen && !actions.isMenuOpen()) {
                // CHT-1873: with nothing open to close, Escape on issue
                // detail goes back to the list it came from.
                actions.leaveDetailView();
            } else {
                actions.closeDropdowns();
            }
            return;
        }

        if (modalOpen) return;

        // Navigation shortcuts (g + key for "go to")
        if (e.key === 'g') {
            waitingForNavKey = true;
            navChordPending = true;
            clearTimeout(navKeyTimeout);
            navKeyTimeout = setTimeout(() => { waitingForNavKey = false; navChordPending = false; }, 1000);
            return;
        }

        if (waitingForNavKey) {
            waitingForNavKey = false;
            navChordPending = false;
            clearTimeout(navKeyTimeout);
            // CHT-1215 (review finding 2): 6 of the g-prefix targets collide
            // with the issue detail view's own s/p/a/e/t/d shortcut map (its
            // listener is registered later and would double-fire against the
            // page being navigated away — startViewTransition defers the DOM
            // swap past this synchronous dispatch). Same policy as the bare
            // 'p'/'c' cases below: no-op here so the detail listener wins.
            // 'd' joined the list with CHT-1214's edit-description hotkey
            // (PR #209 review finding 2) — without the guard, `g d` on a
            // detail view navigated to Documents AND left a zombie
            // description editor open in the hidden detail pane.
            if (actions.isDetailViewActive?.() && ['p', 's', 't', 'e', 'a', 'd'].includes(e.key)) {
                return;
            }
            switch (e.key) {
                case 'i': actions.navigateTo('issues'); break;
                case 'p': actions.navigateTo('projects'); break;
                case 's': actions.navigateTo('sprints'); break;
                case 'd': actions.navigateTo('documents'); break;
                case 't': actions.navigateTo('people'); break; // Team became People (CHT-2044)
                case 'e': actions.navigateTo('epics'); break;
                case 'r': actions.navigateTo('rituals'); break;
                case 'w': actions.navigateTo('inbox'); break; // 'w' = awaiting you (CHT-1250)
                case ',': actions.navigateTo('settings'); break;
            }
            return;
        }

        // Direct shortcuts
        switch (e.key) {
            case 'c':
                // CHT-1215: detail view's own 'c' (focus comment box) can never
                // preempt this via registration order — no-op here instead so
                // its listener (which runs after this one) gets the keystroke.
                if (actions.isDetailViewActive?.()) break;
                e.preventDefault();
                actions.showCreateIssueModal();
                break;
            case 'm':
                e.preventDefault();
                actions.navigateTo('my-issues');
                break;
            case 'i':
                e.preventDefault();
                actions.navigateTo('issues');
                break;
            case 'b':
                e.preventDefault();
                actions.navigateTo('board');
                break;
            case 'p':
                // CHT-1215: same as 'c' above — detail view's 'p' (Priority)
                // takes precedence over the global project switcher.
                if (actions.isDetailViewActive?.()) break;
                e.preventDefault();
                // P opens the sidebar's project switcher (CHT-2058); g p
                // still goes to the Projects page.
                if (!actions.openProjectSwitcher?.()) actions.navigateTo('projects');
                break;
            case '?':
                e.preventDefault();
                actions.showKeyboardShortcutsHelp();
                break;
            case '/':
                e.preventDefault();
                actions.focusSearch();
                break;
        }
    };
}

/**
 * Creates a handler for Cmd+Enter (submit forms/modals) and Cmd+K (command palette).
 *
 * @param {Object} actions
 * @param {Function} actions.isModalOpen - Returns true if a modal is currently open
 * @param {Function} actions.getModalForm - Returns the form element inside the modal, or null
 * @param {Function} actions.getModalPrimaryBtn - Returns the primary button in the modal, or null
 * @param {Function} actions.isCommandPaletteOpen - Returns true if command palette is open
 * @param {Function} actions.openCommandPalette - Opens the command palette
 * @param {Function} actions.closeCommandPalette - Closes the command palette
 * @returns {Function} The keydown event handler
 */
export function createModifierKeyHandler(actions) {
    return function handleModifierKeydown(e) {
        if (!(e.metaKey || e.ctrlKey)) return;

        if (e.key === 'Enter') {
            // Consolidates two old handlers: modal-specific submit and global form
            // submit. The old code had both fire on Cmd+Enter, causing double-submit
            // in modals. Now we route to exactly one path.
            if (actions.isModalOpen()) {
                const form = actions.getModalForm();
                if (form) {
                    e.preventDefault();
                    // Modal forms don't need bubbles (dispatched directly on the form)
                    form.dispatchEvent(new Event('submit', { cancelable: true }));
                } else {
                    const primaryBtn = actions.getModalPrimaryBtn();
                    if (primaryBtn && !primaryBtn.disabled) {
                        e.preventDefault();
                        primaryBtn.click();
                    }
                }
            } else {
                // Global form submit: find the closest form from the active element.
                // Uses bubbles:true so parent handlers can observe the event.
                const form = document.activeElement?.closest('form');
                if (form) {
                    e.preventDefault();
                    form.dispatchEvent(new Event('submit', { bubbles: true, cancelable: true }));
                }
            }
            return;
        }

        if (e.key === 'k') {
            e.preventDefault();
            if (actions.isCommandPaletteOpen()) {
                actions.closeCommandPalette();
            } else if (!actions.isModalOpen()) {
                // CHT-1215: don't stack the palette on top of an open modal —
                // Escape's priority (modal > sidebar > dropdowns) would then
                // close the modal underneath instead of the topmost palette.
                actions.openCommandPalette();
            }
        }
    };
}

/**
 * Updates keyboard selection highlight for list navigation.
 *
 * @param {number} newIndex - The index to select
 * @param {Function} setSelectedIndex - Setter for the selected index state
 * @param {string} [selector=ISSUE_NAV_ROWS] - CSS selector for list items
 */
export function updateKeyboardSelection(newIndex, setSelectedIndex, selector = ISSUE_NAV_ROWS) {
    const items = document.querySelectorAll(selector);
    if (items.length === 0) return;

    newIndex = Math.max(0, Math.min(items.length - 1, newIndex));

    items.forEach(item => item.classList.remove('keyboard-selected'));

    setSelectedIndex(newIndex);
    items[newIndex].classList.add('keyboard-selected');
    items[newIndex].scrollIntoView({ block: 'nearest', behavior: 'smooth' });
}

/**
 * Move focus to the main content region without scrolling or drawing a ring
 * (CHT-1959). Clicking a sidebar link left native focus on that link, and
 * every list handler leaves keys to the sidebar while one is focused, so j/k
 * did nothing until you clicked into the page. Navigating now parks focus
 * here instead, where the list handlers act on the first keypress.
 */
export function focusMainContent() {
    const main = document.querySelector('.main-content');
    if (!main) return;
    if (!main.hasAttribute('tabindex')) main.setAttribute('tabindex', '-1');
    main.focus({ preventScroll: true });
}

/**
 * Whether a keypress is free of Cmd/Ctrl/Alt (CHT-1966). Ctrl+J, Cmd/Ctrl+K
 * and the like belong to the browser, the OS or the command palette. Shift is
 * not checked here: see isListKey.
 */
export function isBareKey(e) {
    return !e.metaKey && !e.ctrlKey && !e.altKey;
}

// Named keys whose e.key does not change with Shift, and whose Shift form is
// the browser's: Shift+Enter opens a link in a new window, Shift+Arrow/Home/
// End extend a selection, Shift+Space scrolls up (CHT-1966 review).
const SHIFT_BROWSER_KEYS = new Set(['Enter', 'ArrowDown', 'ArrowUp', 'ArrowLeft', 'ArrowRight', 'Home', 'End', ' ']);

/**
 * Whether a list or sidebar handler may act on this keypress at all
 * (CHT-1966). It may not when Cmd, Ctrl or Alt is held, nor when Shift is
 * held with Enter, an arrow, Home/End or Space; those are left to the browser
 * and not preventDefaulted. Shift with a printable key arrives as a different
 * e.key ('J', '?'), so a handler matches it only if it asks for that key.
 */
export function isListKey(e) {
    if (!isBareKey(e)) return false;
    return !(e.shiftKey && SHIFT_BROWSER_KEYS.has(e.key));
}

/**
 * Whether a list handler should leave this keypress to the sidebar's roving
 * focus (CHT-1289): arrows, Home/End and Enter while a nav link is focused.
 * j and k are never sidebar keys, so they pull focus into the content and
 * fall through to the list (CHT-1959).
 */
export function yieldsToSidebar(e) {
    if (!e.target.closest?.('.sidebar-nav')) return false;
    // Only a bare j/k is taken: Cmd/Ctrl+K belongs to the palette.
    if (isBareKey(e) && (e.key === 'j' || e.key === 'k')) {
        focusMainContent();
        return false;
    }
    return true;
}

/**
 * Creates a handler for j/k (or arrow keys)/Enter/e list navigation in the issues view.
 *
 * @param {Object} actions
 * @param {Function} actions.getCurrentView - Returns the current view name
 * @param {Function} actions.getSelectedIndex - Returns the currently selected index
 * @param {Function} actions.setSelectedIndex - Sets the selected index
 * @param {Function} actions.viewIssue - Opens an issue by ID
 * @param {Function} actions.showEditIssueModal - Opens edit modal for an issue
 * @param {Function} actions.showInlineDropdown - Opens an inline dropdown for a field
 * @param {Function} actions.isModalOpen - Returns true if a modal is open
 * @param {Function} actions.isCommandPaletteOpen - Returns true if command palette is open
 * @param {Function} [actions.beforeNavigate] - Called before the handler
 *   reads the rows, to finish painting any still queued (CHT-1897)
 * @param {Function} [actions.isDetailViewActive] - Returns true if a detail
 *   view is overlaying this handler's list; the handler disengages entirely
 *   while one is up (CHT-1215 review finding 1)
 * @returns {Function} The keydown event handler
 */
export function createListNavigationHandler(actions) {
    // Rows inside a collapsed group are skipped (CHT-1932).
    const selector = ISSUE_NAV_ROWS;

    function getSelectedItem(selectedIndex) {
        if (selectedIndex < 0) return null;
        const items = document.querySelectorAll(selector);
        return items[selectedIndex] || null;
    }

    function triggerInlineDropdown(e, selectedIndex, dropdownType, btnClass) {
        const item = getSelectedItem(selectedIndex);
        if (!item) return;
        const issueId = item.dataset.issueId;
        if (!issueId || issueId.startsWith('temp-')) return;
        e.preventDefault();
        e.stopImmediatePropagation(); // Prevent global shortcuts (e.g. 'p' → projects)
        const btn = item.querySelector(`.${btnClass}`);
        if (btn && actions.showInlineDropdown) {
            actions.showInlineDropdown(e, dropdownType, issueId, btn);
        }
    }

    return function handleListNavigation(e) {
        if (actions.getCurrentView() !== 'issues') return;
        // Cmd/Ctrl/Alt+key, Shift+Enter and the like are the browser's (CHT-1966).
        if (!isListKey(e)) return;
        // CHT-1215 (review finding 1): opening a detail view hides the list
        // via CSS but leaves currentView === 'issues' and the .issue-row
        // elements in the DOM, so without this guard the handler stays live
        // against the hidden list — its stopImmediatePropagation for
        // p/s/a fires before the detail view's own listener (registered
        // later) ever sees the key, killing the documented detail shortcuts.
        if (actions.isDetailViewActive?.()) return;
        if (isTextEntry(e.target)) return;
        // Yield to the sidebar's own roving-focus handler while a nav link is
        // focused — these list handlers register earlier and would otherwise
        // ALSO move the list cursor on the same arrow press (CHT-1289 review).
        if (yieldsToSidebar(e)) return;
        // A focused group header takes Enter/Space itself (CHT-1932);
        // every other key still drives the list.
        if ((e.key === 'Enter' || e.key === ' ') && e.target.closest?.('.issue-group-header')) return;
        if (actions.isModalOpen()) return;
        if (actions.isCommandPaletteOpen()) return;
        // Once an inline field dropdown (opened here via s/p/a) is up, its own
        // handler owns Arrow/Enter — yield so we don't move the list cursor
        // underneath it (CHT-1290).
        if (actions.isInlineDropdownOpen?.()) return;
        // The second key of `g s` / `g p` / `g t` is the global handler's.
        if (isNavChordPending()) return;

        // Only a cursor move can reach past the painted rows; the other keys
        // act on the selected row, which is painted already (CHT-1897).
        if (['j', 'k', 'ArrowDown', 'ArrowUp'].includes(e.key)) actions.beforeNavigate?.();
        const items = document.querySelectorAll(selector);
        if (items.length === 0) return;

        const selectedIndex = actions.getSelectedIndex();
        switch (e.key) {
            case 'j':
            case 'ArrowDown':
                e.preventDefault();
                updateKeyboardSelection(selectedIndex + 1, actions.setSelectedIndex, selector);
                break;
            case 'k':
            case 'ArrowUp':
                e.preventDefault();
                updateKeyboardSelection(selectedIndex - 1, actions.setSelectedIndex, selector);
                break;
            case 'Enter':
                // Enter on a focused link or button is that control's own,
                // not the selected row's (CHT-1966 review, as the simple list).
                if (e.target.closest?.('button, a[href], [role="button"]')) break;
                if (selectedIndex >= 0 && items[selectedIndex]) {
                    e.preventDefault();
                    const issueId = items[selectedIndex].dataset.issueId;
                    if (issueId && !issueId.startsWith('temp-')) {
                        actions.viewIssue(issueId);
                    }
                }
                break;
            case 'e':
                if (selectedIndex >= 0 && items[selectedIndex]) {
                    e.preventDefault();
                    const issueId = items[selectedIndex].dataset.issueId;
                    if (issueId && !issueId.startsWith('temp-')) {
                        actions.showEditIssueModal(issueId);
                    }
                }
                break;
            case 's':
                triggerInlineDropdown(e, selectedIndex, 'status', 'status-btn');
                break;
            case 'p':
                triggerInlineDropdown(e, selectedIndex, 'priority', 'priority-btn');
                break;
            case 'a':
                triggerInlineDropdown(e, selectedIndex, 'assignee', 'assignee-btn');
                break;
            case 't':
                // Only where the row has a type chip: a team can hide types (CHT-492).
                if (getSelectedItem(selectedIndex)?.querySelector('.type-btn')) {
                    triggerInlineDropdown(e, selectedIndex, 'type', 'type-btn');
                }
                break;
            case 'Escape':
                if (selectedIndex >= 0) {
                    e.preventDefault();
                    items.forEach(item => item.classList.remove('keyboard-selected'));
                    actions.setSelectedIndex(-1);
                }
                break;
        }
    };
}

/**
 * Creates a handler for j/k (or arrow keys)/Enter/Escape list navigation in the documents view.
 *
 * @param {Object} actions
 * @param {Function} actions.getCurrentView - Returns the current view name
 * @param {Function} actions.getSelectedIndex - Returns the currently selected index
 * @param {Function} actions.setSelectedIndex - Sets the selected index
 * @param {Function} actions.viewDocument - Opens a document by ID
 * @param {Function} actions.showEditDocumentModal - Opens edit modal for a document
 * @param {Function} actions.isModalOpen - Returns true if a modal is open
 * @param {Function} actions.isCommandPaletteOpen - Returns true if command palette is open
 * @param {Function} [actions.isDetailViewActive] - Returns true if a detail
 *   view is overlaying this handler's list; the handler disengages entirely
 *   while one is up (CHT-1215 review finding 1)
 * @returns {Function} The keydown event handler
 */
export function createDocListNavigationHandler(actions) {
    const selector = '#documents-list .list-item, #documents-list .grid-item';
    return function handleDocListNavigation(e) {
        if (actions.getCurrentView() !== 'documents') return;
        // Cmd/Ctrl/Alt+key, Shift+Enter and the like are the browser's (CHT-1966).
        if (!isListKey(e)) return;
        // CHT-1215 (review finding 1): same disengage as the issues list —
        // document detail leaves currentView === 'documents' and the hidden
        // .list-item elements in the DOM.
        if (actions.isDetailViewActive?.()) return;
        if (isTextEntry(e.target)) return;
        // Yield to the sidebar's own roving-focus handler while a nav link is
        // focused — these list handlers register earlier and would otherwise
        // ALSO move the list cursor on the same arrow press (CHT-1289 review).
        if (yieldsToSidebar(e)) return;
        if (actions.isModalOpen()) return;
        if (actions.isCommandPaletteOpen()) return;

        const items = document.querySelectorAll(selector);
        if (items.length === 0) return;

        const selectedIndex = actions.getSelectedIndex();
        switch (e.key) {
            case 'j':
            case 'ArrowDown':
                e.preventDefault();
                updateKeyboardSelection(selectedIndex + 1, actions.setSelectedIndex, selector);
                break;
            case 'k':
            case 'ArrowUp':
                e.preventDefault();
                updateKeyboardSelection(selectedIndex - 1, actions.setSelectedIndex, selector);
                break;
            case 'Enter':
                // Enter on a focused link or button is that control's own,
                // not the selected row's (CHT-1966 review, as the simple list).
                if (e.target.closest?.('button, a[href], [role="button"]')) break;
                if (selectedIndex >= 0 && items[selectedIndex]) {
                    e.preventDefault();
                    const docId = items[selectedIndex].dataset.documentId;
                    if (docId) actions.viewDocument(docId);
                }
                break;
            case 'e':
                if (selectedIndex >= 0 && items[selectedIndex]) {
                    e.preventDefault();
                    const docId = items[selectedIndex].dataset.documentId;
                    if (docId && actions.showEditDocumentModal) actions.showEditDocumentModal(docId);
                }
                break;
            case 'Escape':
                if (selectedIndex >= 0) {
                    e.preventDefault();
                    items.forEach(item => item.classList.remove('keyboard-selected'));
                    actions.setSelectedIndex(-1);
                }
                break;
        }
    };
}

/**
 * True while a detail view (issue, epic, document, sprint) is on screen. They
 * hide the list views via CSS but leave currentView and the list DOM intact,
 * so the list handlers check this to go quiet behind them (CHT-1215).
 */
export function isAnyDetailViewActive() {
    // channel-view: a ticket's chat (CHT-2251) is a detail page too.
    return ['issue-detail-view', 'epic-detail-view', 'document-detail-view', 'sprint-detail-view', 'channel-view', 'logbook-view'].some((id) => {
        const el = document.getElementById(id);
        return !!el && !el.classList.contains('hidden');
    });
}

/**
 * Creates a handler for j/k (or arrow keys)/Enter/e/Escape list navigation in
 * the inbox view (CHT-1250). Enter expands the selected entry in place
 * (CHT-1320); the expanded row's "Open" button is the navigate-away path.
 * Moving the cursor collapses an open row; Escape peels one layer per press:
 * the open row, then the selection.
 *
 * @param {Object} actions
 * @param {Function} actions.getCurrentView - Returns the current view name
 * @param {Function} actions.getSelectedIndex - Returns the currently selected index
 * @param {Function} actions.setSelectedIndex - Sets the selected index
 * @param {Function} actions.toggleInboxExpand - Expands/collapses the entry at a given DOM row (element)
 * @param {Function} [actions.collapseInboxExpand] - Collapses the open row;
 *   returns true if one was open
 * @param {Function} [actions.archiveInboxEntry] - Archives the entry at a given DOM row (element)
 * @param {Function} [actions.isInlineDropdownOpen] - Returns true if an inline
 *   dropdown is open; the handler then yields every key to it (CHT-1231)
 * @param {Function} [actions.isEscapeLayerAbove] - Returns true if something
 *   above the list that Escape closes is open (the mobile sidebar drawer, a
 *   header dropdown); the handler then leaves Escape to the global handler
 * @param {Function} actions.isModalOpen - Returns true if a modal is open
 * @param {Function} actions.isCommandPaletteOpen - Returns true if command palette is open
 * @param {Function} [actions.isDetailViewActive] - Returns true if a detail
 *   view is shown over the inbox; the handler then ignores every key
 * @returns {Function} The keydown event handler
 */
export function createInboxNavigationHandler(actions) {
    const selector = '#inbox-list .inbox-row';
    return function handleInboxNavigation(e) {
        if (actions.getCurrentView() !== 'inbox') return;
        // Cmd/Ctrl/Alt+key, Shift+Enter and the like are the browser's (CHT-1966).
        if (!isListKey(e)) return;
        // CHT-1513: "Open" in an expanded row shows the issue or document
        // detail over the inbox but leaves currentView === 'inbox' and the
        // rows in the DOM. Without this the handler stayed live behind the
        // detail page: `e` archived the hidden selected entry (and the
        // detail view's own `e` opened the estimate field), j/k moved the
        // hidden cursor. Same check as the issues-list handler (CHT-1215).
        if (actions.isDetailViewActive?.()) return;
        if (isTextEntry(e.target)) return;
        // The arrows scroll a long question that has focus, and Enter does
        // not close it (CHT-2398).
        if (['ArrowDown', 'ArrowUp', 'Enter'].includes(e.key) && e.target.classList?.contains('inbox-ask')) return;
        // Yield to the sidebar's own roving-focus handler while a nav link is
        // focused — these list handlers register earlier and would otherwise
        // ALSO move the list cursor on the same arrow press (CHT-1289 review).
        if (yieldsToSidebar(e)) return;
        if (actions.isModalOpen()) return;
        if (actions.isCommandPaletteOpen()) return;
        // CHT-1231 / CHT-1320: this handler registers before the global one,
        // so it must honour the same Escape layering. An IME composition owns
        // Escape, and an open inline dropdown is the topmost layer: the global
        // handler closes it alone, and the row stays expanded until the next
        // press. Yielding for every key also keeps j/k/Enter for the dropdown.
        if (e.isComposing) return;
        if (actions.isInlineDropdownOpen?.()) return;

        const items = document.querySelectorAll(selector);
        if (items.length === 0) return;

        const selectedIndex = actions.getSelectedIndex();
        // Moving the cursor closes any open row (CHT-1320). When focus is in
        // the list (a row's toggle, or an action button in the row being
        // collapsed) it follows the cursor, so it is neither dropped to
        // <body> nor left a row behind the highlight (PR #260 review 3).
        const moveCursor = (delta) => {
            const focusInList = !!document.activeElement?.closest?.('#inbox-list');
            actions.collapseInboxExpand?.();
            updateKeyboardSelection(selectedIndex + delta, actions.setSelectedIndex, selector);
            if (focusInList) {
                const row = document.querySelector(`${selector}.keyboard-selected`);
                (row?.querySelector('.inbox-row-toggle') || row)?.focus({ preventScroll: true });
            }
        };
        switch (e.key) {
            case 'j':
            case 'ArrowDown':
                e.preventDefault();
                moveCursor(1);
                break;
            case 'k':
            case 'ArrowUp':
                e.preventDefault();
                moveCursor(-1);
                break;
            case 'Enter':
                // CHT-1320: Enter now expands the row in place (triggering
                // content + action bar) rather than navigating away. "Open"
                // in the action bar is the deliberate navigate path.
                // Enter on a focused button or link inside a row activates
                // that control (via its own data-action or natively); it
                // must not also toggle the row.
                if (e.target.closest?.('#inbox-list')
                    && e.target.closest('a[href], button, summary, [contenteditable]:not([contenteditable="false"])')) {
                    break;
                }
                if (selectedIndex >= 0 && items[selectedIndex]) {
                    e.preventDefault();
                    actions.toggleInboxExpand(items[selectedIndex]);
                }
                break;
            case 'e':
                // Archive/clear the selected entry in place (Gmail's `e`),
                // keeping focus in the inbox on the next item.
                if (selectedIndex >= 0 && items[selectedIndex] && actions.archiveInboxEntry) {
                    e.preventDefault();
                    actions.archiveInboxEntry(items[selectedIndex]);
                }
                break;
            case 'Escape':
                // One layer per press (CHT-1320, PR #260 review finding 4).
                // A drawer or header dropdown over the list is the topmost
                // layer: leave Escape to the global handler, which closes it.
                if (actions.isEscapeLayerAbove?.()) break;
                // Escape closes an open row first (keeping the cursor there);
                // only a second Escape clears the selection. Either way the
                // press is spent, so stop the global handler from also
                // closing a dropdown or the sidebar with it.
                if (actions.collapseInboxExpand?.()) {
                    e.preventDefault();
                    e.stopImmediatePropagation();
                    break;
                }
                if (selectedIndex >= 0) {
                    e.preventDefault();
                    e.stopImmediatePropagation();
                    items.forEach(item => item.classList.remove('keyboard-selected'));
                    actions.setSelectedIndex(-1);
                }
                break;
        }
    };
}

/**
 * Creates a handler for j/k (or arrow keys)/Enter/Escape card navigation on the Board (kanban)
 * view (CHT-1215). The Board had zero keyboard support despite being one of
 * the core triage surfaces alongside Issues/Documents, which both already
 * have this grammar.
 *
 * This is a linear cursor over cards in DOM order (column 1 top-to-bottom,
 * then column 2, ...) — not column-aware left/right movement between
 * statuses. That's a materially bigger lift (2D grid navigation is new logic,
 * not a wiring fix); this ships the coverage gap's cursor + Enter-to-open
 * core first.
 *
 * @param {Object} actions
 * @param {Function} actions.getCurrentView - Returns the current view name
 * @param {Function} actions.getSelectedIndex - Returns the currently selected index
 * @param {Function} actions.setSelectedIndex - Sets the selected index
 * @param {Function} actions.viewIssue - Opens an issue by ID
 * @param {Function} actions.isModalOpen - Returns true if a modal is open
 * @param {Function} actions.isCommandPaletteOpen - Returns true if command palette is open
 * @param {Function} [actions.isDetailViewActive] - Returns true if a detail
 *   view is overlaying this handler's list; the handler disengages entirely
 *   while one is up (CHT-1215 review finding 1)
 * @returns {Function} The keydown event handler
 */
export function createBoardNavigationHandler(actions) {
    const selector = '#kanban-board .kanban-card';
    return function handleBoardNavigation(e) {
        if (actions.getCurrentView() !== 'board') return;
        // Cmd/Ctrl/Alt+key, Shift+Enter and the like are the browser's (CHT-1966).
        if (!isListKey(e)) return;
        // CHT-1215 (review finding 1): same disengage as the issues list —
        // opening a card's issue detail leaves currentView === 'board' and
        // the hidden .kanban-card elements in the DOM; without this, Enter
        // on the detail view would re-open the stale board selection.
        if (actions.isDetailViewActive?.()) return;
        if (isTextEntry(e.target)) return;
        // Yield to the sidebar's own roving-focus handler while a nav link is
        // focused — these list handlers register earlier and would otherwise
        // ALSO move the list cursor on the same arrow press (CHT-1289 review).
        if (yieldsToSidebar(e)) return;
        if (actions.isModalOpen()) return;
        if (actions.isCommandPaletteOpen()) return;

        const items = document.querySelectorAll(selector);
        if (items.length === 0) return;

        const selectedIndex = actions.getSelectedIndex();
        switch (e.key) {
            case 'j':
            case 'ArrowDown':
                e.preventDefault();
                updateKeyboardSelection(selectedIndex + 1, actions.setSelectedIndex, selector);
                break;
            case 'k':
            case 'ArrowUp':
                e.preventDefault();
                updateKeyboardSelection(selectedIndex - 1, actions.setSelectedIndex, selector);
                break;
            case 'Enter':
                if (selectedIndex >= 0 && items[selectedIndex]) {
                    e.preventDefault();
                    const issueId = items[selectedIndex].dataset.id;
                    if (issueId) actions.viewIssue(issueId);
                }
                break;
            case 'Escape':
                if (selectedIndex >= 0) {
                    e.preventDefault();
                    items.forEach(item => item.classList.remove('keyboard-selected'));
                    actions.setSelectedIndex(-1);
                }
                break;
        }
    };
}

/**
 * Creates a handler for ArrowUp/ArrowDown/Home/End roving focus through the
 * sidebar nav items (CHT-1289). Unlike the list handlers above — which drive a
 * `.keyboard-selected` cursor over non-focusable rows — the sidebar entries are
 * real `<a href>` links, so this moves NATIVE focus between them (correct
 * semantics + Enter activates the link natively via the SPA click handler, no
 * interception needed here).
 *
 * Self-scoping: it only acts when a `.nav-item` is already focused (entered via
 * Tab or click), so it never competes for arrows anywhere else — no view guard,
 * modal guard, or input guard is needed. The `g`-prefix jumps (createKeyboardHandler)
 * remain the fast path; this is the discoverable, keyboard-accessible complement.
 *
 * Movement clamps at the ends (consistent with the list handlers' clamp), rather
 * than wrapping.
 */
export function createSidebarNavigationHandler() {
    const selector = '.sidebar-nav .nav-item';
    return function handleSidebarNavigation(e) {
        // Cmd+ArrowDown, Shift+Arrow and the like stay the browser's (CHT-1966).
        if (!isListKey(e)) return;
        const active = document.activeElement;
        if (!active || !active.classList.contains('nav-item')) return;

        const items = Array.from(document.querySelectorAll(selector));
        const idx = items.indexOf(active);
        if (idx === -1) return;

        let target;
        switch (e.key) {
            case 'ArrowDown':
                target = items[Math.min(items.length - 1, idx + 1)];
                break;
            case 'ArrowUp':
                target = items[Math.max(0, idx - 1)];
                break;
            case 'Home':
                target = items[0];
                break;
            case 'End':
                target = items[items.length - 1];
                break;
            default:
                return;
        }

        if (target) {
            e.preventDefault();
            target.focus();
        }
    };
}

/**
 * Factory for a "simple" list-nav handler (CHT-1291): a linear keyboard cursor
 * over rows/cards with j/k or arrows, Enter to open, Escape to deselect — the
 * exact grammar the issues/documents/board/inbox handlers already share, minus
 * their per-view extras (field-edit keys, inline-dropdown yielding). Used to
 * wire the sprints and epics views, which had no keyboard nav at all.
 *
 * The issues/documents handlers stay bespoke (they carry `e`/`s`/`p`/`a` and
 * the inline-dropdown guard); Board and Inbox predate this factory and could
 * migrate onto it later. Same guard order and `.keyboard-selected` /
 * `updateKeyboardSelection` primitive as every other handler.
 *
 * @param {Object} config
 * @param {string} config.view - view name this handler is active in
 * @param {string} config.selector - CSS selector for the navigable rows
 * @param {Function} config.open - called with the selected element on Enter
 * @param {Function} config.getCurrentView
 * @param {Function} config.getSelectedIndex
 * @param {Function} config.setSelectedIndex
 * @param {Function} config.isModalOpen
 * @param {Function} config.isCommandPaletteOpen
 * @param {Function} [config.isDetailViewActive]
 * @returns {Function} The keydown event handler
 */
export function createSimpleListNavigationHandler(config) {
    const { view, selector, open } = config;
    return function handleSimpleListNavigation(e) {
        if (config.getCurrentView() !== view) return;
        // Cmd/Ctrl/Alt+key, Shift+Enter and the like are the browser's (CHT-1966).
        if (!isListKey(e)) return;
        if (config.isDetailViewActive?.()) return;
        if (isTextEntry(e.target)) return;
        if (yieldsToSidebar(e)) return;
        if (config.isModalOpen()) return;
        if (config.isCommandPaletteOpen()) return;
        // A row's status/priority dropdown owns the keys while it is open
        // (CHT-1963 review, as the Issues list does since CHT-1290).
        if (config.isInlineDropdownOpen?.()) return;

        const items = document.querySelectorAll(selector);
        if (items.length === 0) return;

        const selectedIndex = config.getSelectedIndex();
        switch (e.key) {
            case 'j':
            case 'ArrowDown':
                e.preventDefault();
                updateKeyboardSelection(selectedIndex + 1, config.setSelectedIndex, selector);
                break;
            case 'k':
            case 'ArrowUp':
                e.preventDefault();
                updateKeyboardSelection(selectedIndex - 1, config.setSelectedIndex, selector);
                break;
            case 'Enter':
                // Enter on a focused control (a row's trigger, a link, a
                // button) is that control's own; only otherwise does it open.
                if (e.target.closest?.('button, a[href], [role="button"]')) break;
                if (selectedIndex >= 0 && items[selectedIndex]) {
                    e.preventDefault();
                    open(items[selectedIndex]);
                }
                break;
            case 'Escape':
                if (selectedIndex >= 0) {
                    e.preventDefault();
                    items.forEach(item => item.classList.remove('keyboard-selected'));
                    config.setSelectedIndex(-1);
                }
                break;
        }
    };
}
