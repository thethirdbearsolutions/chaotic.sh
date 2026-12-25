import { beforeEach, expect, it, vi } from 'vitest';
import { api, file } from './server.ts';

const answer = vi.fn();
beforeEach(() => { answer.mockReset(); vi.stubGlobal('fetch', answer); vi.stubGlobal('localStorage', { getItem: () => 'made-up' }); });
const json = (status: number, body: unknown, headers = {}) => new Response(JSON.stringify(body), { status, headers });

it('sends a change with its key, so that it outlives the page', async () => {
    answer.mockResolvedValue(json(200, { id: 'a' }));
    expect(await api('PATCH', '/issues/a', { title: 'x' }, { key: 'k1' })).toEqual({ id: 'a' });
    const [path, init] = answer.mock.calls[0];
    expect(path).toBe('/api/issues/a');
    expect(init).toMatchObject({ method: 'PATCH', keepalive: true, headers: { 'Idempotency-Key': 'k1', Authorization: 'Bearer made-up' } });
});
it('doesn’t ask a browser to outlive the page with more than it will carry', async () => {
    answer.mockResolvedValue(json(200, {}));
    await api('PATCH', '/documents/a', { content: 'x'.repeat(9000) });
    expect(answer.mock.calls[0][1].keepalive).toBe(false);
});
it('says the server wasn’t reached, however that comes about', async () => {
    answer.mockRejectedValueOnce(new TypeError('Failed to fetch'));
    await expect(api('GET', '/x')).rejects.toMatchObject({ status: 0 });
    answer.mockResolvedValueOnce(new Response('{"id": "a', { status: 200 }));
    await expect(api('GET', '/x')).rejects.toMatchObject({ status: 0 });
});
it('passes on what the server said', async () => {
    answer.mockResolvedValueOnce(json(409, { detail: { message: 'Close the sprint first.', error_code: 'sprint_in_arrears' } }));
    await expect(api('PATCH', '/x', {})).rejects.toMatchObject({ status: 409, message: 'Close the sprint first.', code: 'sprint_in_arrears' });
    answer.mockResolvedValueOnce(json(422, { detail: [{ msg: 'Too long' }] }));
    await expect(api('PATCH', '/x', {})).rejects.toMatchObject({ message: 'Too long' });
    answer.mockResolvedValueOnce(json(503, { detail: 'Busy' }, { 'Retry-After': '2' }));
    await expect(api('PATCH', '/x', {})).rejects.toMatchObject({ status: 503, after: 2 });
    answer.mockResolvedValueOnce(new Response('<html>', { status: 502 }));
    await expect(api('PATCH', '/x', {})).rejects.toMatchObject({ status: 502, message: 'The server said 502.' });
});
it('asks for nothing, a file neither, once somebody else has signed in', async () => {
    answer.mockResolvedValue(json(200, {}));
    await file('a');
    expect(answer.mock.calls[0]).toMatchObject(['/api/attachments/a/content', { headers: { Authorization: 'Bearer made-up' } }]);
    vi.stubGlobal('localStorage', { getItem: () => 'another' });
    await expect(file('a')).rejects.toMatchObject({ status: 401, code: 'someone_else' });
    await expect(api('GET', '/x')).rejects.toMatchObject({ status: 401 });
    expect(answer).toHaveBeenCalledTimes(1);
});
