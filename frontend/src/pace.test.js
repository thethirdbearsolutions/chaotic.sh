import { describe, it, expect, vi, beforeEach, afterEach } from 'vitest';

vi.mock('./api.js', () => ({
    api: { getPace: vi.fn(), setPace: vi.fn(), clearPace: vi.fn(), getQuota: vi.fn() },
}));
vi.mock('./ui.js', () => ({
    showApiError: vi.fn(), showToast: vi.fn(), showModal: vi.fn(), closeModal: vi.fn(),
}));
vi.mock('./projects.js', () => ({
    getProjects: vi.fn(() => [{ id: 'p1', name: 'Engine' }, { id: 'p2', name: 'Ops <b>' }]),
}));
vi.mock('./state.js', () => ({ getCurrentProject: vi.fn(() => 'p1') }));
vi.mock('./event-delegation.js', () => ({ registerActions: vi.fn() }));

import { api } from './api.js';
import { closeModal, showApiError, showModal, showToast } from './ui.js';
import { registerActions } from './event-delegation.js';
import { clearPace, loadPace, showPaceModal } from './pace.js';

const actions = registerActions.mock.calls[0][0];
const GENERAL = {
    project_id: null, project_key: null, words: 'full <i>steam</i>', until: '2027-03-14T23:00:00Z',
    passed_on: false, passed_on_by_name: null, covered: false,
};
const ENG = {
    project_id: 'p1', project_key: 'ENG', words: '30% a day', until: '2027-03-14T23:00:00Z',
    passed_on: true, passed_on_by_name: 'Quill', covered: true,
};
const $ = (id) => document.getElementById(id);

beforeEach(() => {
    vi.useFakeTimers();
    vi.setSystemTime(new Date(2027, 2, 10, 15, 0));
    vi.clearAllMocks();
    document.body.innerHTML = '<div id="dashboard-pace"></div><h2 id="modal-title"></h2><div id="modal-content"></div>';
    api.getPace.mockResolvedValue({ paces: [GENERAL, ENG], note: null });
    api.getQuota.mockResolvedValue({
        used_percent: 36, read_at: '2027-03-10T12:00:00Z', resets_at: '2027-03-14T23:00:00Z',
    });
    api.setPace.mockResolvedValue({ paces: [ENG], note: null });
});
afterEach(() => vi.useRealTimers());

describe('on Home', () => {
    it('shows only what counts, with the words escaped', async () => {
        await loadPace();
        const rows = document.querySelectorAll('.pace-row');
        expect(rows).toHaveLength(1);
        expect(rows[0].textContent).toContain('“full <i>steam</i>”');
        expect(rows[0].textContent).toContain('Everything');
    });

    it('shows nothing when nothing is set or it cannot be had', async () => {
        api.getPace.mockResolvedValue({ paces: [] });
        await loadPace();
        expect($('dashboard-pace').children).toHaveLength(0);
        const logged = vi.spyOn(console, 'error').mockImplementation(() => {});
        api.getPace.mockRejectedValue(new Error('offline'));
        await loadPace();
        expect(logged).toHaveBeenCalled();
        expect(showApiError).not.toHaveBeenCalled();
        logged.mockRestore();
    });
});

describe('when one ends', () => {
    it('goes from Home and asks what counts now', async () => {
        await loadPace();
        api.getPace.mockResolvedValue({ paces: [] });
        await vi.advanceTimersByTimeAsync(new Date(GENERAL.until) - Date.now());
        expect(api.getPace).toHaveBeenCalledTimes(2);
        expect($('dashboard-pace').children).toHaveLength(0);
    });
});

