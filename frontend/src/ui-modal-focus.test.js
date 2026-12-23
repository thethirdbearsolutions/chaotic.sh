/** Closing a dialog whose opener was redrawn behind it (CHT-2398). */
import { it, expect } from 'vitest';
import { showModal, closeModal } from './ui.js';

it('returns focus to the same Inbox row\'s button, not another row\'s', () => {
    const list = '<button data-action="reassign-inbox-entry" data-entry-id="a"></button><button data-action="reassign-inbox-entry" data-entry-id="b"></button>';
    document.body.innerHTML = `<div id="list">${list}</div><div id="modal-overlay" class="hidden"><div class="modal"><h2 id="modal-title"></h2><div id="modal-content"><input></div></div></div>`;
    document.querySelector('[data-entry-id="b"]').focus();
    showModal();
    document.getElementById('list').innerHTML = list;
    closeModal();
    expect(document.activeElement).toBe(document.querySelector('[data-entry-id="b"]'));
});
