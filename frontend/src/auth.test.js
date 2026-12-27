import { describe, it, expect, beforeEach, vi } from 'vitest';
import { getCurrentTeam, setCurrentTeam, getCurrentUser, setCurrentUser } from './state.js';

const mockInitApp = vi.fn().mockResolvedValue(undefined);
vi.mock('./init.js', () => ({
  initApp: (...args) => mockInitApp(...args),
}));

// Mock the api module
vi.mock('./api.js', () => ({
  api: {
    login: vi.fn(),
    signup: vi.fn(),
    getMe: vi.fn(),
    logout: vi.fn(),
    setToken: vi.fn(),
    getToken: vi.fn(),
  },
}));

// Mock the ui module
vi.mock('./ui.js', () => ({
    showApiError: vi.fn(),
  showToast: vi.fn(),
}));

// Mock the utils module
vi.mock('./utils.js', () => ({
  escapeHtml: vi.fn((str) => str),
  escapeAttr: vi.fn((str) => str),
  renderAgentBadge: vi.fn((isAgent) =>
    isAgent ? '<span class="badge badge-agent" title="AI agent">agent</span>' : ''
  ),
  renderPrincipalBadge: vi.fn((p) =>
    p?.is_agent ? '<span class="badge badge-agent" title="AI agent">agent</span>' : ''
  ),
  renderAvatar: vi.fn(() => ''),
}));

import { api } from './api.js';
import { showToast, showApiError } from './ui.js';

// Set up DOM before importing auth module
document.body.innerHTML = `
  <div id="auth-screen" class="hidden"></div>
  <div id="main-screen"></div>
  <form id="login-form" class="hidden"></form>
  <form id="signup-form"></form>
  <input id="login-email" type="email">
  <input id="login-password" type="password">
  <input id="signup-name" type="text">
  <input id="signup-email" type="email">
  <input id="signup-password" type="password">
  <div id="signup-code-group" class="hidden">
    <p id="signup-code-hint"></p>
    <input id="signup-code" type="text">
  </div>
  <div id="user-name"></div>
  <div id="user-avatar"></div>
`;

import {
  showAuthScreen,
  showMainScreen,
  showLogin,
  showSignup,
  handleLogin,
  handleSignup,
  showSignupCode,
  logout,
  updateUserInfo,
  isImageAvatar,
} from './auth.js';

describe('DOM element caching', () => {
  it('caches DOM elements after first call to showAuthScreen', () => {
    const originalGetElementById = document.getElementById;
    let getElementByIdCallCount = 0;

    // Spy on getElementById to count calls
    document.getElementById = vi.fn((id) => {
      getElementByIdCallCount++;
      return originalGetElementById.call(document, id);
    });

    // First call should query DOM elements
    showAuthScreen();
    const firstCallCount = getElementByIdCallCount;
    expect(firstCallCount).toBeGreaterThan(0);

    // Reset counter
    getElementByIdCallCount = 0;

    // Second call should use cached elements (no new getElementById calls)
    showAuthScreen();
    expect(getElementByIdCallCount).toBe(0);

    // Restore original
    document.getElementById = originalGetElementById;
  });

  it('caches elements across different auth functions', () => {
    const originalGetElementById = document.getElementById;
    let getElementByIdCallCount = 0;

    document.getElementById = vi.fn((id) => {
      getElementByIdCallCount++;
      return originalGetElementById.call(document, id);
    });

    // First call initializes cache
    showAuthScreen();
    const _firstCallCount = getElementByIdCallCount;

    // Reset counter
    getElementByIdCallCount = 0;

    // Subsequent calls to other functions should use cache
    showMainScreen();
    showLogin();
    showSignup();
    expect(getElementByIdCallCount).toBe(0);

    // Restore original
    document.getElementById = originalGetElementById;
  });
});

describe('showAuthScreen', () => {
  beforeEach(() => {
    document.getElementById('auth-screen').classList.add('hidden');
    document.getElementById('main-screen').classList.remove('hidden');
  });

  it('shows auth screen and hides main screen', () => {
    showAuthScreen();
    expect(
      document.getElementById('auth-screen').classList.contains('hidden')
    ).toBe(false);
    expect(
      document.getElementById('main-screen').classList.contains('hidden')
    ).toBe(true);
  });
});