describe('the dialog', () => {
    it("keeps a project that is not in this team's list", async () => {
        api.getPace.mockResolvedValue({ paces: [{ ...ENG, project_id: 'p9', project_key: 'OTH' }] });
        await showPaceModal('p9');
        expect($('pace-project').value).toBe('p9');
        expect($('pace-project').selectedOptions[0].textContent).toBe('OTH');
        await showPaceModal('p8');
        expect($('pace-project').value).toBe('p8');
    });

    it('returns the focus to the Pace button', async () => {
        document.body.insertAdjacentHTML('beforeend', '<button id="pace-btn"></button>');
        let focused;
        showModal.mockImplementationOnce(() => { focused = document.activeElement.id; });
        await showPaceModal();
        expect(focused).toBe('pace-btn');
    });

    it('lists what is set, picks the current project and offers the reset', async () => {
        await showPaceModal();
        const text = $('modal-content').textContent;
        expect(text).toContain('passed on by Quill');
        expect(text).toContain('Waiting: the pace for everything was said later');
        expect(text).toContain("36% of the week's quota was used");
        expect($('pace-project').value).toBe('p1');
        expect($('pace-until').value).toBe('reset');
    });

    it('offers no reset that is unknown or past', async () => {
        api.getQuota.mockResolvedValue({ used_percent: 90, resets_at: '2027-03-01T00:00:00Z' });
        await showPaceModal('');
        expect($('pace-until').value).toBe('0');
        expect($('pace-project').value).toBe('');
        expect($('modal-content').textContent).not.toContain('was used');
        api.getQuota.mockRejectedValue(new Error('no'));
        await showPaceModal('');
        expect($('pace-until').value).toBe('0');
    });

    it('says when it could not load', async () => {
        api.getPace.mockRejectedValue(new Error('offline'));
        await showPaceModal();
        expect(showApiError).toHaveBeenCalled();
        expect($('modal-content').innerHTML).toBe('');
    });

    async function submit(until, other) {
        await showPaceModal();
        $('pace-words').value = 'steady';
        $('pace-until').value = until;
        actions['pace-until-changed'](null, {}, $('pace-until'));
        if (other) $('pace-until-other').value = other;
        const form = document.querySelector('form');
        const event = { preventDefault: vi.fn() };
        actions['set-pace'](event, {}, form);
        await vi.waitFor(() => expect(form.querySelector('[type=submit]').disabled).toBe(false));
        expect(event.preventDefault).toHaveBeenCalled();
        return api.setPace.mock.calls[0][0];
    }

    it('leaves the reset to the server', async () => {
        expect(await submit('reset')).toEqual({ words: 'steady', project_id: 'p1', until: null });
        expect(closeModal).toHaveBeenCalled();
        expect(showToast).toHaveBeenCalledWith('Pace set', 'success');
    });

    it.each([
        ['0', undefined, new Date(2027, 2, 11)],
        ['1', undefined, new Date(2027, 2, 12)],
        ['6', undefined, new Date(2027, 2, 17)],
        ['other', '2027-03-12T18:30', new Date(2027, 2, 12, 18, 30)],
    ])('ends at the chosen time (%s)', async (choice, other, end) => {
        expect((await submit(choice, other)).until).toBe(end.toISOString());
        expect($('pace-until-other').required).toBe(choice === 'other');
    });

    it('says what else it changed', async () => {
        api.setPace.mockResolvedValue({ paces: [GENERAL], note: 'This also counts for ENG.' });
        await submit('reset');
        expect(showToast).toHaveBeenCalledWith('This also counts for ENG.', 'success');
    });

    it('keeps the words when it is refused', async () => {
        api.setPace.mockRejectedValue(new Error('no'));
        await submit('reset');
        expect(showApiError).toHaveBeenCalled();
        expect(closeModal).not.toHaveBeenCalled();
        expect($('pace-words').value).toBe('steady');
    });
});

describe('taking one back', () => {
    it('clears it and keeps the dialog open', async () => {
        await showPaceModal();
        api.clearPace.mockResolvedValue({ paces: [ENG] });
        actions['clear-pace'](null, { projectId: '' });
        await vi.waitFor(() => expect(showToast).toHaveBeenCalled());
        expect(api.clearPace).toHaveBeenCalledWith(null);
        expect(document.querySelectorAll('.pace-list li')).toHaveLength(1);
    });

    it('says when it could not', async () => {
        api.clearPace.mockRejectedValue(new Error('no'));
        await clearPace('p1');
        expect(showApiError).toHaveBeenCalled();
    });
});
