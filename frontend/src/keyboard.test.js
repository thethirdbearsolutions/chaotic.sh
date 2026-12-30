import { describe, it, expect, beforeEach, afterEach, vi } from 'vitest';
import {
    createKeyboardHandler,
    createModifierKeyHandler,
    createListNavigationHandler,
    createDocListNavigationHandler,
    createBoardNavigationHandler,
    createInboxNavigationHandler,
    createSidebarNavigationHandler,
    createSimpleListNavigationHandler,
    updateKeyboardSelection,
    yieldsToSidebar,
    isBareKey,
    isListKey,
    focusMainContent,
} from './keyboard.js';

function makeEvent(key, overrides = {}) {
    return {
        key,
        metaKey: false,
        ctrlKey: false,
        altKey: false,
        target: { tagName: 'DIV' },
        preventDefault: vi.fn(),
        stopImmediatePropagation: vi.fn(),
        ...overrides,
    };
}

describe('Keyboard Handler', () => {
    let actions;
    let handler;

    beforeEach(() => {
        actions = {
            closeModal: vi.fn(),
            closeSidebar: vi.fn(),
            navigateTo: vi.fn(),
            showCreateIssueModal: vi.fn(),
            showKeyboardShortcutsHelp: vi.fn(),
            isModalOpen: vi.fn().mockReturnValue(false),
            focusSearch: vi.fn(),
            closeDropdowns: vi.fn(),
            isDetailViewActive: vi.fn().mockReturnValue(false),
        };
        handler = createKeyboardHandler(actions);
    });

    afterEach(() => {
        vi.useRealTimers();
    });

    describe('modifier key bypass', () => {
        it('ignores events with metaKey', () => {
            handler(makeEvent('c', { metaKey: true }));
            expect(actions.showCreateIssueModal).not.toHaveBeenCalled();
        });

        it('ignores events with ctrlKey', () => {
            handler(makeEvent('c', { ctrlKey: true }));
            expect(actions.showCreateIssueModal).not.toHaveBeenCalled();
        });

        it('ignores events with altKey', () => {
            handler(makeEvent('c', { altKey: true }));
            expect(actions.showCreateIssueModal).not.toHaveBeenCalled();
        });
    });

    describe('input field bypass', () => {
        it('ignores shortcuts when focused on INPUT', () => {
            handler(makeEvent('c', { target: { tagName: 'INPUT' } }));
            expect(actions.showCreateIssueModal).not.toHaveBeenCalled();
        });

        it('ignores shortcuts when focused on TEXTAREA', () => {
            handler(makeEvent('c', { target: { tagName: 'TEXTAREA' } }));
            expect(actions.showCreateIssueModal).not.toHaveBeenCalled();
        });

        it('ignores shortcuts when focused on SELECT', () => {
            handler(makeEvent('c', { target: { tagName: 'SELECT' } }));
            expect(actions.showCreateIssueModal).not.toHaveBeenCalled();
        });

        it('allows Escape to blur input fields', () => {
            const blur = vi.fn();
            handler(makeEvent('Escape', { target: { tagName: 'INPUT', blur } }));
            expect(blur).toHaveBeenCalled();
        });

        it('ignores shortcuts in a content-editable element, such as the rich comment editor (CHT-2028)', () => {
            handler(makeEvent('c', { target: { tagName: 'DIV', isContentEditable: true } }));
            expect(actions.showCreateIssueModal).not.toHaveBeenCalled();
        });

        it('lets a handled Escape alone: the field already used it (CHT-2028)', () => {
            const blur = vi.fn();
            handler(makeEvent('Escape', { defaultPrevented: true, target: { tagName: 'DIV', isContentEditable: true, blur } }));
            expect(blur).not.toHaveBeenCalled();
            handler(makeEvent('Escape', { target: { tagName: 'DIV', isContentEditable: true, blur } }));
            expect(blur).toHaveBeenCalled();
        });

        it('does not blur on non-Escape keys in input fields', () => {
            const blur = vi.fn();
            handler(makeEvent('a', { target: { tagName: 'INPUT', blur } }));
            expect(blur).not.toHaveBeenCalled();
        });
    });

    describe('Escape key', () => {
        it('closes modal when modal is open', () => {
            actions.isModalOpen.mockReturnValue(true);
            const event = makeEvent('Escape');
            handler(event);
            expect(actions.closeModal).toHaveBeenCalled();
            expect(actions.closeDropdowns).not.toHaveBeenCalled();
            expect(event.preventDefault).toHaveBeenCalled();
        });

        it('closes dropdowns when modal is not open', () => {
            actions.isModalOpen.mockReturnValue(false);
            const event = makeEvent('Escape');
            handler(event);
            expect(actions.closeDropdowns).toHaveBeenCalled();
            expect(actions.closeModal).not.toHaveBeenCalled();
            expect(event.preventDefault).toHaveBeenCalled();
        });

        it('closes sidebar when sidebar is open and no modal (CHT-869)', () => {
            actions.isModalOpen.mockReturnValue(false);
            document.body.classList.add('sidebar-open');
            const event = makeEvent('Escape');
            handler(event);
            expect(actions.closeSidebar).toHaveBeenCalled();
            expect(actions.closeDropdowns).not.toHaveBeenCalled();
            expect(actions.closeModal).not.toHaveBeenCalled();
            document.body.classList.remove('sidebar-open');
        });

        describe('on issue detail (CHT-1873)', () => {
            beforeEach(() => {
                actions.isDetailViewActive.mockReturnValue(true);
                actions.isMenuOpen = vi.fn().mockReturnValue(false);
                actions.leaveDetailView = vi.fn();
                handler = createKeyboardHandler(actions);
            });

            it('goes back to the list when no menu is open', () => {
                const event = makeEvent('Escape', { target: { tagName: 'BUTTON' } });
                handler(event);
                expect(actions.leaveDetailView).toHaveBeenCalledTimes(1);
                expect(actions.closeDropdowns).not.toHaveBeenCalled();
                expect(event.preventDefault).toHaveBeenCalled();
            });

            it('closes an open menu instead of leaving', () => {
                actions.isMenuOpen.mockReturnValue(true);
                handler(makeEvent('Escape'));
                expect(actions.closeDropdowns).toHaveBeenCalled();
                expect(actions.leaveDetailView).not.toHaveBeenCalled();
            });

            it('closes an inline field dropdown instead of leaving', () => {
                actions.isInlineDropdownOpen = vi.fn().mockReturnValue(true);
                actions.closeInlineDropdowns = vi.fn();
                handler = createKeyboardHandler(actions);
                handler(makeEvent('Escape'));
                expect(actions.closeInlineDropdowns).toHaveBeenCalled();
                expect(actions.leaveDetailView).not.toHaveBeenCalled();
            });

            it('only blurs a focused field', () => {
                const blur = vi.fn();
                handler(makeEvent('Escape', { target: { tagName: 'TEXTAREA', blur } }));
                expect(blur).toHaveBeenCalled();
                expect(actions.leaveDetailView).not.toHaveBeenCalled();
            });

            it('closes a modal opened over the detail view', () => {
                actions.isModalOpen.mockReturnValue(true);
                handler(makeEvent('Escape'));
                expect(actions.closeModal).toHaveBeenCalled();
                expect(actions.leaveDetailView).not.toHaveBeenCalled();
            });

            it('does not leave other views', () => {
                actions.isDetailViewActive.mockReturnValue(false);
                handler(makeEvent('Escape'));
                expect(actions.leaveDetailView).not.toHaveBeenCalled();
                expect(actions.closeDropdowns).toHaveBeenCalled();
            });
        });

        it('prefers modal over sidebar when both are open (CHT-869)', () => {
            actions.isModalOpen.mockReturnValue(true);
            document.body.classList.add('sidebar-open');
            const event = makeEvent('Escape');
            handler(event);
            expect(actions.closeModal).toHaveBeenCalled();
            expect(actions.closeSidebar).not.toHaveBeenCalled();
            document.body.classList.remove('sidebar-open');
        });
    });

    describe('Escape layering in modals (CHT-1231)', () => {
        beforeEach(() => {
            actions.isInlineDropdownOpen = vi.fn().mockReturnValue(false);
            actions.closeInlineDropdowns = vi.fn();
            actions.isModalDirty = vi.fn().mockReturnValue(false);
            handler = createKeyboardHandler(actions);
        });

        it('closes only the open inline dropdown, not the modal under it', () => {
            actions.isModalOpen.mockReturnValue(true);
            actions.isInlineDropdownOpen.mockReturnValue(true);
            const event = makeEvent('Escape', { target: { tagName: 'BUTTON' } });
            handler(event);
            expect(actions.closeInlineDropdowns).toHaveBeenCalled();
            expect(actions.closeModal).not.toHaveBeenCalled();
            expect(event.preventDefault).toHaveBeenCalled();
        });

        it('closes the dropdown, not the modal, from an input inside the dropdown', () => {
            actions.isModalOpen.mockReturnValue(true);
            actions.isInlineDropdownOpen.mockReturnValue(true);
            const blur = vi.fn();
            handler(makeEvent('Escape', { target: { tagName: 'INPUT', blur } }));
            expect(actions.closeInlineDropdowns).toHaveBeenCalled();
            expect(actions.closeModal).not.toHaveBeenCalled();
            expect(blur).not.toHaveBeenCalled();
        });

        it('closes the modal once its dropdown is gone', () => {
            actions.isModalOpen.mockReturnValue(true);
            handler(makeEvent('Escape', { target: { tagName: 'BUTTON' } }));
            expect(actions.closeModal).toHaveBeenCalled();
            expect(actions.closeInlineDropdowns).not.toHaveBeenCalled();
        });

        it('closes a clean modal from its auto-focused input in one press', () => {
            actions.isModalOpen.mockReturnValue(true);
            const blur = vi.fn();
            const event = makeEvent('Escape', { target: { tagName: 'INPUT', blur } });
            handler(event);
            expect(actions.closeModal).toHaveBeenCalled();
            expect(blur).not.toHaveBeenCalled();
            expect(event.preventDefault).toHaveBeenCalled();
        });

        it('only blurs a field in a dirty modal, keeping the draft', () => {
            actions.isModalOpen.mockReturnValue(true);
            actions.isModalDirty.mockReturnValue(true);
            const blur = vi.fn();
            handler(makeEvent('Escape', { target: { tagName: 'TEXTAREA', blur } }));
            expect(blur).toHaveBeenCalled();
            expect(actions.closeModal).not.toHaveBeenCalled();
        });

        it.each(['BUTTON', 'BODY'])('never closes a dirty modal from a %s; refocuses its field', (tagName) => {
            actions.isModalOpen.mockReturnValue(true);
            actions.isModalDirty.mockReturnValue(true);
            actions.focusModalField = vi.fn();
            handler = createKeyboardHandler(actions);
            const event = makeEvent('Escape', { target: { tagName } });
            handler(event);
            expect(actions.closeModal).not.toHaveBeenCalled();
            expect(actions.focusModalField).toHaveBeenCalled();
            expect(event.preventDefault).toHaveBeenCalled();
        });

        it('closes a dirty modal from the BODY when the user agrees to close (CHT-1488)', () => {
            actions.isModalOpen.mockReturnValue(true);
            actions.isModalDirty.mockReturnValue(true);
            actions.focusModalField = vi.fn();
            actions.confirmDiscardModal = vi.fn().mockReturnValue(true);
            handler = createKeyboardHandler(actions);
            handler(makeEvent('Escape', { target: { tagName: 'BODY' } }));
            expect(actions.confirmDiscardModal).toHaveBeenCalledTimes(1);
            expect(actions.closeModal).toHaveBeenCalled();
            expect(actions.focusModalField).not.toHaveBeenCalled();
        });

        it('keeps a dirty modal and refocuses its field when the user declines (CHT-1488)', () => {
            actions.isModalOpen.mockReturnValue(true);
            actions.isModalDirty.mockReturnValue(true);
            actions.focusModalField = vi.fn();
            actions.confirmDiscardModal = vi.fn().mockReturnValue(false);
            handler = createKeyboardHandler(actions);
            handler(makeEvent('Escape', { target: { tagName: 'BUTTON' } }));
            expect(actions.closeModal).not.toHaveBeenCalled();
            expect(actions.focusModalField).toHaveBeenCalled();
        });

        it('asks once per press: a held Escape does not re-prompt (PR #595 review)', () => {
            actions.isModalOpen.mockReturnValue(true);
            actions.isModalDirty.mockReturnValue(true);
            actions.focusModalField = vi.fn();
            actions.confirmDiscardModal = vi.fn().mockReturnValue(false);
            handler = createKeyboardHandler(actions);
            handler(makeEvent('Escape', { target: { tagName: 'BODY' } }));
            handler(makeEvent('Escape', { target: { tagName: 'BODY' }, repeat: true }));
            expect(actions.confirmDiscardModal).toHaveBeenCalledTimes(1);
            expect(actions.closeModal).not.toHaveBeenCalled();
        });

        it('without a confirm action, a dirty modal only refocuses its field', () => {
            actions.isModalOpen.mockReturnValue(true);
            actions.isModalDirty.mockReturnValue(true);
            actions.focusModalField = vi.fn();
            delete actions.confirmDiscardModal;
            handler = createKeyboardHandler(actions);
            handler(makeEvent('Escape', { target: { tagName: 'BUTTON' } }));
            expect(actions.closeModal).not.toHaveBeenCalled();
            expect(actions.focusModalField).toHaveBeenCalled();
        });

        it('never asks from a field in a dirty modal: the first Escape only blurs (CHT-1488)', () => {
            actions.isModalOpen.mockReturnValue(true);
            actions.isModalDirty.mockReturnValue(true);
            actions.confirmDiscardModal = vi.fn().mockReturnValue(true);
            handler = createKeyboardHandler(actions);
            const blur = vi.fn();
            handler(makeEvent('Escape', { target: { tagName: 'INPUT', blur } }));
            expect(blur).toHaveBeenCalled();
            expect(actions.confirmDiscardModal).not.toHaveBeenCalled();
            expect(actions.closeModal).not.toHaveBeenCalled();
        });

        it('closes a clean modal from a BUTTON', () => {
            actions.isModalOpen.mockReturnValue(true);
            handler(makeEvent('Escape', { target: { tagName: 'BUTTON' } }));
            expect(actions.closeModal).toHaveBeenCalled();
        });

        it('ignores Escape during IME composition', () => {
            actions.isModalOpen.mockReturnValue(true);
            actions.isInlineDropdownOpen.mockReturnValue(true);
            const blur = vi.fn();
            handler(makeEvent('Escape', { isComposing: true, target: { tagName: 'INPUT', blur } }));
            handler(makeEvent('Escape', { isComposing: true, target: { tagName: 'BUTTON' } }));
            expect(actions.closeInlineDropdowns).not.toHaveBeenCalled();
            expect(actions.closeModal).not.toHaveBeenCalled();
            expect(blur).not.toHaveBeenCalled();
        });

        it('still only blurs an input when no modal is open', () => {
            const blur = vi.fn();
            handler(makeEvent('Escape', { target: { tagName: 'INPUT', blur } }));
            expect(blur).toHaveBeenCalled();
            expect(actions.closeModal).not.toHaveBeenCalled();
        });
    });

    describe('modal suppression', () => {
        it('suppresses non-Escape shortcuts when modal is open', () => {
            actions.isModalOpen.mockReturnValue(true);
            handler(makeEvent('c'));
            expect(actions.showCreateIssueModal).not.toHaveBeenCalled();
        });

        it('suppresses navigation shortcuts when modal is open', () => {
            actions.isModalOpen.mockReturnValue(true);
            handler(makeEvent('m'));
            expect(actions.navigateTo).not.toHaveBeenCalled();
        });
    });

    describe('direct shortcuts', () => {
        it('c opens create issue modal', () => {
            const event = makeEvent('c');
            handler(event);
            expect(actions.showCreateIssueModal).toHaveBeenCalled();
            expect(event.preventDefault).toHaveBeenCalled();
        });

        it('m navigates to my-issues', () => {
            const event = makeEvent('m');
            handler(event);
            expect(actions.navigateTo).toHaveBeenCalledWith('my-issues');
            expect(event.preventDefault).toHaveBeenCalled();
        });

        it('i navigates to issues', () => {
            const event = makeEvent('i');
            handler(event);
            expect(actions.navigateTo).toHaveBeenCalledWith('issues');
        });

        it('b navigates to board', () => {
            const event = makeEvent('b');
            handler(event);
            expect(actions.navigateTo).toHaveBeenCalledWith('board');
        });

        it('p opens the project switcher when there is one (CHT-2058)', () => {
            actions.openProjectSwitcher = vi.fn(() => true);
            const event = makeEvent('p');
            handler(event);
            expect(actions.openProjectSwitcher).toHaveBeenCalled();
            expect(actions.navigateTo).not.toHaveBeenCalled();
            delete actions.openProjectSwitcher;
        });

        it('p navigates to projects when the switcher cannot open', () => {
            actions.openProjectSwitcher = vi.fn(() => false);
            const event = makeEvent('p');
            handler(event);
            expect(actions.navigateTo).toHaveBeenCalledWith('projects');
            delete actions.openProjectSwitcher;
        });

        it('p navigates to projects without a switcher', () => {
            const event = makeEvent('p');
            handler(event);
            expect(actions.navigateTo).toHaveBeenCalledWith('projects');
        });

        it('? shows keyboard shortcuts help', () => {
            const event = makeEvent('?');
            handler(event);
            expect(actions.showKeyboardShortcutsHelp).toHaveBeenCalled();
            expect(event.preventDefault).toHaveBeenCalled();
        });

        it('/ focuses search', () => {
            const event = makeEvent('/');
            handler(event);
            expect(actions.focusSearch).toHaveBeenCalled();
            expect(event.preventDefault).toHaveBeenCalled();
        });
    });

    // CHT-1215: layering — detail view's own hotkey listener is registered
    // dynamically per-view, always AFTER this global handler, so it can never
    // preempt bare 'p'/'c' here on its own. The global handler must no-op
    // instead so the (later-firing) detail listener sees an un-preempted key.
    describe('detail view layering for p/c (CHT-1215)', () => {
        it('does not navigate to projects on bare p when detail view is active', () => {
            actions.isDetailViewActive.mockReturnValue(true);
            const event = makeEvent('p');
            handler(event);
            expect(actions.navigateTo).not.toHaveBeenCalled();
            expect(event.preventDefault).not.toHaveBeenCalled();
        });

        it('does not open create issue modal on bare c when detail view is active', () => {
            actions.isDetailViewActive.mockReturnValue(true);
            const event = makeEvent('c');
            handler(event);
            expect(actions.showCreateIssueModal).not.toHaveBeenCalled();
            expect(event.preventDefault).not.toHaveBeenCalled();
        });

        it('still navigates to projects on bare p when detail view is not active', () => {
            actions.isDetailViewActive.mockReturnValue(false);
            const event = makeEvent('p');
            handler(event);
            expect(actions.navigateTo).toHaveBeenCalledWith('projects');
        });

        it('still opens create issue modal on bare c when detail view is not active', () => {
            actions.isDetailViewActive.mockReturnValue(false);
            const event = makeEvent('c');
            handler(event);
            expect(actions.showCreateIssueModal).toHaveBeenCalled();
        });

        it('falls back to firing normally when isDetailViewActive is not provided', () => {
            delete actions.isDetailViewActive;
            const event = makeEvent('p');
            handler(event);
            expect(actions.navigateTo).toHaveBeenCalledWith('projects');
        });

        // CHT-1215 review finding 2: the g-prefix switch needs the same
        // policy — its targets that collide with the detail view's own
        // shortcut map must no-op while a detail view is active. The
        // double-fire trigger is startViewTransition-dependent (Chrome
        // defers the DOM swap past the synchronous listener dispatch, so the
        // detail listener still sees its view as visible), which jsdom can't
        // reproduce — these tests pin the guard itself at the unit level
        // instead. 'd' joined the colliding set with CHT-1214's
        // edit-description hotkey (PR #209 review finding 2).
        describe('g-prefix collisions', () => {
            it.each(['p', 's', 't', 'e', 'a', 'd'])('g then %s does not navigate when detail view is active', (key) => {
                actions.isDetailViewActive.mockReturnValue(true);
                handler(makeEvent('g'));
                handler(makeEvent(key));
                expect(actions.navigateTo).not.toHaveBeenCalled();
            });

            it.each([
                ['i', 'issues'],
                ['r', 'rituals'],
                [',', 'settings'],
            ])('g then %s (non-colliding) still navigates to %s when detail view is active', (key, view) => {
                actions.isDetailViewActive.mockReturnValue(true);
                handler(makeEvent('g'));
                handler(makeEvent(key));
                expect(actions.navigateTo).toHaveBeenCalledWith(view);
            });

            it.each([
                ['p', 'projects'],
                ['s', 'sprints'],
                ['t', 'people'],
                ['e', 'epics'],
                ['w', 'inbox'],
                ['d', 'documents'],
            ])('g then %s navigates to %s when detail view is not active', (key, view) => {
                actions.isDetailViewActive.mockReturnValue(false);
                handler(makeEvent('g'));
                handler(makeEvent(key));
                expect(actions.navigateTo).toHaveBeenCalledWith(view);
            });

            it('the swallowed colliding key still consumes the g prefix', () => {
                actions.isDetailViewActive.mockReturnValue(true);
                handler(makeEvent('g'));
                handler(makeEvent('p')); // swallowed, but resets waitingForNavKey
                actions.isDetailViewActive.mockReturnValue(false);
                handler(makeEvent('s')); // bare 's' has no global shortcut
                expect(actions.navigateTo).not.toHaveBeenCalled();
            });
        });
    });

    describe('g + key navigation combos', () => {
        it('g then i navigates to issues', () => {
            handler(makeEvent('g'));
            handler(makeEvent('i'));
            expect(actions.navigateTo).toHaveBeenCalledWith('issues');
        });

        it('g then p navigates to projects', () => {
            handler(makeEvent('g'));
            handler(makeEvent('p'));
            expect(actions.navigateTo).toHaveBeenCalledWith('projects');
        });

        it('g then s navigates to sprints', () => {
            handler(makeEvent('g'));
            handler(makeEvent('s'));
            expect(actions.navigateTo).toHaveBeenCalledWith('sprints');
        });

        it('g then d navigates to documents', () => {
            handler(makeEvent('g'));
            handler(makeEvent('d'));
            expect(actions.navigateTo).toHaveBeenCalledWith('documents');
        });

        it('g then t navigates to people', () => {
            handler(makeEvent('g'));
            handler(makeEvent('t'));
            expect(actions.navigateTo).toHaveBeenCalledWith('people');
        });

        // CHT-1215: help overlay/command palette advertised these but the switch
        // never implemented them
        it('g then e navigates to epics', () => {
            handler(makeEvent('g'));
            handler(makeEvent('e'));
            expect(actions.navigateTo).toHaveBeenCalledWith('epics');
        });

        it('g then r navigates to rituals', () => {
            handler(makeEvent('g'));
            handler(makeEvent('r'));
            expect(actions.navigateTo).toHaveBeenCalledWith('rituals');
        });

        it('g then a goes nowhere: Approvals is an Inbox filter now (CHT-2032)', () => {
            handler(makeEvent('g'));
            handler(makeEvent('a'));
            expect(actions.navigateTo).not.toHaveBeenCalled();
        });

        it('g then w navigates to inbox', () => {
            handler(makeEvent('g'));
            handler(makeEvent('w'));
            expect(actions.navigateTo).toHaveBeenCalledWith('inbox');
        });

        it('g then , navigates to settings', () => {
            handler(makeEvent('g'));
            handler(makeEvent(','));
            expect(actions.navigateTo).toHaveBeenCalledWith('settings');
        });

        it('g then unrecognized key does nothing', () => {
            handler(makeEvent('g'));
            handler(makeEvent('z'));
            expect(actions.navigateTo).not.toHaveBeenCalled();
        });

        it('g swallows direct shortcuts like c', () => {
            handler(makeEvent('g'));
            handler(makeEvent('c'));
            expect(actions.showCreateIssueModal).not.toHaveBeenCalled();
            expect(actions.navigateTo).not.toHaveBeenCalled();
        });

        it('g does not arm nav prefix when modal is open', () => {
            actions.isModalOpen.mockReturnValue(true);
            handler(makeEvent('g'));
            actions.isModalOpen.mockReturnValue(false);
            // Use 's' which only works as g+s combo, not as direct shortcut
            handler(makeEvent('s'));
            expect(actions.navigateTo).not.toHaveBeenCalled();
        });

        it('g prefix expires after timeout', () => {
            vi.useFakeTimers();
            handler(makeEvent('g'));
            vi.advanceTimersByTime(1100);
            // Use 's' which has a g+s combo (sprints) but no direct shortcut
            handler(makeEvent('s'));
            // If g+s were still active, navigateTo('sprints') would fire.
            // Since timeout expired, bare 's' has no shortcut, so nothing fires.
            expect(actions.navigateTo).not.toHaveBeenCalled();
        });

        it('g prefix resets after use', () => {
            handler(makeEvent('g'));
            handler(makeEvent('i'));
            actions.navigateTo.mockClear();

            // Second 'i' without 'g' should trigger direct shortcut
            handler(makeEvent('i'));
            expect(actions.navigateTo).toHaveBeenCalledWith('issues');
        });
    });

    describe('no action for unrecognized keys', () => {
        it('does not call any action for unrecognized key', () => {
            handler(makeEvent('x'));
            expect(actions.navigateTo).not.toHaveBeenCalled();
            expect(actions.showCreateIssueModal).not.toHaveBeenCalled();
            expect(actions.showKeyboardShortcutsHelp).not.toHaveBeenCalled();
            expect(actions.focusSearch).not.toHaveBeenCalled();
            expect(actions.closeModal).not.toHaveBeenCalled();
            expect(actions.closeDropdowns).not.toHaveBeenCalled();
        });
    });
});

