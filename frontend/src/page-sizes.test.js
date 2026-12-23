import { it, expect } from 'vitest';
import { LOGBOOK_PAGE } from './page-sizes.js';

// The tests of these views mock the sizes down, so the real one is held
// to the server's limit here: past it the feed answers 422 to every load
// (`limit` of list_team_activities, backend/app/api/issues.py).
it('a logbook page is no longer than the team feed allows', () => {
    expect(LOGBOOK_PAGE).toBeLessThanOrEqual(200);
});
