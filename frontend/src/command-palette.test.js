/**
 * Tests for command-palette.js module
 * Written BEFORE extraction per the extraction strategy.
 */

import { describe, it, expect, vi, beforeEach, afterEach } from 'vitest';

vi.mock('./event-delegation.js', () => ({
    registerActions: vi.fn(),
}));

import {
    isOpen,
    open,
    close,
    filter,
    getFiltered,
    getSelectedIndex,
    selectCommand,
    executeCommand,
    handleKeydown,
    setCommands,
    setIssueOpener,
} from './command-palette.js';

describe('command-palette module', () => {
    let mockCommands;
    let actionSpy1, actionSpy2, actionSpy3;

    beforeEach(() => {
        // Set up DOM
        document.body.innerHTML = '';

        // Create mock commands
        actionSpy1 = vi.fn();
        actionSpy2 = vi.fn();
        actionSpy3 = vi.fn();

        mockCommands = [
            { id: 'nav-home', title: 'Home', subtitle: 'Go to home', icon: '🏠', category: 'Navigation', action: actionSpy1 },
            { id: 'create-issue', title: 'Create Issue', subtitle: 'Add a new issue', icon: '➕', category: 'Create', action: actionSpy2 },
            { id: 'search', title: 'Search', subtitle: 'Find items', icon: '🔍', category: 'Actions', action: actionSpy3 },
        ];

        setCommands(mockCommands);
    });

    afterEach(() => {
        // Clean up
        close();
        document.body.innerHTML = '';
    });

    // CHT-2207: typing an issue key offers to open it, first.
    describe('opening an issue by key', () => {
        let opener;
        beforeEach(() => {
            opener = vi.fn();
            setIssueOpener(opener);
        });
        afterEach(() => setIssueOpener(null));

        it('offers "Open KEY-N" first for a key, in any case, and opens it', () => {
            filter('eng-07');
            const first = getFiltered()[0];
            expect(first.title).toBe('Open ENG-7');
            executeCommand(0);
            expect(opener).toHaveBeenCalledWith('ENG-7');
        });

        it('keeps the matching commands after it', () => {
            setCommands([...mockCommands, { id: 'x', title: 'ENG-1 notes', subtitle: '', icon: '', category: 'Docs', action: vi.fn() }]);
            filter('ENG-1');
            expect(getFiltered().map(c => c.id)).toEqual(['open-issue', 'x']);
        });

        it('offers nothing for text that is not a key', () => {
            for (const q of ['eng', 'eng-', '-7', 'eng 7', 'en g-7', 'home']) {
                filter(q);
                expect(getFiltered().some(c => c.id === 'open-issue')).toBe(false);
            }
        });

        it('offers nothing when no opener is set', () => {
            setIssueOpener(null);
            filter('ENG-7');
            expect(getFiltered()).toEqual([]);
        });

        // Found in the CHT-2207 loop: hovering re-rendered the list on
        // every mouseover, replacing the item under the pointer, so a
        // click never landed on any command.
        it('hovering the selected item does not redraw the list', () => {
            setIssueOpener(null);
            open();
            const first = document.querySelector('[data-command-index="0"]');
            first.dispatchEvent(new MouseEvent('mousemove', { bubbles: true }));
            expect(document.querySelector('[data-command-index="0"]')).toBe(first);
            const second = document.querySelector('[data-command-index="1"]');
            second.dispatchEvent(new MouseEvent('mousemove', { bubbles: true }));
            expect(getSelectedIndex()).toBe(1);
        });

        // PR #615 review I2: a pointer resting over the list (mouseover
        // from a redraw, no movement) doesn't take the selection.
        it('a resting pointer does not steal the selection from the keyboard', () => {
            setCommands([...mockCommands, { id: 'n', title: 'ENG-7 notes', subtitle: '', icon: '', category: 'Docs', action: vi.fn() }]);
            open();
            filter('eng-7');
            const items = document.querySelectorAll('[data-action="execute-command"]');
            expect(items.length).toBe(2);
            items[1].dispatchEvent(new MouseEvent('mouseover', { bubbles: true }));
            expect(getSelectedIndex()).toBe(0);
            handleKeydown(new KeyboardEvent('keydown', { key: 'Enter' }));
            expect(opener).toHaveBeenCalledWith('ENG-7');
        });

        it('offers nothing for a key the viewer has no project for', () => {
            setIssueOpener(opener, (key) => key === 'ENG');
            filter('utf-8');
            expect(getFiltered().some(c => c.id === 'open-issue')).toBe(false);
            filter('eng-8');
            expect(getFiltered()[0].title).toBe('Open ENG-8');
        });

        it('keeps the number as typed, without float rounding, and drops leading zeros', () => {
            filter('eng-000000123');
            expect(getFiltered()[0].title).toBe('Open ENG-123');
            filter('eng-0');
            expect(getFiltered()[0].title).toBe('Open ENG-0');
            filter('eng-1234567890');
            expect(getFiltered().some(c => c.id === 'open-issue')).toBe(false);
            filter('e-1');
            expect(getFiltered().some(c => c.id === 'open-issue')).toBe(false);
        });

        // PR #615 review M5: list positions and the commands they run agree.
        it('lists matches grouped by category in the order they run', () => {
            setCommands([
                { id: 'a', title: 'Alpha go', subtitle: '', icon: '', category: 'Navigation', action: vi.fn() },
                { id: 'b', title: 'Beta go', subtitle: '', icon: '', category: 'Create', action: vi.fn() },
                { id: 'c', title: 'Gamma go', subtitle: '', icon: '', category: 'Navigation', action: vi.fn() },
            ]);
            document.body.innerHTML = '<div id="command-results"></div>';
            filter('go');
            expect(getFiltered().map(c => c.id)).toEqual(['a', 'c', 'b']);
            const rendered = [...document.querySelectorAll('.command-item-title')].map(e => e.textContent);
            expect(rendered).toEqual(['Alpha go', 'Gamma go', 'Beta go']);
        });

        it('escapes command text', () => {
            setCommands([{ id: 'x', title: '<b>x</b>', subtitle: '&', icon: '', category: '<i>c</i>', action: vi.fn() }]);
            document.body.innerHTML = '<div id="command-results"></div>';
            filter('x');
            expect(document.getElementById('command-results').innerHTML).toContain('&lt;b&gt;x&lt;/b&gt;');
        });

        it('renders the entry instead of "No commands found"', () => {
            document.body.innerHTML = '<div id="command-results"></div>';
            filter('OPS-12');
            const html = document.getElementById('command-results').innerHTML;
            expect(html).toContain('Open OPS-12');
            expect(html).not.toContain('No commands found');
        });
    });

    describe('isOpen', () => {
        it('returns false initially', () => {
            expect(isOpen()).toBe(false);
        });

        it('returns true after opening', () => {
            open();
            expect(isOpen()).toBe(true);
        });

        it('returns false after closing', () => {
            open();
            close();
            expect(isOpen()).toBe(false);
        });
    });

    describe('open', () => {
        it('creates overlay element', () => {
            open();
            const overlay = document.getElementById('command-palette-overlay');
            expect(overlay).not.toBeNull();
        });

        it('renders all commands initially', () => {
            open();
            const results = document.getElementById('command-results');
            expect(results.innerHTML).toContain('Home');
            expect(results.innerHTML).toContain('Create Issue');
            expect(results.innerHTML).toContain('Search');
        });

        it('does nothing if already open', () => {
            open();
            const _overlay1 = document.getElementById('command-palette-overlay');
            open();
            const overlays = document.querySelectorAll('#command-palette-overlay');
            expect(overlays.length).toBe(1);
        });

        it('groups commands by category', () => {
            open();
            const results = document.getElementById('command-results');
            expect(results.innerHTML).toContain('Navigation');
            expect(results.innerHTML).toContain('Create');
            expect(results.innerHTML).toContain('Actions');
        });
    });

    describe('close', () => {
        it('removes overlay element', () => {
            open();
            close();
            const overlay = document.getElementById('command-palette-overlay');
            expect(overlay).toBeNull();
        });

        it('does nothing if not open', () => {
            // Should not throw
            close();
            expect(isOpen()).toBe(false);
        });
    });

    describe('filter', () => {
        beforeEach(() => {
            open();
        });

        it('filters commands by title', () => {
            filter('home');
            expect(getFiltered()).toHaveLength(1);
            expect(getFiltered()[0].id).toBe('nav-home');
        });

        it('filters commands by subtitle', () => {
            filter('new issue');
            expect(getFiltered()).toHaveLength(1);
            expect(getFiltered()[0].id).toBe('create-issue');
        });

        it('filters commands by category', () => {
            filter('navigation');
            expect(getFiltered()).toHaveLength(1);
            expect(getFiltered()[0].id).toBe('nav-home');
        });

        it('is case insensitive', () => {
            filter('HOME');
            expect(getFiltered()).toHaveLength(1);
            expect(getFiltered()[0].id).toBe('nav-home');
        });

        it('shows all commands for empty query', () => {
            filter('');
            expect(getFiltered()).toHaveLength(3);
        });

        it('resets selection to first item', () => {
            selectCommand(2);
            filter('home');
            expect(getSelectedIndex()).toBe(0);
        });

        it('updates the rendered results', () => {
            filter('home');
            const results = document.getElementById('command-results');
            expect(results.innerHTML).toContain('Home');
            expect(results.innerHTML).not.toContain('Create Issue');
        });

        it('shows empty state when no matches', () => {
            filter('xyz123');
            const results = document.getElementById('command-results');
            expect(results.innerHTML).toContain('No commands found');
        });
    });

    describe('selectCommand', () => {
        beforeEach(() => {
            open();
        });

        it('updates selected index', () => {
            selectCommand(1);
            expect(getSelectedIndex()).toBe(1);
        });

        it('updates selected class in DOM', () => {
            selectCommand(1);
            const items = document.querySelectorAll('.command-item');
            expect(items[0].classList.contains('selected')).toBe(false);
            expect(items[1].classList.contains('selected')).toBe(true);
        });
    });

    describe('executeCommand', () => {
        beforeEach(() => {
            open();
        });

        it('calls action of selected command', () => {
            executeCommand(0);
            expect(actionSpy1).toHaveBeenCalled();
        });

        it('closes palette after execution', () => {
            executeCommand(0);
            expect(isOpen()).toBe(false);
        });

        it('does nothing for invalid index', () => {
            executeCommand(99);
            expect(actionSpy1).not.toHaveBeenCalled();
            expect(actionSpy2).not.toHaveBeenCalled();
        });
    });

    describe('handleKeydown', () => {
        beforeEach(() => {
            open();
        });

        it('ArrowDown moves selection down', () => {
            const e = { key: 'ArrowDown', preventDefault: vi.fn() };
            handleKeydown(e);
            expect(getSelectedIndex()).toBe(1);
            expect(e.preventDefault).toHaveBeenCalled();
        });

        it('ArrowDown stops at last item', () => {
            selectCommand(2);
            const e = { key: 'ArrowDown', preventDefault: vi.fn() };
            handleKeydown(e);
            expect(getSelectedIndex()).toBe(2);
        });

        it('ArrowUp moves selection up', () => {
            selectCommand(2);
            const e = { key: 'ArrowUp', preventDefault: vi.fn() };
            handleKeydown(e);
            expect(getSelectedIndex()).toBe(1);
            expect(e.preventDefault).toHaveBeenCalled();
        });

        it('ArrowUp stops at first item', () => {
            const e = { key: 'ArrowUp', preventDefault: vi.fn() };
            handleKeydown(e);
            expect(getSelectedIndex()).toBe(0);
        });

        it('Enter executes selected command', () => {
            selectCommand(1);
            const e = { key: 'Enter', preventDefault: vi.fn() };
            handleKeydown(e);
            expect(actionSpy2).toHaveBeenCalled();
            expect(e.preventDefault).toHaveBeenCalled();
        });

        it('Escape closes palette', () => {
            const e = { key: 'Escape', preventDefault: vi.fn() };
            handleKeydown(e);
            expect(isOpen()).toBe(false);
            expect(e.preventDefault).toHaveBeenCalled();
        });

        it('ignores other keys', () => {
            const e = { key: 'a', preventDefault: vi.fn() };
            handleKeydown(e);
            expect(e.preventDefault).not.toHaveBeenCalled();
        });
    });

    describe('overlay click', () => {
        it('closes on overlay click (not palette click)', () => {
            open();
            const overlay = document.getElementById('command-palette-overlay');

            // Simulate click on overlay (target === overlay)
            const clickEvent = new MouseEvent('click', { bubbles: true });
            Object.defineProperty(clickEvent, 'target', { value: overlay });
            overlay.onclick(clickEvent);

            expect(isOpen()).toBe(false);
        });
    });
});
