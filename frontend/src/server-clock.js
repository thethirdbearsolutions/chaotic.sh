/**
 * The server's clock, as the browser best knows it.
 *
 * Every API response carries an HTTP `Date` header (whole seconds). The
 * difference between it and the browser's clock, at the moment the
 * response arrived, is how far this machine's clock is off; times the
 * server sets (a lease's expiry) are compared against `serverNow()` so a
 * fast or slow clock does not misread them (CHT-2256 review 4).
 */

let offsetMs = 0;

/** Record a response's Date header. Ignores a missing or unparseable one. */
export function noteServerDate(header, receivedAt = Date.now()) {
    const at = header ? Date.parse(header) : NaN;
    if (Number.isNaN(at)) return;
    // The header is truncated to the second: within a second the
    // browser's own clock is the better guess.
    const off = at - receivedAt;
    offsetMs = Math.abs(off) < 1000 ? 0 : off;
}

/** The server's "now", in ms since the epoch. */
export function serverNow() {
    return Date.now() + offsetMs;
}

export function _resetServerClock() {
    offsetMs = 0;
}
