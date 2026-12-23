/**
 * The labels a project keeps out of its ready list (CHT-2150), in project
 * settings: each chosen one with a button to take it off, and a menu of
 * the team's others. The form reads the hidden input, a JSON list of
 * names; everything else here is drawn from it.
 */

import { api } from './api.js';
import { escapeHtml, escapeAttr, sanitizeColor } from './utils.js';
import { registerActions } from './event-delegation.js';

const INPUT = 'ps-never-ready-labels';
let labels = [];
let labelsTeam = null;
let latest = 0;

const input = () => document.getElementById(INPUT);
const chosen = () => JSON.parse(input().value || '[]');

/** Draw the chosen labels and the menu from what the input holds. */
export function renderNeverReadyLabels() {
    const list = document.getElementById(`${INPUT}-list`);
    const add = document.getElementById(`${INPUT}-add`);
    if (!input() || !list || !add) return;
    const names = chosen();
    list.innerHTML = names.map(name => {
        const color = sanitizeColor(labels.find(l => l.name === name)?.color);
        return `<span class="issue-label" style="background: ${color}20; color: ${color}">${escapeHtml(name)}<button type="button" class="never-ready-remove" data-action="remove-never-ready-label" data-name="${escapeAttr(name)}" aria-label="Remove ${escapeAttr(name)}">\u00d7</button></span>`;
    }).join('');
    const others = labels.filter(l => !names.includes(l.name));
    add.innerHTML = `<option value="">Add a label\u2026</option>${others.map(l => `<option value="${escapeAttr(l.name)}">${escapeHtml(l.name)}</option>`).join('')}`;
    add.disabled = others.length === 0;
}

/** Read the team's labels for the menu, and draw. */
export async function loadNeverReadyLabels(teamId) {
    if (!input()) return;
    const request = ++latest;
    // Another team's labels are no choice here, not even for a moment.
    if (teamId !== labelsTeam) labels = [];
    labelsTeam = teamId;
    renderNeverReadyLabels();
    let found;
    try {
        found = await api.getLabels(teamId, { limit: 1000 }) || [];
    } catch {
        return; // The chosen ones still show, and can be removed.
    }
    if (request !== latest) return;
    labels = found;
    renderNeverReadyLabels();
}

function choose(names) {
    input().value = JSON.stringify(names);
    renderNeverReadyLabels();
    // Drawing replaced the control that was used.
    const add = document.getElementById(`${INPUT}-add`);
    (add.disabled ? document.querySelector(`#${INPUT}-list button`) : add)?.focus();
}

registerActions({
    'add-never-ready-label': (event) => {
        if (event.type === 'change' && event.target.value) choose([...chosen(), event.target.value]);
    },
    'remove-never-ready-label': (event, dataset) => choose(chosen().filter(name => name !== dataset.name)),
});