describe('showMainScreen', () => {
  beforeEach(() => {
    document.getElementById('auth-screen').classList.remove('hidden');
    document.getElementById('main-screen').classList.add('hidden');
  });

  it('shows main screen and hides auth screen', () => {
    showMainScreen();
    expect(
      document.getElementById('auth-screen').classList.contains('hidden')
    ).toBe(true);
    expect(
      document.getElementById('main-screen').classList.contains('hidden')
    ).toBe(false);
  });
});

describe('showLogin', () => {
  beforeEach(() => {
    document.getElementById('login-form').classList.add('hidden');
    document.getElementById('signup-form').classList.remove('hidden');
  });

  it('shows login form and hides signup form', () => {
    showLogin();
    expect(
      document.getElementById('login-form').classList.contains('hidden')
    ).toBe(false);
    expect(
      document.getElementById('signup-form').classList.contains('hidden')
    ).toBe(true);
  });
});

describe('showSignup', () => {
  beforeEach(() => {
    document.getElementById('login-form').classList.remove('hidden');
    document.getElementById('signup-form').classList.add('hidden');
  });

  it('shows signup form and hides login form', () => {
    showSignup();
    expect(
      document.getElementById('login-form').classList.contains('hidden')
    ).toBe(true);
    expect(
      document.getElementById('signup-form').classList.contains('hidden')
    ).toBe(false);
  });
});

describe('handleLogin', () => {
  beforeEach(() => {
    document.getElementById('login-email').value = 'test@example.com';
    document.getElementById('login-password').value = 'password123';
    vi.clearAllMocks();
    setCurrentUser(null);
    mockInitApp.mockClear();
    localStorage.clear();

    // Mock login to call setToken like the real API does
    api.login.mockImplementation(async (_email, _password) => {
      const result = { access_token: 'token123' };
      api.setToken(result.access_token);
      return result;
    });
  });

  it('prevents default form submission', async () => {
    const event = { preventDefault: vi.fn() };
    api.login.mockResolvedValue({ access_token: 'token123' });
    api.getMe.mockResolvedValue({ id: 1, name: 'Test User' });

    await handleLogin(event);
    expect(event.preventDefault).toHaveBeenCalled();
  });

  it('calls api.login with email and password', async () => {
    const event = { preventDefault: vi.fn() };
    api.login.mockResolvedValue({ access_token: 'token123' });
    api.getMe.mockResolvedValue({ id: 1, name: 'Test User' });

    await handleLogin(event);
    expect(api.login).toHaveBeenCalledWith('test@example.com', 'password123');
  });

  it('fetches current user after login', async () => {
    const event = { preventDefault: vi.fn() };
    const mockUser = { id: 1, name: 'Test User', email: 'test@example.com' };
    api.login.mockResolvedValue({ access_token: 'token123' });
    api.getMe.mockResolvedValue(mockUser);

    await handleLogin(event);
    expect(api.getMe).toHaveBeenCalled();
    expect(getCurrentUser()).toEqual(mockUser);
  });

  it('calls initApp after login', async () => {
    const event = { preventDefault: vi.fn() };
    api.login.mockResolvedValue({ access_token: 'token123' });
    api.getMe.mockResolvedValue({ id: 1, name: 'Test User' });

    await handleLogin(event);
    expect(mockInitApp).toHaveBeenCalled();
  });

  it('shows success toast on successful login', async () => {
    const event = { preventDefault: vi.fn() };
    api.login.mockResolvedValue({ access_token: 'token123' });
    api.getMe.mockResolvedValue({ id: 1, name: 'Test User' });

    await handleLogin(event);
    expect(showToast).toHaveBeenCalledWith('Welcome back!', 'success');
  });

  it('shows error toast on login failure', async () => {
    const event = { preventDefault: vi.fn() };
    api.login.mockRejectedValue(new Error('Invalid credentials'));

    await handleLogin(event);
    expect(showApiError).toHaveBeenCalledWith('log in', expect.objectContaining({ message: 'Invalid credentials' }));
  });

  it('does not set currentUser on error', async () => {
    const event = { preventDefault: vi.fn() };
    api.login.mockRejectedValue(new Error('Invalid credentials'));

    await handleLogin(event);
    expect(getCurrentUser()).toBeNull();
  });

  it('returns false', async () => {
    const event = { preventDefault: vi.fn() };
    api.getMe.mockResolvedValue({ id: 1, name: 'Test User' });

    const result = await handleLogin(event);
    expect(result).toBe(false);
  });

  it('calls setToken with the access token from login response', async () => {
    const event = { preventDefault: vi.fn() };
    api.getMe.mockResolvedValue({ id: 1, name: 'Test User' });

    await handleLogin(event);
    expect(api.setToken).toHaveBeenCalledWith('token123');
  });

  it('stores token in localStorage on successful login', async () => {
    const event = { preventDefault: vi.fn() };
    api.getMe.mockResolvedValue({ id: 1, name: 'Test User' });

    // Mock setToken to actually store in localStorage like the real implementation
    api.setToken.mockImplementation((token) => {
      if (token) {
        localStorage.setItem('chaotic_token', token);
      }
    });

    await handleLogin(event);
    expect(localStorage.getItem('chaotic_token')).toBe('token123');
  });
});

