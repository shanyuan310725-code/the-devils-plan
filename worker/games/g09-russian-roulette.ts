import type { PlayerProfile } from '../../shared/types.ts';
import {
  advancePouchOnAlarm,
  createDrawPouch,
  orderedSeatIdsFromPouch,
  projectPrivatePouchBall,
  projectPublicPouch,
  recordPouchDraw,
  type DrawPouchState,
} from './draw-pouch.ts';
import type { GameRankEntry, ServerGameCartridge } from './types.ts';

export interface RouletteLogEntry {
  id: number;
  seatNum: number;
  actorId: string;
  actorName: string;
  kind: 'PUBLIC_SCAN' | 'PRIVATE_SCAN' | 'ROTATE_1' | 'ROTATE_2' | 'TAMPER' | 'PASS' | 'TIMEOUT' | 'FIRING';
  isPrivate: boolean;
  chambers?: Array<{ label: string; live: boolean }>;
  invest?: number;
  tamperTriggered?: boolean;
  tamperPair?: [string, string];
  summaryText?: string;
}

export interface PendingTamperState {
  playerId: string;
  seatNum: number;
  invest: number;
}

export interface RussianRouletteState {
  subPhase: 'DRAW_ORDER' | 'ACTION' | 'FIRING';
  drawPouch: DrawPouchState | null;
  phaseEndsAt: number;
  seatIds: string[]; // seat 0..N-1
  chambers: boolean[]; // true = live bullet, false = empty
  barrelOffset: number; // seat i faces chamber (i + barrelOffset) % N
  secretPoints: Record<string, number>; // 16 pts private per player!
  tamperPool: number; // hidden pooled tamper points (triggers at >= 6)
  pendingTamper: PendingTamperState | null; // set only when pot hits >= 6; hidden from public view
  currentSeatIndex: number;
  turnsElapsed: number;
  publicLog: string[];
  privateNotes: Record<string, string[]>;
  turnLog: RouletteLogEntry[];
  firingOutcomes: Record<string, boolean>; // true = hit by bullet!
}

function chamberLabel(idx: number): string {
  return String.fromCharCode(65 + idx);
}

function firingThresholdForSeats(n: number): number {
  if (n <= 4) return Math.min(n, 2);
  if (n <= 6) return 3;
  return Math.ceil(n / 2);
}

function bulletCountForSeats(n: number): number {
  if (n <= 4) return 1;
  if (n <= 6) return 2;
  return Math.max(2, Math.floor(n / 2));
}

function triggerFiring(
  state: RussianRouletteState,
  players: PlayerProfile[],
  now: number,
  reasonPrefix = '用完點數的玩家已達規定人數'
): void {
  const n = state.seatIds.length;
  state.subPhase = 'FIRING';
  state.pendingTamper = null;
  state.phaseEndsAt = now + 6500;
  state.firingOutcomes = {};
  const hitNames: string[] = [];
  state.seatIds.forEach((pid, seatIdx) => {
    const chIdx = (seatIdx + state.barrelOffset) % n;
    const isLive = state.chambers[chIdx];
    state.firingOutcomes[pid] = isLive;
    if (isLive) {
      const pl = players.find((p) => p.id === pid);
      hitNames.push(`${pl?.name ?? '玩家'}(彈巢 ${chamberLabel(chIdx)})`);
    }
  });
  const firingMsg = `${reasonPrefix}，左輪手槍依序擊發。中彈者：${hitNames.join('、') || '無人中彈'}`;
  state.publicLog.push(firingMsg);
  state.turnLog.push({
    id: state.turnLog.length + 1,
    seatNum: 0,
    actorId: 'system',
    actorName: '系統',
    kind: 'FIRING',
    isPrivate: false,
    summaryText: firingMsg,
  });
}

