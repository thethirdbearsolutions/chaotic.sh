/**
 * Tests for assignees.js module (CHT-1033)
 */
import { describe, it, expect, beforeEach, vi } from 'vitest';
import {
    buildAssignees,
    onAssigneesChanged,
    setUnknownAssigneeHandler,
    getAssigneeById,
    formatAssigneeName,
    formatAssigneeOptionLabel,
    getAssigneeOptionList,
    updateAssigneeFilter,
    selectAssigneeFilter,
    resetAssignees,
} from './assignees.js';

describe('assignees', () => {
    beforeEach(() => {
        resetAssignees();
    });

    const mockMembers = [
        { user_id: 'u1', user_name: 'Alice', user_email: 'alice@test.com' },
        { user_id: 'u2', user_name: 'Bob', user_email: 'bob@test.com' },
    ];

    const mockAgents = [
        { id: 'a1', name: 'Bot One', parent_user_id: 'u1', parent_user_name: 'Alice' },
        { id: 'a2', name: 'Orphan Bot', parent_user_id: 'u99', parent_user_name: null },
    ];

    describe('buildAssignees', () => {
        it('builds from members and agents', () => {
            buildAssignees(() => mockMembers, () => mockAgents);
            expect(getAssigneeById('u1')).toBeTruthy();
            expect(getAssigneeById('u1').name).toBe('Alice');
            expect(getAssigneeById('a1')).toBeTruthy();
            expect(getAssigneeById('a1').is_agent).toBe(true);
        });

        it('keeps a member\'s avatar from their summary (CHT-2147)', () => {
            buildAssignees(() => [
                { user_id: 'u1', user_name: 'Alice', user: { id: 'u1', is_agent: false, avatar_url: '🐻' } },
                { user_id: 'u2', user_name: 'Bob' },
            ], () => []);
            expect(getAssigneeById('u1').avatar_url).toBe('🐻');
            expect(getAssigneeById('u2').avatar_url).toBeNull();
        });
    });

    describe('getAssigneeById', () => {
        it('returns null for missing id', () => {
            expect(getAssigneeById(null)).toBeNull();
            expect(getAssigneeById('nonexistent')).toBeNull();
        });

        it('finds assignee by id', () => {
            buildAssignees(() => mockMembers, () => []);
            expect(getAssigneeById('u1').name).toBe('Alice');
        });
    });

    describe('formatAssigneeName', () => {
        it('returns null for null assignee', () => {
            expect(formatAssigneeName(null)).toBeNull();
        });

        it('returns name for member', () => {
            expect(formatAssigneeName({ name: 'Alice', is_agent: false })).toBe('Alice');
        });

        it('says an agent is one (CHT-1429)', () => {
            expect(formatAssigneeName({ name: 'Bot', is_agent: true })).toBe('Bot (agent)');
        });

        it('falls back to email for member', () => {
            expect(formatAssigneeName({ email: 'a@b.com', is_agent: false })).toBe('a@b.com');
        });
    });

    describe('formatAssigneeOptionLabel', () => {
        it('returns plain name for member', () => {
            expect(formatAssigneeOptionLabel({ name: 'Alice', is_agent: false })).toBe('Alice');
        });

        // CHT-2379
        it('says an owner is asleep, and still offers it', () => {
            buildAssignees(() => [], () => [{ id: 'o1', name: 'Search', parent_user_name: 'Ada', asleep: true }]);
            const [{ assignee, indent }] = getAssigneeOptionList();
            expect(formatAssigneeOptionLabel(assignee, indent)).toBe('Search (agent of Ada) · asleep');
        });

        it('returns name with parent for agent', () => {
            const label = formatAssigneeOptionLabel({ name: 'Bot', is_agent: true, parent_user_name: 'Alice' });
            expect(label).toContain('Bot');
            expect(label).toContain('Alice');
        });

        it('indents a session identity a level deeper', () => {
            const label = formatAssigneeOptionLabel({ name: 'S', is_agent: true, parent_user_name: 'Alice' }, 2);
            expect(label).toBe('&nbsp;&nbsp;&nbsp;&nbsp;- S (agent of Alice)');
        });

        it('indents agent when requested', () => {
            const label = formatAssigneeOptionLabel({ name: 'Bot', is_agent: true, parent_user_name: 'Alice' }, true);
            expect(label).toContain('&nbsp;&nbsp;-');
        });
    });

    describe('getAssigneeOptionList', () => {
        it('groups agents under their parent members', () => {
            buildAssignees(() => mockMembers, () => mockAgents);
            const options = getAssigneeOptionList();

            // Alice, then Bot One (child), then Bob, then Orphan Bot
            expect(options.length).toBe(4);
            expect(options[0].assignee.name).toBe('Alice');
            expect(options[0].indent).toBe(false);
            expect(options[1].assignee.name).toBe('Bot One');
            expect(options[1].indent).toBe(true);
            expect(options[2].assignee.name).toBe('Bob');
            expect(options[2].indent).toBe(false);
            expect(options[3].assignee.name).toBe('Orphan Bot');
            expect(options[3].indent).toBe(false);
        });

        // CHT-1501: session identities sit under their registrar, idle
        // ones are hidden from pickers but still resolve for display.
        const sessionAgents = [
            { id: 'r1', name: 'Registrar', parent_user_id: 'u1', kind: 'service' },
            { id: 's2', name: 'Session B', parent_user_id: 'u1', kind: 'session', registered_by_id: 'r1' },
            { id: 's1', name: 'Session A', parent_user_id: 'u1', kind: 'session', registered_by_id: 'r1' },
            { id: 's3', name: 'Idle Session', parent_user_id: 'u1', kind: 'session', registered_by_id: 'r1', idle: true },
            { id: 's4', name: 'Stray Session', parent_user_id: 'u1', kind: 'session', registered_by_id: 'gone' },
        ];
        const names = options => options.map(o => `${o.assignee.name}:${o.indent}`);

        it('nests session identities under their registrar and hides idle ones', () => {
            buildAssignees(() => mockMembers.slice(0, 1), () => sessionAgents);
            expect(names(getAssigneeOptionList())).toEqual([
                'Alice:false', 'Registrar:true', 'Session A:2', 'Session B:2', 'Stray Session:true',
            ]);
            expect(getAssigneeById('s3').name).toBe('Idle Session');
        });

        it('shows an idle identity when asked, or when it is the selection', () => {
            buildAssignees(() => mockMembers.slice(0, 1), () => sessionAgents);
            expect(names(getAssigneeOptionList({ includeIdle: true }))).toContain('Idle Session:2');
            expect(names(getAssigneeOptionList({ keepId: 's3' }))).toContain('Idle Session:2');
        });

        it('nests under a registrar that has no member holder', () => {
            buildAssignees(() => [], () => [
                { id: 'r1', name: 'Registrar', parent_user_id: 'u9' },
                { id: 's1', name: 'Session', parent_user_id: 'u9', kind: 'session', registered_by_id: 'r1' },
            ]);
            expect(names(getAssigneeOptionList())).toEqual(['Registrar:false', 'Session:2']);
        });
    });

    describe('two of one name (CHT-2408)', () => {
        const labels = (opts) => getAssigneeOptionList(opts).map(o => formatAssigneeOptionLabel(o.assignee));
        const session = (id, extra = {}) => ({
            id, name: 'Search', parent_user_name: 'Alice', kind: 'session', mention_handle: `search.${id}`, ...extra,
        });
        const build = (...agents) => buildAssignees(() => [{ user_id: 'u1', user_name: 'Alice' }], () => agents);

        it('those here are told apart by handle, and a sleeping one says so', () => {
            build(session('a1'), session('b2', { asleep: true }));
            expect(labels()).toEqual([
                'Alice', 'Search · @search.a1', 'Search · @search.b2 · asleep',
            ]);
        });

        it('an idle or deactivated one does not make the one here look ambiguous', () => {
            build(session('a1'), session('b2', { idle: true }), session('c3', { is_active: false }));
            expect(labels({ toAssign: true })).toEqual(['Alice', 'Search (session of Alice)']);
            expect(labels({ toAssign: true, keepId: 'b2' })).toEqual([
                'Alice', 'Search (session of Alice)', 'Search · @search.b2',
            ]);
        });

        it('a deactivated agent is offered to filter by, not to assign to', () => {
            build(session('c3', { is_active: false }));
            expect(labels()).toEqual(['Alice', 'Search (session of Alice)']);
            expect(labels({ toAssign: true })).toEqual(['Alice']);
            expect(labels({ toAssign: true, keepId: 'c3' })).toEqual(['Alice', 'Search (session of Alice)']);
        });
    });

    describe('idle identities in the assignee filter (CHT-1501)', () => {
        const agents = [
            { id: 'a1', name: 'Bot One', parent_user_id: 'u1' },
            { id: 'idle-1', name: 'Idle Session', parent_user_id: 'u1', kind: 'session', idle: true },
        ];
        const optionValues = () => Array.from(document.getElementById('assignee-filter').options).map(o => o.value);

        beforeEach(() => {
            document.body.innerHTML = '<select id="assignee-filter"></select>';
            buildAssignees(() => mockMembers, () => agents);
            updateAssigneeFilter();
        });

        it('leaves an idle identity out of the filter', () => {
            expect(optionValues()).toContain('a1');
            expect(optionValues()).not.toContain('idle-1');
        });

        it('a ?assignee= link to an idle identity keeps its filter', () => {
            selectAssigneeFilter('idle-1');
            const filter = document.getElementById('assignee-filter');
            expect(filter.value).toBe('idle-1');
            // A later rebuild (team reload) keeps it.
            updateAssigneeFilter();
            expect(filter.value).toBe('idle-1');
        });

        it('an unknown id is not invented', () => {
            selectAssigneeFilter('nobody');
            expect(optionValues()).not.toContain('nobody');
        });
    });

    describe('updateAssigneeFilter', () => {
        it('does nothing if no filter element', () => {
            updateAssigneeFilter();
            // Should not throw
        });

        it('populates filter select element', () => {
            document.body.innerHTML = '<select id="assignee-filter"></select>';
            buildAssignees(() => mockMembers, () => []);
            updateAssigneeFilter();
            const select = document.getElementById('assignee-filter');
            expect(select.options.length).toBeGreaterThan(3); // All, me, unassigned + members
        });
    });
});