// ============================================================================
// Modifier Key Handler (Cmd+Enter, Cmd+K) - CHT-710
// ============================================================================

describe('Modifier Key Handler (Cmd+Enter, Cmd+K)', () => {
    let actions;
    let handler;

    beforeEach(() => {
        actions = {
            isModalOpen: vi.fn().mockReturnValue(false),
            getModalForm: vi.fn().mockReturnValue(null),
            getModalPrimaryBtn: vi.fn().mockReturnValue(null),
            isCommandPaletteOpen: vi.fn().mockReturnValue(false),
            openCommandPalette: vi.fn(),
            closeCommandPalette: vi.fn(),
        };
        handler = createModifierKeyHandler(actions);
    });

    describe('ignores non-modifier events', () => {
        it('does nothing without metaKey or ctrlKey', () => {
            handler(makeEvent('Enter'));
            handler(makeEvent('k'));
            expect(actions.openCommandPalette).not.toHaveBeenCalled();
        });
    });

    describe('Cmd+Enter', () => {
        it('submits modal form when modal is open and has a form', () => {
            actions.isModalOpen.mockReturnValue(true);
            const form = document.createElement('form');
            const submitSpy = vi.fn();
            form.addEventListener('submit', submitSpy);
            actions.getModalForm.mockReturnValue(form);

            const event = makeEvent('Enter', { metaKey: true });
            handler(event);

            expect(event.preventDefault).toHaveBeenCalled();
            expect(submitSpy).toHaveBeenCalled();
        });

        it('clicks primary button when modal has no form', () => {
            actions.isModalOpen.mockReturnValue(true);
            actions.getModalForm.mockReturnValue(null);
            const btn = document.createElement('button');
            btn.click = vi.fn();
            actions.getModalPrimaryBtn.mockReturnValue(btn);

            const event = makeEvent('Enter', { metaKey: true });
            handler(event);

            expect(event.preventDefault).toHaveBeenCalled();
            expect(btn.click).toHaveBeenCalled();
        });

        it('does not click disabled primary button', () => {
            actions.isModalOpen.mockReturnValue(true);
            actions.getModalForm.mockReturnValue(null);
            const btn = document.createElement('button');
            btn.disabled = true;
            btn.click = vi.fn();
            actions.getModalPrimaryBtn.mockReturnValue(btn);

            const event = makeEvent('Enter', { metaKey: true });
            handler(event);

            expect(btn.click).not.toHaveBeenCalled();
        });

        it('submits closest form from active element when no modal', () => {
            const form = document.createElement('form');
            const input = document.createElement('input');
            form.appendChild(input);
            document.body.appendChild(form);
            input.focus();

            const submitSpy = vi.fn();
            form.addEventListener('submit', submitSpy);

            const event = makeEvent('Enter', { ctrlKey: true });
            handler(event);

            expect(event.preventDefault).toHaveBeenCalled();
            expect(submitSpy).toHaveBeenCalled();

            document.body.removeChild(form);
        });

        it('does nothing when no modal and no form in focus', () => {
            const event = makeEvent('Enter', { metaKey: true });
            handler(event);
            expect(event.preventDefault).not.toHaveBeenCalled();
        });

        it('works with ctrlKey (Windows/Linux)', () => {
            actions.isModalOpen.mockReturnValue(true);
            const form = document.createElement('form');
            const submitSpy = vi.fn();
            form.addEventListener('submit', submitSpy);
            actions.getModalForm.mockReturnValue(form);

            const event = makeEvent('Enter', { ctrlKey: true });
            handler(event);

            expect(submitSpy).toHaveBeenCalled();
        });
    });

    describe('Cmd+K', () => {
        it('opens command palette when closed', () => {
            actions.isCommandPaletteOpen.mockReturnValue(false);
            const event = makeEvent('k', { metaKey: true });
            handler(event);

            expect(event.preventDefault).toHaveBeenCalled();
            expect(actions.openCommandPalette).toHaveBeenCalled();
            expect(actions.closeCommandPalette).not.toHaveBeenCalled();
        });

        it('closes command palette when open', () => {
            actions.isCommandPaletteOpen.mockReturnValue(true);
            const event = makeEvent('k', { metaKey: true });
            handler(event);

            expect(actions.closeCommandPalette).toHaveBeenCalled();
            expect(actions.openCommandPalette).not.toHaveBeenCalled();
        });

        it('works with ctrlKey', () => {
            const event = makeEvent('k', { ctrlKey: true });
            handler(event);
            expect(actions.openCommandPalette).toHaveBeenCalled();
        });

        it('ignores k without modifier', () => {
            const event = makeEvent('k');
            handler(event);
            expect(actions.openCommandPalette).not.toHaveBeenCalled();
        });

        // CHT-1215: layering — Cmd+K used to stack the palette on top of an
        // open modal, and Escape's modal-first priority would then close the
        // modal underneath instead of the (topmost) palette. Guard at the
        // source: don't open over a modal at all.
        it('does not open the command palette when a modal is open', () => {
            actions.isModalOpen.mockReturnValue(true);
            actions.isCommandPaletteOpen.mockReturnValue(false);
            const event = makeEvent('k', { metaKey: true });
            handler(event);

            expect(event.preventDefault).toHaveBeenCalled();
            expect(actions.openCommandPalette).not.toHaveBeenCalled();
        });

        it('still allows closing an already-open command palette when a modal is open', () => {
            actions.isModalOpen.mockReturnValue(true);
            actions.isCommandPaletteOpen.mockReturnValue(true);
            const event = makeEvent('k', { metaKey: true });
            handler(event);

            expect(actions.closeCommandPalette).toHaveBeenCalled();
        });
    });

    describe('other modifier combos', () => {
        it('ignores Cmd+other keys', () => {
            handler(makeEvent('a', { metaKey: true }));
            expect(actions.openCommandPalette).not.toHaveBeenCalled();
        });
    });
});

