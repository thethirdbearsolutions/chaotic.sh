import { describe, it, expect, beforeEach, vi } from 'vitest';
import { toggleSidebar, closeSidebar, closeSidebarIfDesktop, MOBILE_QUERY } from './sidebar.js';

describe('sidebar ARIA dialog semantics (CHT-899)', () => {
    let sidebar;
    let mainContent;
    let hamburgerBtn;

    beforeEach(() => {
        document.body.className = '';
        document.body.innerHTML = `
            <button id="hamburger-btn"></button>
            <aside class="sidebar" aria-label="Navigation">
                <a href="/home">Home</a>
                <a href="/settings">Settings</a>
            </aside>
            <div class="sidebar-backdrop"></div>
            <div class="main-content">
                <input type="text" />
            </div>
        `;
        sidebar = document.querySelector('.sidebar');
        mainContent = document.querySelector('.main-content');
        hamburgerBtn = document.getElementById('hamburger-btn');
    });

    it('does not have role="dialog" when sidebar is closed', () => {
        expect(sidebar.hasAttribute('role')).toBe(false);
        expect(sidebar.hasAttribute('aria-modal')).toBe(false);
    });

    it('applies role="dialog" and aria-modal when sidebar opens', () => {
        toggleSidebar();
        expect(sidebar.getAttribute('role')).toBe('dialog');
        expect(sidebar.getAttribute('aria-modal')).toBe('true');
    });

    it('removes role="dialog" and aria-modal when sidebar closes', () => {
        toggleSidebar(); // open
        toggleSidebar(); // close
        expect(sidebar.hasAttribute('role')).toBe(false);
        expect(sidebar.hasAttribute('aria-modal')).toBe(false);
    });

    it('sets inert on main-content when sidebar opens', () => {
        toggleSidebar();
        expect(mainContent.hasAttribute('inert')).toBe(true);
    });

    it('removes inert from main-content when sidebar closes', () => {
        toggleSidebar(); // open
        toggleSidebar(); // close
        expect(mainContent.hasAttribute('inert')).toBe(false);
    });

    it('removes inert via closeSidebar()', () => {
        toggleSidebar(); // open
        closeSidebar();
        expect(mainContent.hasAttribute('inert')).toBe(false);
        expect(sidebar.hasAttribute('role')).toBe(false);
    });

    it('sets aria-expanded on hamburger button', () => {
        toggleSidebar();
        expect(hamburgerBtn.getAttribute('aria-expanded')).toBe('true');
        toggleSidebar();
        expect(hamburgerBtn.getAttribute('aria-expanded')).toBe('false');
    });

    it('handles missing main-content gracefully', () => {
        mainContent.remove();
        expect(() => toggleSidebar()).not.toThrow();
        expect(sidebar.getAttribute('role')).toBe('dialog');
    });

    it('handles missing sidebar gracefully', () => {
        sidebar.remove();
        expect(() => toggleSidebar()).not.toThrow();
    });
});

describe('sidebar focus skips hidden dropdown items (CHT-1929)', () => {
    beforeEach(() => {
        document.body.className = '';
        document.body.innerHTML = `
            <button id="hamburger-btn"></button>
            <aside class="sidebar">
                <div id="team-dropdown" class="dropdown hidden">
                    <button class="dropdown-item">Team A</button>
                </div>
                <a href="/home" id="first-visible">Home</a>
                <a href="/settings" id="last-visible">Settings</a>
                <div id="user-dropdown" class="dropdown hidden">
                    <button class="dropdown-item">Sign Out</button>
                </div>
            </aside>
            <div class="main-content"></div>
        `;
    });

    it('focuses the first visible control on open, not a hidden dropdown item', () => {
        toggleSidebar();
        expect(document.activeElement.id).toBe('first-visible');
    });

    it('wraps Tab from the last visible control to the first', () => {
        toggleSidebar();
        document.getElementById('last-visible').focus();
        const e = new KeyboardEvent('keydown', { key: 'Tab', bubbles: true, cancelable: true });
        document.dispatchEvent(e);
        expect(e.defaultPrevented).toBe(true);
        expect(document.activeElement.id).toBe('first-visible');
    });

    it('skips controls inside a [hidden] container', () => {
        document.querySelector('.sidebar').insertAdjacentHTML('afterbegin',
            '<div hidden><button id="hidden-attr">Hidden</button></div>');
        toggleSidebar();
        expect(document.activeElement.id).toBe('first-visible');
    });

    it('includes the items of an open dropdown', () => {
        document.getElementById('team-dropdown').classList.remove('hidden');
        toggleSidebar();
        expect(document.activeElement.textContent).toBe('Team A');
    });

    it('wraps Shift+Tab from the first visible control to the last', () => {
        toggleSidebar();
        const e = new KeyboardEvent('keydown', { key: 'Tab', shiftKey: true, bubbles: true, cancelable: true });
        document.dispatchEvent(e);
        expect(e.defaultPrevented).toBe(true);
        expect(document.activeElement.id).toBe('last-visible');
    });
});


