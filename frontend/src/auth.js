/**
 * Authentication module for Chaotic frontend
 * Handles login, signup, logout, and user display
 */

import { principalBadge } from './principal.js';
import { api } from './api.js';
import { showToast, showApiError } from './ui.js';
import { escapeAttr } from './utils.js';
import { initialOf } from './initials.js';
import { getCurrentUser, setCurrentUser, setCurrentTeam } from './state.js';
import { initApp } from './init.js';

// DOM element references (cached on first use)
let authScreen = null;
let mainScreen = null;
let loginForm = null;
let signupForm = null;

/**
 * Initialize DOM element references
 */
function initElements() {
  if (!authScreen) {
    authScreen = document.getElementById('auth-screen');
    mainScreen = document.getElementById('main-screen');
    loginForm = document.getElementById('login-form');
    signupForm = document.getElementById('signup-form');
  }
}

/**
 * Show the authentication screen
 */
export function showAuthScreen() {
  initElements();
  if (authScreen) authScreen.classList.remove('hidden');
  if (mainScreen) mainScreen.classList.add('hidden');
}

/**
 * Show the main application screen
 */
export function showMainScreen() {
  initElements();
  if (authScreen) authScreen.classList.add('hidden');
  if (mainScreen) mainScreen.classList.remove('hidden');
}

/**
 * Show the login form
 */
export function showLogin() {
  initElements();
  if (loginForm) loginForm.classList.remove('hidden');
  if (signupForm) signupForm.classList.add('hidden');
}

/**
 * Show the signup form
 */
export function showSignup() {
  initElements();
  if (loginForm) loginForm.classList.add('hidden');
  if (signupForm) signupForm.classList.remove('hidden');
}

/**
 * Handle login form submission
 * @param {Event} event - Form submit event
 */
export async function handleLogin(event) {
  event.preventDefault();
  const email = document.getElementById('login-email').value;
  const password = document.getElementById('login-password').value;

  try {
    await api.login(email, password);
    setCurrentUser(await api.getMe());
    // Call app's initApp for full initialization
    await initApp();
    showToast('Welcome back!', 'success');
  } catch (e) {
    showApiError('log in', e);
  }
  return false;
}

/**
 * Show or hide the signup form's code field (CHT-1793). The server
 * answers `email_registered_mailed` to a signup for an address another
 * account holds, after mailing that address: the mail has a code when
 * the account can be replaced, and the same signup sent again with it
 * takes the address. `message` is the server's explanation.
 * @param {string|null} message - shown above the field; null hides it
 */
export function showSignupCode(message) {
  const group = document.getElementById('signup-code-group');
  const hint = document.getElementById('signup-code-hint');
  const input = document.getElementById('signup-code');
  if (!group) return;
  if (message === null) {
    group.classList.add('hidden');
    if (input) input.value = '';
    return;
  }
  if (hint) hint.textContent = message;
  group.classList.remove('hidden');
  if (input) input.focus();
}

/**
 * Handle signup form submission
 * @param {Event} event - Form submit event
 */
export async function handleSignup(event) {
  event.preventDefault();
  const name = document.getElementById('signup-name').value;
  const email = document.getElementById('signup-email').value;
  const password = document.getElementById('signup-password').value;
  const codeGroup = document.getElementById('signup-code-group');
  const code = codeGroup && !codeGroup.classList.contains('hidden')
    ? document.getElementById('signup-code')?.value.trim()
    : '';

  try {
    if (code) {
      await api.signup(name, email, password, code);
    } else {
      await api.signup(name, email, password);
    }
    await api.login(email, password);
    setCurrentUser(await api.getMe());
    showSignupCode(null);
    // Call app's initApp for full initialization
    await initApp();
    showToast('Account created successfully!', 'success');
  } catch (e) {
    if (e?.detail?.error_code === 'email_registered_mailed') {
      showSignupCode(e.message);
    } else {
      showApiError('sign up', e);
    }
  }
  return false;
}