// ============================================================================
// updateKeyboardSelection - CHT-710
// ============================================================================

describe('updateKeyboardSelection', () => {
    let setIndex;

    beforeEach(() => {
        setIndex = vi.fn();
        // jsdom doesn't implement scrollIntoView
        Element.prototype.scrollIntoView = vi.fn();
        document.body.innerHTML = `
            <div id="issues-list">
                <div class="issue-row" data-issue-id="issue-1">Issue 1</div>
                <div class="issue-row" data-issue-id="issue-2">Issue 2</div>
                <div class="issue-row" data-issue-id="issue-3">Issue 3</div>
            </div>
        `;
    });

    it('selects the given index', () => {
        updateKeyboardSelection(1, setIndex);
        expect(setIndex).toHaveBeenCalledWith(1);
        const items = document.querySelectorAll('.issue-row');
        expect(items[1].classList.contains('keyboard-selected')).toBe(true);
        expect(items[0].classList.contains('keyboard-selected')).toBe(false);
    });

    it('clamps to 0 for negative index', () => {
        updateKeyboardSelection(-5, setIndex);
        expect(setIndex).toHaveBeenCalledWith(0);
        expect(document.querySelectorAll('.issue-row')[0].classList.contains('keyboard-selected')).toBe(true);
    });

    it('clamps to last index for overflow', () => {
        updateKeyboardSelection(100, setIndex);
        expect(setIndex).toHaveBeenCalledWith(2);
        expect(document.querySelectorAll('.issue-row')[2].classList.contains('keyboard-selected')).toBe(true);
    });

    it('removes previous selection', () => {
        document.querySelectorAll('.issue-row')[0].classList.add('keyboard-selected');
        updateKeyboardSelection(2, setIndex);
        expect(document.querySelectorAll('.issue-row')[0].classList.contains('keyboard-selected')).toBe(false);
        expect(document.querySelectorAll('.issue-row')[2].classList.contains('keyboard-selected')).toBe(true);
    });

    it('does nothing when no list items exist', () => {
        document.body.innerHTML = '<div id="issues-list"></div>';
        updateKeyboardSelection(0, setIndex);
        expect(setIndex).not.toHaveBeenCalled();
    });

    it('scrolls selected item into view', () => {
        const scrollSpy = vi.fn();
        document.querySelectorAll('.issue-row')[1].scrollIntoView = scrollSpy;
        updateKeyboardSelection(1, setIndex);
        expect(scrollSpy).toHaveBeenCalledWith({ block: 'nearest', behavior: 'smooth' });
    });

    it('supports custom selector', () => {
        document.body.innerHTML = `
            <div id="custom-list">
                <div class="custom-item">A</div>
                <div class="custom-item">B</div>
            </div>
        `;
        updateKeyboardSelection(1, setIndex, '#custom-list .custom-item');
        expect(setIndex).toHaveBeenCalledWith(1);
        expect(document.querySelectorAll('.custom-item')[1].classList.contains('keyboard-selected')).toBe(true);
    });
});

// ============================================================================
// List Navigation Handler (j/k/Enter/e) - CHT-710
// ============================================================================

