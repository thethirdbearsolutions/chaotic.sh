/** Labels never ready, in project settings (CHT-2150). */
import { describe, it, expect, beforeEach, vi } from 'vitest';

vi.mock('./api.js', () => ({ api: { getLabels: vi.fn() } }));
vi.mock('./event-delegation.js', () => ({ registerActions: vi.fn() }));

import { api } from './api.js';
import { registerActions } from './event-delegation.js';
import { loadNeverReadyLabels } from './never-ready-labels.js';

const actions = Object.assign({}, ...registerActions.mock.calls.map(c => c[0]));
const el = suffix => document.getElementById(`ps-never-ready-labels${suffix}`);
const names = () => JSON.parse(el('').value);
const options = () => [...el('-add').options].map(o => o.value);

beforeEach(() => {
    document.body.innerHTML = `
        <input type="hidden" id="ps-never-ready-labels" value='["<b>ideas"]'>
        <div id="ps-never-ready-labels-list"></div><select id="ps-never-ready-labels-add"></select>`;
    api.getLabels.mockReset().mockResolvedValue([
        { name: '<b>ideas', color: '#ff0000' }, { name: 'later', color: '#00ff00' },
    ]);
});

describe('labels never ready', () => {
    it('shows the chosen ones, escaped, and offers the others', async () => {
        await loadNeverReadyLabels('t1');
        expect(api.getLabels).toHaveBeenCalledWith('t1', { limit: 1000 });
        expect(el('-list').textContent).toBe('<b>ideas\u00d7');
        expect(el('-list').querySelector('button').getAttribute('aria-label')).toBe('Remove <b>ideas');
        expect(options()).toEqual(['', 'later']);
    });

    it('adds and removes, for the form to save', async () => {
        await loadNeverReadyLabels('t1');
        el('-add').value = 'later';
        actions['add-never-ready-label']({ type: 'click', target: el('-add') });
        expect(names()).toEqual(['<b>ideas']);
        actions['add-never-ready-label']({ type: 'change', target: el('-add') });
        expect(names()).toEqual(['<b>ideas', 'later']);
        expect(el('-add').disabled).toBe(true);
        expect(document.activeElement).toBe(el('-list').querySelector('button'));
        actions['remove-never-ready-label']({}, { name: '<b>ideas' });
        expect(names()).toEqual(['later']);
        expect(options()).toEqual(['', '<b>ideas']);
        expect(document.activeElement).toBe(el('-add'));
    });

    it("never offers another team's labels", async () => {
        await loadNeverReadyLabels('t1');
        api.getLabels.mockRejectedValue(new Error('offline'));
        await loadNeverReadyLabels('t2');
        expect(options()).toEqual(['']);
    });

    it('a failed read of the labels still shows and removes the chosen ones', async () => {
        api.getLabels.mockRejectedValue(new Error('offline'));
        await loadNeverReadyLabels('t1');
        actions['remove-never-ready-label']({}, { name: el('-list').querySelector('button').dataset.name });
        expect(names()).toEqual([]);
    });
});