/**
 * Log out the current user
 */
export function logout() {
  api.logout();
  setCurrentUser(null);
  setCurrentTeam(null);
  showAuthScreen();
  showToast('Signed out', 'success');
}

/**
 * Check if an avatar URL is an image (vs emoji)
 * @param {string} avatar - Avatar URL or emoji
 * @returns {boolean}
 */
export function isImageAvatar(avatar) {
  // utils.isImageAvatar's rule, uploaded pictures (CHT-1992) included.
  // Same sources as utils.isImageAvatar (CHT-2003).
  return (
    typeof avatar === 'string' &&
    (avatar.startsWith('https://') ||
      /^data:image\/(?:png|jpeg|webp|gif);base64,/.test(avatar) ||
      /^\/api\/avatars\/[0-9a-f]{64}$/.test(avatar))
  );
}

/**
 * Update the user info display in the header
 */
export function updateUserInfo() {
  const user = getCurrentUser();
  if (!user) return;

  const nameEl = document.getElementById('user-name');
  if (nameEl) {
    nameEl.textContent = user.name;
    // Agent indicator (CHT-1304): a small badge next to the name,
    // rendered as a sibling so it never clobbers user-name's textContent.
    const existingBadge = nameEl.parentElement?.querySelector('.badge-agent');
    if (existingBadge) existingBadge.remove();
    if (user.is_agent) {
      nameEl.insertAdjacentHTML('afterend', principalBadge(user));
    }
  }

  const avatarEl = document.getElementById('user-avatar');
  if (avatarEl) {
    // utils.shownAvatar's rule: a URL we do not load is not shown as text
    // either (CHT-2003).
    const raw = user.avatar_url;
    const avatar = raw && !isImageAvatar(raw)
      && (/^[a-z][a-z0-9+.-]*:[\\/]{2}/i.test(raw) || /^data:/i.test(raw) || /^[\\/]/.test(raw)) ? null : raw;
    if (avatar) {
      if (isImageAvatar(avatar)) {
        avatarEl.className = 'avatar-small';
        avatarEl.innerHTML = `<img class="avatar-img" src="${escapeAttr(avatar)}" alt="${escapeAttr(user.name)}" data-initial="${escapeAttr(initialOf(user.name || '', 'U'))}">`;
      } else {
        avatarEl.className = 'avatar-small avatar-emoji';
        avatarEl.textContent = avatar;
      }
    } else {
      // Default: first letter of name
      avatarEl.className = 'avatar-small';
      // A whole grapheme, so an emoji-first name shows the emoji (CHT-2005).
      avatarEl.textContent = initialOf(user.name);
    }
  }
}

/**
 * Initialize auth event listeners (CHT-1057)
 * Replaces inline onclick/onsubmit handlers in the HTML template.
 */
export function initAuth() {
  initElements();

  const loginFormEl = loginForm?.querySelector('form');
  if (loginFormEl) {
    loginFormEl.addEventListener('submit', (e) => handleLogin(e));
  }

  const signupFormEl = signupForm?.querySelector('form');
  if (signupFormEl) {
    signupFormEl.addEventListener('submit', (e) => handleSignup(e));
  }
  // A code is for the address it was mailed to (CHT-1793).
  const signupEmail = document.getElementById('signup-email');
  if (signupEmail) {
    signupEmail.addEventListener('input', () => showSignupCode(null));
  }

  // "Sign up" / "Sign in" toggle links
  const signupLink = loginForm?.querySelector('.auth-switch a');
  if (signupLink) {
    signupLink.addEventListener('click', (e) => {
      e.preventDefault();
      showSignup();
    });
  }

  const loginLink = signupForm?.querySelector('.auth-switch a');
  if (loginLink) {
    loginLink.addEventListener('click', (e) => {
      e.preventDefault();
      showLogin();
    });
  }
}