describe('List Navigation Handler', () => {
    let actions;
    let handler;

    beforeEach(() => {
        actions = {
            getCurrentView: vi.fn().mockReturnValue('issues'),
            getSelectedIndex: vi.fn().mockReturnValue(0),
            setSelectedIndex: vi.fn(),
            viewIssue: vi.fn(),
            showEditIssueModal: vi.fn(),
            showInlineDropdown: vi.fn(),
            isInlineDropdownOpen: vi.fn().mockReturnValue(false),
            isModalOpen: vi.fn().mockReturnValue(false),
            isCommandPaletteOpen: vi.fn().mockReturnValue(false),
            isDetailViewActive: vi.fn().mockReturnValue(false),
        };
        handler = createListNavigationHandler(actions);
        Element.prototype.scrollIntoView = vi.fn();
        document.body.innerHTML = `
            <div id="issues-list">
                <div class="issue-row" data-issue-id="issue-1">
                    <button class="status-btn"></button>
                    <button class="priority-btn"></button>
                    <button class="assignee-btn"></button>
                    Issue 1
                </div>
                <div class="issue-row" data-issue-id="issue-2">
                    <button class="status-btn"></button>
                    <button class="priority-btn"></button>
                    <button class="assignee-btn"></button>
                    Issue 2
                </div>
                <div class="issue-row" data-issue-id="issue-3">
                    <button class="status-btn"></button>
                    <button class="priority-btn"></button>
                    <button class="assignee-btn"></button>
                    Issue 3
                </div>
            </div>
        `;
    });

    // CHT-1897: rows still queued by the chunked paint are appended first
    it('lets beforeNavigate add rows before it reads the list', () => {
        handler = createListNavigationHandler({
            ...actions,
            getSelectedIndex: vi.fn().mockReturnValue(2),
            beforeNavigate: () => {
                document.getElementById('issues-list').insertAdjacentHTML('beforeend', '<div class="issue-row" data-issue-id="issue-4"></div>');
            },
        });
        handler({ key: 'j', target: document.body, preventDefault: vi.fn() });
        expect(actions.setSelectedIndex).toHaveBeenCalledWith(3);
    });

    // CHT-1932
    describe('collapsed groups', () => {
        beforeEach(() => {
            document.body.innerHTML = `
                <div id="issues-list">
                    <div class="issue-group" data-group="todo"><div class="issue-group-header" role="button" tabindex="0"></div>
                        <div class="issue-group-content"><div class="issue-row" data-issue-id="t1"></div></div></div>
                    <div class="issue-group collapsed" data-group="done"><div class="issue-group-header" role="button" tabindex="0"></div>
                        <div class="issue-group-content"><div class="issue-row" data-issue-id="d1"></div><div class="issue-row" data-issue-id="d2"></div></div></div>
                    <div class="issue-group" data-group="canceled"><div class="issue-group-header" role="button" tabindex="0"></div>
                        <div class="issue-group-content"><div class="issue-row" data-issue-id="c1"></div></div></div>
                </div>`;
        });

        it('j steps over the rows of a collapsed group', () => {
            handler(makeEvent('j'));
            expect(actions.setSelectedIndex).toHaveBeenCalledWith(1);
            expect(document.querySelector('[data-issue-id="c1"]').classList.contains('keyboard-selected')).toBe(true);
        });

        it('j on a focused header still moves the cursor (review I3)', () => {
            const header = document.querySelector('.issue-group-header');
            handler({ key: 'j', target: header, preventDefault: vi.fn() });
            expect(actions.setSelectedIndex).toHaveBeenCalledWith(1);
        });

        it('Enter on a focused group header is left to the header', () => {
            const header = document.querySelector('.issue-group-header');
            handler({ key: 'Enter', target: header, preventDefault: vi.fn() });
            expect(actions.viewIssue).not.toHaveBeenCalled();
        });
    });

    describe('guard conditions', () => {
        it('ignores when not in issues view', () => {
            actions.getCurrentView.mockReturnValue('projects');
            handler(makeEvent('j'));
            expect(actions.setSelectedIndex).not.toHaveBeenCalled();
        });

        it('yields to an open inline dropdown (CHT-1290)', () => {
            actions.isInlineDropdownOpen.mockReturnValue(true);
            handler(makeEvent('ArrowDown'));
            handler(makeEvent('j'));
            expect(actions.setSelectedIndex).not.toHaveBeenCalled();
        });

        it('ignores when focused on INPUT', () => {
            handler(makeEvent('j', { target: { tagName: 'INPUT' } }));
            expect(actions.setSelectedIndex).not.toHaveBeenCalled();
        });

        it('ignores keys while focus is in the sidebar nav (CHT-1289 review finding 1)', () => {
            const target = { tagName: 'A', closest: (sel) => (sel === '.sidebar-nav' ? {} : null) };
            handler(makeEvent('ArrowDown', { target }));
            expect(actions.setSelectedIndex).not.toHaveBeenCalled();
            // j/k are never sidebar keys: they pull focus into the content
            // and drive the list (CHT-1959).
            handler(makeEvent('j', { target }));
            expect(actions.setSelectedIndex).toHaveBeenCalled();
        });

        it('ignores when focused on TEXTAREA', () => {
            handler(makeEvent('j', { target: { tagName: 'TEXTAREA' } }));
            expect(actions.setSelectedIndex).not.toHaveBeenCalled();
        });

        it('ignores when focused on SELECT', () => {
            handler(makeEvent('j', { target: { tagName: 'SELECT' } }));
            expect(actions.setSelectedIndex).not.toHaveBeenCalled();
        });

        it('ignores when modal is open', () => {
            actions.isModalOpen.mockReturnValue(true);
            handler(makeEvent('j'));
            expect(actions.setSelectedIndex).not.toHaveBeenCalled();
        });

        it('ignores when command palette is open', () => {
            actions.isCommandPaletteOpen.mockReturnValue(true);
            handler(makeEvent('j'));
            expect(actions.setSelectedIndex).not.toHaveBeenCalled();
        });

        it('ignores when no list items', () => {
            document.body.innerHTML = '<div id="issues-list"></div>';
            handler(makeEvent('j'));
            expect(actions.setSelectedIndex).not.toHaveBeenCalled();
        });

        // CHT-1215 review finding 1: a detail view hides the list via CSS
        // but leaves currentView === 'issues' and the rows in the DOM — the
        // handler must disengage entirely, or its stopImmediatePropagation
        // (p/s/a) preempts the detail view's own shortcuts.
        it('disengages entirely while a detail view is active', () => {
            actions.isDetailViewActive.mockReturnValue(true);
            actions.getSelectedIndex.mockReturnValue(0);
            const p = makeEvent('p');
            handler(makeEvent('j'));
            handler(makeEvent('Enter'));
            handler(p);
            expect(actions.setSelectedIndex).not.toHaveBeenCalled();
            expect(actions.viewIssue).not.toHaveBeenCalled();
            expect(actions.showInlineDropdown).not.toHaveBeenCalled();
            expect(p.stopImmediatePropagation).not.toHaveBeenCalled();
        });
    });

    describe('j/k navigation', () => {
        it('j moves selection down', () => {
            actions.getSelectedIndex.mockReturnValue(0);
            const event = makeEvent('j');
            handler(event);
            expect(event.preventDefault).toHaveBeenCalled();
            expect(actions.setSelectedIndex).toHaveBeenCalledWith(1);
        });

        it('ArrowDown moves selection down (alias for j) (CHT-1288)', () => {
            actions.getSelectedIndex.mockReturnValue(0);
            const event = makeEvent('ArrowDown');
            handler(event);
            expect(event.preventDefault).toHaveBeenCalled();
            expect(actions.setSelectedIndex).toHaveBeenCalledWith(1);
        });

        it('ArrowUp moves selection up (alias for k) (CHT-1288)', () => {
            actions.getSelectedIndex.mockReturnValue(2);
            const event = makeEvent('ArrowUp');
            handler(event);
            expect(event.preventDefault).toHaveBeenCalled();
            expect(actions.setSelectedIndex).toHaveBeenCalledWith(1);
        });

        it('k moves selection up', () => {
            actions.getSelectedIndex.mockReturnValue(2);
            const event = makeEvent('k');
            handler(event);
            expect(event.preventDefault).toHaveBeenCalled();
            expect(actions.setSelectedIndex).toHaveBeenCalledWith(1);
        });

        it('j clamps at bottom', () => {
            actions.getSelectedIndex.mockReturnValue(2);
            handler(makeEvent('j'));
            expect(actions.setSelectedIndex).toHaveBeenCalledWith(2);
        });

        it('k clamps at top', () => {
            actions.getSelectedIndex.mockReturnValue(0);
            handler(makeEvent('k'));
            expect(actions.setSelectedIndex).toHaveBeenCalledWith(0);
        });
    });

    describe('Enter to view issue', () => {
        it('opens issue when selected', () => {
            actions.getSelectedIndex.mockReturnValue(1);
            const event = makeEvent('Enter');
            handler(event);
            expect(event.preventDefault).toHaveBeenCalled();
            expect(actions.viewIssue).toHaveBeenCalledWith('issue-2');
        });

        it('does nothing when no item selected (index -1)', () => {
            actions.getSelectedIndex.mockReturnValue(-1);
            handler(makeEvent('Enter'));
            expect(actions.viewIssue).not.toHaveBeenCalled();
        });

        it('does nothing when selectedIndex exceeds list length', () => {
            actions.getSelectedIndex.mockReturnValue(99);
            handler(makeEvent('Enter'));
            expect(actions.viewIssue).not.toHaveBeenCalled();
        });

        it('skips temp items', () => {
            document.querySelector('.issue-row').dataset.issueId = 'temp-123';
            actions.getSelectedIndex.mockReturnValue(0);
            handler(makeEvent('Enter'));
            expect(actions.viewIssue).not.toHaveBeenCalled();
        });
    });

    describe('e to edit issue', () => {
        it('opens edit modal when selected', () => {
            actions.getSelectedIndex.mockReturnValue(0);
            const event = makeEvent('e');
            handler(event);
            expect(event.preventDefault).toHaveBeenCalled();
            expect(actions.showEditIssueModal).toHaveBeenCalledWith('issue-1');
        });

        it('does nothing when no item selected', () => {
            actions.getSelectedIndex.mockReturnValue(-1);
            handler(makeEvent('e'));
            expect(actions.showEditIssueModal).not.toHaveBeenCalled();
        });

        it('skips temp items', () => {
            document.querySelector('.issue-row').dataset.issueId = 'temp-456';
            actions.getSelectedIndex.mockReturnValue(0);
            handler(makeEvent('e'));
            expect(actions.showEditIssueModal).not.toHaveBeenCalled();
        });

        it('does nothing when selectedIndex exceeds list length', () => {
            actions.getSelectedIndex.mockReturnValue(99);
            handler(makeEvent('e'));
            expect(actions.showEditIssueModal).not.toHaveBeenCalled();
        });
    });

    describe('Escape to deselect', () => {
        it('clears selection when item is selected', () => {
            actions.getSelectedIndex.mockReturnValue(1);
            // Add keyboard-selected class to simulate selection
            document.querySelectorAll('.issue-row')[1].classList.add('keyboard-selected');
            const event = makeEvent('Escape');
            handler(event);
            expect(event.preventDefault).toHaveBeenCalled();
            expect(actions.setSelectedIndex).toHaveBeenCalledWith(-1);
            expect(document.querySelectorAll('.keyboard-selected')).toHaveLength(0);
        });

        it('does nothing when no item selected', () => {
            actions.getSelectedIndex.mockReturnValue(-1);
            handler(makeEvent('Escape'));
            expect(actions.setSelectedIndex).not.toHaveBeenCalled();
        });
    });

    describe('quick-edit shortcuts', () => {
        it('s opens status dropdown on selected issue', () => {
            actions.getSelectedIndex.mockReturnValue(1);
            const event = makeEvent('s');
            handler(event);
            expect(event.preventDefault).toHaveBeenCalled();
            expect(event.stopImmediatePropagation).toHaveBeenCalled();
            expect(actions.showInlineDropdown).toHaveBeenCalledWith(
                event, 'status', 'issue-2',
                document.querySelectorAll('.issue-row')[1].querySelector('.status-btn')
            );
        });

        it('p opens priority dropdown on selected issue', () => {
            actions.getSelectedIndex.mockReturnValue(0);
            const event = makeEvent('p');
            handler(event);
            expect(event.preventDefault).toHaveBeenCalled();
            expect(event.stopImmediatePropagation).toHaveBeenCalled();
            expect(actions.showInlineDropdown).toHaveBeenCalledWith(
                event, 'priority', 'issue-1',
                document.querySelectorAll('.issue-row')[0].querySelector('.priority-btn')
            );
        });

        it('a opens assignee dropdown on selected issue', () => {
            actions.getSelectedIndex.mockReturnValue(2);
            const event = makeEvent('a');
            handler(event);
            expect(event.preventDefault).toHaveBeenCalled();
            expect(event.stopImmediatePropagation).toHaveBeenCalled();
            expect(actions.showInlineDropdown).toHaveBeenCalledWith(
                event, 'assignee', 'issue-3',
                document.querySelectorAll('.issue-row')[2].querySelector('.assignee-btn')
            );
        });

        it('t opens the type dropdown on a row with a type chip (CHT-492)', () => {
            const row = document.querySelectorAll('.issue-row')[1];
            row.insertAdjacentHTML('afterbegin', '<button class="type-btn"></button>');
            actions.getSelectedIndex.mockReturnValue(1);
            const event = makeEvent('t');
            handler(event);
            expect(event.preventDefault).toHaveBeenCalled();
            expect(actions.showInlineDropdown).toHaveBeenCalledWith(event, 'type', 'issue-2', row.querySelector('.type-btn'));
        });

        it('leaves the second key of a g chord to the global handler (PR #984 review)', () => {
            const row = document.querySelectorAll('.issue-row')[1];
            row.insertAdjacentHTML('afterbegin', '<button class="type-btn"></button>');
            actions.getSelectedIndex.mockReturnValue(1);
            const navigateTo = vi.fn();
            const global = createKeyboardHandler({
                navigateTo, isModalOpen: () => false, closeDropdowns: vi.fn(), isDetailViewActive: () => false,
            });
            for (const key of ['t', 's', 'p']) {
                global(makeEvent('g'));
                const event = makeEvent(key);
                handler(event); // the list's handler runs first
                expect(actions.showInlineDropdown).not.toHaveBeenCalled();
                global(event);
            }
            expect(navigateTo.mock.calls.map(c => c[0])).toEqual(['people', 'sprints', 'projects']);
            // The chord is over: t opens the picker again.
            handler(makeEvent('t'));
            expect(actions.showInlineDropdown).toHaveBeenCalled();
        });

        it('t does nothing where the team hides types: no chip (CHT-492)', () => {
            actions.getSelectedIndex.mockReturnValue(0);
            const event = makeEvent('t');
            handler(event);
            expect(event.preventDefault).not.toHaveBeenCalled();
            expect(actions.showInlineDropdown).not.toHaveBeenCalled();
        });

        it('does nothing when no item selected', () => {
            actions.getSelectedIndex.mockReturnValue(-1);
            handler(makeEvent('s'));
            expect(actions.showInlineDropdown).not.toHaveBeenCalled();
        });

        it('skips temp items', () => {
            document.querySelector('.issue-row').dataset.issueId = 'temp-999';
            actions.getSelectedIndex.mockReturnValue(0);
            handler(makeEvent('s'));
            expect(actions.showInlineDropdown).not.toHaveBeenCalled();
        });
    });

    describe('unrecognized keys', () => {
        it('does not act on other keys', () => {
            handler(makeEvent('x'));
            expect(actions.viewIssue).not.toHaveBeenCalled();
            expect(actions.showEditIssueModal).not.toHaveBeenCalled();
            expect(actions.showInlineDropdown).not.toHaveBeenCalled();
            expect(actions.setSelectedIndex).not.toHaveBeenCalled();
        });
    });
});

// ============================================================================
// Document List Navigation Handler (j/k/Enter/e for documents) - CHT-1096
// ============================================================================