describe('handleSignup', () => {
  beforeEach(() => {
    document.getElementById('signup-name').value = 'Test User';
    document.getElementById('signup-email').value = 'test@example.com';
    document.getElementById('signup-password').value = 'password123';
    vi.clearAllMocks();
    setCurrentUser(null);
    mockInitApp.mockClear();
    localStorage.clear();

    // Mock login to call setToken like the real API does
    api.login.mockImplementation(async (_email, _password) => {
      const result = { access_token: 'token123' };
      api.setToken(result.access_token);
      return result;
    });
  });

  it('prevents default form submission', async () => {
    const event = { preventDefault: vi.fn() };
    api.signup.mockResolvedValue({ id: 1 });
    api.login.mockResolvedValue({ access_token: 'token123' });
    api.getMe.mockResolvedValue({ id: 1, name: 'Test User' });

    await handleSignup(event);
    expect(event.preventDefault).toHaveBeenCalled();
  });

  it('calls api.signup with name, email, and password', async () => {
    const event = { preventDefault: vi.fn() };
    api.signup.mockResolvedValue({ id: 1 });
    api.login.mockResolvedValue({ access_token: 'token123' });
    api.getMe.mockResolvedValue({ id: 1, name: 'Test User' });

    await handleSignup(event);
    expect(api.signup).toHaveBeenCalledWith(
      'Test User',
      'test@example.com',
      'password123'
    );
  });

  it('logs in after successful signup', async () => {
    const event = { preventDefault: vi.fn() };
    api.signup.mockResolvedValue({ id: 1 });
    api.login.mockResolvedValue({ access_token: 'token123' });
    api.getMe.mockResolvedValue({ id: 1, name: 'Test User' });

    await handleSignup(event);
    expect(api.login).toHaveBeenCalledWith('test@example.com', 'password123');
  });

  it('fetches current user after signup and login', async () => {
    const event = { preventDefault: vi.fn() };
    const mockUser = { id: 1, name: 'Test User', email: 'test@example.com' };
    api.signup.mockResolvedValue({ id: 1 });
    api.login.mockResolvedValue({ access_token: 'token123' });
    api.getMe.mockResolvedValue(mockUser);

    await handleSignup(event);
    expect(api.getMe).toHaveBeenCalled();
    expect(getCurrentUser()).toEqual(mockUser);
  });

  it('calls initApp after signup', async () => {
    const event = { preventDefault: vi.fn() };
    api.signup.mockResolvedValue({ id: 1 });
    api.login.mockResolvedValue({ access_token: 'token123' });
    api.getMe.mockResolvedValue({ id: 1, name: 'Test User' });

    await handleSignup(event);
    expect(mockInitApp).toHaveBeenCalled();
  });

  it('shows success toast on successful signup', async () => {
    const event = { preventDefault: vi.fn() };
    api.signup.mockResolvedValue({ id: 1 });
    api.login.mockResolvedValue({ access_token: 'token123' });
    api.getMe.mockResolvedValue({ id: 1, name: 'Test User' });

    await handleSignup(event);
    expect(showToast).toHaveBeenCalledWith(
      'Account created successfully!',
      'success'
    );
  });

  it('shows error toast on signup failure', async () => {
    const event = { preventDefault: vi.fn() };
    api.signup.mockRejectedValue(new Error('Email already exists'));

    await handleSignup(event);
    expect(showApiError).toHaveBeenCalledWith('sign up', expect.objectContaining({ message: 'Email already exists' }));
  });

  it('does not login if signup fails', async () => {
    const event = { preventDefault: vi.fn() };
    api.signup.mockRejectedValue(new Error('Email already exists'));

    await handleSignup(event);
    expect(api.login).not.toHaveBeenCalled();
  });

  it('returns false', async () => {
    const event = { preventDefault: vi.fn() };
    api.signup.mockResolvedValue({ id: 1 });
    api.login.mockResolvedValue({ access_token: 'token123' });
    api.getMe.mockResolvedValue({ id: 1, name: 'Test User' });

    const result = await handleSignup(event);
    expect(result).toBe(false);
  });
});

