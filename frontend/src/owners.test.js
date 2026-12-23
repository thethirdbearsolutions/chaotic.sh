import { describe, it, expect, vi, beforeEach } from 'vitest';

vi.mock('./api.js', () => ({ api: { getOwners: vi.fn(), getLooksAfter: vi.fn() } }));
vi.mock('./projects.js', () => ({ getProjects: vi.fn(() => [{ id: 'p1', name: 'Engine' }]) }));
vi.mock('./state.js', () => ({ getCurrentProject: vi.fn(() => 'p1'), getCurrentView: vi.fn(() => 'owners'), subscribe: vi.fn() }));
vi.mock('./event-delegation.js', () => ({ registerActions: vi.fn() }));
vi.mock('./router.js', () => ({ navigateTo: vi.fn() }));

import { api } from './api.js';
import { getCurrentProject, subscribe } from './state.js';
import { registerActions } from './event-delegation.js';
import { navigateTo } from './router.js';
import { loadLooksAfter, loadOwners } from './owners.js';

const actions = registerActions.mock.calls[0][0];
const onState = subscribe.mock.calls[0][0];
const PART = {
    project_id: 'p1', project_key: 'ENG', user_id: 'u1', user: { name: 'Quill <b>' }, rule: 'who gets <i>told</i>',
    builds: ['src/inbox', 'src/<x>'], reviews: ['**/*.sql'], here: true, asleep: true,
};
const $ = (id) => document.getElementById(id);

beforeEach(() => {
    vi.clearAllMocks();
    getCurrentProject.mockReturnValue('p1');
    document.body.innerHTML = '<h2 id="owners-title"></h2><div id="owners-list"></div><section id="person-looks-after"></section>';
    api.getOwners.mockResolvedValue([PART]);
    api.getLooksAfter.mockResolvedValue([PART]);
});

describe('the page', () => {
    it('lists each owner, their rule and their paths, escaped', async () => {
        await loadOwners();
        expect($('owners-title').textContent).toBe('Who looks after what in Engine');
        const part = document.querySelector('.owner-part');
        expect(part.querySelector('a').getAttribute('href')).toBe('/people/u1');
        expect(part.querySelector('a').textContent).toBe('Quill <b>');
        expect(part.textContent).toContain('Asleep');
        expect(part.querySelector('.owner-rule').textContent).toBe('who gets <i>told</i>');
        expect([...part.querySelectorAll('code')].map(c => c.textContent)).toEqual(['src/inbox', 'src/<x>', '**/*.sql']);
    });

    it('says when no team admin has set the paths (CHT-2456)', async () => {
        for (const [set, says] of [[false, true], [true, false], [undefined, false]]) {
            api.getOwners.mockResolvedValue([{ ...PART, set_by_admin: set }]);
            await loadOwners();
            expect(document.querySelector('.owner-part').textContent.includes('A team admin has not set these paths')).toBe(says);
        }
    });

    it('says when an owner has left', async () => {
        api.getOwners.mockResolvedValue([{ ...PART, here: false, user: null, rule: null, builds: [], reviews: [] }]);
        await loadOwners();
        const part = document.querySelector('.owner-part');
        expect(part.textContent).toContain('Deleted user');
        expect(part.textContent).toContain('nobody looks after this');
        expect(part.querySelector('a, dl')).toBeNull();
    });

    it('says how to begin, asks for a project, and can retry', async () => {
        api.getOwners.mockResolvedValue([]);
        await loadOwners();
        expect($('owners-list').textContent).toContain('chaotic owner set me');
        api.getOwners.mockRejectedValue(new Error('down'));
        await loadOwners();
        expect($('owners-list').querySelector('[data-action="retry-load-owners"]')).toBeTruthy();
        getCurrentProject.mockReturnValue(null);
        await loadOwners();
        expect($('owners-list').textContent).toContain('Which project?');
    });

    it('shows the project chosen last, whichever answers last', async () => {
        let late;
        api.getOwners.mockReturnValueOnce(new Promise((resolve) => { late = resolve; }));
        const first = loadOwners();
        onState('currentProject');
        late([{ ...PART, rule: 'old' }]);
        await first;
        await vi.waitFor(() => expect(document.querySelector('.owner-rule').textContent).toBe('who gets <i>told</i>'));
    });

    it('opens from People, leaving a new-tab click alone', () => {
        const event = { type: 'click', preventDefault: vi.fn() };
        actions['open-owners']({ ...event, metaKey: true });
        expect(navigateTo).not.toHaveBeenCalled();
        actions['open-owners'](event);
        expect(navigateTo).toHaveBeenCalledWith('owners');
        actions['retry-load-owners'](event);
        expect(api.getOwners).toHaveBeenCalled();
    });
});

describe('a profile', () => {
    it('shows what they look after, by project', async () => {
        await loadLooksAfter('u1');
        expect($('person-looks-after').querySelector('h4').textContent).toBe('ENG');
        expect($('person-looks-after').textContent).toContain('Builds');
    });

    it('shows nothing when they look after nothing, and says when it could not be read', async () => {
        api.getLooksAfter.mockResolvedValue([]);
        await loadLooksAfter('u1');
        expect($('person-looks-after').innerHTML).toBe('');
        api.getLooksAfter.mockRejectedValue(new Error('down'));
        await loadLooksAfter('u1');
        expect($('person-looks-after').textContent).toContain('Couldn’t load');
    });
});