describe('Document List Navigation Handler', () => {
    let actions;
    let handler;

    beforeEach(() => {
        actions = {
            getCurrentView: vi.fn().mockReturnValue('documents'),
            getSelectedIndex: vi.fn().mockReturnValue(0),
            setSelectedIndex: vi.fn(),
            viewDocument: vi.fn(),
            showEditDocumentModal: vi.fn(),
            isModalOpen: vi.fn().mockReturnValue(false),
            isCommandPaletteOpen: vi.fn().mockReturnValue(false),
            isDetailViewActive: vi.fn().mockReturnValue(false),
        };
        handler = createDocListNavigationHandler(actions);
        Element.prototype.scrollIntoView = vi.fn();
        document.body.innerHTML = `
            <div id="documents-list">
                <div class="list-item" data-document-id="doc-1">Doc 1</div>
                <div class="list-item" data-document-id="doc-2">Doc 2</div>
                <div class="list-item" data-document-id="doc-3">Doc 3</div>
            </div>
        `;
    });

    describe('guard conditions', () => {
        it('ignores when not in documents view', () => {
            actions.getCurrentView.mockReturnValue('issues');
            handler(makeEvent('j'));
            expect(actions.setSelectedIndex).not.toHaveBeenCalled();
        });

        it('ignores when focused on INPUT', () => {
            handler(makeEvent('j', { target: { tagName: 'INPUT' } }));
            expect(actions.setSelectedIndex).not.toHaveBeenCalled();
        });

        it('ignores keys while focus is in the sidebar nav (CHT-1289 review finding 1)', () => {
            const target = { tagName: 'A', closest: (sel) => (sel === '.sidebar-nav' ? {} : null) };
            handler(makeEvent('ArrowDown', { target }));
            expect(actions.setSelectedIndex).not.toHaveBeenCalled();
            // j/k are never sidebar keys: they pull focus into the content
            // and drive the list (CHT-1959).
            handler(makeEvent('j', { target }));
            expect(actions.setSelectedIndex).toHaveBeenCalled();
        });

        it('ignores when modal is open', () => {
            actions.isModalOpen.mockReturnValue(true);
            handler(makeEvent('j'));
            expect(actions.setSelectedIndex).not.toHaveBeenCalled();
        });

        it('ignores when command palette is open', () => {
            actions.isCommandPaletteOpen.mockReturnValue(true);
            handler(makeEvent('j'));
            expect(actions.setSelectedIndex).not.toHaveBeenCalled();
        });

        it('ignores when no list items', () => {
            document.body.innerHTML = '<div id="documents-list"></div>';
            handler(makeEvent('j'));
            expect(actions.setSelectedIndex).not.toHaveBeenCalled();
        });

        // CHT-1215 review finding 1: same disengage as the issues list
        it('disengages entirely while a detail view is active', () => {
            actions.isDetailViewActive.mockReturnValue(true);
            actions.getSelectedIndex.mockReturnValue(0);
            handler(makeEvent('j'));
            handler(makeEvent('Enter'));
            handler(makeEvent('e'));
            expect(actions.setSelectedIndex).not.toHaveBeenCalled();
            expect(actions.viewDocument).not.toHaveBeenCalled();
            expect(actions.showEditDocumentModal).not.toHaveBeenCalled();
        });
    });

    describe('j/k navigation', () => {
        it('j moves selection down', () => {
            actions.getSelectedIndex.mockReturnValue(0);
            const event = makeEvent('j');
            handler(event);
            expect(event.preventDefault).toHaveBeenCalled();
            expect(actions.setSelectedIndex).toHaveBeenCalledWith(1);
        });

        it('ArrowDown moves selection down (alias for j) (CHT-1288)', () => {
            actions.getSelectedIndex.mockReturnValue(0);
            const event = makeEvent('ArrowDown');
            handler(event);
            expect(event.preventDefault).toHaveBeenCalled();
            expect(actions.setSelectedIndex).toHaveBeenCalledWith(1);
        });

        it('ArrowUp moves selection up (alias for k) (CHT-1288)', () => {
            actions.getSelectedIndex.mockReturnValue(2);
            const event = makeEvent('ArrowUp');
            handler(event);
            expect(event.preventDefault).toHaveBeenCalled();
            expect(actions.setSelectedIndex).toHaveBeenCalledWith(1);
        });

        it('k moves selection up', () => {
            actions.getSelectedIndex.mockReturnValue(2);
            const event = makeEvent('k');
            handler(event);
            expect(event.preventDefault).toHaveBeenCalled();
            expect(actions.setSelectedIndex).toHaveBeenCalledWith(1);
        });
    });

    describe('Enter to view document', () => {
        it('opens document when selected', () => {
            actions.getSelectedIndex.mockReturnValue(1);
            const event = makeEvent('Enter');
            handler(event);
            expect(event.preventDefault).toHaveBeenCalled();
            expect(actions.viewDocument).toHaveBeenCalledWith('doc-2');
        });

        it('does nothing when no item selected (index -1)', () => {
            actions.getSelectedIndex.mockReturnValue(-1);
            handler(makeEvent('Enter'));
            expect(actions.viewDocument).not.toHaveBeenCalled();
        });
    });

    describe('e to edit document', () => {
        it('opens edit modal when selected', () => {
            actions.getSelectedIndex.mockReturnValue(0);
            const event = makeEvent('e');
            handler(event);
            expect(event.preventDefault).toHaveBeenCalled();
            expect(actions.showEditDocumentModal).toHaveBeenCalledWith('doc-1');
        });
    });

    describe('Escape to deselect', () => {
        it('clears selection when item is selected', () => {
            actions.getSelectedIndex.mockReturnValue(1);
            document.querySelectorAll('.list-item')[1].classList.add('keyboard-selected');
            const event = makeEvent('Escape');
            handler(event);
            expect(event.preventDefault).toHaveBeenCalled();
            expect(actions.setSelectedIndex).toHaveBeenCalledWith(-1);
            expect(document.querySelectorAll('.keyboard-selected')).toHaveLength(0);
        });
    });

    describe('works with grid items too', () => {
        it('navigates grid-item elements', () => {
            document.body.innerHTML = `
                <div id="documents-list">
                    <div class="grid-item" data-document-id="doc-a">A</div>
                    <div class="grid-item" data-document-id="doc-b">B</div>
                </div>
            `;
            actions.getSelectedIndex.mockReturnValue(0);
            const event = makeEvent('Enter');
            handler(event);
            expect(actions.viewDocument).toHaveBeenCalledWith('doc-a');
        });
    });
});

// ============================================================================
// Board Navigation Handler (j/k/Enter/Escape for the kanban board) - CHT-1215
// ============================================================================

describe('Board Navigation Handler', () => {
    let actions;
    let handler;

    beforeEach(() => {
        actions = {
            getCurrentView: vi.fn().mockReturnValue('board'),
            getSelectedIndex: vi.fn().mockReturnValue(0),
            setSelectedIndex: vi.fn(),
            viewIssue: vi.fn(),
            isModalOpen: vi.fn().mockReturnValue(false),
            isCommandPaletteOpen: vi.fn().mockReturnValue(false),
            isDetailViewActive: vi.fn().mockReturnValue(false),
        };
        handler = createBoardNavigationHandler(actions);
        Element.prototype.scrollIntoView = vi.fn();
        // Mirrors board.js's renderBoard() markup: cards nested inside
        // per-status columns, cursor is linear across DOM order.
        document.body.innerHTML = `
            <div id="kanban-board">
                <div class="kanban-column" data-status="backlog">
                    <div class="kanban-card" data-id="issue-1" data-identifier="CHT-1">Card 1</div>
                </div>
                <div class="kanban-column" data-status="todo">
                    <div class="kanban-card" data-id="issue-2" data-identifier="CHT-2">Card 2</div>
                    <div class="kanban-card" data-id="issue-3" data-identifier="CHT-3">Card 3</div>
                </div>
            </div>
        `;
    });

    describe('guard conditions', () => {
        it('ignores when not on the board view', () => {
            actions.getCurrentView.mockReturnValue('issues');
            handler(makeEvent('j'));
            expect(actions.setSelectedIndex).not.toHaveBeenCalled();
        });

        it('ignores when focused on INPUT', () => {
            handler(makeEvent('j', { target: { tagName: 'INPUT' } }));
            expect(actions.setSelectedIndex).not.toHaveBeenCalled();
        });

        it('ignores keys while focus is in the sidebar nav (CHT-1289 review finding 1)', () => {
            const target = { tagName: 'A', closest: (sel) => (sel === '.sidebar-nav' ? {} : null) };
            handler(makeEvent('ArrowDown', { target }));
            expect(actions.setSelectedIndex).not.toHaveBeenCalled();
            // j/k are never sidebar keys: they pull focus into the content
            // and drive the list (CHT-1959).
            handler(makeEvent('j', { target }));
            expect(actions.setSelectedIndex).toHaveBeenCalled();
        });

        it('ignores when modal is open', () => {
            actions.isModalOpen.mockReturnValue(true);
            handler(makeEvent('j'));
            expect(actions.setSelectedIndex).not.toHaveBeenCalled();
        });

        it('ignores when command palette is open', () => {
            actions.isCommandPaletteOpen.mockReturnValue(true);
            handler(makeEvent('j'));
            expect(actions.setSelectedIndex).not.toHaveBeenCalled();
        });

        it('ignores when no cards exist', () => {
            document.body.innerHTML = '<div id="kanban-board"></div>';
            handler(makeEvent('j'));
            expect(actions.setSelectedIndex).not.toHaveBeenCalled();
        });

        // CHT-1215 review finding 1: opening a card's detail view keeps
        // currentView === 'board' and the hidden cards in the DOM — Enter
        // must not re-open the stale board selection from the detail view.
        it('disengages entirely while a detail view is active', () => {
            actions.isDetailViewActive.mockReturnValue(true);
            actions.getSelectedIndex.mockReturnValue(1);
            handler(makeEvent('j'));
            handler(makeEvent('Enter'));
            expect(actions.setSelectedIndex).not.toHaveBeenCalled();
            expect(actions.viewIssue).not.toHaveBeenCalled();
        });
    });

    describe('j/k navigation (linear cursor across columns in DOM order)', () => {
        it('j moves the cursor to the next card, crossing into the next column', () => {
            actions.getSelectedIndex.mockReturnValue(0);
            const event = makeEvent('j');
            handler(event);
            expect(event.preventDefault).toHaveBeenCalled();
            expect(actions.setSelectedIndex).toHaveBeenCalledWith(1);
            expect(document.querySelectorAll('.kanban-card')[1].classList.contains('keyboard-selected')).toBe(true);
        });

        it('ArrowDown moves the cursor to the next card (alias for j) (CHT-1288)', () => {
            actions.getSelectedIndex.mockReturnValue(0);
            const event = makeEvent('ArrowDown');
            handler(event);
            expect(event.preventDefault).toHaveBeenCalled();
            expect(actions.setSelectedIndex).toHaveBeenCalledWith(1);
            expect(document.querySelectorAll('.kanban-card')[1].classList.contains('keyboard-selected')).toBe(true);
        });

        it('ArrowUp moves the cursor to the previous card (alias for k) (CHT-1288)', () => {
            actions.getSelectedIndex.mockReturnValue(2);
            const event = makeEvent('ArrowUp');
            handler(event);
            expect(event.preventDefault).toHaveBeenCalled();
            expect(actions.setSelectedIndex).toHaveBeenCalledWith(1);
            expect(document.querySelectorAll('.kanban-card')[1].classList.contains('keyboard-selected')).toBe(true);
        });

        it('k moves the cursor to the previous card', () => {
            actions.getSelectedIndex.mockReturnValue(2);
            const event = makeEvent('k');
            handler(event);
            expect(event.preventDefault).toHaveBeenCalled();
            expect(actions.setSelectedIndex).toHaveBeenCalledWith(1);
        });

        it('j clamps at the last card', () => {
            actions.getSelectedIndex.mockReturnValue(2);
            handler(makeEvent('j'));
            expect(actions.setSelectedIndex).toHaveBeenCalledWith(2);
        });

        it('k clamps at the first card', () => {
            actions.getSelectedIndex.mockReturnValue(0);
            handler(makeEvent('k'));
            expect(actions.setSelectedIndex).toHaveBeenCalledWith(0);
        });
    });

    describe('Enter to open the selected card', () => {
        it('opens the issue detail for the selected card', () => {
            actions.getSelectedIndex.mockReturnValue(1);
            const event = makeEvent('Enter');
            handler(event);
            expect(event.preventDefault).toHaveBeenCalled();
            expect(actions.viewIssue).toHaveBeenCalledWith('issue-2');
        });

        it('does nothing when no card is selected (index -1)', () => {
            actions.getSelectedIndex.mockReturnValue(-1);
            handler(makeEvent('Enter'));
            expect(actions.viewIssue).not.toHaveBeenCalled();
        });

        it('does nothing when selectedIndex exceeds the card count', () => {
            actions.getSelectedIndex.mockReturnValue(99);
            handler(makeEvent('Enter'));
            expect(actions.viewIssue).not.toHaveBeenCalled();
        });
    });

    describe('Escape to deselect', () => {
        it('clears the cursor when a card is selected', () => {
            actions.getSelectedIndex.mockReturnValue(1);
            document.querySelectorAll('.kanban-card')[1].classList.add('keyboard-selected');
            const event = makeEvent('Escape');
            handler(event);
            expect(event.preventDefault).toHaveBeenCalled();
            expect(actions.setSelectedIndex).toHaveBeenCalledWith(-1);
            expect(document.querySelectorAll('.keyboard-selected')).toHaveLength(0);
        });

        it('does nothing when no card is selected', () => {
            actions.getSelectedIndex.mockReturnValue(-1);
            handler(makeEvent('Escape'));
            expect(actions.setSelectedIndex).not.toHaveBeenCalled();
        });
    });

    describe('unrecognized keys', () => {
        it('does not act on other keys', () => {
            handler(makeEvent('x'));
            expect(actions.viewIssue).not.toHaveBeenCalled();
            expect(actions.setSelectedIndex).not.toHaveBeenCalled();
        });
    });
});

// ============================================================================
// Full listener-stack layering: j/k -> Enter -> p (CHT-1215 review finding 1)
// ============================================================================
//
// The earlier "detail view layering" tests exercise createKeyboardHandler in
// isolation; the review showed the real bug lived in the listener STACK:
// createListNavigationHandler registers first and its stopImmediatePropagation
// for p/s/a fired before the global guard or the detail listener ever ran.
// This suite reproduces app.js's actual registration order with real
// KeyboardEvents so stopImmediatePropagation semantics are genuinely
// exercised end-to-end.

