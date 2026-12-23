/**
 * Mention autocomplete module (CHT-1044)
 *
 * Provides @mention suggestions in comment textareas.
 * Extracted from app.js.
 */

import { escapeHtml, escapeAttr } from './utils.js';
import { getMembers } from './teams.js';
import { getAgents } from './agents.js';
import { DOC_REF_TRIGGER, docRefMarkdown, docRefSuggestions } from './doc-refs.js';

/**
 * The @handle that mentions this team member. The server works it out
 * (`mention_handle`, CHT-1731: unique across the team's people and
 * agents); the first word of the name is the pre-CHT-1731 fallback for a
 * server that doesn't send one. Accepts a team-member row
 * (`user_name`/`user_email`) or a plain `{name, email}`.
 */
export function getMemberHandle(member) {
    if (member.mention_handle) {
        return member.mention_handle;
    }
    const name = member.user_name || member.name;
    const email = member.user_email || member.email;
    if (name) {
        return name.split(' ')[0].toLowerCase();
    }
    if (email) {
        return email.split('@')[0].toLowerCase();
    }
    return 'user';
}

/**
 * Everyone the autocomplete offers: the team's members, then its agents
 * (CHT-1731). An agent is offered only with a server-given handle (an
 * older server could not deliver to it), and not when it is deactivated
 * or an idle session identity (one can still type its handle). With a
 * `projectId` (null for a team-wide document), an agent scoped to another
 * project is left out: the server would not deliver to it from here.
 */
export function getMentionables(members = [], agents = [], { projectId } = {}) {
    const seen = new Set();
    const out = [];
    for (const m of members) {
        const id = m.user_id || m.id;
        if (seen.has(id)) continue;
        seen.add(id);
        out.push({
            id,
            name: m.user_name || m.name || m.user_email || m.email || 'User',
            email: m.user_email || m.email || '',
            handle: getMemberHandle(m),
            isAgent: false,
        });
    }
    for (const a of agents) {
        if (!a.mention_handle || a.is_active === false || a.idle || seen.has(a.id)) continue;
        if (projectId !== undefined && a.agent_project_id && a.agent_project_id !== projectId) continue;
        seen.add(a.id);
        out.push({ id: a.id, name: a.name || 'Agent', email: '', handle: a.mention_handle, isAgent: true, asleep: a.asleep === true });
    }
    return out;
}

/**
 * The mentionables matching what follows an "@", best few first. Shared
 * by the textarea autocomplete and the rich editor (CHT-2028).
 * @param {string} query - typed after "@"
 * @param {{projectId?: string|null}} [context]
 */
export function mentionSuggestions(query, context = {}, limit = 6) {
    const q = (query || '').toLowerCase();
    return getMentionables(getMembers(), getAgents(), context)
        .filter(m => !q || m.handle.includes(q) || m.name.toLowerCase().includes(q) || m.email.toLowerCase().includes(q))
        .slice(0, limit);
}

/**
 * True if `pos` in `text` falls inside a fenced ``` code block or an
 * inline `code` span (CHT-1272). Mirrors
 * backend/app/services/inbox_service.py's _strip_code_spans: an @handle
 * typed as example code shouldn't offer mention autocomplete, since it
 * won't produce a real inbox notification either (rendered comments skip
 * mentions under <pre>/<code>, and the backend strips the same spans
 * before matching).
 *
 * Fence state is tracked by toggling on every ``` before `pos` -- an
 * opening fence the user hasn't closed yet (still typing inside it) also
 * counts as "inside", same as it would once submitted.
 */
export function isInsideCodeSpan(text, pos) {
    // Ask the exact question the notification path answers: "would a mention at
    // this caret be stripped as code?" Mark the caret, run the SAME strip
    // regexes as the backend (inbox_service.py _CODE_FENCE_RE / _INLINE_CODE_RE),
    // and see if the marker survived. Keeps FE/BE in parity across the edge cases
    // (unclosed fences → EOF, longer fences swallowing inner runs, 1-2-backtick +
    // multi-line inline spans; an unclosed inline run stays literal). (CHT-1272)
    const MARK = String.fromCharCode(0);  // NUL — cannot occur in user-typed text
    const marked = text.slice(0, pos) + MARK + text.slice(pos);
    const stripped = marked
        .replace(/(`{3,})[\s\S]*?(?:\1|$)/g, '')
        .replace(/(`{1,2})[\s\S]*?\1/g, '');
    return !stripped.includes(MARK);
}

