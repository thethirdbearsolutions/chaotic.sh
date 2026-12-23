/**
 * Who looks after what in a project (CHT-2454): the /owners page, which
 * lists everyone with a part of the current project, and the "Looks
 * after" section of a profile.
 *
 * Read only. Whose part a file is in is worked out by `chaotic owner for`
 * and the MCP tools, where the file names are; the server and this page
 * know only the paths as they were written.
 */

import { api } from './api.js';
import { escapeHtml, escapeAttr } from './utils.js';
import { getCurrentProject, getCurrentView, subscribe } from './state.js';
import { registerActions } from './event-delegation.js';
import { navigateTo } from './router.js';
import { renderEmptyState, EMPTY_ICONS } from './empty-states.js';
import { getProjects } from './projects.js';

let request = 0;
let sectionRequest = 0;

function paths(label, list) {
    if (!list.length) return '';
    return `<dt>${label}</dt><dd>${list.map(p => `<code>${escapeHtml(p)}</code>`).join(' ')}</dd>`;
}

/** What they look after there: the rule, then the paths. */
function renderPart(part) {
    const gone = part.here ? '' : '<p class="owner-gone">No longer here, so nobody looks after this.</p>';
    const rule = part.rule ? `<p class="owner-rule">${escapeHtml(part.rule)}</p>` : '';
    const lists = paths('Builds', part.builds) + paths('Reviews', part.reviews)
        + paths('Always reviews', part.always_review || []);
    const unconfirmed = lists && part.set_by_admin === false
        ? '<p class="owner-gone">A team admin has not set these paths, so they can’t answer a review ritual yet.</p>' : '';
    return `${rule}${gone}${unconfirmed}${lists ? `<dl class="owner-paths">${lists}</dl>` : ''}`;
}

function renderOwner(part) {
    const name = escapeHtml(part.user?.name || 'Deleted user');
    const id = escapeAttr(part.user_id);
    const who = part.here
        ? `<a href="/people/${id}" data-action="view-person" data-user-id="${id}">${name}</a>`
        : name;
    return `
        <article class="owner-part${part.here ? '' : ' owner-part-gone'}">
            <h3>${who}${part.asleep ? ' <span class="badge badge-neutral">Asleep</span>' : ''}</h3>
            ${renderPart(part)}
        </article>`;
}

/** The /owners page, for the project in the sidebar's switcher. */
export async function loadOwners() {
    const list = document.getElementById('owners-list');
    if (!list) return;
    const mine = ++request;
    const projectId = getCurrentProject();
    const project = getProjects().find(p => p.id === projectId);
    document.getElementById('owners-title').textContent =
        project ? `Who looks after what in ${project.name}` : 'Who looks after what';
    if (!projectId) {
        list.innerHTML = renderEmptyState({
            icon: EMPTY_ICONS.projects, heading: 'Which project?',
            description: 'Choose one in the project menu in the sidebar to see who looks after its parts.',
        });
        return;
    }
    list.innerHTML = '<div class="skeleton skeleton-title"></div>';
    let owners;
    try {
        owners = await api.getOwners(projectId);
    } catch {
        if (mine !== request) return;
        list.innerHTML = renderEmptyState({
            icon: EMPTY_ICONS.team, heading: 'Couldn’t load who looks after what',
            description: 'Try again, or choose another project in the sidebar',
            cta: { label: 'Retry', action: 'retry-load-owners' }, variant: 'error',
        });
        return;
    }
    if (mine !== request) return;
    list.innerHTML = owners.map(renderOwner).join('') || renderEmptyState({
        icon: EMPTY_ICONS.team, heading: 'Nobody looks after a part of this project yet',
        description: 'Ask an agent to say what each of you looks after, or run: chaotic owner set me --rule "who gets told" --builds src/inbox',
    });
}

/** Fill `#person-looks-after` on a profile; it stays empty when they look after nothing. */
export async function loadLooksAfter(userId) {
    const mine = ++sectionRequest;
    let parts;
    try {
        parts = await api.getLooksAfter(userId);
    } catch {
        parts = null;
    }
    const section = document.getElementById('person-looks-after');
    if (!section || mine !== sectionRequest) return;
    if (parts && !parts.length) return;
    section.innerHTML = `
        <div class="section-header"><h3>Looks after</h3></div>
        ${parts ? parts.map(p => `
            <article class="owner-part">
                <h4>${escapeHtml(p.project_key)}</h4>
                ${renderPart(p)}
            </article>`).join('') : '<p class="people-empty">Couldn’t load what they look after.</p>'}`;
}

subscribe((key) => {
    if (key === 'currentProject' && getCurrentView() === 'owners') loadOwners();
});

registerActions({
    'open-owners': (event) => {
        if (event.type !== 'click' || event.metaKey || event.ctrlKey || event.shiftKey) return;
        event.preventDefault();
        navigateTo('owners');
    },
    'retry-load-owners': (event) => {
        if (event.type === 'click') loadOwners();
    },
});
