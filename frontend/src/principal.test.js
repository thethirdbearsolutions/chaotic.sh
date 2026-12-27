/**
 * The principal primitive (CHT-1429): an agent never looks like a person,
 * and a person never carries an agent's mark.
 */
import { describe, it, expect } from 'vitest';
import { renderPrincipal, principalAvatar, principalInitial, principalLabel, principalTitle, principalBadge } from './principal.js';

const person = { id: 'u1', name: 'Ada', is_agent: false, owner_id: null, owner_name: null, kind: null };
const agent = { id: 'a1', name: 'Builder', is_agent: true, owner_id: 'u1', owner_name: 'Ada', kind: 'assistant' };
const session = { ...agent, id: 's1', name: 'Night shift', kind: 'session', registered_by_name: 'Cloud' };

function dom(html) {
    const el = document.createElement('div');
    el.innerHTML = html;
    return el;
}

describe('renderPrincipal', () => {
    it('gives an agent its badge and a person none', () => {
        expect(dom(renderPrincipal(agent)).querySelector('.badge-agent').textContent).toBe('agent');
        expect(dom(renderPrincipal(person)).querySelector('.badge')).toBeNull();
        expect(dom(renderPrincipal(session)).querySelector('.badge-agent').textContent).toBe('session · via Cloud');
    });

    it('says whose agent it is on hover, and nothing for a person', () => {
        expect(dom(renderPrincipal(agent)).querySelector('.principal-name').getAttribute('title')).toBe('AI agent of Ada');
        expect(dom(renderPrincipal(person)).querySelector('.principal-name').hasAttribute('title')).toBe(false);
    });

    it('prefers the companion name, so a deleted author reads as the server says', () => {
        expect(dom(renderPrincipal(null, { name: 'Deleted user' })).textContent).toBe('Deleted user');
        expect(dom(renderPrincipal(null)).textContent).toBe('Unknown');
        expect(dom(renderPrincipal(agent, { name: 'Builder (renamed)' })).querySelector('.principal-name').textContent).toBe('Builder (renamed)');
    });

    it('escapes the name', () => {
        const el = dom(renderPrincipal({ ...agent, name: '<img src=x onerror=alert(1)>' }));
        expect(el.querySelector('img')).toBeNull();
        expect(el.textContent).toContain('<img');
    });

    it('drops the badge only when an avatar carries the difference', () => {
        expect(dom(renderPrincipal(agent, { badge: false })).querySelector('.badge-agent')).not.toBeNull();
        const withAvatar = dom(renderPrincipal(agent, { badge: false, avatar: true }));
        expect(withAvatar.querySelector('.badge-agent')).toBeNull();
        expect(withAvatar.querySelector('.principal-agent')).not.toBeNull();
        expect(dom(renderPrincipal(agent, { badge: false, avatarElsewhere: true })).querySelector('.badge-agent')).toBeNull();
    });

    it('can leave the name span without a class', () => {
        expect(renderPrincipal(person, { nameClass: '' })).toBe('<span>Ada</span>');
    });
});

describe('principalAvatar', () => {
    it('makes an agent\'s avatar square and leaves a person\'s round', () => {
        const a = dom(principalAvatar(agent)).firstElementChild;
        expect(a.classList.contains('principal-agent')).toBe(true);
        expect(a.getAttribute('title')).toBe('AI agent of Ada');
        const p = dom(principalAvatar(person)).firstElementChild;
        expect(p.classList.contains('principal-agent')).toBe(false);
        expect(p.hasAttribute('title')).toBe(false);
    });

    it('marks an image or emoji avatar too', () => {
        expect(dom(principalAvatar({ ...agent, avatar_url: 'https://example.com/a.png' })).querySelector('img.principal-agent')).not.toBeNull();
        expect(dom(principalAvatar({ ...agent, avatar_url: '🤖' })).querySelector('.avatar-emoji.principal-agent')).not.toBeNull();
    });

    it('keeps the caller\'s size class', () => {
        expect(dom(principalAvatar(agent, { size: 'avatar person-avatar-large' })).firstElementChild.className)
            .toBe('avatar person-avatar-large principal-agent');
    });
});

describe('principalInitial', () => {
    it('gives an agent the mark and a tooltip, a person neither', () => {
        expect(principalInitial(agent)).toEqual({ cls: ' principal-agent', title: ' title="AI agent of Ada"', initial: 'B', face: 'B' });
        expect(principalInitial(person)).toEqual({ cls: '', title: '', initial: 'A', face: 'A' });
        expect(principalInitial(null, { name: 'Zed' }).initial).toBe('Z');
    });

    // CHT-2147: the summary carries the avatar, and the box shows it.
    it('puts their picture in the box when the summary has one', () => {
        const face = principalInitial({ ...person, avatar_url: '/api/avatars/' + 'a'.repeat(64) }).face;
        const img = dom(face).firstElementChild;
        expect(img.tagName).toBe('IMG');
        expect(img.getAttribute('src')).toBe('/api/avatars/' + 'a'.repeat(64));
        expect(img.className).toBe('avatar-img');
        expect(principalInitial({ ...agent, avatar_url: 'https://example.com/b.png' }).face).toContain('src="https://example.com/b.png"');
    });

    it('puts an emoji in the box, escaped', () => {
        expect(principalInitial({ ...person, avatar_url: '🐻' }).face).toBe('<span class="avatar-emoji">🐻</span>');
        expect(principalInitial({ ...person, avatar_url: '<b>' }).face).toBe('<span class="avatar-emoji">&lt;b&gt;</span>');
    });

    it('falls back to the letter for an avatar it will not load', () => {
        expect(principalInitial({ ...person, avatar_url: 'http://example.com/a.png' }).face).toBe('A');
        expect(principalInitial({ ...person, avatar_url: 'javascript://x' }).face).toBe('A');
        expect(principalInitial({ ...person, avatar_url: null }).face).toBe('A');
    });

    it('names the initial the fallback shows if the picture fails', () => {
        const img = dom(principalInitial({ ...person, avatar_url: 'https://example.com/a.png' }).face).firstElementChild;
        expect(img.dataset.initial).toBe('A');
    });
});

describe('principalLabel, principalTitle and principalBadge', () => {
    it('says "(agent)" or "(session)" after an agent, nothing after a person', () => {
        expect(principalLabel(agent)).toBe('Builder (agent)');
        expect(principalLabel(session)).toBe('Night shift (session)');
        expect(principalLabel(person)).toBe('Ada');
        expect(principalLabel(null, { name: 'Bob' })).toBe('Bob');
        expect(principalLabel(null)).toBe('someone');
    });

    it('names a session identity as one on hover', () => {
        expect(principalTitle(session)).toBe('AI session identity of Ada');
        expect(principalTitle({ ...agent, owner_name: null })).toBe('AI agent');
        expect(principalTitle(person)).toBe('');
    });

    it('renders the badge alone', () => {
        expect(principalBadge(person)).toBe('');
        expect(principalBadge(agent)).toContain('badge-agent');
    });
});
