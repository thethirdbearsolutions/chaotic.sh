import { it, expect } from 'vitest';
import { followLatest } from './latest-load.js';

it('a load that was overtaken settles with the newest one (CHT-2209)', async () => {
    const finish = [];
    const load = followLatest(() => new Promise(r => finish.push(r)));
    const order = [];
    const first = load().then(() => order.push('first'));
    const second = load().then(() => order.push('second'));
    finish[0]();
    await new Promise(r => setTimeout(r, 0));
    expect(order).toEqual([]);
    finish[1]();
    await Promise.all([first, second]);
    expect(order).toContain('first');
});