describe('signup for an address another account holds (CHT-1793)', () => {
  const mailed = () => {
    const error = new Error('An account already uses this email address. We have sent an email to it.');
    error.status = 400;
    error.detail = { error_code: 'email_registered_mailed', message: error.message };
    return error;
  };

  beforeEach(() => {
    document.getElementById('signup-name').value = 'Ada';
    document.getElementById('signup-email').value = 'ada@example.com';
    document.getElementById('signup-password').value = 'password123';
    showSignupCode(null);
    vi.clearAllMocks();
    api.login.mockResolvedValue({ access_token: 'token123' });
    api.getMe.mockResolvedValue({ id: 2, name: 'Ada' });
  });

  it('shows the code field with the server message instead of an error', async () => {
    api.signup.mockRejectedValue(mailed());
    await handleSignup({ preventDefault: vi.fn() });
    expect(showApiError).not.toHaveBeenCalled();
    expect(document.getElementById('signup-code-group').classList.contains('hidden')).toBe(false);
    expect(document.getElementById('signup-code-hint').textContent).toContain('sent an email');
    expect(api.login).not.toHaveBeenCalled();
  });

  it('sends the code with the next submit, then signs in', async () => {
    api.signup.mockRejectedValueOnce(mailed());
    await handleSignup({ preventDefault: vi.fn() });
    document.getElementById('signup-code').value = ' 123456 ';
    api.signup.mockResolvedValueOnce({ id: 2 });
    await handleSignup({ preventDefault: vi.fn() });
    expect(api.signup).toHaveBeenLastCalledWith('Ada', 'ada@example.com', 'password123', '123456');
    expect(api.login).toHaveBeenCalledWith('ada@example.com', 'password123');
    expect(document.getElementById('signup-code-group').classList.contains('hidden')).toBe(true);
    expect(document.getElementById('signup-code').value).toBe('');
  });

  it('shows a wrong code as an error and keeps the field', async () => {
    api.signup.mockRejectedValueOnce(mailed());
    await handleSignup({ preventDefault: vi.fn() });
    document.getElementById('signup-code').value = '000000';
    const wrong = new Error('That code is wrong');
    wrong.status = 400;
    wrong.detail = { error_code: 'invalid_verification_code', message: wrong.message };
    api.signup.mockRejectedValueOnce(wrong);
    await handleSignup({ preventDefault: vi.fn() });
    expect(showApiError).toHaveBeenCalledWith('sign up', wrong);
    expect(document.getElementById('signup-code-group').classList.contains('hidden')).toBe(false);
  });

  it('does not send a code from a hidden field', async () => {
    document.getElementById('signup-code').value = '123456';
    api.signup.mockResolvedValue({ id: 2 });
    await handleSignup({ preventDefault: vi.fn() });
    expect(api.signup).toHaveBeenCalledWith('Ada', 'ada@example.com', 'password123');
  });
});

