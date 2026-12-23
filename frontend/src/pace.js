/**
 * Pace: how fast you want work to go, in your own words (CHT-2372).
 *
 * Home shows what you have said, and its Pace button opens the dialog to
 * say, change or take back a pace. Your agents read it when they pick up a
 * ticket. It is a wish: nothing measures whether it is kept, so nothing
 * here may suggest that it is.
 */

import { api } from './api.js';
import { closeModal, showApiError, showModal, showToast } from './ui.js';
import { escapeAttr, escapeHtml } from './utils.js';
import { getProjects } from './projects.js';
import { getCurrentProject } from './state.js';
import { registerActions } from './event-delegation.js';

let paces = [];
let endTimer = null;

const when = (iso) => new Date(iso).toLocaleString(undefined, {
    weekday: 'short', day: 'numeric', month: 'short', hour: 'numeric', minute: '2-digit',
});
const scopeName = (pace) => pace.project_key || 'Everything';

/** Show on Home what has been said, or nothing. */
export async function loadPace() {
    try {
        paces = (await api.getPace())?.paces ?? [];
    } catch (e) {
        // Home's own lists report a lost connection; this only adds to them.
        console.error('Failed to load the pace:', e);
        return;
    }
    renderPace();
}

function renderPace() {
    clearTimeout(endTimer);
    paces = paces.filter(p => new Date(p.until) > new Date());
    if (paces.length) {
        // One that ends can bring back another, so ask again. A timer
        // cannot wait longer than 24 days; then it just asks early.
        const next = Math.min(...paces.map(p => new Date(p.until))) - Date.now();
        endTimer = setTimeout(loadPace, Math.min(next, 2 ** 31 - 1));
    }
    const container = document.getElementById('dashboard-pace');
    if (!container) return;
    container.innerHTML = paces.filter(p => !p.covered).map(p => `
        <button type="button" class="pace-row" data-action="show-pace" data-project-id="${escapeAttr(p.project_id || '')}">
            <span class="pace-scope">${escapeHtml(scopeName(p))}</span>
            <span class="pace-words">“${escapeHtml(p.words)}”</span>
            <span class="pace-until">until ${escapeHtml(when(p.until))}</span>
        </button>`).join('');
}

function renderSaid() {
    if (!paces.length) return '';
    return `
        <ul class="pace-list" aria-label="What you have said">${paces.map(p => `
            <li>
                <div>
                    <strong>${escapeHtml(scopeName(p))}</strong> “${escapeHtml(p.words)}”
                    <span class="form-hint">Until ${escapeHtml(when(p.until))}${
                        p.passed_on ? `, passed on by ${escapeHtml(p.passed_on_by_name || 'an agent')}` : ''}${
                        p.covered ? '. Waiting: the pace for everything was said later' : ''}</span>
                </div>
                <button type="button" class="btn btn-secondary btn-sm" data-action="clear-pace"
                    data-project-id="${escapeAttr(p.project_id || '')}"
                    aria-label="Clear the pace for ${escapeAttr(p.project_key || 'everything')}">Clear</button>
            </li>`).join('')}
        </ul>`;
}

function quotaSentence(quota) {
    if (quota?.used_percent == null || new Date(quota.resets_at) <= new Date()) return '';
    return `<p class="form-hint">${Math.round(quota.used_percent)}% of the week's quota was used at ${
        escapeHtml(when(quota.read_at))}. It resets ${escapeHtml(when(quota.resets_at))}.</p>`;
}

/**
 * Open the dialog.
 * @param {string} [projectId] - Preselected project; '' is everything
 */