function advanceTurnOrFire(
  state: RussianRouletteState,
  players: PlayerProfile[],
  now: number
): void {
  const n = state.seatIds.length;
  state.turnsElapsed += 1;

  const exhaustedCount = state.seatIds.filter(
    (pid) => (state.secretPoints[pid] ?? 0) <= 0
  ).length;

  // Trigger firing strictly when exhausted player count reaches threshold (no artificial maxTurns cap!)
  if (exhaustedCount >= firingThresholdForSeats(n)) {
    triggerFiring(state, players, now);
    return;
  }

  // Advance clockwise to next player with > 0 secret points (0-point players auto-skip)
  for (let step = 1; step <= n; step++) {
    const nextIdx = (state.currentSeatIndex + step) % n;
    const nextPid = state.seatIds[nextIdx];
    if ((state.secretPoints[nextPid] ?? 0) > 0) {
      state.currentSeatIndex = nextIdx;
      state.phaseEndsAt = now + 60000;
      return;
    }
  }

  triggerFiring(state, players, now, '全體點數已耗盡');
}

function buildRankings(state: RussianRouletteState, players: PlayerProfile[]): GameRankEntry[] {
  return [...players]
    .sort((a, b) => {
      const aHit = state.firingOutcomes[a.id] ? 1 : 0;
      const bHit = state.firingOutcomes[b.id] ? 1 : 0;
      if (aHit !== bHit) return aHit - bHit; // Survivors (!hit) strictly above hit players!
      return (state.secretPoints[b.id] ?? 0) - (state.secretPoints[a.id] ?? 0);
    })
    .map((p, idx) => {
      const hit = state.firingOutcomes[p.id];
      const pts = state.secretPoints[p.id] ?? 0;
      return {
        playerId: p.id,
        rank: idx + 1,
        rawScore: hit ? pts * 5 : 150 + pts * 8,
        note: hit ? `中彈落敗（剩 ${pts} 點）` : `生還（剩 ${pts} 點）`,
      };
    });
}

function maskLogEntryForViewer(entry: RouletteLogEntry, viewerId: string | null): RouletteLogEntry {
  if (!entry.isPrivate || (viewerId && entry.actorId === viewerId)) {
    return entry;
  }
  return {
    id: entry.id,
    seatNum: entry.seatNum,
    actorId: entry.actorId,
    actorName: entry.actorName,
    kind: entry.kind === 'PRIVATE_SCAN' || entry.kind === 'TAMPER' || entry.kind === 'PASS' ? 'PASS' : entry.kind,
    isPrivate: true,
    summaryText: '不公開行動',
  };
}

function parseChamberIndex(raw: unknown, n: number): number | null {
  const num = Number(raw);
  if (!Number.isInteger(num) || num < 0 || num >= n) return null;
  return num;
}

