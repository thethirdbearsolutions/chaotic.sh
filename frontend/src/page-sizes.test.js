import { it, expect } from 'vitest';
import * as sizes from './page-sizes.js';

// The tests of these views mock the sizes down, so nothing else notices
// when a real one changes. If you mean to change one, change it here too.
it('the real page sizes', () => {
    expect({ ...sizes }).toEqual({
        CHAT_PAGE: 1000,
        // The team feed refuses more than 200 (`limit` of
        // list_team_activities, backend/app/api/issues.py).
        LOGBOOK_PAGE: 100,
        COMMENT_PAGE: 100,
        EARLIER_PAGE: 400,
        COMMENT_SLACK: 50,
        FIRST_PAINT_ROWS: 60,
        CHUNK_ROWS: 150,
    });
});