describe('onAssigneesChanged (CHT-2002)', () => {
    it('calls the listener once per burst of rebuilds, after the current task', async () => {
        const listener = vi.fn();
        const off = onAssigneesChanged(listener);
        buildAssignees(() => [], () => []);
        buildAssignees(() => [], () => []);
        expect(listener).not.toHaveBeenCalled();
        await Promise.resolve();
        expect(listener).toHaveBeenCalledTimes(1);

        buildAssignees(() => [], () => []);
        await Promise.resolve();
        expect(listener).toHaveBeenCalledTimes(2);
        off();
    });

    it('stops after unsubscribing, and one failing listener does not stop the others', async () => {
        const failing = vi.fn(() => { throw new Error('boom'); });
        const other = vi.fn();
        const offFailing = onAssigneesChanged(failing);
        const offOther = onAssigneesChanged(other);
        const errors = vi.spyOn(console, 'error').mockImplementation(() => {});
        buildAssignees(() => [], () => []);
        await Promise.resolve();
        expect(other).toHaveBeenCalledTimes(1);
        offFailing();
        offOther();
        buildAssignees(() => [], () => []);
        await Promise.resolve();
        expect(other).toHaveBeenCalledTimes(1);
        errors.mockRestore();
    });
});

describe('an unknown assignee asks for the lists again (CHT-2002)', () => {
    beforeEach(() => resetAssignees());
    const settle = () => new Promise(r => setTimeout(r, 0));

    it('calls the handler once per burst, and once per id after a reload', async () => {
        const handler = vi.fn(async () => true);
        setUnknownAssigneeHandler(handler);
        buildAssignees(() => [{ user_id: 'u-1', user_name: 'Ada' }], () => []);
        expect(getAssigneeById('u-1')).not.toBeNull();
        expect(getAssigneeById('a-new')).toBeNull();
        expect(getAssigneeById('a-other')).toBeNull();
        await settle();
        expect(handler).toHaveBeenCalledTimes(1);

        getAssigneeById('a-new');
        await settle();
        expect(handler).toHaveBeenCalledTimes(1);
        setUnknownAssigneeHandler(null);
    });

    it('does not ask before the lists first load', async () => {
        const handler = vi.fn(async () => true);
        setUnknownAssigneeHandler(handler);
        expect(getAssigneeById('a-new')).toBeNull();
        await settle();
        expect(handler).not.toHaveBeenCalled();
        setUnknownAssigneeHandler(null);
    });

    it('asks again after a reload that failed or was skipped (PR #680 review I1)', async () => {
        const handler = vi.fn().mockResolvedValueOnce(false).mockRejectedValueOnce(new Error('down')).mockResolvedValue(true);
        setUnknownAssigneeHandler(handler);
        vi.spyOn(console, 'error').mockImplementation(() => {});
        buildAssignees(() => [{ user_id: 'u-1', user_name: 'Ada' }], () => []);

        getAssigneeById('a-new');
        await settle();
        getAssigneeById('a-new');
        await settle();
        getAssigneeById('a-new');
        await settle();
        getAssigneeById('a-new');
        await settle();

        expect(handler).toHaveBeenCalledTimes(3);
        setUnknownAssigneeHandler(null);
        console.error.mockRestore();
    });

    it('starts no second reload while one is in flight (PR #680 review M2)', async () => {
        let finish;
        const handler = vi.fn(() => new Promise(r => { finish = r; }));
        setUnknownAssigneeHandler(handler);
        buildAssignees(() => [{ user_id: 'u-1', user_name: 'Ada' }], () => []);

        getAssigneeById('a-1');
        await settle();
        getAssigneeById('a-2');
        getAssigneeById('a-3');
        await settle();
        expect(handler).toHaveBeenCalledTimes(1);
        finish(true);
        await settle();
        setUnknownAssigneeHandler(null);
    });
});