export async function showPaceModal(projectId = getCurrentProject() || '') {
    let quota;
    try {
        const [said, standing] = await Promise.all([api.getPace(), api.getQuota().catch(() => null)]);
        paces = said.paces;
        quota = standing;
    } catch (e) {
        showApiError('load the pace', e);
        return;
    }
    const resets = quota?.resets_at && new Date(quota.resets_at) > new Date() ? quota.resets_at : null;
    document.getElementById('modal-title').textContent = 'Pace';
    document.getElementById('modal-content').innerHTML = `
        <div id="pace-said">${renderSaid()}</div>
        <form data-action="set-pace">
            <div class="form-group">
                <label for="pace-words">How fast should work go?</label>
                <textarea id="pace-words" rows="2" maxlength="300" required
                    placeholder="30% of my usage per day"></textarea>
                <span class="form-hint">Your agents read this, in your words, when they pick up a ticket. It stops nothing, and nothing measures it.</span>
            </div>
            <div class="form-group">
                <label for="pace-project">For</label>
                <select id="pace-project">
                    <option value="">Everything</option>
                    ${projectOptions(projectId)}
                </select>
            </div>
            <div class="form-group">
                <label for="pace-until">Until</label>
                <select id="pace-until" data-action="pace-until-changed">
                    ${resets ? `<option value="reset">The quota resets (${escapeHtml(when(resets))})</option>` : ''}
                    <option value="0">The end of today</option>
                    <option value="1">The end of tomorrow</option>
                    <option value="6">A week from now</option>
                    <option value="other">Another time…</option>
                </select>
                <input type="datetime-local" id="pace-until-other" class="hidden" aria-label="Until this time">
            </div>
            ${quotaSentence(quota)}
            <button type="submit" class="btn btn-primary">Set pace</button>
        </form>`;
    // Focus returns here on closing; a pace's own row may be gone by then.
    document.getElementById('pace-btn')?.focus();
    showModal();
}

/**
 * The projects to choose from. The list is only this team's, and may not
 * have loaded; without its option the select would mean everything.
 */
function projectOptions(projectId) {
    const projects = getProjects().map(p => ({ id: p.id, name: p.name }));
    if (projectId && !projects.some(p => p.id === projectId)) {
        const said = paces.find(p => p.project_id === projectId);
        projects.push({ id: projectId, name: said?.project_key || 'The current project' });
    }
    return projects.map(p =>
        `<option value="${escapeAttr(p.id)}"${p.id === projectId ? ' selected' : ''}>${escapeHtml(p.name)}</option>`
    ).join('');
}

/** When the chosen end is, as ISO 8601; null leaves it to the server (the reset). */
function chosenEnd(form) {
    const choice = form.querySelector('#pace-until').value;
    if (choice === 'reset') return null;
    if (choice === 'other') return new Date(form.querySelector('#pace-until-other').value).toISOString();
    const end = new Date();
    end.setDate(end.getDate() + Number(choice) + 1);
    end.setHours(0, 0, 0, 0);
    return end.toISOString();
}

export async function setPace(form) {
    const button = form.querySelector('button[type="submit"]');
    button.disabled = true;
    try {
        const said = await api.setPace({
            words: form.querySelector('#pace-words').value,
            project_id: form.querySelector('#pace-project').value || null,
            until: chosenEnd(form),
        });
        paces = said.paces;
        renderPace();
        closeModal();
        showToast(said.note || 'Pace set', 'success');
    } catch (e) {
        showApiError('set the pace', e);
    } finally {
        button.disabled = false;
    }
}

export async function clearPace(projectId) {
    try {
        paces = (await api.clearPace(projectId)).paces;
    } catch (e) {
        showApiError('clear the pace', e);
        return;
    }
    renderPace();
    const said = document.getElementById('pace-said');
    if (said) said.innerHTML = renderSaid();
    // The button that had the focus is gone.
    document.getElementById('pace-words')?.focus();
    showToast('Pace cleared', 'success');
}

registerActions({
    'show-pace': (_event, data) => { showPaceModal(data.projectId); },
    'set-pace': (event, _data, form) => {
        event.preventDefault();
        setPace(form);
    },
    'clear-pace': (_event, data) => { clearPace(data.projectId || null); },
    'pace-until-changed': (_event, _data, select) => {
        const other = document.getElementById('pace-until-other');
        const wanted = select.value === 'other';
        other.classList.toggle('hidden', !wanted);
        other.required = wanted;
    },
});
