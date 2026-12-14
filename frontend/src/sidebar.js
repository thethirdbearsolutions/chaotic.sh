/**
 * Mobile sidebar management module (CHT-1046)
 *
 * Handles sidebar toggle, close, ARIA updates, focus trap, and resize cleanup.
 * Extracted from app.js.
 */

// Shared focusable-element selector for sidebar focus trap (CHT-883)
const FOCUSABLE_SELECTOR = 'a[href], button:not([disabled]), input:not([disabled]), select:not([disabled]), textarea:not([disabled]), [tabindex]:not([tabindex="-1"])';

// The drawer holds closed dropdowns (team, user) whose items match the
// selector but are display:none, and focus() on them does nothing. Skip
// anything inside a hidden container so opening lands on a real control
// and the Tab trap wraps at the ones a person can see (CHT-1929).
function focusableIn(container) {
    return Array.from(container.querySelectorAll(FOCUSABLE_SELECTOR))
        .filter((el) => !el.closest('.hidden, [hidden]'));
}

function updateSidebarAria() {
    const isOpen = document.body.classList.contains('sidebar-open');
    const btn = document.getElementById('hamburger-btn');
    if (btn) btn.setAttribute('aria-expanded', String(isOpen));

    // On mobile, sidebar acts as a modal dialog — apply ARIA + inert dynamically (CHT-899)
    const sidebar = document.querySelector('.sidebar');
    if (sidebar) {
        if (isOpen) {
            sidebar.setAttribute('role', 'dialog');
            sidebar.setAttribute('aria-modal', 'true');
        } else {
            sidebar.removeAttribute('role');
            sidebar.removeAttribute('aria-modal');
        }
    }

    const mainContent = document.querySelector('.main-content');
    if (mainContent) {
        if (isOpen) {
            mainContent.setAttribute('inert', '');
        } else {
            mainContent.removeAttribute('inert');
        }
    }
}

export function toggleSidebar() {
    const wasOpen = document.body.classList.contains('sidebar-open');
    document.body.classList.toggle('sidebar-open');
    updateSidebarAria();
    if (wasOpen) {
        // Closing: return focus to hamburger button
        const btn = document.getElementById('hamburger-btn');
        if (btn) btn.focus();
    } else {
        // Opening: focus first focusable element in sidebar
        const sidebar = document.querySelector('.sidebar');
        if (sidebar) {
            const [firstFocusable] = focusableIn(sidebar);
            if (firstFocusable) firstFocusable.focus();
        }
    }
}

export function closeSidebar() {
    const wasOpen = document.body.classList.contains('sidebar-open');
    document.body.classList.remove('sidebar-open');
    updateSidebarAria();
    if (wasOpen) {
        const btn = document.getElementById('hamburger-btn');
        if (btn) btn.focus();
    }
}

// Focus trap for mobile sidebar (CHT-883)
// Escape is handled by keyboard.js which already calls closeSidebar()
document.addEventListener('keydown', (e) => {
    if (!document.body.classList.contains('sidebar-open')) return;
    if (e.key !== 'Tab') return;

    // CHT-1215 (review finding 4): a modal can open on top of the sidebar
    // (e.g. the sidebar's own New Issue button) without closing it. The
    // modal is the topmost layer — the same priority Escape already encodes
    // (modal > sidebar, CHT-869) — so yield Tab to ui.js's modal trap while
    // one is open, instead of yanking focus back into the sidebar.
    const modalOverlay = document.getElementById('modal-overlay');
    if (modalOverlay && !modalOverlay.classList.contains('hidden')) return;

    const sidebar = document.querySelector('.sidebar');
    if (!sidebar) return;

    const focusable = focusableIn(sidebar);
    if (focusable.length === 0) return;

    const first = focusable[0];
    const last = focusable[focusable.length - 1];

    // If focus is outside the sidebar, redirect into it
    if (!sidebar.contains(document.activeElement)) {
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

// The drawer's breakpoint, asked the way the stylesheet asks it
// (@media (max-width: 768px)). Comparing innerWidth disagreed under
// browser zoom: a 768.4px viewport is desktop to CSS but rounds to an
// innerWidth of 768 (CHT-1931).
export const MOBILE_QUERY = '(max-width: 768px)';

/**
 * Close the drawer once the viewport is no longer mobile, so
 * `sidebar-open` and the inert main content never outlive the layout
 * that shows a drawer.
 */
export function closeSidebarIfDesktop(isMobile) {
    if (!isMobile && document.body.classList.contains('sidebar-open')) {
        closeSidebar();
    }
}

const mobileQuery = typeof window.matchMedia !== 'function' ? null : window.matchMedia(MOBILE_QUERY);
if (mobileQuery && typeof mobileQuery.addEventListener === 'function') {
    mobileQuery.addEventListener('change', (e) => closeSidebarIfDesktop(e.matches));
} else if (mobileQuery && typeof mobileQuery.addListener === 'function') {
    // Safari before 14 has matchMedia but only the older addListener.
    mobileQuery.addListener((e) => closeSidebarIfDesktop(e.matches));
} else {
    // No matchMedia (an old browser, or a test DOM): the resize check.
    window.addEventListener('resize', () => closeSidebarIfDesktop(window.innerWidth <= 768));
}
