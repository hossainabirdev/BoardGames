import crypto from 'node:crypto';
import type { AddressInfo } from 'node:net';
import { describe, expect, it } from 'vitest';
import WebSocket from 'ws';
import { createBoardVerseServer } from '../../server';
import {
  confirmPasswordReset,
  loginCloudAccount,
  loginOrRegisterVerifiedGoogleUser,
  registerCloudAccount,
  requestPasswordReset,
} from '../../server/authService';
import { persistenceStore } from '../../server/persistenceStore';
import { roomManager } from '../../server/roomManager';
import { localRepository } from '../../src/offline/repositories/localRepository';
import type { WsServerMessage } from '../../src/shared/types/multiplayer';

describe('Phase 9: Leaderboard, Forgot Password, Google Account Bridge & Ephemeral Chat', () => {
  it('aggregates honest real-player leaderboard across online matches and AI bot wins', async () => {
    const uniq = `${Date.now()}_${Math.floor(Math.random() * 10000)}`;
    const playerA = await registerCloudAccount({
      email: `lb_alpha_${uniq}@boardverse.app`,
      password: 'Password123!',
      displayName: 'Alpha Strategist',
      username: `lb_alpha_${uniq}`,
      countryCode: 'BD',
    });
    const playerB = await registerCloudAccount({
      email: `lb_beta_${uniq}@boardverse.app`,
      password: 'Password123!',
      displayName: 'Beta Challenger',
      username: `lb_beta_${uniq}`,
      countryCode: 'IN',
    });

    await persistenceStore.recordCompletedOnlineMatch({
      matchId: `m_lb_chess_${uniq}`,
      gameId: 'chess',
      matchFormat: '1v1',
      mode: 'online_quick',
      isBotMatch: false,
      winnerUserId: playerA.user.userId,
      playerUserIds: [playerA.user.userId, playerB.user.userId],
      endedAt: Date.now(),
      durationSeconds: 120,
    });

    await persistenceStore.creditAiBotWin(
      playerB.user.userId,
      false,
      `ai_lb_ludo_${uniq}`,
      'ludo',
    );

    const chessBoard = await persistenceStore.getLeaderboard('chess', {
      userId: playerA.user.userId,
      displayName: playerA.user.displayName,
      username: playerA.user.username,
      avatarKey: playerA.user.avatarKey,
      countryCode: playerA.user.countryCode,
      isGuest: false,
    });

    const entryA = chessBoard.entries.find((e) => e.userId === playerA.user.userId);
    const entryB = chessBoard.entries.find((e) => e.userId === playerB.user.userId);
    expect(entryA?.wins).toBeGreaterThanOrEqual(1);
    expect(entryA?.points).toBeGreaterThanOrEqual(25);
    expect(entryB?.losses).toBeGreaterThanOrEqual(1);
    expect(chessBoard.myRank?.userId).toBe(playerA.user.userId);

    const allBoard = await persistenceStore.getLeaderboard('all', {
      userId: playerB.user.userId,
      displayName: playerB.user.displayName,
      username: playerB.user.username,
      avatarKey: playerB.user.avatarKey,
      countryCode: playerB.user.countryCode,
      isGuest: false,
    });
    const entryBAll = allBoard.entries.find((e) => e.userId === playerB.user.userId);
    expect(entryBAll?.points).toBeGreaterThanOrEqual(13); // 3 online loss + 10 AI win
  });

  it('supports forgot password verification code and password reset', async () => {
    const uniq = `${Date.now()}_${Math.floor(Math.random() * 10000)}`;
    const email = `reset_${uniq}@boardverse.app`;
    await registerCloudAccount({
      email,
      password: 'OldPassword123!',
      displayName: 'Reset User',
      username: `reset_usr_${uniq}`,
    });

    const req = await requestPasswordReset({ email });
    expect(req.deliveryMode).toBe('local_preview');
    expect(req.previewCode).toMatch(/^\d{6}$/);

    const confirmed = await confirmPasswordReset({
      email,
      resetCode: req.previewCode!,
      newPassword: 'NewPassword456!',
    });
    expect(confirmed.token).toBeTruthy();

    await expect(
      loginCloudAccount({ email, password: 'OldPassword123!' }),
    ).rejects.toThrowError(/Invalid email or password/i);

    const relogin = await loginCloudAccount({ email, password: 'NewPassword456!' });
    expect(relogin.user.email).toBe(email);
  });

  it('provisions and signs in verified Google users seamlessly', async () => {
    const uniq = `${Date.now()}_${Math.floor(Math.random() * 10000)}`;
    const gEmail = `google_${uniq}@gmail.com`;

    const first = await loginOrRegisterVerifiedGoogleUser({
      email: gEmail,
      displayName: 'Google Grandmaster',
      avatarKey: 'golden_queen',
      countryCode: 'BD',
    });
    expect(first.isNewAccount).toBe(true);
    expect(first.wallet.trialClaimed).toBe(true);

    const second = await loginOrRegisterVerifiedGoogleUser({
      email: gEmail,
      displayName: 'Google Grandmaster',
    });
    expect(second.isNewAccount).toBe(false);
    expect(second.user.userId).toBe(first.user.userId);
  });

  it('relays ephemeral room:chat messages to room participants in memory without persistence and blocks guests from online rooms', async () => {
    const server = await createBoardVerseServer();
    await new Promise<void>((resolve) => server.httpServer.listen(0, '127.0.0.1', resolve));
    const port = (server.httpServer.address() as AddressInfo).port;
    const baseUrl = `http://127.0.0.1:${port}`;
    const wsUrl = `ws://127.0.0.1:${port}/ws`;
    const uniq = `${Date.now()}_${Math.floor(Math.random() * 10000)}`;

    const guestSession = await fetch(`${baseUrl}/api/auth/guest`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json', 'X-Requested-With': 'BoardVerse' },
      body: JSON.stringify({
        playerId: `bv_blocked_guest_${crypto.randomUUID()}`,
        displayName: 'Offline Guest',
      }),
    }).then((r) => r.json());

    const blockedRoomResp = await fetch(`${baseUrl}/api/rooms`, {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
        'X-Requested-With': 'BoardVerse',
        Authorization: `Bearer ${guestSession.data.token}`,
      },
      body: JSON.stringify({ gameId: 'connect4', matchFormat: '1v1' }),
    });
    expect(blockedRoomResp.status).toBe(403);
    const blockedBody = await blockedRoomResp.json();
    expect(blockedBody.error?.code).toBe('CLOUD_ACCOUNT_REQUIRED');

    const cloudA = await fetch(`${baseUrl}/api/auth/register`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json', 'X-Requested-With': 'BoardVerse' },
      body: JSON.stringify({
        email: `chat_host_${uniq}@boardverse.app`,
        password: 'Password123!',
        displayName: 'Host Chat',
        username: `chat_host_${uniq}`,
      }),
    }).then((r) => r.json());

    const cloudB = await fetch(`${baseUrl}/api/auth/register`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json', 'X-Requested-With': 'BoardVerse' },
      body: JSON.stringify({
        email: `chat_peer_${uniq}@boardverse.app`,
        password: 'Password123!',
        displayName: 'Peer Chat',
        username: `chat_peer_${uniq}`,
      }),
    }).then((r) => r.json());

    const roomRes = await fetch(`${baseUrl}/api/rooms`, {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
        'X-Requested-With': 'BoardVerse',
        Authorization: `Bearer ${cloudA.data.token}`,
      },
      body: JSON.stringify({ gameId: 'connect4', matchFormat: '1v1' }),
    }).then((r) => r.json());
    const roomId = roomRes.data.roomId as string;
    const roomCode = roomRes.data.roomCode as string;

    await fetch(`${baseUrl}/api/rooms/join`, {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
        'X-Requested-With': 'BoardVerse',
        Authorization: `Bearer ${cloudB.data.token}`,
      },
      body: JSON.stringify({ roomCode }),
    });

    const wsA = new WebSocket(wsUrl);
    const wsB = new WebSocket(wsUrl);

    const receivedChat = await new Promise<string>((resolve, reject) => {
      const timeout = setTimeout(() => reject(new Error('Timed out waiting for room:chat')), 4000);

      wsB.on('open', () => {
        wsB.send(JSON.stringify({ type: 'auth', token: cloudB.data.token }));
      });
      wsB.on('message', (buf) => {
        const msg = JSON.parse(buf.toString()) as WsServerMessage;
        if (msg.type === 'auth:ok') {
          wsB.send(JSON.stringify({ type: 'room:subscribe', roomId }));
        } else if (msg.type === 'room:state') {
          wsA.send(JSON.stringify({ type: 'room:chat', roomId, text: 'Good luck!' }));
        } else if (msg.type === 'room:chat') {
          clearTimeout(timeout);
          resolve(`${msg.message.senderName}: ${msg.message.text}`);
        }
      });

      wsA.on('open', () => {
        wsA.send(JSON.stringify({ type: 'auth', token: cloudA.data.token }));
      });
      wsA.on('message', (buf) => {
        const msg = JSON.parse(buf.toString()) as WsServerMessage;
        if (msg.type === 'auth:ok') {
          wsA.send(JSON.stringify({ type: 'room:subscribe', roomId }));
        }
      });
    });

    expect(receivedChat).toBe('Host Chat: Good luck!');

    wsA.close();
    wsB.close();
    roomManager.leaveRoom(roomId, cloudA.data.user.userId);
    await new Promise<void>((resolve) => server.httpServer.close(() => resolve()));
  });

  it('persists authenticated sessions via HttpOnly bv_session cookie across /api/auth/me and clears on logout', async () => {
    const server = await createBoardVerseServer();
    await new Promise<void>((resolve) => server.httpServer.listen(0, '127.0.0.1', resolve));
    const port = (server.httpServer.address() as AddressInfo).port;
    const baseUrl = `http://127.0.0.1:${port}`;

    const uniq = `${Date.now()}_${Math.floor(Math.random() * 10000)}`;
    const regResp = await fetch(`${baseUrl}/api/auth/register`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json', 'X-Requested-With': 'BoardVerse' },
      body: JSON.stringify({
        email: `cookie_${uniq}@boardverse.app`,
        password: 'Password123!',
        displayName: 'Cookie Tester',
        username: `cookie_${uniq}`,
      }),
    });
    expect(regResp.status).toBe(201);
    const setCookie = regResp.headers.get('set-cookie') ?? '';
    expect(setCookie).toContain('bv_session=');
    expect(setCookie).toContain('HttpOnly');
    const cookiePair = setCookie.split(';')[0];

    const meResp = await fetch(`${baseUrl}/api/auth/me`, {
      headers: { Cookie: cookiePair },
    }).then((r) => r.json());
    expect(meResp.ok).toBe(true);
    expect(meResp.data.user.email).toBe(`cookie_${uniq}@boardverse.app`);
    expect(meResp.data.token).toBeTruthy();

    const logoutResp = await fetch(`${baseUrl}/api/auth/logout`, {
      method: 'POST',
      headers: { Cookie: cookiePair, 'X-Requested-With': 'BoardVerse' },
    });
    const clearedCookie = logoutResp.headers.get('set-cookie') ?? '';
    expect(clearedCookie).toContain('Max-Age=0');

    await new Promise<void>((resolve) => server.httpServer.close(() => resolve()));
  });

  it('stores accurate coinsSpent and coinsEarned on local match history records', async () => {
    await localRepository.resetAllLocalData();
    const res = await localRepository.recordCompletedMatch({
      gameId: 'chess',
      mode: 'online_quick',
      matchFormat: 'standard',
      opponentName: 'Grandmaster Bot',
      opponentIsBot: true,
      outcome: 'win',
      durationSeconds: 95,
      coinsSpent: 20,
      coinsEarned: 45,
    });
    expect(res.matchRecord.coinsSpent).toBe(20);
    expect(res.matchRecord.coinsEarned).toBe(45);
  });

  it('shows strictly 1 canonical row per player in All Games with full 4-game breakdown and unique @usernames', async () => {
    const uniq = `${Date.now().toString().slice(-6)}_${Math.floor(Math.random() * 1000)}`;
    const sharedHandle = `champ_${uniq}`;

    const acc1 = await registerCloudAccount({
      email: `champ1_${uniq}@boardverse.app`,
      password: 'Password123!',
      displayName: 'Champ One',
      username: sharedHandle,
    });
    const acc2 = await registerCloudAccount({
      email: `champ2_${uniq}@boardverse.app`,
      password: 'Password123!',
      displayName: 'Champ Two',
      username: sharedHandle,
    });

    expect(acc1.user.username).toBe(sharedHandle);
    expect(acc2.user.username).not.toBe(acc1.user.username);

    await persistenceStore.creditAiBotWin(acc1.user.userId, false, `ai_l_${uniq}`, 'ludo');
    await persistenceStore.creditAiBotWin(acc1.user.userId, false, `ai_c_${uniq}`, 'carrom');
    await persistenceStore.recordCompletedOnlineMatch({
      matchId: `m_c4_${uniq}`,
      gameId: 'connect4',
      matchFormat: 'standard',
      mode: 'online_quick',
      isBotMatch: false,
      winnerUserId: acc1.user.userId,
      playerUserIds: [acc1.user.userId, acc2.user.userId],
      endedAt: Date.now(),
      durationSeconds: 70,
    });

    const board = await persistenceStore.getLeaderboard('all', {
      userId: acc1.user.userId,
      displayName: acc1.user.displayName,
      username: acc1.user.username,
      avatarKey: acc1.user.avatarKey,
      countryCode: acc1.user.countryCode,
      isGuest: false,
    });

    const matchesOfAcc1 = board.entries.filter((e) => e.userId === acc1.user.userId);
    expect(matchesOfAcc1).toHaveLength(1);
    const row = matchesOfAcc1[0];
    expect(row.points).toBe(45); // 10 ludo + 10 carrom + 25 connect4 online win
    expect(row.byGame?.ludo.points).toBe(10);
    expect(row.byGame?.carrom.points).toBe(10);
    expect(row.byGame?.connect4.points).toBe(25);
    expect(row.byGame?.chess.matchesPlayed).toBe(0);
  });
});