describe('the sign-up code field (CHT-1793)', () => {
  it('takes a twelve-character code with letters, not digits only', async () => {
    const { readFileSync } = await import('node:fs');
    const { resolve } = await import('node:path');
    const html = readFileSync(resolve(__dirname, '..', 'templates/index.html'), 'utf8');
    const field = html.match(/<input[^>]*id="signup-code"[^>]*>/)[0];
    expect(field).not.toContain('inputmode="numeric"');
    expect(field).toContain('placeholder="XXXX-XXXX-XXXX"');
    expect(Number(field.match(/maxlength="(\d+)"/)[1])).toBeGreaterThanOrEqual(14);
  });
});

describe('logout', () => {
  beforeEach(() => {
    document.getElementById('auth-screen').classList.add('hidden');
    document.getElementById('main-screen').classList.remove('hidden');
    vi.clearAllMocks();
    setCurrentUser({ id: 1, name: 'Test User' });
    setCurrentTeam({ id: 1, name: 'Test Team' });
    localStorage.setItem('chaotic_token', 'token123');
  });

  it('calls api.logout', () => {
    logout();
    expect(api.logout).toHaveBeenCalled();
  });

  it('clears currentUser', () => {
    logout();
    expect(getCurrentUser()).toBeNull();
  });

  it('clears currentTeam', () => {
    logout();
    expect(getCurrentTeam()).toBeNull();
  });

  it('shows auth screen', () => {
    logout();
    expect(
      document.getElementById('auth-screen').classList.contains('hidden')
    ).toBe(false);
  });

  it('shows success toast', () => {
    logout();
    expect(showToast).toHaveBeenCalledWith('Signed out', 'success');
  });

  it('removes token from localStorage on logout', () => {
    // Mock logout to actually remove from localStorage like the real implementation
    api.logout.mockImplementation(() => {
      localStorage.removeItem('chaotic_token');
    });

    logout();
    expect(localStorage.getItem('chaotic_token')).toBeNull();
  });
});

describe('isImageAvatar', () => {
  it('treats an uploaded picture as an image, and nothing else under /api (CHT-1992)', () => {
    expect(isImageAvatar('/api/avatars/' + 'a'.repeat(64))).toBe(true);
    expect(isImageAvatar('/api/avatars/../users/me')).toBe(false);
    expect(isImageAvatar('/api/users/me')).toBe(false);
  });

  it('returns false for plain http URLs, which would track viewers and warn about mixed content (CHT-2003)', () => {
    expect(isImageAvatar('http://example.com/image.png')).toBe(false);
  });

  it('returns false for data URLs that are not a PNG, JPEG, WebP or GIF (CHT-2003)', () => {
    expect(isImageAvatar('data:text/html;base64,PHNjcmlwdD4=')).toBe(false);
    expect(isImageAvatar('data:image/svg+xml;base64,PHN2Zz4=')).toBe(false);
  });

  it('returns true for https URLs', () => {
    expect(isImageAvatar('https://example.com/image.png')).toBe(true);
  });

  it('returns true for data URLs', () => {
    expect(isImageAvatar('data:image/png;base64,iVBORw0KGgo=')).toBe(true);
  });

  it('returns false for emoji', () => {
    expect(isImageAvatar('😀')).toBe(false);
  });

  it('returns false for regular text', () => {
    expect(isImageAvatar('avatar')).toBe(false);
  });

  it('returns false for null', () => {
    expect(isImageAvatar(null)).toBe(false);
  });

  it('returns false for undefined', () => {
    expect(isImageAvatar(undefined)).toBe(false);
  });

  it('returns false for non-string values', () => {
    expect(isImageAvatar(123)).toBe(false);
    expect(isImageAvatar({})).toBe(false);
  });
});