describe('Full listener-stack layering: j/k → Enter → p (CHT-1215)', () => {
    let registered;
    let navigateTo;
    let showInlineDropdown;
    let viewIssue;
    let detailShortcut;
    let selectedIndex;

    beforeEach(() => {
        Element.prototype.scrollIntoView = vi.fn();
        document.body.innerHTML = `
            <div id="issues-list">
                <div class="issue-row" data-issue-id="issue-1"><button class="priority-btn"></button>Issue 1</div>
                <div class="issue-row" data-issue-id="issue-2"><button class="priority-btn"></button>Issue 2</div>
            </div>
            <div id="issue-detail-view" class="view hidden"></div>
        `;
        selectedIndex = -1;
        navigateTo = vi.fn();
        showInlineDropdown = vi.fn();
        detailShortcut = vi.fn();

        // Same check app.js wires in: the detail container's hidden class.
        const isDetailViewActive = () => !document.getElementById('issue-detail-view').classList.contains('hidden');

        // Mirrors what the real viewIssue() does to the DOM synchronously:
        // hide all views, reveal the detail container. Crucially it does NOT
        // reset selectedIssueIndex or change currentView — that's the exact
        // state the review flagged.
        viewIssue = vi.fn(() => {
            document.querySelectorAll('.view').forEach(v => v.classList.add('hidden'));
            document.getElementById('issue-detail-view').classList.remove('hidden');
        });

        registered = [];
        const add = (fn) => {
            document.addEventListener('keydown', fn);
            registered.push(fn);
        };

        // 1. List-nav handler — registered FIRST, exactly as app.js does
        add(createListNavigationHandler({
            getCurrentView: () => 'issues', // stays 'issues' on detail open (real behavior)
            getSelectedIndex: () => selectedIndex,
            setSelectedIndex: (i) => { selectedIndex = i; },
            viewIssue,
            showEditIssueModal: vi.fn(),
            showInlineDropdown,
            isModalOpen: () => false,
            isCommandPaletteOpen: () => false,
            isDetailViewActive,
        }));

        // 2. Global shortcuts — registered second
        add(createKeyboardHandler({
            closeModal: vi.fn(),
            closeSidebar: vi.fn(),
            navigateTo,
            showCreateIssueModal: vi.fn(),
            showKeyboardShortcutsHelp: vi.fn(),
            isModalOpen: () => false,
            focusSearch: vi.fn(),
            closeDropdowns: vi.fn(),
            isDetailViewActive,
        }));

        // 3. Detail-view listener — registered LAST, standing in for
        // issue-detail-view.js's dynamically-added detailKeyHandler
        // (including CHT-1214's 'd' → edit-description branch)
        add((e) => {
            if (document.getElementById('issue-detail-view').classList.contains('hidden')) return;
            if (e.target.tagName === 'INPUT' || e.target.tagName === 'TEXTAREA' || e.target.tagName === 'SELECT') return;
            if (e.key === 'p') detailShortcut('priority');
            if (e.key === 'd') detailShortcut('edit-description');
        });
    });

    afterEach(() => {
        registered.forEach((fn) => document.removeEventListener('keydown', fn));
    });

    function press(key) {
        document.dispatchEvent(new KeyboardEvent('keydown', { key, bubbles: true, cancelable: true }));
    }

    it('p reaches the detail Priority action after j → Enter, not a stale list dropdown or Projects nav', () => {
        press('j'); // select row 0 on the list
        expect(selectedIndex).toBe(0);

        press('Enter'); // open the detail view
        expect(viewIssue).toHaveBeenCalledWith('issue-1');

        press('p');

        expect(showInlineDropdown).not.toHaveBeenCalled(); // list-nav disengaged
        expect(navigateTo).not.toHaveBeenCalled(); // global 'p' deferred
        expect(detailShortcut).toHaveBeenCalledWith('priority'); // detail wins
    });

    it('j on the detail view no longer re-arms the hidden list cursor', () => {
        press('j');
        press('Enter');
        const before = selectedIndex;

        press('j'); // detail-view j (navigate next) — must not touch the list cursor

        expect(selectedIndex).toBe(before);
        // and a follow-up p still cannot be captured by list-nav
        press('p');
        expect(showInlineDropdown).not.toHaveBeenCalled();
        expect(detailShortcut).toHaveBeenCalledWith('priority');
    });

    it('list-nav works normally again once the detail view is hidden', () => {
        press('j');
        press('Enter');
        // Simulate navigating Back to the list
        document.getElementById('issue-detail-view').classList.add('hidden');

        press('j');
        expect(selectedIndex).toBe(1);
    });

    // PR #209 review finding 2: before the guard added 'd', `g d` on an open
    // detail view double-fired — navigateTo('documents') AND the
    // edit-description branch, leaving a zombie editor in the hidden pane.
    describe('g d collision (CHT-1214, PR #209 review finding 2)', () => {
        it('g then d on an open detail view fires the detail action only — never both', () => {
            press('j');
            press('Enter'); // open the detail view

            press('g');
            press('d');

            expect(navigateTo).not.toHaveBeenCalled(); // no Documents nav
            expect(detailShortcut).toHaveBeenCalledTimes(1); // exactly one action fired
            expect(detailShortcut).toHaveBeenCalledWith('edit-description');
        });

        it('g then d on the list navigates to Documents only — the editor branch never fires', () => {
            press('g');
            press('d');

            expect(navigateTo).toHaveBeenCalledTimes(1);
            expect(navigateTo).toHaveBeenCalledWith('documents');
            expect(detailShortcut).not.toHaveBeenCalled();
        });
    });
});

// ============================================================================
// Inbox Navigation Handler (j/k/Enter/Escape for the Inbox) - CHT-1250
// ============================================================================

describe('Inbox Navigation Handler', () => {
    let actions;
    let handler;

    beforeEach(() => {
        actions = {
            getCurrentView: vi.fn().mockReturnValue('inbox'),
            getSelectedIndex: vi.fn().mockReturnValue(0),
            setSelectedIndex: vi.fn(),
            toggleInboxExpand: vi.fn(),
            collapseInboxExpand: vi.fn().mockReturnValue(false),
            archiveInboxEntry: vi.fn(),
            isModalOpen: vi.fn().mockReturnValue(false),
            isCommandPaletteOpen: vi.fn().mockReturnValue(false),
        };
        handler = createInboxNavigationHandler(actions);
        Element.prototype.scrollIntoView = vi.fn();
        document.body.innerHTML = `
            <div id="inbox-list">
                <div class="inbox-row" data-entry-id="e1">Entry 1</div>
                <div class="inbox-row" data-entry-id="e2">Entry 2</div>
                <div class="inbox-row" data-entry-id="e3">Entry 3</div>
            </div>
        `;
    });

    describe('guard conditions', () => {
        it('ignores when not in inbox view', () => {
            actions.getCurrentView.mockReturnValue('issues');
            handler(makeEvent('j'));
            expect(actions.setSelectedIndex).not.toHaveBeenCalled();
        });

        it('ignores when focused on INPUT', () => {
            handler(makeEvent('j', { target: { tagName: 'INPUT' } }));
            expect(actions.setSelectedIndex).not.toHaveBeenCalled();
        });

        it('ignores keys while focus is in the sidebar nav (CHT-1289 review finding 1)', () => {
            const target = { tagName: 'A', closest: (sel) => (sel === '.sidebar-nav' ? {} : null) };
            handler(makeEvent('ArrowDown', { target }));
            expect(actions.setSelectedIndex).not.toHaveBeenCalled();
            // j/k are never sidebar keys: they pull focus into the content
            // and drive the list (CHT-1959).
            handler(makeEvent('j', { target }));
            expect(actions.setSelectedIndex).toHaveBeenCalled();
        });

        it('ignores when modal is open', () => {
            actions.isModalOpen.mockReturnValue(true);
            handler(makeEvent('j'));
            expect(actions.setSelectedIndex).not.toHaveBeenCalled();
        });

        it('ignores when command palette is open', () => {
            actions.isCommandPaletteOpen.mockReturnValue(true);
            handler(makeEvent('j'));
            expect(actions.setSelectedIndex).not.toHaveBeenCalled();
        });

        it('ignores when no entries', () => {
            document.body.innerHTML = '<div id="inbox-list"></div>';
            handler(makeEvent('j'));
            expect(actions.setSelectedIndex).not.toHaveBeenCalled();
        });
    });

    describe('j/k navigation', () => {
        it('j moves selection down', () => {
            actions.getSelectedIndex.mockReturnValue(0);
            const event = makeEvent('j');
            handler(event);
            expect(event.preventDefault).toHaveBeenCalled();
            expect(actions.setSelectedIndex).toHaveBeenCalledWith(1);
        });

        it('ArrowDown moves selection down (alias for j) (CHT-1288)', () => {
            actions.getSelectedIndex.mockReturnValue(0);
            const event = makeEvent('ArrowDown');
            handler(event);
            expect(event.preventDefault).toHaveBeenCalled();
            expect(actions.setSelectedIndex).toHaveBeenCalledWith(1);
        });

        it('ArrowUp moves selection up (alias for k) (CHT-1288)', () => {
            actions.getSelectedIndex.mockReturnValue(2);
            const event = makeEvent('ArrowUp');
            handler(event);
            expect(event.preventDefault).toHaveBeenCalled();
            expect(actions.setSelectedIndex).toHaveBeenCalledWith(1);
        });

        it('k moves selection up', () => {
            actions.getSelectedIndex.mockReturnValue(2);
            const event = makeEvent('k');
            handler(event);
            expect(event.preventDefault).toHaveBeenCalled();
            expect(actions.setSelectedIndex).toHaveBeenCalledWith(1);
        });
    });

    describe('Enter to expand entry (CHT-1320)', () => {
        it('toggle-expands the selected entry element in place', () => {
            actions.getSelectedIndex.mockReturnValue(1);
            const event = makeEvent('Enter');
            handler(event);
            expect(event.preventDefault).toHaveBeenCalled();
            expect(actions.toggleInboxExpand).toHaveBeenCalledTimes(1);
            const openedEl = actions.toggleInboxExpand.mock.calls[0][0];
            expect(openedEl.dataset.entryId).toBe('e2');
        });

        it('does nothing when no item selected (index -1)', () => {
            actions.getSelectedIndex.mockReturnValue(-1);
            handler(makeEvent('Enter'));
            expect(actions.toggleInboxExpand).not.toHaveBeenCalled();
        });

        it.each(['button', 'a'])('leaves Enter on a focused <%s> inside a row to that control', (tag) => {
            actions.getSelectedIndex.mockReturnValue(1);
            const control = document.createElement(tag);
            if (tag === 'a') control.href = '#x';
            document.querySelectorAll('.inbox-row')[1].appendChild(control);
            const event = makeEvent('Enter', { target: control });
            handler(event);
            expect(actions.toggleInboxExpand).not.toHaveBeenCalled();
            expect(event.preventDefault).not.toHaveBeenCalled();
        });
    });

    describe('e to archive entry (CHT-1250 UX)', () => {
        it('archives the selected entry element', () => {
            actions.getSelectedIndex.mockReturnValue(1);
            const event = makeEvent('e');
            handler(event);
            expect(event.preventDefault).toHaveBeenCalled();
            expect(actions.archiveInboxEntry).toHaveBeenCalledTimes(1);
            expect(actions.archiveInboxEntry.mock.calls[0][0].dataset.entryId).toBe('e2');
        });

        it('does nothing when no item selected (index -1)', () => {
            actions.getSelectedIndex.mockReturnValue(-1);
            handler(makeEvent('e'));
            expect(actions.archiveInboxEntry).not.toHaveBeenCalled();
        });
    });

    describe('Escape (CHT-1320: collapse first, then deselect)', () => {
        it('clears selection when nothing is expanded', () => {
            actions.collapseInboxExpand.mockReturnValue(false); // nothing open
            actions.getSelectedIndex.mockReturnValue(1);
            document.querySelectorAll('.inbox-row')[1].classList.add('keyboard-selected');
            const event = makeEvent('Escape');
            handler(event);
            expect(event.preventDefault).toHaveBeenCalled();
            expect(actions.setSelectedIndex).toHaveBeenCalledWith(-1);
            expect(document.querySelectorAll('.keyboard-selected')).toHaveLength(0);
        });

        it('collapses an open row WITHOUT clearing selection', () => {
            actions.collapseInboxExpand.mockReturnValue(true); // a row was open
            actions.getSelectedIndex.mockReturnValue(1);
            const event = makeEvent('Escape');
            handler(event);
            expect(event.preventDefault).toHaveBeenCalled();
            expect(actions.setSelectedIndex).not.toHaveBeenCalledWith(-1);
        });

        it('yields Escape to an open inline dropdown: no collapse, no deselect (CHT-1231)', () => {
            actions.isInlineDropdownOpen = vi.fn().mockReturnValue(true);
            handler = createInboxNavigationHandler(actions);
            actions.getSelectedIndex.mockReturnValue(1);
            const event = makeEvent('Escape');
            handler(event);
            expect(actions.collapseInboxExpand).not.toHaveBeenCalled();
            expect(actions.setSelectedIndex).not.toHaveBeenCalled();
            expect(event.preventDefault).not.toHaveBeenCalled();
        });

        it('yields j/k/Enter to an open inline dropdown too', () => {
            actions.isInlineDropdownOpen = vi.fn().mockReturnValue(true);
            handler = createInboxNavigationHandler(actions);
            ['j', 'k', 'Enter', 'e'].forEach(key => handler(makeEvent(key)));
            expect(actions.setSelectedIndex).not.toHaveBeenCalled();
            expect(actions.toggleInboxExpand).not.toHaveBeenCalled();
            expect(actions.archiveInboxEntry).not.toHaveBeenCalled();
            expect(actions.collapseInboxExpand).not.toHaveBeenCalled();
        });

        it('ignores Escape during IME composition (CHT-1231)', () => {
            actions.getSelectedIndex.mockReturnValue(1);
            handler(makeEvent('Escape', { isComposing: true }));
            expect(actions.collapseInboxExpand).not.toHaveBeenCalled();
            expect(actions.setSelectedIndex).not.toHaveBeenCalled();
        });
    });

    describe('unrecognized keys', () => {
        it('does not act on other keys', () => {
            handler(makeEvent('x'));
            expect(actions.setSelectedIndex).not.toHaveBeenCalled();
            expect(actions.toggleInboxExpand).not.toHaveBeenCalled();
        });
    });
});

