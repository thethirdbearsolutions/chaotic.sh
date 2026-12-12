import { describe, it, expect, vi, afterEach } from 'vitest';
import { leaseState, formatLeft, leaseChip } from './lease.js';
import { noteServerDate, serverNow, _resetServerClock } from './server-clock.js';

const NOW = Date.UTC(2026, 11, 12, 15, 0);
const inMin = (m) => new Date(NOW + m * 60000).toISOString();
const agent = { id: 'a', is_agent: true };

describe('leaseState', () => {
    it('a live lease is held, with the time left', () => {
        expect(leaseState({ status: 'in_progress', lease_expires_at: inMin(72), assignee: agent }, NOW))
            .toEqual({ kind: 'held', leftMs: 72 * 60000 });
    });
    it('an agent in progress with no live lease is unheld', () => {
        expect(leaseState({ status: 'in_progress', lease_expires_at: inMin(-5), assignee: agent }, NOW)).toEqual({ kind: 'unheld' });
        expect(leaseState({ status: 'in_progress', lease_expires_at: null, assignee: agent }, NOW)).toEqual({ kind: 'unheld' });
    });
    it('a person holds a lease too', () => {
        expect(leaseState({ status: 'in_progress', lease_expires_at: inMin(30), assignee: { is_agent: false } }, NOW))
            .toEqual({ kind: 'held', leftMs: 30 * 60000 });
    });
    it('a person in progress with no lease has nothing to say', () => {
        expect(leaseState({ status: 'in_progress', assignee: { is_agent: false } }, NOW)).toBeNull();
    });
    it('a ticket not in progress has nothing to say', () => {
        expect(leaseState({ status: 'todo', assignee: agent }, NOW)).toBeNull();
        expect(leaseState(null, NOW)).toBeNull();
    });
});

describe('formatLeft', () => {
    it.each([[30000, 'under a minute'], [4 * 60000, '4m'], [60 * 60000, '1h'], [72 * 60000, '1h 12m']])('%i ms is %s', (ms, text) => {
        expect(formatLeft(ms)).toBe(text);
    });
});

describe('leaseChip', () => {
    it('held', () => {
        const html = leaseChip({ status: 'in_progress', lease_expires_at: inMin(72), assignee: agent }, { now: NOW });
        expect(html).toContain('lease-held');
        expect(html).toContain('1h 12m left');
    });
    it('lapsed wins over nothing', () => {
        expect(leaseChip({ status: 'todo', assignee: agent }, { now: NOW, lapsedAt: inMin(-10) })).toContain('Lease lapsed');
    });
    it('unheld', () => {
        expect(leaseChip({ status: 'in_progress', assignee: agent }, { now: NOW })).toContain('No lease');
    });
    it('nothing', () => {
        expect(leaseChip({ status: 'todo', assignee: agent }, { now: NOW })).toBe('');
    });
});

describe('against the server clock', () => {
    afterEach(() => _resetServerClock());

    it('a browser clock running five minutes fast still reads a live lease as held', () => {
        const real = Date.now();
        const issue = { status: 'in_progress', lease_expires_at: new Date(real + 3 * 60000).toISOString(), assignee: agent };
        vi.spyOn(Date, 'now').mockReturnValue(real + 5 * 60000);
        noteServerDate(new Date(real).toUTCString());
        expect(leaseState(issue).kind).toBe('held');
        vi.restoreAllMocks();
    });

    it('ignores a missing or unparseable Date header, and sub-second differences', () => {
        noteServerDate(null);
        noteServerDate('not a date');
        noteServerDate(new Date(Date.now()).toUTCString());
        expect(Math.abs(serverNow() - Date.now())).toBeLessThan(50);
    });
});

describe('escaping', () => {
    it('the held chip\'s text and title are escaped', () => {
        const html = leaseChip({ status: 'in_progress', lease_expires_at: inMin(10), assignee: agent }, { now: NOW });
        const box = document.createElement('div');
        box.innerHTML = html;
        expect(box.children).toHaveLength(1);
        expect(box.firstElementChild.getAttribute('title')).toMatch(/^Claimed until /);
    });
});