describe('updateUserInfo', () => {
  beforeEach(() => {
    document.getElementById('user-name').textContent = '';
    document.getElementById('user-avatar').textContent = '';
    document.getElementById('user-avatar').className = '';
    document.getElementById('user-avatar').innerHTML = '';
    setCurrentUser(null);
  });

  it('does nothing if no current user', () => {
    updateUserInfo();
    expect(document.getElementById('user-name').textContent).toBe('');
  });

  it('updates user name', () => {
    setCurrentUser({ name: 'Test User', avatar_url: null });
    updateUserInfo();
    expect(document.getElementById('user-name').textContent).toBe('Test User');
  });

  it('shows the initial, not the link, for an old http avatar (CHT-2003)', () => {
    setCurrentUser({ name: 'ada', avatar_url: 'http://tracker.example/p.gif' });
    updateUserInfo();
    const el = document.getElementById('user-avatar');
    expect(el.querySelector('img')).toBeNull();
    expect(el.textContent).toBe('A');
  });

  it('shows a whole emoji when the name starts with one (CHT-2005)', () => {
    setCurrentUser({ name: '🦊 Fox', avatar_url: null });
    updateUserInfo();
    expect(document.getElementById('user-avatar').textContent).toBe('🦊');
  });

  it('shows first letter of name as default avatar', () => {
    setCurrentUser({ name: 'Test User', avatar_url: null });
    updateUserInfo();
    const avatarEl = document.getElementById('user-avatar');
    expect(avatarEl.textContent).toBe('T');
    expect(avatarEl.className).toBe('avatar-small');
  });

  it('shows image avatar when avatar_url is an image', () => {
    setCurrentUser({
      name: 'Test User',
      avatar_url: 'https://example.com/avatar.png',
    });
    updateUserInfo();
    const avatarEl = document.getElementById('user-avatar');
    expect(avatarEl.className).toBe('avatar-small');
    expect(avatarEl.innerHTML).toContain('<img');
    expect(avatarEl.innerHTML).toContain('src="https://example.com/avatar.png"');
    expect(avatarEl.innerHTML).toContain('alt="Test User"');
  });

  it('shows emoji avatar when avatar_url is emoji', () => {
    setCurrentUser({ name: 'Test User', avatar_url: '😀' });
    updateUserInfo();
    const avatarEl = document.getElementById('user-avatar');
    expect(avatarEl.className).toBe('avatar-small avatar-emoji');
    expect(avatarEl.textContent).toBe('😀');
  });

  it('handles missing user-name element gracefully', () => {
    // Temporarily remove the element
    const nameEl = document.getElementById('user-name');
    const parent = nameEl.parentNode;
    parent.removeChild(nameEl);

    setCurrentUser({ name: 'Test User', avatar_url: null });
    expect(() => updateUserInfo()).not.toThrow();

    // Restore the element
    parent.appendChild(nameEl);
  });

  it('handles missing user-avatar element gracefully', () => {
    // Temporarily remove the element
    const avatarEl = document.getElementById('user-avatar');
    const parent = avatarEl.parentNode;
    parent.removeChild(avatarEl);

    setCurrentUser({ name: 'Test User', avatar_url: null });
    expect(() => updateUserInfo()).not.toThrow();

    // Restore the element
    parent.appendChild(avatarEl);
  });

  it('lowercases first letter when appropriate', () => {
    setCurrentUser({ name: 'test', avatar_url: null });
    updateUserInfo();
    const avatarEl = document.getElementById('user-avatar');
    expect(avatarEl.textContent).toBe('T');
  });

  it('renders an agent badge when the current user is an agent (CHT-1304)', () => {
    setCurrentUser({ name: 'Bot', avatar_url: null, is_agent: true });
    updateUserInfo();
    const badge = document.querySelector('.badge-agent');
    expect(badge).not.toBeNull();
    expect(badge.textContent).toBe('agent');
    // The name element itself is untouched by the badge
    expect(document.getElementById('user-name').textContent).toBe('Bot');
  });

  it('does not render an agent badge for a human user', () => {
    setCurrentUser({ name: 'Alice', avatar_url: null, is_agent: false });
    updateUserInfo();
    expect(document.querySelector('.badge-agent')).toBeNull();
  });

  it('does not render an agent badge when is_agent is absent', () => {
    setCurrentUser({ name: 'Alice', avatar_url: null });
    updateUserInfo();
    expect(document.querySelector('.badge-agent')).toBeNull();
  });

  it('removes a stale agent badge when switching to a non-agent user', () => {
    setCurrentUser({ name: 'Bot', avatar_url: null, is_agent: true });
    updateUserInfo();
    expect(document.querySelector('.badge-agent')).not.toBeNull();

    setCurrentUser({ name: 'Alice', avatar_url: null, is_agent: false });
    updateUserInfo();
    expect(document.querySelector('.badge-agent')).toBeNull();
  });
});
