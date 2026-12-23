/**
 * How much the long views load or paint at a time. In a module of their
 * own so a test can mock them down: it needs to cross a page boundary,
 * not render a thousand rows to get there (CHT-2514).
 */

/** Messages per request in a chat (channel-view.js). */
export const CHAT_PAGE = 1000;

/** Rows per request in a logbook (logbook.js). */
export const LOGBOOK_PAGE = 100;

// How many of the newest comments a ticket opens with, and how many more
// each "Show earlier comments" adds (CHT-2388).
export const COMMENT_PAGE = 100;
export const EARLIER_PAGE = 400;
// Asked for on top of what is shown when the page is drawn again, for what
// has arrived meanwhile.
export const COMMENT_SLACK = 50;

// Issue rows painted with the list itself; the rest follow in chunks, so
// the first screen of a 1,000-row list appears without parsing every row
// first. Enough to fill a tall screen at --row-height.
export const FIRST_PAINT_ROWS = 60;
export const CHUNK_ROWS = 150;