/**
 * Wire up @mention autocomplete on a textarea, and `[[` document
 * references (CHT-2120): `[[` and part of a title offers matching
 * documents, and picking one inserts `[Title](/document/<id>)`.
 *
 * Defaults to the comment box for backward compatibility; the issue
 * description editor also calls this with its own textarea/container ids
 * (CHT-1214) — the logic here was already textarea-agnostic, so this is a
 * mechanical parameterization.
 * @param {string} [textareaId='new-comment']
 * @param {string} [containerId='mention-suggestions']
 * @param {{projectId?: string|null}} [context] - the issue's or document's
 *   project (null: a team-wide document); see getMentionables (CHT-1731)
 */
export function setupMentionAutocomplete(textareaId = 'new-comment', containerId = 'mention-suggestions', context = {}) {
    const textarea = document.getElementById(textareaId);
    const container = document.getElementById(containerId);
    if (!textarea || !container) return;
    // Kept on the element, so a re-bind for another issue updates it.
    textarea.mentionContext = context;
    if (textarea.dataset.mentionsBound === 'true') return;
    textarea.dataset.mentionsBound = 'true';

    // CHT-1215: which suggestion ArrowUp/ArrowDown has highlighted, so
    // Enter/Tab can accept it without requiring the mouse.
    let highlightedIndex = -1;
    // What picking the button at an index does, for the list on show.
    let acceptAt = null;
    // Each document search bumps this, so a slow answer to an older query
    // never replaces the list for what is typed now (CHT-2120).
    let docQuerySeq = 0;
    let docQueryTimer = null;
    // The query the document list on show answers, or null.
    let shownDocQuery = null;

    const hide = () => {
        container.classList.add('hidden');
        container.innerHTML = '';
        highlightedIndex = -1;
        acceptAt = null;
        shownDocQuery = null;
        // Closing the list (Escape, blur) also drops a search still out,
        // so its answer does not reopen it.
        docQuerySeq++;
        clearTimeout(docQueryTimer);
    };

    const setHighlighted = (index) => {
        const buttons = container.querySelectorAll('.mention-suggestion');
        if (buttons.length === 0) return;
        highlightedIndex = ((index % buttons.length) + buttons.length) % buttons.length;
        buttons.forEach((btn, i) => btn.classList.toggle('highlighted', i === highlightedIndex));
        buttons[highlightedIndex].scrollIntoView?.({ block: 'nearest' });
    };

    const acceptSuggestion = (handle) => {
        const caret = textarea.selectionStart || 0;
        const before = textarea.value.slice(0, caret).replace(/@([a-zA-Z0-9._-]*)$/, `@${handle} `);
        const after = textarea.value.slice(caret);
        textarea.value = before + after;
        textarea.focus();
        hide();
    };

    /** Replace `[[query` before the caret with the document's link. */
    const acceptDocument = (doc) => {
        const caret = textarea.selectionStart || 0;
        const prefix = textarea.value.slice(0, caret);
        const match = prefix.match(DOC_REF_TRIGGER);
        if (!match) { hide(); return; }
        const before = prefix.slice(0, match.index) + docRefMarkdown(doc);
        textarea.value = before + textarea.value.slice(caret);
        textarea.focus();
        textarea.setSelectionRange(before.length, before.length);
        hide();
        // Drafts and the composer listen for input; a script's edit fires none.
        textarea.dispatchEvent(new Event('input', { bubbles: true }));
    };

    const showDocuments = (docs, query) => {
        if (!docs.length) {
            hide();
            return;
        }
        shownDocQuery = query;
        container.innerHTML = docs.map(d => `
            <button type="button" class="mention-suggestion doc-ref-suggestion">
                <span class="mention-name">${d.icon ? `${escapeHtml(d.icon)} ` : ''}${escapeHtml(d.title)}</span>
                <span class="mention-handle">document</span>
            </button>
        `).join('');
        container.classList.remove('hidden');
        acceptAt = (i) => acceptDocument(docs[i]);
        container.querySelectorAll('.mention-suggestion').forEach((btn, i) => {
            btn.addEventListener('click', () => acceptDocument(docs[i]));
            btn.addEventListener('mouseenter', () => setHighlighted(i));
        });
        setHighlighted(0);
    };

    const searchDocuments = (query) => {
        const seq = ++docQuerySeq;
        clearTimeout(docQueryTimer);
        docQueryTimer = setTimeout(async () => {
            const docs = await docRefSuggestions(query);
            if (seq !== docQuerySeq) return;
            // Still a `[[` at the caret, for this query? The person may have
            // typed on, or moved away, while the search was out.
            const caret = textarea.selectionStart || 0;
            const match = textarea.value.slice(0, caret).match(DOC_REF_TRIGGER);
            if (!match || match[1] !== query || textarea.hidden) return;
            if (document.activeElement !== textarea) return;
            showDocuments(docs, query);
        }, 150);
    };

    const update = () => {
        // A new keystroke outdates any document search still out.
        docQuerySeq++;
        clearTimeout(docQueryTimer);
        // The rich editor has its own list; its sync writes here (CHT-2028).
        if (textarea.hidden) {
            hide();
            return;
        }
        const caret = textarea.selectionStart || 0;
        if (isInsideCodeSpan(textarea.value, caret)) {
            hide();
            return;
        }
        const prefix = textarea.value.slice(0, caret);
        const docMatch = prefix.match(DOC_REF_TRIGGER);
        if (docMatch) {
            // A list for another query (or the people list) would accept
            // Enter for what is no longer typed; drop it while the new
            // search runs. A click on the same query keeps it.
            if (shownDocQuery !== docMatch[1]) hide();
            if (shownDocQuery === null) searchDocuments(docMatch[1]);
            return;
        }
        const match = prefix.match(/(^|\s)@([a-zA-Z0-9._-]*)$/);
        if (!match) {
            hide();
            return;
        }
        const query = match[2].toLowerCase();
        const suggestions = mentionSuggestions(query, textarea.mentionContext || {});

        if (!suggestions.length) {
            hide();
            return;
        }

        container.innerHTML = suggestions.map(s => `
            <button type="button" class="mention-suggestion" data-handle="${escapeAttr(s.handle)}">
                <span class="mention-name">${escapeHtml(s.name)}${s.isAgent ? ` <span class="mention-kind">${s.asleep ? 'agent · asleep' : 'agent'}</span>` : ''}</span>
                <span class="mention-handle">@${escapeHtml(s.handle)}</span>
            </button>
        `).join('');
        container.classList.remove('hidden');
        acceptAt = (i) => acceptSuggestion(suggestions[i].handle);

        container.querySelectorAll('.mention-suggestion').forEach((btn, i) => {
            btn.addEventListener('click', () => acceptSuggestion(btn.dataset.handle));
            // Keep keyboard highlight and mouse hover in sync (CHT-1215)
            btn.addEventListener('mouseenter', () => setHighlighted(i));
        });

        setHighlighted(0);
    };

    textarea.addEventListener('input', update);
    textarea.addEventListener('click', update);
    textarea.addEventListener('keydown', (event) => {
        const suggestionsVisible = !container.classList.contains('hidden');

        if (event.key === 'Escape' && suggestionsVisible) {
            // Only dismiss the suggestion popup — don't let the keydown bubble
            // to the global handler, which would also blur the textarea itself
            // (CHT-1215), losing the comment's cursor position.
            event.preventDefault();
            event.stopPropagation();
            hide();
            return;
        }

        if (!suggestionsVisible) return;

        // CHT-1215: arrow-key/Enter/Tab selection — previously mouse-only,
        // breaking the keyboard-only comment flow the rest of the app supports.
        if (event.key === 'ArrowDown') {
            event.preventDefault();
            setHighlighted(highlightedIndex + 1);
        } else if (event.key === 'ArrowUp') {
            event.preventDefault();
            setHighlighted(highlightedIndex - 1);
        } else if (event.key === 'Enter' || event.key === 'Tab') {
            const buttons = container.querySelectorAll('.mention-suggestion');
            if (buttons[highlightedIndex] && acceptAt) {
                event.preventDefault();
                acceptAt(highlightedIndex);
            }
        }
    });
    textarea.addEventListener('blur', () => {
        setTimeout(hide, 150);
    });
}