describe('closing the drawer at the breakpoint (CHT-1931)', () => {
    beforeEach(() => {
        document.body.className = '';
        document.body.innerHTML = `
            <button id="hamburger-btn"></button>
            <aside class="sidebar"><a href="/home">Home</a></aside>
            <div class="sidebar-backdrop"></div>
            <div class="main-content"></div>
        `;
    });

    it('asks the same media query as the stylesheet', async () => {
        // The drawer's rules sit in this block of style.css; if the CSS
        // breakpoint moves, this fails until MOBILE_QUERY follows it.
        const fs = await import('fs');
        const path = await import('path');
        const css = fs.readFileSync(path.resolve(__dirname, '../static/css/style.css'), 'utf-8');
        const block = css.slice(css.indexOf(`@media ${MOBILE_QUERY}`));
        expect(css).toContain(`@media ${MOBILE_QUERY}`);
        expect(css.match(/@media \(max-width: 768px\)[^@]*\.sidebar-open/s)).not.toBeNull();
        expect(block.length).toBeGreaterThan(0);
    });

    it('closes an open drawer when the query stops matching', () => {
        toggleSidebar();
        expect(document.body.classList.contains('sidebar-open')).toBe(true);
        closeSidebarIfDesktop(false);
        expect(document.body.classList.contains('sidebar-open')).toBe(false);
        expect(document.querySelector('.main-content').hasAttribute('inert')).toBe(false);
    });

    it('keeps it open while the query still matches', () => {
        toggleSidebar();
        closeSidebarIfDesktop(true);
        expect(document.body.classList.contains('sidebar-open')).toBe(true);
    });

    it('listens to the media query, not to innerWidth, when matchMedia exists', async () => {
        const listeners = [];
        const matchMedia = vi.fn(() => ({ matches: true, addEventListener: (type, fn) => listeners.push([type, fn]) }));
        vi.stubGlobal('matchMedia', matchMedia);
        let fresh;
        try {
            fresh = await import('./sidebar.js?matchmedia');
        } finally {
            vi.unstubAllGlobals();
        }
        expect(matchMedia).toHaveBeenCalledWith(MOBILE_QUERY);
        expect(listeners.map(([type]) => type)).toEqual(['change']);
        // A zoomed 768.4px viewport: innerWidth reads 768, the query does
        // not match, and the drawer closes.
        fresh.toggleSidebar();
        listeners[0][1]({ matches: false });
        expect(document.body.classList.contains('sidebar-open')).toBe(false);
    });

    it('uses addListener where only that exists (Safari before 14)', async () => {
        const listeners = [];
        const matchMedia = vi.fn(() => ({ matches: true, addListener: (fn) => listeners.push(fn) }));
        vi.stubGlobal('matchMedia', matchMedia);
        let fresh;
        try {
            fresh = await import('./sidebar.js?addlistener');
        } finally {
            vi.unstubAllGlobals();
        }
        expect(listeners).toHaveLength(1);
        fresh.toggleSidebar();
        listeners[0]({ matches: false });
        expect(document.body.classList.contains('sidebar-open')).toBe(false);
    });
});
