import { describe, it, expect, vi, beforeEach, afterEach } from 'vitest';
import { initIssueTooltip, clearIssueCache, destroyIssueTooltip, hideTooltip, forgetCachedIssue } from './issue-tooltip.js';

describe('Issue Tooltip', () => {
    let mockApi;

    beforeEach(() => {
        // Clean up any existing tooltip
        destroyIssueTooltip();

        mockApi = {
            getIssueByIdentifier: vi.fn(),
        };
    });

    afterEach(() => {
        destroyIssueTooltip();
    });

    describe('initIssueTooltip', () => {
        it('should create tooltip element on first init', () => {
            initIssueTooltip({ api: mockApi });

            const tooltip = document.querySelector('.issue-tooltip');
            expect(tooltip).not.toBeNull();
            expect(tooltip.style.display).toBe('none');
        });

        it('should not create duplicate tooltip elements on re-init', () => {
            initIssueTooltip({ api: mockApi });
            initIssueTooltip({ api: mockApi });

            const tooltips = document.querySelectorAll('.issue-tooltip');
            expect(tooltips.length).toBe(1);
        });

        it('should not register duplicate event listeners on re-init', () => {
            const addEventListenerSpy = vi.spyOn(document, 'addEventListener');

            initIssueTooltip({ api: mockApi });
            const initialCalls = addEventListenerSpy.mock.calls.length;

            initIssueTooltip({ api: mockApi });
            const afterReinitCalls = addEventListenerSpy.mock.calls.length;

            // Should not have added more listeners
            expect(afterReinitCalls).toBe(initialCalls);

            addEventListenerSpy.mockRestore();
        });
    });

    describe('clearIssueCache', () => {
        it('should clear the cache', () => {
            initIssueTooltip({ api: mockApi });
            // The cache is internal, but we can verify clearIssueCache doesn't throw
            expect(() => clearIssueCache()).not.toThrow();
        });
    });

    describe('destroyIssueTooltip', () => {
        it('should remove tooltip element', () => {
            initIssueTooltip({ api: mockApi });
            expect(document.querySelector('.issue-tooltip')).not.toBeNull();

            destroyIssueTooltip();
            expect(document.querySelector('.issue-tooltip')).toBeNull();
        });

        it('should allow re-initialization after destroy', () => {
            initIssueTooltip({ api: mockApi });
            destroyIssueTooltip();
            initIssueTooltip({ api: mockApi });

            const tooltip = document.querySelector('.issue-tooltip');
            expect(tooltip).not.toBeNull();
        });
    });

    describe('hover behavior', () => {
        it('should show tooltip on mouseover of issue link', async () => {
            const mockIssue = {
                id: 'issue-1',
                identifier: 'CHT-123',
                title: 'Test Issue',
                status: 'in_progress',
                priority: 'high',
                issue_type: 'task',
                estimate: 3,
            };
            mockApi.getIssueByIdentifier.mockResolvedValue(mockIssue);

            initIssueTooltip({ api: mockApi });

            // Create a test link
            const link = document.createElement('a');
            link.className = 'issue-link';
            link.href = '/issue/CHT-123';
            link.textContent = 'CHT-123';
            document.body.appendChild(link);

            // Trigger mouseover
            const event = new MouseEvent('mouseover', { bubbles: true });
            link.dispatchEvent(event);

            // Wait for debounce and API call
            await vi.waitFor(() => {
                expect(mockApi.getIssueByIdentifier).toHaveBeenCalledWith('CHT-123');
            }, { timeout: 500 });

            // Clean up
            link.remove();
        });

        it('should hide tooltip on mouseout', async () => {
            initIssueTooltip({ api: mockApi });

            const tooltip = document.querySelector('.issue-tooltip');

            // Create a test link
            const link = document.createElement('a');
            link.className = 'issue-link';
            link.href = '/issue/CHT-123';
            document.body.appendChild(link);

            // Trigger mouseout
            const event = new MouseEvent('mouseout', { bubbles: true });
            link.dispatchEvent(event);

            // Wait for hide timeout
            await new Promise(resolve => setTimeout(resolve, 200));

            expect(tooltip.style.display).toBe('none');

            // Clean up
            link.remove();
        });
    });

    describe('identifier extraction', () => {
        it('should extract identifier from href', async () => {
            mockApi.getIssueByIdentifier.mockResolvedValue({
                identifier: 'TEST-456',
                title: 'Test',
                status: 'backlog',
                priority: 'medium',
            });

            initIssueTooltip({ api: mockApi });

            const link = document.createElement('a');
            link.className = 'issue-link';
            link.href = '/issue/TEST-456';
            link.textContent = 'Some Text';
            document.body.appendChild(link);

            const event = new MouseEvent('mouseover', { bubbles: true });
            link.dispatchEvent(event);

            await vi.waitFor(() => {
                expect(mockApi.getIssueByIdentifier).toHaveBeenCalledWith('TEST-456');
            }, { timeout: 500 });

            link.remove();
        });

        it('should extract identifier from text content as fallback', async () => {
            mockApi.getIssueByIdentifier.mockResolvedValue({
                identifier: 'ABC-789',
                title: 'Test',
                status: 'done',
                priority: 'low',
            });

            initIssueTooltip({ api: mockApi });

            const link = document.createElement('a');
            link.className = 'issue-link';
            link.href = '#'; // No identifier in href
            link.textContent = 'ABC-789';
            document.body.appendChild(link);

            const event = new MouseEvent('mouseover', { bubbles: true });
            link.dispatchEvent(event);

            await vi.waitFor(() => {
                expect(mockApi.getIssueByIdentifier).toHaveBeenCalledWith('ABC-789');
            }, { timeout: 500 });

            link.remove();
        });
    });

    describe('hideTooltip', () => {
        it('should hide a visible tooltip immediately', async () => {
            const mockIssue = {
                identifier: 'CHT-200',
                title: 'Visible Issue',
                status: 'in_progress',
                priority: 'high',
                issue_type: 'task',
            };
            mockApi.getIssueByIdentifier.mockResolvedValue(mockIssue);

            initIssueTooltip({ api: mockApi });

            // Create and hover a link to show tooltip
            const link = document.createElement('a');
            link.className = 'issue-link';
            link.href = '/issue/CHT-200';
            document.body.appendChild(link);

            link.dispatchEvent(new MouseEvent('mouseover', { bubbles: true }));
            await vi.waitFor(() => {
                expect(mockApi.getIssueByIdentifier).toHaveBeenCalled();
            }, { timeout: 500 });

            const tooltip = document.querySelector('.issue-tooltip');

            // Tooltip should be visible
            expect(tooltip.style.display).toBe('block');

            // Call hideTooltip (simulating route change)
            hideTooltip();

            expect(tooltip.style.display).toBe('none');

            link.remove();
        });
    });

    describe('caching', () => {
        it('should cache fetched issues', async () => {
            const mockIssue = {
                identifier: 'CHT-100',
                title: 'Cached Issue',
                status: 'todo',
                priority: 'medium',
            };
            mockApi.getIssueByIdentifier.mockResolvedValue(mockIssue);

            initIssueTooltip({ api: mockApi });

            const link = document.createElement('a');
            link.className = 'issue-link';
            link.href = '/issue/CHT-100';
            document.body.appendChild(link);

            // First hover
            link.dispatchEvent(new MouseEvent('mouseover', { bubbles: true }));
            await vi.waitFor(() => {
                expect(mockApi.getIssueByIdentifier).toHaveBeenCalledTimes(1);
            }, { timeout: 500 });

            // Hide and show again
            link.dispatchEvent(new MouseEvent('mouseout', { bubbles: true }));
            await new Promise(resolve => setTimeout(resolve, 200));

            link.dispatchEvent(new MouseEvent('mouseover', { bubbles: true }));
            await new Promise(resolve => setTimeout(resolve, 300));

            // Should still be 1 call (cached)
            expect(mockApi.getIssueByIdentifier).toHaveBeenCalledTimes(1);

            link.remove();
        });
    });

    describe('live updates (CHT-2191)', () => {
        const issue = (title, extra = {}) => ({
            id: 'i-7', identifier: 'ENG-7', title, status: 'todo', priority: 'high', issue_type: 'task', ...extra,
        });
        let link;

        async function hover() {
            link.dispatchEvent(new MouseEvent('mouseover', { bubbles: true }));
            await vi.advanceTimersByTimeAsync(250);
        }
        const card = () => document.querySelector('.issue-tooltip');

        beforeEach(() => {
            vi.useFakeTimers();
            document.body.insertAdjacentHTML('beforeend', '<div id="page"><a class="issue-link" href="/issue/ENG-7">ENG-7</a></div>');
            link = document.querySelector('#page .issue-link');
            initIssueTooltip({ api: mockApi });
        });
        afterEach(() => {
            document.getElementById('page')?.remove();
            vi.useRealTimers();
        });

        it('fetches again after the issue changed, instead of the first title', async () => {
            mockApi.getIssueByIdentifier.mockResolvedValueOnce(issue('Original title'))
                .mockResolvedValueOnce(issue('Newer title'));
            await hover();
            expect(card().textContent).toContain('Original title');
            hideTooltip();

            forgetCachedIssue({ id: 'i-7', identifier: 'ENG-7' });
            await hover();
            expect(card().textContent).toContain('Newer title');
            expect(mockApi.getIssueByIdentifier).toHaveBeenCalledTimes(2);
        });

        it('keeps using the cache when another issue changes', async () => {
            mockApi.getIssueByIdentifier.mockResolvedValue(issue('Original title'));
            await hover();
            hideTooltip();
            forgetCachedIssue({ id: 'other', identifier: 'ENG-8' });
            await hover();
            expect(mockApi.getIssueByIdentifier).toHaveBeenCalledTimes(1);
        });

        it('redraws an open card from the update', async () => {
            mockApi.getIssueByIdentifier.mockResolvedValue(issue('Original title'));
            await hover();
            forgetCachedIssue(issue('Newer title'));
            expect(card().style.display).toBe('block');
            expect(card().textContent).toContain('Newer title');
        });

        it('hides an open card when its issue is deleted', async () => {
            mockApi.getIssueByIdentifier.mockResolvedValue(issue('Original title'));
            await hover();
            forgetCachedIssue({ id: 'i-7', identifier: 'ENG-7' }, { deleted: true });
            expect(card().style.display).toBe('none');
        });

        it('hides an open card when its link is re-rendered away', async () => {
            mockApi.getIssueByIdentifier.mockResolvedValue(issue('Original title'));
            await hover();
            expect(card().style.display).toBe('block');
            // Redrawn without any link to the issue: nothing to stay beside.
            document.getElementById('page').innerHTML = '<p>No links now</p>';
            await vi.advanceTimersByTimeAsync(0);
            expect(card().style.display).toBe('none');
        });

        it('an answer that started before an update is not cached or shown (PR #718 review 1)', async () => {
            let resolveOld;
            mockApi.getIssueByIdentifier
                .mockImplementationOnce(() => new Promise(r => { resolveOld = r; }))
                .mockResolvedValueOnce(issue('Newer title'));
            link.dispatchEvent(new MouseEvent('mouseover', { bubbles: true }));
            await vi.advanceTimersByTimeAsync(250);
            forgetCachedIssue({ id: 'i-7', identifier: 'ENG-7', title: 'Newer title', status: 'todo', priority: 'high' });
            resolveOld(issue('Original title'));
            await vi.advanceTimersByTimeAsync(0);
            expect(card().textContent).toContain('Newer title');
            expect(card().textContent).not.toContain('Original title');
            hideTooltip();
            await hover();
            expect(card().textContent).toContain('Newer title');
        });

        it('moves to the same link redrawn in its place', async () => {
            mockApi.getIssueByIdentifier.mockResolvedValue(issue('Original title'));
            await hover();
            document.getElementById('page').innerHTML = '<a class="issue-link" href="/issue/ENG-7">ENG-7</a>';
            const redrawn = document.querySelector('#page .issue-link');
            document.elementFromPoint = vi.fn(() => redrawn);
            try {
                await vi.advanceTimersByTimeAsync(0);
                expect(card().style.display).toBe('block');
            } finally {
                delete document.elementFromPoint;
            }
        });

        it('does not follow a link for the issue that is elsewhere or hidden (re-review B)', async () => {
            mockApi.getIssueByIdentifier.mockResolvedValue(issue('Original title'));
            document.body.insertAdjacentHTML('beforeend', '<div id="other" class="hidden"><a class="issue-link" href="/issue/ENG-7">ENG-7</a></div>');
            await hover();
            document.getElementById('page').innerHTML = '<p>gone</p>';
            document.elementFromPoint = vi.fn(() => document.querySelector('#page p'));
            try {
                await vi.advanceTimersByTimeAsync(0);
                expect(card().style.display).toBe('none');
            } finally {
                delete document.elementFromPoint;
                document.getElementById('other').remove();
            }
        });

        it('two updates while loading keep the latest card, never an error (re-review A)', async () => {
            let resolveFirst;
            let resolveSecond;
            mockApi.getIssueByIdentifier
                .mockImplementationOnce(() => new Promise(r => { resolveFirst = r; }))
                .mockImplementationOnce(() => new Promise(r => { resolveSecond = r; }));
            link.dispatchEvent(new MouseEvent('mouseover', { bubbles: true }));
            await vi.advanceTimersByTimeAsync(250);
            forgetCachedIssue({ id: 'i-7', identifier: 'ENG-7', title: 'New1' });
            resolveFirst(issue('Old'));
            await vi.advanceTimersByTimeAsync(0);
            forgetCachedIssue(issue('New2'));
            resolveSecond?.(issue('New1'));
            await vi.advanceTimersByTimeAsync(0);
            expect(card().textContent).toContain('New2');
            expect(card().textContent).not.toContain('Could not load');
        });

        it('a partial payload reloads the issue instead of showing gaps', async () => {
            mockApi.getIssueByIdentifier.mockResolvedValueOnce(issue('Original title'))
                .mockResolvedValueOnce(issue('From the server', { status: 'done' }));
            await hover();
            forgetCachedIssue({ id: 'i-7', identifier: 'ENG-7', title: 'Partial' });
            await vi.advanceTimersByTimeAsync(0);
            expect(card().textContent).toContain('From the server');
            expect(card().textContent).toContain('Done');
        });

        it('does not show a card for a link removed before the delay ends', async () => {
            mockApi.getIssueByIdentifier.mockResolvedValue(issue('Original title'));
            link.dispatchEvent(new MouseEvent('mouseover', { bubbles: true }));
            link.remove();
            await vi.advanceTimersByTimeAsync(250);
            expect(card().style.display).toBe('none');
            expect(mockApi.getIssueByIdentifier).not.toHaveBeenCalled();
        });
    });
});