export const russianRouletteCartridge: ServerGameCartridge<RussianRouletteState> = {
  id: 'russian_roulette',

  init({ players, now }) {
    const n = players.length;
    const seatIds = players.map((p) => p.id);
    const bulletCount = bulletCountForSeats(n);
    const chambers = Array.from({ length: n }, (_, idx) => idx < bulletCount);
    for (let i = chambers.length - 1; i > 0; i--) {
      const j = Math.floor(Math.random() * (i + 1));
      [chambers[i], chambers[j]] = [chambers[j], chambers[i]];
    }

    const secretPoints: Record<string, number> = {};
    const privateNotes: Record<string, string[]> = {};
    for (const p of players) {
      secretPoints[p.id] = 16;
      privateNotes[p.id] = [
        `彈巢共 ${n} 格，裝填了 ${bulletCount} 發實彈。你擁有 16 點秘密點數（達 ${firingThresholdForSeats(n)} 人歸零即擊發）。`,
      ];
    }

    const drawPouch = createDrawPouch(seatIds, now);
    return {
      state: {
        subPhase: 'DRAW_ORDER',
        drawPouch,
        phaseEndsAt: drawPouch.endsAt,
        seatIds,
        chambers,
        barrelOffset: 0,
        secretPoints,
        tamperPool: 0,
        pendingTamper: null,
        currentSeatIndex: 0,
        turnsElapsed: 0,
        publicLog: [`左輪手槍已裝入 ${bulletCount} 發實彈，請先點擊抽籤布袋抽出號碼球決定座位。`],
        privateNotes,
        turnLog: [],
        firingOutcomes: {},
      },
      finished: false,
      nextAlarmAt: drawPouch.endsAt,
      announcement: `俄羅斯輪盤開始。請先點擊抽籤布袋抽出號碼球決定座位順序。`,
    };
  },

  onAction(state, playerId, action, players, now) {
    if (state.subPhase === 'DRAW_ORDER' && String(action.type ?? '') === 'DRAW_BALL' && state.drawPouch) {
      const enteredReveal = recordPouchDraw(state.drawPouch, playerId, state.seatIds, now);
      state.phaseEndsAt = state.drawPouch.endsAt;
      if (enteredReveal) {
        state.publicLog.push('全員抽球完畢，即將揭曉座位順序。');
        return {
          state,
          finished: false,
          nextAlarmAt: state.phaseEndsAt,
          announcement: '全員抽球完畢，號碼球揭曉！',
        };
      }
      return { state, finished: false, nextAlarmAt: state.phaseEndsAt };
    }

    if (state.subPhase !== 'ACTION') {
      return { state, finished: false, nextAlarmAt: state.phaseEndsAt };
    }

    const n = state.seatIds.length;
    const actorName = players.find((p) => p.id === playerId)?.name ?? '玩家';
    const kind = String(action.kind ?? '');
    const nextId = state.turnLog.length + 1;

    // Step 2 of TAMPER: only the triggering player may choose the two adjacent chambers to swap
    if (state.pendingTamper) {
      if (state.pendingTamper.playerId !== playerId || kind !== 'TAMPER_SWAP') {
        return { state, finished: false, nextAlarmAt: state.phaseEndsAt };
      }
      const c1 = parseChamberIndex(action.chamber, n);
      if (c1 === null) {
        return { state, finished: false, nextAlarmAt: state.phaseEndsAt };
      }
      const c2 = (c1 + 1) % n;
      [state.chambers[c1], state.chambers[c2]] = [state.chambers[c2], state.chambers[c1]];
      const label1 = chamberLabel(c1);
      const label2 = chamberLabel(c2);
      const { seatNum, invest } = state.pendingTamper;
      state.pendingTamper = null;
      // Blind swap rule: even the triggering player does NOT learn whether the chambers differed
      state.privateNotes[playerId]?.push(
        `動手腳已發動：已選擇秘密交換彈巢 ${label1} ↔ ${label2}（結果不公開）。`
      );
      state.publicLog.push(`${actorName} 執行了不公開行動。`);
      state.turnLog.push({
        id: nextId,
        seatNum,
        actorId: playerId,
        actorName,
        kind: 'TAMPER',
        isPrivate: true,
        invest,
        tamperTriggered: true,
        tamperPair: [label1, label2],
      });
      advanceTurnOrFire(state, players, now);
      return { state, finished: false, nextAlarmAt: state.phaseEndsAt };
    }

    const activePid = state.seatIds[state.currentSeatIndex];
    if (playerId !== activePid) {
      return { state, finished: false, nextAlarmAt: state.phaseEndsAt };
    }

    const seatNum = state.currentSeatIndex + 1;
    const availPts = state.secretPoints[playerId] ?? 0;

    if (kind === 'PUBLIC_SCAN' && availPts >= 1) {
      const c1 = parseChamberIndex(action.chamber, n);
      if (c1 === null) return { state, finished: false, nextAlarmAt: state.phaseEndsAt };
      const c2 = (c1 + 1) % n;
      state.secretPoints[playerId] -= 1;
      const live1 = state.chambers[c1];
      const live2 = state.chambers[c2];
      const r1 = live1 ? '實彈' : '空包彈';
      const r2 = live2 ? '實彈' : '空包彈';
      state.publicLog.push(
        `${actorName} 公開調查彈巢 ${chamberLabel(c1)}（${r1}）、${chamberLabel(c2)}（${r2}）。`
      );
      state.turnLog.push({
        id: nextId,
        seatNum,
        actorId: playerId,
        actorName,
        kind: 'PUBLIC_SCAN',
        isPrivate: false,
        chambers: [
          { label: chamberLabel(c1), live: live1 },
          { label: chamberLabel(c2), live: live2 },
        ],
      });
    } else if (kind === 'PRIVATE_SCAN' && availPts >= 2) {
      const c1 = parseChamberIndex(action.chamber, n);
      if (c1 === null) return { state, finished: false, nextAlarmAt: state.phaseEndsAt };
      const c2 = (c1 + 1) % n;
      state.secretPoints[playerId] -= 2;
      const live1 = state.chambers[c1];
      const live2 = state.chambers[c2];
      const r1 = live1 ? '實彈' : '空包彈';
      const r2 = live2 ? '實彈' : '空包彈';
      state.privateNotes[playerId]?.push(
        `不公開調查結果：彈巢 ${chamberLabel(c1)}（${r1}）、${chamberLabel(c2)}（${r2}）。`
      );
      state.publicLog.push(`${actorName} 執行了不公開行動。`);
      state.turnLog.push({
        id: nextId,
        seatNum,
        actorId: playerId,
        actorName,
        kind: 'PRIVATE_SCAN',
        isPrivate: true,
        chambers: [
          { label: chamberLabel(c1), live: live1 },
          { label: chamberLabel(c2), live: live2 },
        ],
      });
    } else if (kind === 'ROTATE_1' && availPts >= 3) {
      state.secretPoints[playerId] -= 3;
      state.barrelOffset = (state.barrelOffset + n - 1) % n; // clockwise cylinder shift
      state.publicLog.push(`${actorName} 將彈巢順時針轉動 1 格。`);
      state.turnLog.push({
        id: nextId,
        seatNum,
        actorId: playerId,
        actorName,
        kind: 'ROTATE_1',
        isPrivate: false,
        summaryText: '轉1格',
      });
    } else if (kind === 'ROTATE_2' && availPts >= 4) {
      state.secretPoints[playerId] -= 4;
      state.barrelOffset = (state.barrelOffset + n - 2) % n;
      state.publicLog.push(`${actorName} 將彈巢順時針轉動 2 格。`);
      state.turnLog.push({
        id: nextId,
        seatNum,
        actorId: playerId,
        actorName,
        kind: 'ROTATE_2',
        isPrivate: false,
        summaryText: '轉2格',
      });
    } else if (kind === 'TAMPER') {
      const invest = Number(action.invest);
      if (!Number.isInteger(invest) || invest < 1 || invest > 3 || invest > availPts) {
        return { state, finished: false, nextAlarmAt: state.phaseEndsAt };
      }
      state.secretPoints[playerId] -= invest;
      state.tamperPool += invest;
      if (state.tamperPool >= 6) {
        state.tamperPool = 0;
        // Enter private chamber-pair pick (hidden from other players & TV!)
        state.pendingTamper = { playerId, seatNum, invest };
        state.phaseEndsAt = now + 30_000;
        return { state, finished: false, nextAlarmAt: state.phaseEndsAt };
      }
      state.privateNotes[playerId]?.push(
        `已秘密投入 ${invest} 點至動手腳，尚未補滿 6 點。`
      );
      state.publicLog.push(`${actorName} 執行了不公開行動。`);
      state.turnLog.push({
        id: nextId,
        seatNum,
        actorId: playerId,
        actorName,
        kind: 'TAMPER',
        isPrivate: true,
        invest,
        tamperTriggered: false,
      });
    } else {
      // Invalid action or PASS while still holding credits: reject cleanly
      return { state, finished: false, nextAlarmAt: state.phaseEndsAt };
    }

    advanceTurnOrFire(state, players, now);
    return { state, finished: false, nextAlarmAt: state.phaseEndsAt };
  },

  runBots(state, bots, allPlayers, now) {
    if (state.subPhase === 'DRAW_ORDER' && state.drawPouch?.stage === 'PICKING') {
      const nextBot = bots.find(
        (b) => state.seatIds.includes(b.id) && !state.drawPouch!.drawnIds.includes(b.id)
      );
      if (nextBot) {
        return this.onAction(state, nextBot.id, { type: 'DRAW_BALL' }, allPlayers, now);
      }
      return { state, finished: false, nextAlarmAt: state.phaseEndsAt };
    }

    if (state.subPhase !== 'ACTION') {
      return { state, finished: false, nextAlarmAt: state.phaseEndsAt };
    }

    const n = state.seatIds.length;

    // If a bot triggered tamper >= 6, choose an adjacent pair to swap blindly
    if (state.pendingTamper) {
      const tamperBot = bots.find((b) => b.id === state.pendingTamper?.playerId);
      if (tamperBot) {
        const mySeat = state.seatIds.indexOf(tamperBot.id);
        const myChamber = mySeat >= 0 ? (mySeat + state.barrelOffset) % n : 0;
        const pick = Math.random() < 0.5 ? myChamber : Math.floor(Math.random() * n);
        return this.onAction(state, tamperBot.id, { kind: 'TAMPER_SWAP', chamber: pick }, allPlayers, now);
      }
      return { state, finished: false, nextAlarmAt: state.phaseEndsAt };
    }

    const activePid = state.seatIds[state.currentSeatIndex];
    const bot = bots.find((b) => b.id === activePid);
    if (!bot) {
      return { state, finished: false, nextAlarmAt: state.phaseEndsAt };
    }

    const mySeat = state.currentSeatIndex;
    const myChamber = (mySeat + state.barrelOffset) % n;
    const pts = state.secretPoints[bot.id] ?? 0;

    // Fair memory reconstruction strictly from public scans & this bot's own private scans (never peeks!)
    const known = new Map<number, boolean>();
    for (const entry of state.turnLog) {
      if (
        (entry.kind === 'PUBLIC_SCAN' ||
          (entry.kind === 'PRIVATE_SCAN' && entry.actorId === bot.id)) &&
        entry.chambers
      ) {
        for (const ch of entry.chambers) {
          const idx = ch.label.charCodeAt(0) - 65;
          if (idx >= 0 && idx < n) known.set(idx, ch.live);
        }
      } else if (entry.kind === 'TAMPER' && entry.tamperTriggered && entry.actorId === bot.id && entry.tamperPair) {
        for (const lbl of entry.tamperPair) {
          known.delete(lbl.charCodeAt(0) - 65);
        }
      }
    }

    const myKnownLive = known.get(myChamber);
    if (myKnownLive === true && pts >= 3) {
      const kind = pts >= 4 && known.get((myChamber + 1) % n) === true ? 'ROTATE_2' : 'ROTATE_1';
      this.onAction(state, bot.id, { kind }, allPlayers, now);
    } else if (myKnownLive === undefined && pts >= 2 && Math.random() < 0.55) {
      this.onAction(state, bot.id, { kind: 'PRIVATE_SCAN', chamber: myChamber }, allPlayers, now);
    } else if (pts >= 2 && Math.random() < 0.35) {
      const invest = Math.min(pts, 1 + Math.floor(Math.random() * 3));
      this.onAction(state, bot.id, { kind: 'TAMPER', invest }, allPlayers, now);
    } else if (pts >= 3 && Math.random() < 0.28) {
      this.onAction(state, bot.id, { kind: 'ROTATE_1' }, allPlayers, now);
    } else {
      const scanTarget = Math.random() < 0.6 ? myChamber : Math.floor(Math.random() * n);
      this.onAction(state, bot.id, { kind: 'PUBLIC_SCAN', chamber: scanTarget }, allPlayers, now);
    }
    return { state, finished: false, nextAlarmAt: state.phaseEndsAt };
  },

  onAlarm(state, players, now) {
    if (now < state.phaseEndsAt) {
      return { state, finished: false, nextAlarmAt: state.phaseEndsAt };
    }
    if (state.subPhase === 'DRAW_ORDER' && state.drawPouch) {
      const status = advancePouchOnAlarm(state.drawPouch, state.seatIds, now);
      state.phaseEndsAt = state.drawPouch.endsAt;
      if (status === 'ENTERED_REVEAL') {
        state.publicLog.push('抽球時間結束，系統已自動完成抽球並揭曉座位順序。');
        return {
          state,
          finished: false,
          nextAlarmAt: state.phaseEndsAt,
          announcement: '全員抽球完畢，號碼球揭曉！',
        };
      }
      if (status === 'FINISHED') {
        state.seatIds = orderedSeatIdsFromPouch(state.drawPouch, state.seatIds);
        state.currentSeatIndex = 0;
        state.drawPouch = null;
        state.subPhase = 'ACTION';
        state.phaseEndsAt = now + 60000;
        const firstName = players.find((p) => p.id === state.seatIds[0])?.name ?? '玩家';
        state.publicLog.push(`座位順序已決定，由 ${firstName}（1 號座位）先手開始順時針行動。`);
        return {
          state,
          finished: false,
          nextAlarmAt: state.phaseEndsAt,
          announcement: `座位順序已定，由 ${firstName}（1 號座位）先手行動。`,
        };
      }
      return { state, finished: false, nextAlarmAt: state.phaseEndsAt };
    }
    if (state.subPhase === 'ACTION') {
      if (state.pendingTamper) {
        const { playerId, seatNum, invest } = state.pendingTamper;
        const pl = players.find((p) => p.id === playerId);
        state.pendingTamper = null;
        state.privateNotes[playerId]?.push('動手腳選彈室逾時，本次未執行調換。');
        state.publicLog.push(`${pl?.name ?? '玩家'} 執行了不公開行動。`);
        state.turnLog.push({
          id: state.turnLog.length + 1,
          seatNum,
          actorId: playerId,
          actorName: pl?.name ?? '玩家',
          kind: 'TAMPER',
          isPrivate: true,
          invest,
          tamperTriggered: true,
        });
        advanceTurnOrFire(state, players, now);
        return { state, finished: false, nextAlarmAt: state.phaseEndsAt };
      }

      const activePid = state.seatIds[state.currentSeatIndex];
      const seatNum = state.currentSeatIndex + 1;
      state.secretPoints[activePid] = Math.max(0, (state.secretPoints[activePid] ?? 0) - 1);
      const pl = players.find((p) => p.id === activePid);
      state.publicLog.push(`${pl?.name ?? '玩家'} 行動逾時（扣除 1 點秘密點數）。`);
      state.turnLog.push({
        id: state.turnLog.length + 1,
        seatNum,
        actorId: activePid,
        actorName: pl?.name ?? '玩家',
        kind: 'TIMEOUT',
        isPrivate: false,
        summaryText: '逾時（-1點）',
      });
      advanceTurnOrFire(state, players, now);
      return { state, finished: false, nextAlarmAt: state.phaseEndsAt };
    }

    return {
      state,
      finished: true,
      nextAlarmAt: null,
      rankings: buildRankings(state, players),
    };
  },

  projectPublic(state) {
    return {
      subPhase: state.subPhase,
      drawPouch: projectPublicPouch(state.drawPouch),
      phaseEndsAt: state.phaseEndsAt,
      seatIds: state.seatIds,
      chamberCount: state.chambers.length,
      bulletCount: state.chambers.filter(Boolean).length,
      barrelOffset: state.barrelOffset,
      currentSeatIndex: state.currentSeatIndex,
      turnsElapsed: state.turnsElapsed,
      publicLog: state.publicLog.slice(-6),
      publicTimeline: state.turnLog.slice(-24).map((e) => maskLogEntryForViewer(e, null)),
      // Strictly hide chambers until FIRING, and never reveal pendingTamper publicly!
      chambers: state.subPhase === 'FIRING' ? state.chambers : null,
      firingOutcomes: state.subPhase === 'FIRING' ? state.firingOutcomes : null,
    };
  },

  projectPrivate(state, playerId) {
    return {
      myDrawnBall: projectPrivatePouchBall(state.drawPouch, playerId),
      mySecretPoints: state.secretPoints[playerId] ?? 0,
      myPendingTamper: state.pendingTamper?.playerId === playerId,
      myNotes: (state.privateNotes[playerId] ?? []).slice(-6),
      myTimeline: state.turnLog.slice(-24).map((e) => maskLogEntryForViewer(e, playerId)),
    };
  },

  forceFinish(state, players, now) {
    if (state.subPhase !== 'FIRING') {
      triggerFiring(state, players, now, '房主提前結束對局');
    }
    return {
      state,
      finished: true,
      nextAlarmAt: null,
      rankings: buildRankings(state, players),
    };
  },
};
