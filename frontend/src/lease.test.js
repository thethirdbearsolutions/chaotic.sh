import { describe, it, expect } from 'vitest';
import { leaseState, formatLeft, leaseChip } from './lease.js';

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
    it('a person in progress has nothing to say: people take no leases', () => {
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
        expect(leaseChip({ status: 'in_progress', assignee: agent }, { now: NOW })).toContain('Not claimed');
    });
    it('nothing', () => {
        expect(leaseChip({ status: 'todo', assignee: agent }, { now: NOW })).toBe('');
    });
});