// ============================================================================
// Inbox + global Escape layering through the real listener order
// (CHT-1320 x CHT-1231). app.js registers the inbox handler BEFORE the global
// one, so both see every Escape. Topmost layer first: IME composition, inline
// dropdown, modal (dirty never closes), then expanded row, then selection.
// ============================================================================

describe('Inbox Escape layering with the global handler (CHT-1320 x CHT-1231)', () => {
    let state;
    let inboxActions;
    let globalActions;
    let stack;

    // Dispatch through the stack the way the DOM does, including
    // stopImmediatePropagation (PR #260 review finding 4).
    function press(key, overrides = {}) {
        let stopped = false;
        const event = makeEvent(key, {
            stopImmediatePropagation: vi.fn(() => { stopped = true; }),
            ...overrides,
        });
        for (const h of stack) {
            h(event);
            if (stopped) break;
        }
        return event;
    }

    beforeEach(() => {
        Element.prototype.scrollIntoView = vi.fn();
        document.body.className = '';
        document.body.innerHTML = `
            <div id="inbox-list">
                <div class="inbox-row" data-entry-id="e1">Entry 1</div>
                <div class="inbox-row keyboard-selected" data-entry-id="e2">Entry 2</div>
            </div>
        `;
        state = { dropdown: false, modal: false, dirty: false, expanded: 'e2', selected: 1, layerAbove: false };
        const isInlineDropdownOpen = () => state.dropdown;
        const isModalOpen = () => state.modal;
        inboxActions = {
            getCurrentView: () => 'inbox',
            getSelectedIndex: () => state.selected,
            setSelectedIndex: vi.fn(i => { state.selected = i; }),
            toggleInboxExpand: vi.fn(),
            collapseInboxExpand: vi.fn(() => {
                if (state.expanded === null) return false;
                state.expanded = null;
                return true;
            }),
            archiveInboxEntry: vi.fn(),
            isInlineDropdownOpen,
            isEscapeLayerAbove: () => state.layerAbove,
            isModalOpen,
            isCommandPaletteOpen: () => false,
        };
        globalActions = {
            closeModal: vi.fn(() => { state.modal = false; }),
            closeSidebar: vi.fn(),
            navigateTo: vi.fn(),
            showCreateIssueModal: vi.fn(),
            showKeyboardShortcutsHelp: vi.fn(),
            isModalOpen,
            focusSearch: vi.fn(),
            closeDropdowns: vi.fn(),
            isDetailViewActive: () => false,
            isInlineDropdownOpen,
            closeInlineDropdowns: vi.fn(() => { state.dropdown = false; }),
            isModalDirty: () => state.dirty,
            focusModalField: vi.fn(),
        };
        // Same order as app.js: inbox list handler, then global shortcuts.
        stack = [createInboxNavigationHandler(inboxActions), createKeyboardHandler(globalActions)];
    });

    it('dropdown, then expanded row, then selection: one layer per Escape', () => {
        state.dropdown = true;

        press('Escape');
        expect(globalActions.closeInlineDropdowns).toHaveBeenCalledTimes(1);
        expect(state.expanded).toBe('e2');
        expect(state.selected).toBe(1);

        press('Escape');
        expect(state.expanded).toBe(null);
        expect(state.selected).toBe(1);

        press('Escape');
        expect(state.selected).toBe(-1);
        expect(document.querySelectorAll('.keyboard-selected')).toHaveLength(0);
        expect(globalActions.closeInlineDropdowns).toHaveBeenCalledTimes(1);
        expect(globalActions.closeModal).not.toHaveBeenCalled();
    });

    it('a dirty modal over the inbox never closes and leaves the row expanded', () => {
        state.modal = true;
        state.dirty = true;

        press('Escape', { target: { tagName: 'BUTTON' } });
        press('Escape', { target: { tagName: 'BODY' } });
        expect(globalActions.closeModal).not.toHaveBeenCalled();
        expect(globalActions.focusModalField).toHaveBeenCalledTimes(2);
        expect(inboxActions.collapseInboxExpand).not.toHaveBeenCalled();
        expect(state.expanded).toBe('e2');
        expect(state.selected).toBe(1);
    });

    it('a clean modal closes first, then the row collapses, then deselects', () => {
        state.modal = true;

        press('Escape', { target: { tagName: 'BUTTON' } });
        expect(globalActions.closeModal).toHaveBeenCalledTimes(1);
        expect(state.expanded).toBe('e2');

        press('Escape');
        expect(state.expanded).toBe(null);
        expect(state.selected).toBe(1);

        press('Escape');
        expect(state.selected).toBe(-1);
    });

    it('a dropdown inside a dirty modal closes alone; the modal and row survive', () => {
        state.modal = true;
        state.dirty = true;
        state.dropdown = true;

        press('Escape', { target: { tagName: 'INPUT', blur: vi.fn() } });
        expect(globalActions.closeInlineDropdowns).toHaveBeenCalledTimes(1);
        expect(globalActions.closeModal).not.toHaveBeenCalled();
        expect(state.modal).toBe(true);
        expect(state.expanded).toBe('e2');
    });

    it('an Escape spent on the row does not also close a dropdown or the sidebar (finding 4)', () => {
        press('Escape');
        expect(state.expanded).toBe(null);
        expect(globalActions.closeDropdowns).not.toHaveBeenCalled();
        expect(globalActions.closeSidebar).not.toHaveBeenCalled();

        press('Escape');
        expect(state.selected).toBe(-1);
        expect(globalActions.closeDropdowns).not.toHaveBeenCalled();

        // Nothing left in the list: Escape reaches the global handler again.
        press('Escape');
        expect(globalActions.closeDropdowns).toHaveBeenCalledTimes(1);
    });

    it('the mobile sidebar drawer over the list closes alone; the row stays open (finding 4)', () => {
        document.body.classList.add('sidebar-open');
        state.layerAbove = true;

        press('Escape');
        expect(globalActions.closeSidebar).toHaveBeenCalledTimes(1);
        expect(inboxActions.collapseInboxExpand).not.toHaveBeenCalled();
        expect(state.expanded).toBe('e2');

        document.body.classList.remove('sidebar-open');
        state.layerAbove = false;
        press('Escape');
        expect(state.expanded).toBe(null);
        expect(globalActions.closeSidebar).toHaveBeenCalledTimes(1);
    });

    it('an open header dropdown closes first; then the row, then the selection (finding 4)', () => {
        state.layerAbove = true;
        globalActions.closeDropdowns.mockImplementation(() => { state.layerAbove = false; });

        press('Escape');
        expect(globalActions.closeDropdowns).toHaveBeenCalledTimes(1);
        expect(state.expanded).toBe('e2');

        press('Escape');
        expect(state.expanded).toBe(null);
        press('Escape');
        expect(state.selected).toBe(-1);
        expect(globalActions.closeDropdowns).toHaveBeenCalledTimes(1);
    });

    it('Escape during IME composition touches no layer', () => {
        state.dropdown = true;
        press('Escape', { isComposing: true });
        expect(globalActions.closeInlineDropdowns).not.toHaveBeenCalled();
        expect(inboxActions.collapseInboxExpand).not.toHaveBeenCalled();
        expect(state.expanded).toBe('e2');
        expect(state.selected).toBe(1);
    });
});

// ============================================================================
// Sidebar Navigation Handler (Arrow/Home/End roving focus) - CHT-1289
// ============================================================================

describe('Sidebar Navigation Handler', () => {
    let handler;

    beforeEach(() => {
        handler = createSidebarNavigationHandler();
        document.body.innerHTML = `
            <nav class="sidebar-nav">
                <a href="/" class="nav-item" data-view="my-issues">My Issues</a>
                <a href="/inbox" class="nav-item" data-view="inbox">Inbox</a>
                <a href="/issues" class="nav-item" data-view="issues">Issues</a>
            </nav>
            <input id="outside" />
        `;
    });

    function items() {
        return Array.from(document.querySelectorAll('.sidebar-nav .nav-item'));
    }

    describe('guard conditions', () => {
        it('ignores keys when no nav-item is focused', () => {
            document.getElementById('outside').focus();
            const event = makeEvent('ArrowDown');
            handler(event);
            expect(event.preventDefault).not.toHaveBeenCalled();
        });

        it('ignores when the focused element is not a nav-item', () => {
            // Nothing focused -> activeElement is body
            const event = makeEvent('ArrowDown');
            handler(event);
            expect(event.preventDefault).not.toHaveBeenCalled();
        });

        it('ignores unrelated keys while a nav-item is focused', () => {
            items()[0].focus();
            const event = makeEvent('x');
            handler(event);
            expect(event.preventDefault).not.toHaveBeenCalled();
            expect(document.activeElement).toBe(items()[0]);
        });
    });

    describe('arrow movement', () => {
        it('ArrowDown moves focus to the next nav-item', () => {
            items()[0].focus();
            const event = makeEvent('ArrowDown');
            handler(event);
            expect(event.preventDefault).toHaveBeenCalled();
            expect(document.activeElement).toBe(items()[1]);
        });

        it('ArrowUp moves focus to the previous nav-item', () => {
            items()[2].focus();
            const event = makeEvent('ArrowUp');
            handler(event);
            expect(event.preventDefault).toHaveBeenCalled();
            expect(document.activeElement).toBe(items()[1]);
        });

        it('ArrowDown clamps at the last item', () => {
            items()[2].focus();
            const event = makeEvent('ArrowDown');
            handler(event);
            expect(document.activeElement).toBe(items()[2]);
        });

        it('ArrowUp clamps at the first item', () => {
            items()[0].focus();
            const event = makeEvent('ArrowUp');
            handler(event);
            expect(document.activeElement).toBe(items()[0]);
        });
    });

    describe('Home/End', () => {
        it('Home jumps focus to the first nav-item', () => {
            items()[2].focus();
            const event = makeEvent('Home');
            handler(event);
            expect(event.preventDefault).toHaveBeenCalled();
            expect(document.activeElement).toBe(items()[0]);
        });

        it('End jumps focus to the last nav-item', () => {
            items()[0].focus();
            const event = makeEvent('End');
            handler(event);
            expect(event.preventDefault).toHaveBeenCalled();
            expect(document.activeElement).toBe(items()[2]);
        });
    });
});

// ============================================================================
// Simple List Navigation Handler factory (sprints/epics) - CHT-1291
// ============================================================================

