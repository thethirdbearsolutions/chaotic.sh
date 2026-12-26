/**
 * The one way the web app shows a person or an agent (CHT-1429).
 *
 * Every response that names an actor embeds a principal summary
 * ({id, name, is_agent, owner_name, kind, registered_by_name}, CHT-1500)
 * beside the `*_name` string it always had. Rendering goes through here so
 * that an agent can never look like a person:
 *
 * - an agent's avatar is a rounded square in the agent colour
 *   (`principal-agent`); a person's stays a circle;
 * - an agent's name carries the agent (or session) badge, unless the
 *   caller shows the avatar and asks for no badge (the issue timeline,
 *   CHT-2026), where the avatar's shape tells them apart;
 * - text-only places (a tooltip, an option, a toast, a sentence) say
 *   "(agent)" after the name.
 *
 * `principal-guard.test.js` fails when another module renders a principal's
 * name or avatar itself.
 */
import { escapeHtml, escapeAttr, renderAvatar, renderPrincipalBadge, shownAvatar, isImageAvatar } from './utils.js';
import { initialOf } from './initials.js';

/**
 * The name to show: the caller's companion `*_name` first (the server sets
 * "Deleted user" there), else the summary's name, else `fallback`.
 */
function nameOf(principal, name, fallback) {
    const given = typeof name === 'string' && name.trim() ? name : null;
    return given || principal?.name || principal?.email || fallback;
}

/** Whose agent it is, for a tooltip. '' for a person. */
export function principalTitle(principal) {
    if (!principal?.is_agent) return '';
    // A summary says owner_name; an assignee row says parent_user_name.
    const owner = principal.owner_name || principal.parent_user_name;
    if (principal.kind === 'session') {
        return owner ? `AI session identity of ${owner}` : 'AI session identity';
    }
    return owner ? `AI agent of ${owner}` : 'AI agent';
}

/**
 * A principal's avatar. Agents get `principal-agent` (a rounded square in
 * the agent colour) whatever the size class, and a tooltip saying whose.
 * @param {Object|null} principal - a summary, or a roster/assignee row
 * @param {{name?: string, size?: string, fallback?: string}} [opts]
 */
export function principalAvatar(principal, { name, size = 'avatar-small', fallback = 'User' } = {}) {
    const shown = nameOf(principal, name, fallback);
    const agent = !!principal?.is_agent;
    const cls = agent ? `${size} principal-agent` : size;
    // An agent's image is read out as one: its alt text says so.
    const html = renderAvatar({ ...(principal || {}), name: agent ? principalLabel(principal, { name: shown }) : shown }, cls);
    if (!agent) return html;
    // A tooltip on the avatar itself: no wrapper, so the size class keeps its layout.
    const title = principalTitle(principal);
    return html.replace(/^<(img|div)/, `<$1 title="${escapeAttr(title)}"`);
}

/**
 * A principal's avatar for the caller's own box (the comment and inbox
 * avatars), with the agent mark added to that box's class. `initial` is the
 * bare letter; `face` is what to put in the box: their picture or emoji when
 * the summary carries one (CHT-2147), else the same letter.
 * @returns {{cls: string, title: string, initial: string, face: string}}
 */
export function principalInitial(principal, { name, fallback = 'U' } = {}) {
    const agent = !!principal?.is_agent;
    const letter = initialOf(nameOf(principal, name, ''), fallback);
    const initial = escapeHtml(letter);
    const avatar = shownAvatar(principal?.avatar_url);
    let face = initial;
    if (avatar && isImageAvatar(avatar)) {
        // Decorative: the name is printed beside it.
        face = `<img class="avatar-img" src="${escapeAttr(avatar)}" alt="" data-initial="${escapeAttr(letter)}">`;
    } else if (avatar) {
        face = `<span class="avatar-emoji">${escapeHtml(avatar)}</span>`;
    }
    return {
        cls: agent ? ' principal-agent' : '',
        title: agent ? ` title="${escapeAttr(principalTitle(principal))}"` : '',
        initial,
        face,
    };
}

/**
 * A principal's name as HTML, with the agent badge for an agent.
 * @param {Object|null} principal
 * @param {{name?: string, fallback?: string, avatar?: boolean, size?: string,
 *          badge?: boolean, nameClass?: string}} [opts]
 *   `badge: false` is honoured only with `avatar: true`, or with
 *   `avatarElsewhere: true` when the caller draws this principal's avatar
 *   beside it through `principalInitial`/`principalAvatar`: the avatar
 *   must then carry the difference.
 */
export function renderPrincipal(principal, {
    name, fallback = 'Unknown', avatar = false, size = 'avatar-small', badge = true, nameClass = 'principal-name', avatarElsewhere = false,
} = {}) {
    const shown = nameOf(principal, name, fallback);
    const title = principalTitle(principal);
    const titleAttr = title ? ` title="${escapeAttr(title)}"` : '';
    const face = avatar ? principalAvatar(principal, { name: shown, size }) : '';
    const mark = badge || !(avatar || avatarElsewhere) ? principalBadge(principal) : '';
    const clsAttr = nameClass ? ` class="${escapeAttr(nameClass)}"` : '';
    return `${face}<span${clsAttr}${titleAttr}>${escapeHtml(shown)}</span>${mark ? ` ${mark}` : ''}`;
}

/**
 * A principal as plain text, for a tooltip, an <option>, a toast or a
 * sentence: "Name" for a person, "Name (agent)" for an agent. Not escaped.
 */
export function principalLabel(principal, { name, fallback = 'someone' } = {}) {
    const shown = nameOf(principal, name, fallback);
    if (!principal?.is_agent) return shown;
    return principal.kind === 'session' ? `${shown} (session)` : `${shown} (agent)`;
}

/** The agent (or session) badge alone, '' for a person: for a name the caller already shows. */
export function principalBadge(principal) {
    // An assignee row names the owner parent_user_name.
    if (principal?.is_agent && !principal.owner_name && principal.parent_user_name) {
        return renderPrincipalBadge({ ...principal, owner_name: principal.parent_user_name });
    }
    return renderPrincipalBadge(principal);
}
