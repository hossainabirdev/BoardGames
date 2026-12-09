import type { AddressInfo } from 'node:net';
import { describe, expect, it } from 'vitest';
import WebSocket from 'ws';
import { createBoardVerseServer } from '../../server';
import { toastService } from '../../src/services/notifications/toastService';
import type { WsServerMessage } from '../../src/shared/types/multiplayer';

describe('Phase 12: Security Hardening, Error Handling & Toast Bus', () => {
  it('returns sanitized JSON errors for malformed bodies and unknown API routes without leaking internals', async () => {
    const server = await createBoardVerseServer();
    await new Promise<void>((resolve) => server.httpServer.listen(0, '127.0.0.1', resolve));
    const port = (server.httpServer.address() as AddressInfo).port;
    const baseUrl = `http://127.0.0.1:${port}`;

    // 1. Malformed JSON payload -> 400 INVALID_JSON with no stack trace
    const badJsonResp = await fetch(`${baseUrl}/api/auth/login`, {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
        'X-Requested-With': 'BoardVerse',
      },
      body: '{"email": "test@boardverse.app", broken',
    });
    expect(badJsonResp.status).toBe(400);
    const badJsonText = await badJsonResp.text();
    expect(badJsonText).not.toMatch(/SyntaxError|node_modules|server\.ts/i);
    const badJson = JSON.parse(badJsonText);
    expect(badJson).toEqual({
      ok: false,
      error: {
        code: 'INVALID_JSON',
        message: 'Malformed JSON request body.',
      },
    });

    // 2. Unknown /api/* route -> clean JSON 404 NOT_FOUND
    const notFoundResp = await fetch(`${baseUrl}/api/nonexistent-endpoint-check`);
    expect(notFoundResp.status).toBe(404);
    expect(notFoundResp.headers.get('content-type')).toContain('application/json');
    const notFoundJson = await notFoundResp.json();
    expect(notFoundJson).toEqual({
      ok: false,
      error: {
        code: 'NOT_FOUND',
        message: 'API endpoint not found.',
      },
    });

    await new Promise<void>((resolve) => server.httpServer.close(() => resolve()));
  });

  it('sets no-store cache headers on private account/wallet endpoints and enforces route rate limits', async () => {
    const server = await createBoardVerseServer();
    await new Promise<void>((resolve) => server.httpServer.listen(0, '127.0.0.1', resolve));
    const port = (server.httpServer.address() as AddressInfo).port;
    const baseUrl = `http://127.0.0.1:${port}`;
    const uniq = `${Date.now()}_${Math.floor(Math.random() * 10000)}`;
    const deviceId = `dev_p12_${uniq}`;

    const regResp = await fetch(`${baseUrl}/api/auth/register`, {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
        'X-Requested-With': 'BoardVerse',
        'X-Device-Id': deviceId,
      },
      body: JSON.stringify({
        email: `sec_${uniq}@boardverse.app`,
        password: 'Password123!',
        displayName: 'Security Tester',
        username: `sec_${uniq}`,
      }),
    }).then((r) => r.json());
    expect(regResp.ok).toBe(true);
    const token = regResp.data.token as string;

    const meResp = await fetch(`${baseUrl}/api/auth/me`, {
      headers: { Authorization: `Bearer ${token}` },
    });
    expect(meResp.status).toBe(200);
    expect(meResp.headers.get('cache-control')).toContain('no-store');
    expect(meResp.headers.get('pragma')).toBe('no-cache');

    const walletResp = await fetch(`${baseUrl}/api/wallet`, {
      headers: { Authorization: `Bearer ${token}` },
    });
    expect(walletResp.status).toBe(200);
    expect(walletResp.headers.get('cache-control')).toContain('no-store');

    // Burst room creations past per-window limit (15 allowed, 16th returns 429 RATE_LIMITED)
    let gotRateLimited = false;
    for (let i = 0; i < 18; i += 1) {
      const r = await fetch(`${baseUrl}/api/rooms`, {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
          'X-Requested-With': 'BoardVerse',
          'X-Device-Id': deviceId,
          Authorization: `Bearer ${token}`,
        },
        body: JSON.stringify({ gameId: 'connect4', matchFormat: '1v1' }),
      });
      if (r.status === 429) {
        gotRateLimited = true;
        const body = await r.json();
        expect(body.error?.code).toBe('RATE_LIMITED');
        break;
      }
    }
    expect(gotRateLimited).toBe(true);

    await new Promise<void>((resolve) => server.httpServer.close(() => resolve()));
  });

  it('ignores malformed WebSocket payloads safely while keeping live connection responsive', async () => {
    const server = await createBoardVerseServer();
    await new Promise<void>((resolve) => server.httpServer.listen(0, '127.0.0.1', resolve));
    const port = (server.httpServer.address() as AddressInfo).port;
    const wsUrl = `ws://127.0.0.1:${port}/ws`;

    const ws = new WebSocket(wsUrl);
    const pongReceived = await new Promise<boolean>((resolve, reject) => {
      const timer = setTimeout(() => reject(new Error('WS pong timed out')), 4000);
      ws.on('open', () => {
        ws.send('not-valid-json');
        ws.send('null');
        ws.send('[]');
        ws.send(JSON.stringify({ type: 12345 }));
        ws.send(JSON.stringify({ type: 'ping' }));
      });
      ws.on('message', (buf) => {
        const msg = JSON.parse(buf.toString()) as WsServerMessage;
        if (msg.type === 'pong') {
          clearTimeout(timer);
          resolve(true);
        }
      });
    });

    expect(pongReceived).toBe(true);
    ws.close();
    await new Promise<void>((resolve) => server.httpServer.close(() => resolve()));
  });

  it('caps toastService stack at 3 notifications and prevents rapid duplicates', () => {
    const first = toastService.info('First alert', 0);
    toastService.info('First alert', 0); // Rapid duplicate ignored
    expect(toastService.getToasts().filter((t) => t.message === 'First alert')).toHaveLength(1);

    const second = toastService.success('Second alert', 0);
    const third = toastService.warning('Third alert', 0);
    const fourth = toastService.error('Fourth alert', 0);

    const current = toastService.getToasts();
    expect(current).toHaveLength(3);
    expect(current.map((t) => t.id)).toEqual([second, third, fourth]);

    toastService.dismiss(first);
    toastService.dismiss(second);
    toastService.dismiss(third);
    toastService.dismiss(fourth);
    expect(toastService.getToasts()).toHaveLength(0);
  });
});