describe('Simple List Navigation Handler (CHT-1291)', () => {
    let config;
    let handler;

    beforeEach(() => {
        config = {
            view: 'sprints',
            selector: '#sprints-list .sprint-card',
            open: vi.fn(),
            getCurrentView: vi.fn().mockReturnValue('sprints'),
            getSelectedIndex: vi.fn().mockReturnValue(0),
            setSelectedIndex: vi.fn(),
            isModalOpen: vi.fn().mockReturnValue(false),
            isCommandPaletteOpen: vi.fn().mockReturnValue(false),
            isDetailViewActive: vi.fn().mockReturnValue(false),
        };
        handler = createSimpleListNavigationHandler(config);
        Element.prototype.scrollIntoView = vi.fn();
        document.body.innerHTML = `
            <div id="sprints-list">
                <div class="sprint-card" data-sprint-id="s-1">NOW</div>
                <div class="sprint-card" data-sprint-id="s-2">NEXT</div>
                <div class="sprint-card" data-sprint-id="s-3">SOON</div>
            </div>
        `;
    });

    function cards() {
        return document.querySelectorAll('#sprints-list .sprint-card');
    }

    describe('guard conditions', () => {
        it('ignores when not on the configured view', () => {
            config.getCurrentView.mockReturnValue('issues');
            handler(makeEvent('j'));
            expect(config.setSelectedIndex).not.toHaveBeenCalled();
        });

        it('ignores when focused on INPUT', () => {
            handler(makeEvent('j', { target: { tagName: 'INPUT' } }));
            expect(config.setSelectedIndex).not.toHaveBeenCalled();
        });

        it('ignores keys while focus is in the sidebar nav', () => {
            const target = { tagName: 'A', closest: (sel) => (sel === '.sidebar-nav' ? {} : null) };
            handler(makeEvent('ArrowDown', { target }));
            expect(config.setSelectedIndex).not.toHaveBeenCalled();
        });

        it('ignores when a modal is open', () => {
            config.isModalOpen.mockReturnValue(true);
            handler(makeEvent('j'));
            expect(config.setSelectedIndex).not.toHaveBeenCalled();
        });

        it('ignores when the command palette is open', () => {
            config.isCommandPaletteOpen.mockReturnValue(true);
            handler(makeEvent('j'));
            expect(config.setSelectedIndex).not.toHaveBeenCalled();
        });

        it('ignores when a detail view is active', () => {
            config.isDetailViewActive.mockReturnValue(true);
            handler(makeEvent('j'));
            expect(config.setSelectedIndex).not.toHaveBeenCalled();
        });

        it('ignores when there are no rows', () => {
            document.body.innerHTML = '<div id="sprints-list"></div>';
            handler(makeEvent('j'));
            expect(config.setSelectedIndex).not.toHaveBeenCalled();
        });

        it('yields every key to an open inline dropdown (CHT-1963 review)', () => {
            config.isInlineDropdownOpen = vi.fn().mockReturnValue(true);
            handler = createSimpleListNavigationHandler(config);
            const enter = makeEvent('Enter');
            handler(makeEvent('j'));
            handler(enter);
            expect(config.setSelectedIndex).not.toHaveBeenCalled();
            expect(config.open).not.toHaveBeenCalled();
            expect(enter.preventDefault).not.toHaveBeenCalled();
        });

        it('leaves Enter on a focused button or link to that control', () => {
            config.getSelectedIndex.mockReturnValue(0);
            const btn = document.createElement('button');
            document.body.appendChild(btn);
            const event = makeEvent('Enter', { target: btn });
            handler(event);
            expect(config.open).not.toHaveBeenCalled();
            expect(event.preventDefault).not.toHaveBeenCalled();
        });
    });

    describe('movement', () => {
        it('j / ArrowDown move selection down', () => {
            config.getSelectedIndex.mockReturnValue(0);
            handler(makeEvent('j'));
            expect(config.setSelectedIndex).toHaveBeenCalledWith(1);
            config.setSelectedIndex.mockClear();
            handler(makeEvent('ArrowDown'));
            expect(config.setSelectedIndex).toHaveBeenCalledWith(1);
        });

        it('k / ArrowUp move selection up', () => {
            config.getSelectedIndex.mockReturnValue(2);
            handler(makeEvent('k'));
            expect(config.setSelectedIndex).toHaveBeenCalledWith(1);
            config.setSelectedIndex.mockClear();
            handler(makeEvent('ArrowUp'));
            expect(config.setSelectedIndex).toHaveBeenCalledWith(1);
        });

        it('clamps at the ends', () => {
            config.getSelectedIndex.mockReturnValue(2);
            handler(makeEvent('j'));
            expect(config.setSelectedIndex).toHaveBeenCalledWith(2);
            config.setSelectedIndex.mockClear();
            config.getSelectedIndex.mockReturnValue(0);
            handler(makeEvent('k'));
            expect(config.setSelectedIndex).toHaveBeenCalledWith(0);
        });
    });

    describe('Enter opens the selected row', () => {
        it('calls open() with the selected element', () => {
            config.getSelectedIndex.mockReturnValue(1);
            const event = makeEvent('Enter');
            handler(event);
            expect(event.preventDefault).toHaveBeenCalled();
            expect(config.open).toHaveBeenCalledWith(cards()[1]);
        });

        it('does nothing when nothing is selected', () => {
            config.getSelectedIndex.mockReturnValue(-1);
            handler(makeEvent('Enter'));
            expect(config.open).not.toHaveBeenCalled();
        });
    });

    describe('Escape deselects', () => {
        it('clears the selection', () => {
            config.getSelectedIndex.mockReturnValue(1);
            cards()[1].classList.add('keyboard-selected');
            const event = makeEvent('Escape');
            handler(event);
            expect(event.preventDefault).toHaveBeenCalled();
            expect(config.setSelectedIndex).toHaveBeenCalledWith(-1);
            expect(document.querySelectorAll('.keyboard-selected')).toHaveLength(0);
        });
    });

    describe('works for the epics config too', () => {
        it('opens an epic row by its selector/open callback', () => {
            const epicConfig = {
                ...config,
                view: 'epics',
                selector: '#epics-list .epic-row',
                open: vi.fn(),
                getCurrentView: vi.fn().mockReturnValue('epics'),
                getSelectedIndex: vi.fn().mockReturnValue(0),
            };
            const epicHandler = createSimpleListNavigationHandler(epicConfig);
            document.body.innerHTML = `
                <table id="epics-list"><tbody>
                    <tr class="epic-row" data-identifier="CHT-1">A</tr>
                    <tr class="epic-row" data-identifier="CHT-2">B</tr>
                </tbody></table>
            `;
            const rows = document.querySelectorAll('#epics-list .epic-row');
            epicHandler(makeEvent('Enter'));
            expect(epicConfig.open).toHaveBeenCalledWith(rows[0]);
        });
    });
});

describe('Leaving the sidebar for the content (CHT-1959)', () => {
    beforeEach(() => {
        document.body.innerHTML = `
            <nav class="sidebar-nav"><a href="/issues" class="nav-item">Issues</a></nav>
            <main class="main-content"><div id="issues-list"></div></main>`;
    });

    it('focusMainContent focuses the main region without making it tabbable', () => {
        focusMainContent();
        const main = document.querySelector('.main-content');
        expect(document.activeElement).toBe(main);
        expect(main.getAttribute('tabindex')).toBe('-1');
    });

    it('focusMainContent is a no-op without a main region', () => {
        document.body.innerHTML = '';
        expect(() => focusMainContent()).not.toThrow();
    });

    it('yields arrows, Home/End and Enter to a focused nav link', () => {
        const link = document.querySelector('.nav-item');
        link.focus();
        for (const key of ['ArrowDown', 'ArrowUp', 'Home', 'End', 'Enter']) {
            expect(yieldsToSidebar({ key, target: link })).toBe(true);
        }
        expect(document.activeElement).toBe(link);
    });

    it('takes j and k from a focused nav link and moves focus to the content', () => {
        const link = document.querySelector('.nav-item');
        for (const key of ['j', 'k']) {
            link.focus();
            expect(yieldsToSidebar({ key, target: link })).toBe(false);
            expect(document.activeElement).toBe(document.querySelector('.main-content'));
        }
    });

    it('leaves modified j/k to the sidebar and the palette', () => {
        const link = document.querySelector('.nav-item');
        link.focus();
        expect(yieldsToSidebar({ key: 'k', metaKey: true, target: link })).toBe(true);
        expect(yieldsToSidebar({ key: 'k', ctrlKey: true, target: link })).toBe(true);
        expect(yieldsToSidebar({ key: 'j', altKey: true, target: link })).toBe(true);
        expect(document.activeElement).toBe(link);
    });

    it('never yields when focus is outside the sidebar', () => {
        const list = document.getElementById('issues-list');
        expect(yieldsToSidebar({ key: 'ArrowDown', target: list })).toBe(false);
    });
});

describe('List handlers ignore Cmd/Ctrl/Alt+key (CHT-1966)', () => {
    const LIST_KEYS = ['j', 'k', 'ArrowDown', 'ArrowUp', 'Enter', 'e', 's', 'p', 'a', 'Escape'];
    const MODIFIERS = ['metaKey', 'ctrlKey', 'altKey'];

    function common(view) {
        return {
            getCurrentView: vi.fn().mockReturnValue(view),
            getSelectedIndex: vi.fn().mockReturnValue(0),
            setSelectedIndex: vi.fn(),
            isModalOpen: vi.fn().mockReturnValue(false),
            isCommandPaletteOpen: vi.fn().mockReturnValue(false),
            isDetailViewActive: vi.fn().mockReturnValue(false),
            isInlineDropdownOpen: vi.fn().mockReturnValue(false),
        };
    }

    // Every list handler, each with an action spy per thing it can do.
    const HANDLERS = [
        ['issues', () => {
            const a = {
                ...common('issues'), viewIssue: vi.fn(), showEditIssueModal: vi.fn(),
                showInlineDropdown: vi.fn(), beforeNavigate: vi.fn(),
            };
            return [createListNavigationHandler(a), a];
        }],
        ['documents', () => {
            const a = { ...common('documents'), viewDocument: vi.fn(), showEditDocumentModal: vi.fn() };
            return [createDocListNavigationHandler(a), a];
        }],
        ['inbox', () => {
            const a = {
                ...common('inbox'), toggleInboxExpand: vi.fn(),
                collapseInboxExpand: vi.fn().mockReturnValue(false), archiveInboxEntry: vi.fn(),
            };
            return [createInboxNavigationHandler(a), a];
        }],
        ['board', () => {
            const a = { ...common('board'), viewIssue: vi.fn() };
            return [createBoardNavigationHandler(a), a];
        }],
        ['simple list', () => {
            const a = { ...common('sprints'), view: 'sprints', selector: '#sprints-list .sprint-card', open: vi.fn() };
            return [createSimpleListNavigationHandler(a), a];
        }],
    ];

    beforeEach(() => {
        Element.prototype.scrollIntoView = vi.fn();
        const issueRow = (id) => `<div class="issue-row" data-issue-id="${id}">
            <button class="status-btn"></button><button class="priority-btn"></button>
            <button class="assignee-btn"></button></div>`;
        document.body.innerHTML = `
            <div id="issues-list">${issueRow('i-1')}${issueRow('i-2')}</div>
            <div id="documents-list"><div class="list-item" data-document-id="d-1"></div>
                <div class="list-item" data-document-id="d-2"></div></div>
            <div id="inbox-list"><div class="inbox-row"></div><div class="inbox-row"></div></div>
            <div id="kanban-board"><div class="kanban-card" data-id="c-1"></div>
                <div class="kanban-card" data-id="c-2"></div></div>
            <div id="sprints-list"><div class="sprint-card"></div><div class="sprint-card"></div></div>`;
    });

    // The combinations a list or sidebar handler must leave to the browser.
    const BROWSER_COMBOS = [
        ...MODIFIERS.map((mod) => [mod, { [mod]: true }, LIST_KEYS]),
        ['ctrlKey+altKey (AltGr)', { ctrlKey: true, altKey: true }, LIST_KEYS],
        ['shiftKey', { shiftKey: true }, ['Enter', 'ArrowDown', 'ArrowUp', 'Home', 'End', ' ']],
    ];

    it('isListKey refuses Cmd/Ctrl/Alt and Shift with Enter, arrows, Home/End and Space', () => {
        for (const [label, mods, keys] of BROWSER_COMBOS) {
            for (const key of keys) expect(isListKey(makeEvent(key, mods)), `${label}+${key}`).toBe(false);
        }
        for (const key of LIST_KEYS) expect(isListKey(makeEvent(key)), key).toBe(true);
        // Shift with a printable key is a different key, not a browser chord.
        expect(isListKey(makeEvent('?', { shiftKey: true }))).toBe(true);
        expect(isListKey(makeEvent('J', { shiftKey: true }))).toBe(true);
        expect(isListKey(makeEvent('Escape', { shiftKey: true }))).toBe(true);
    });

    it('isBareKey is false with Cmd, Ctrl or Alt held and true with Shift', () => {
        expect(isBareKey(makeEvent('j'))).toBe(true);
        expect(isBareKey(makeEvent('J', { shiftKey: true }))).toBe(true);
        for (const mod of MODIFIERS) expect(isBareKey(makeEvent('j', { [mod]: true }))).toBe(false);
    });

    describe.each(HANDLERS)('%s handler', (_name, make) => {
        it('acts on a bare j (the setup reaches the switch)', () => {
            const [handler, actions] = make();
            const e = makeEvent('j');
            handler(e);
            expect(e.preventDefault).toHaveBeenCalled();
            expect(actions.setSelectedIndex).toHaveBeenCalled();
        });

        it.each(BROWSER_COMBOS)('ignores %s with its keys and leaves their default', (label, mods, keys) => {
            const [handler, actions] = make();
            for (const key of keys) {
                const e = makeEvent(key, mods);
                handler(e);
                expect(e.preventDefault, `${label}+${key}`).not.toHaveBeenCalled();
                expect(e.stopImmediatePropagation, `${label}+${key}`).not.toHaveBeenCalled();
            }
            for (const [name, fn] of Object.entries(actions)) {
                if (name === 'getCurrentView' || !vi.isMockFunction(fn)) continue;
                if (name.startsWith('is') || name.startsWith('get')) continue;
                expect(fn, name).not.toHaveBeenCalled();
            }
            expect(document.querySelector('.keyboard-selected')).toBeNull();
        });
    });

    describe('Enter on a focused link or button (Issues, Documents)', () => {
        it.each([
            ['issues', '#issues-list .issue-row', 'a'],
            ['documents', '#documents-list .list-item', 'button'],
        ])('%s: Enter on a focused control is the control\'s', (name, rowSel, tag) => {
            const [handler, actions] = HANDLERS.find(([n]) => n === name)[1]();
            const control = document.createElement(tag);
            if (tag === 'a') control.setAttribute('href', '/x');
            document.querySelector(rowSel).appendChild(control);
            const e = makeEvent('Enter', { target: control });
            handler(e);
            expect(e.preventDefault).not.toHaveBeenCalled();
            expect(actions.viewIssue ?? actions.viewDocument).not.toHaveBeenCalled();
            // Enter elsewhere still opens the selected row.
            const plain = makeEvent('Enter');
            handler(plain);
            expect(plain.preventDefault).toHaveBeenCalled();
            expect(actions.viewIssue ?? actions.viewDocument).toHaveBeenCalled();
        });
    });

    describe('sidebar handler', () => {
        let handler;
        beforeEach(() => {
            document.body.innerHTML = `
                <nav class="sidebar-nav">
                    <a href="/a" class="nav-item">A</a><a href="/b" class="nav-item">B</a>
                </nav>`;
            handler = createSidebarNavigationHandler();
            document.querySelector('.nav-item').focus();
        });

        it('moves focus on a bare ArrowDown', () => {
            const e = makeEvent('ArrowDown');
            handler(e);
            expect(e.preventDefault).toHaveBeenCalled();
            expect(document.activeElement).toBe(document.querySelectorAll('.nav-item')[1]);
        });

        it.each(BROWSER_COMBOS)('leaves %s with arrows and Home/End to the browser', (label, mods) => {
            const first = document.querySelector('.nav-item');
            for (const key of ['ArrowDown', 'ArrowUp', 'Home', 'End']) {
                const e = makeEvent(key, mods);
                handler(e);
                expect(e.preventDefault, `${label}+${key}`).not.toHaveBeenCalled();
                expect(document.activeElement, `${label}+${key}`).toBe(first);
            }
        });
    });
});
