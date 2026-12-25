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

export type HitStaySubPhase =
  | 'DRAW_ORDER'
  | 'ROLL_DICE'
  | 'REVEAL_ONE'
  | 'BET_1'
  | 'HIT_STAY'
  | 'BET_2'
  | 'SHOWDOWN';

export interface HitStayShowdownEntry {
  playerId: string;
  allCards: number[];
  sum: number;
  busted: boolean;
  wonChips: number;
}

export interface HitStayState {
  round: number;
  maxRounds: number | null; // null = unlimited survival (ante scales +1 every 10 rounds)
  ante: number;
  limitNumber: number;
  deck: number[];
  subPhase: HitStaySubPhase;
  drawPouch: DrawPouchState | null;
  phaseStartedAt: number;
  phaseEndsAt: number;
  seatIds: string[];
  firstPlayerIndex: number;
  activePlayerId: string | null;
  pot: number;
  currentBet: number;
  maxBetCap: number;
  chips: Record<string, number>;
  bets: Record<string, number>;
  roundStakes: Record<string, number>;
  lastPlayerAction: Record<string, string>;
  actedInBetRound: string[];
  foldedIds: string[];
  stayedIds: string[];
  eliminatedOrder: string[];
  revealedPickIds: string[];
  hiddenCards: Record<string, number[]>;
  openCards: Record<string, number[]>;
  showdown: HitStayShowdownEntry[] | null;
  actionLog: string[];
}

const STARTING_CHIPS = 30;
const ROLL_DICE_MS = 4200;
const REVEAL_MS = 20000;
const TURN_MS = 20000;
const SHOWDOWN_MS = 5500;

function createShuffledDeck(): number[] {
  const deck: number[] = [];
  const counts: Array<[number, number]> = [
    [7, 1],
    [6, 2],
    [5, 3],
    [4, 4],
    [3, 5],
    [2, 6],
    [1, 7],
    [-1, 7],
  ];
  for (const [val, count] of counts) {
    for (let i = 0; i < count; i++) {
      deck.push(val);
    }
  }
  for (let i = deck.length - 1; i > 0; i--) {
    const j = Math.floor(Math.random() * (i + 1));
    [deck[i], deck[j]] = [deck[j], deck[i]];
  }
  return deck;
}

function playerName(players: PlayerProfile[], playerId: string): string {
  return players.find((p) => p.id === playerId)?.name ?? '參賽者';
}

function getAliveIds(state: HitStayState): string[] {
  return state.seatIds.filter((id) => !state.eliminatedOrder.includes(id));
}

function getNonFoldedIds(state: HitStayState): string[] {
  return getAliveIds(state).filter((id) => !state.foldedIds.includes(id));
}

function getHitEligibleIds(state: HitStayState): string[] {
  return getNonFoldedIds(state).filter((id) => !state.stayedIds.includes(id));
}

function computeMaxBetCap(state: HitStayState): number {
  const contenders = getNonFoldedIds(state);
  if (contenders.length === 0) return 0;
  let minStack = Number.POSITIVE_INFINITY;
  for (const id of contenders) {
    const stackTotal = (state.chips[id] ?? 0) + (state.bets[id] ?? 0);
    if (stackTotal < minStack) {
      minStack = stackTotal;
    }
  }
  return Number.isFinite(minStack) ? Math.max(0, minStack) : 0;
}

function findNextClockwiseFrom(
  seatIds: string[],
  startIndex: number,
  predicate: (id: string) => boolean,
  includeStart: boolean
): string | null {
  const n = seatIds.length;
  if (n === 0) return null;
  const firstStep = includeStart ? 0 : 1;
  for (let step = firstStep; step < n + firstStep; step++) {
    const idx = (startIndex + step) % n;
    const id = seatIds[idx];
    if (predicate(id)) return id;
  }
  return null;
}

function handSum(state: HitStayState, playerId: string): number {
  const hidden = state.hiddenCards[playerId] ?? [];
  const open = state.openCards[playerId] ?? [];
  let sum = 0;
  for (const c of hidden) sum += c;
  for (const c of open) sum += c;
  return sum;
}

function appendLog(state: HitStayState, entry: string): void {
  state.actionLog.push(entry);
  if (state.actionLog.length > 24) {
    state.actionLog = state.actionLog.slice(-24);
  }
}

function enterBetPhase(
  state: HitStayState,
  phase: 'BET_1' | 'BET_2',
  players: PlayerProfile[],
  now: number
): void {
  const contenders = getNonFoldedIds(state);
  if (contenders.length <= 1) {
    resolveShowdown(state, players, now);
    return;
  }

  state.subPhase = phase;
  state.currentBet = 0;
  state.bets = {};
  for (const id of state.seatIds) {
    state.bets[id] = 0;
  }
  state.actedInBetRound = [];
  state.maxBetCap = computeMaxBetCap(state);

  // If betting cap is 0 (at least one contender is already all-in with 0 chips), skip straight to next stage
  const bettableContenders = contenders.filter((id) => (state.chips[id] ?? 0) > 0);
  if (state.maxBetCap <= 0 || bettableContenders.length <= 1) {
    appendLog(
      state,
      phase === 'BET_1'
        ? '有玩家已全下，跳過第一次下注直接進入拿牌階段。'
        : '有玩家已全下，跳過第二次下注直接進入攤牌結算。'
    );
    if (phase === 'BET_1') {
      enterHitStayPhase(state, players, now);
    } else {
      resolveShowdown(state, players, now);
    }
    return;
  }

  const firstActor = findNextClockwiseFrom(
    state.seatIds,
    state.firstPlayerIndex,
    (id) => bettableContenders.includes(id),
    true
  );

  if (!firstActor) {
    resolveShowdown(state, players, now);
    return;
  }

  state.activePlayerId = firstActor;
  state.phaseStartedAt = now;
  state.phaseEndsAt = now + TURN_MS;
  appendLog(
    state,
    phase === 'BET_1'
      ? `進入第一次下注階段，單輪押注上限為 ${state.maxBetCap} 枚籌碼。`
      : `進入第二次下注階段，單輪押注上限為 ${state.maxBetCap} 枚籌碼。`
  );
}

function enterHitStayPhase(
  state: HitStayState,
  players: PlayerProfile[],
  now: number
): void {
  const eligible = getHitEligibleIds(state);
  if (eligible.length === 0 || state.deck.length === 0) {
    enterBetPhase(state, 'BET_2', players, now);
    return;
  }

  state.subPhase = 'HIT_STAY';
  const firstActor = findNextClockwiseFrom(
    state.seatIds,
    state.firstPlayerIndex,
    (id) => eligible.includes(id),
    true
  );
  if (!firstActor) {
    enterBetPhase(state, 'BET_2', players, now);
    return;
  }

  state.activePlayerId = firstActor;
  state.phaseStartedAt = now;
  state.phaseEndsAt = now + TURN_MS;
  appendLog(state, '進入拿牌或停牌階段，依順時針決定是否補牌。');
}

function resolveShowdown(
  state: HitStayState,
  players: PlayerProfile[],
  now: number
): void {
  state.subPhase = 'SHOWDOWN';
  state.activePlayerId = null;
  state.phaseStartedAt = now;
  state.phaseEndsAt = now + SHOWDOWN_MS;

  const contenders = getNonFoldedIds(state);
  const entries: HitStayShowdownEntry[] = [];

  for (const id of contenders) {
    const allCards = [...(state.hiddenCards[id] ?? []), ...(state.openCards[id] ?? [])];
    const sum = allCards.reduce((acc, v) => acc + v, 0);
    const busted = contenders.length > 1 && sum > state.limitNumber;
    entries.push({
      playerId: id,
      allCards,
      sum,
      busted,
      wonChips: 0,
    });
  }

  let winners: HitStayShowdownEntry[] = [];
  if (entries.length === 1) {
    winners = [entries[0]];
  } else if (entries.length > 1) {
    const valid = entries.filter((e) => !e.busted);
    if (valid.length > 0) {
      let bestSum = Number.NEGATIVE_INFINITY;
      for (const e of valid) {
        if (e.sum > bestSum) bestSum = e.sum;
      }
      const topSumEntries = valid.filter((e) => e.sum === bestSum);
      let bestCount = -1;
      for (const e of topSumEntries) {
        if (e.allCards.length > bestCount) bestCount = e.allCards.length;
      }
      winners = topSumEntries.filter((e) => e.allCards.length === bestCount);
    } else {
      // All non-folded players busted: split pot evenly
      winners = [...entries];
    }
  }

  if (winners.length > 0 && state.pot > 0) {
    const n = state.seatIds.length;
    winners.sort((a, b) => {
      const da = (state.seatIds.indexOf(a.playerId) - state.firstPlayerIndex + n) % n;
      const db = (state.seatIds.indexOf(b.playerId) - state.firstPlayerIndex + n) % n;
      return da - db;
    });
    const share = Math.floor(state.pot / winners.length);
    const rem = state.pot % winners.length;
    winners.forEach((w, idx) => {
      const payout = share + (idx < rem ? 1 : 0);
      w.wonChips = payout;
      state.chips[w.playerId] = (state.chips[w.playerId] ?? 0) + payout;
    });
  }

  state.showdown = entries;

  const winnerNames = winners
    .map((w) => (players.length > 0 ? playerName(players, w.playerId) : w.playerId))
    .join('、');

  if (entries.length === 1) {
    appendLog(state, `其餘參賽者皆已棄牌，${winnerNames} 獲得底池 ${state.pot} 枚籌碼。`);
  } else if (winners.length > 0 && winners.every((w) => w.busted)) {
    appendLog(state, `全員超過上限數字 ${state.limitNumber}，底池 ${state.pot} 枚由未棄牌者平分。`);
  } else if (winners.length > 0) {
    appendLog(
      state,
      `攤牌結算完成：${winnerNames} 獲勝（點數總和 ${winners[0].sum}），分配底池 ${state.pot} 枚籌碼。`
    );
  }

  // Record newly eliminated players (0 chips) clockwise from first player
  const n = state.seatIds.length;
  for (let step = 0; step < n; step++) {
    const idx = (state.firstPlayerIndex + step) % n;
    const pid = state.seatIds[idx];
    if (!state.eliminatedOrder.includes(pid) && (state.chips[pid] ?? 0) <= 0) {
      state.eliminatedOrder.push(pid);
      const name = players.length > 0 ? playerName(players, pid) : pid;
      appendLog(state, `${name} 籌碼歸零，確定淘汰。`);
    }
  }
}

function startRound(state: HitStayState, now: number): void {
  const alive = getAliveIds(state);
  state.ante = 1 + Math.floor((state.round - 1) / 10);
  state.limitNumber = 5 + Math.floor(Math.random() * 8);
  state.deck = createShuffledDeck();
  state.pot = 0;
  state.currentBet = 0;
  state.bets = {};
  state.roundStakes = {};
  state.lastPlayerAction = {};
  state.actedInBetRound = [];
  state.foldedIds = [];
  state.stayedIds = [];
  state.revealedPickIds = [];
  state.hiddenCards = {};
  state.openCards = {};
  state.showdown = null;
  state.activePlayerId = null;

  for (const id of state.seatIds) {
    state.bets[id] = 0;
    state.roundStakes[id] = 0;
    state.hiddenCards[id] = [];
    state.openCards[id] = [];
  }

  for (const id of alive) {
    const available = state.chips[id] ?? 0;
    const paid = Math.min(available, state.ante);
    state.chips[id] = available - paid;
    state.roundStakes[id] = paid;
    state.pot += paid;
    for (let k = 0; k < 3; k++) {
      const card = state.deck.pop();
      if (card !== undefined) {
        state.hiddenCards[id].push(card);
      }
    }
  }

  state.maxBetCap = computeMaxBetCap(state);
  state.subPhase = 'ROLL_DICE';
  state.phaseStartedAt = now;
  state.phaseEndsAt = now + ROLL_DICE_MS;

  appendLog(
    state,
    `第 ${state.round} 回合開始，基本底注 ${state.ante} 枚，正在擲出八面骰決定極限數字。`
  );
}

function advanceBetTurn(state: HitStayState, players: PlayerProfile[], now: number): void {
  const contenders = getNonFoldedIds(state);
  if (contenders.length <= 1) {
    resolveShowdown(state, players, now);
    return;
  }

  state.maxBetCap = computeMaxBetCap(state);

  const allSettled = contenders.every((id) => {
    const noChips = (state.chips[id] ?? 0) <= 0;
    const acted = state.actedInBetRound.includes(id) || noChips;
    const matched = (state.bets[id] ?? 0) >= state.currentBet || noChips;
    return acted && matched;
  });

  if (allSettled) {
    if (state.subPhase === 'BET_1') {
      enterHitStayPhase(state, players, now);
    } else {
      resolveShowdown(state, players, now);
    }
    return;
  }

  const currentIdx = state.activePlayerId ? state.seatIds.indexOf(state.activePlayerId) : state.firstPlayerIndex;
  const nextActor = findNextClockwiseFrom(
    state.seatIds,
    currentIdx >= 0 ? currentIdx : state.firstPlayerIndex,
    (id) => contenders.includes(id) && (state.chips[id] ?? 0) > 0,
    false
  );

  if (!nextActor) {
    if (state.subPhase === 'BET_1') {
      enterHitStayPhase(state, players, now);
    } else {
      resolveShowdown(state, players, now);
    }
    return;
  }

  state.activePlayerId = nextActor;
  state.phaseStartedAt = now;
  state.phaseEndsAt = now + TURN_MS;
}

function advanceHitStayTurn(state: HitStayState, players: PlayerProfile[], now: number): void {
  const eligible = getHitEligibleIds(state);
  if (eligible.length === 0 || state.deck.length === 0) {
    enterBetPhase(state, 'BET_2', players, now);
    return;
  }

  const currentIdx = state.activePlayerId ? state.seatIds.indexOf(state.activePlayerId) : state.firstPlayerIndex;
  const nextActor = findNextClockwiseFrom(
    state.seatIds,
    currentIdx >= 0 ? currentIdx : state.firstPlayerIndex,
    (id) => eligible.includes(id),
    false
  );

  if (!nextActor) {
    enterBetPhase(state, 'BET_2', players, now);
    return;
  }

  state.activePlayerId = nextActor;
  state.phaseStartedAt = now;
  state.phaseEndsAt = now + TURN_MS;
}

function buildRankings(state: HitStayState, players: PlayerProfile[]): GameRankEntry[] {
  const alive = players.filter((p) => !state.eliminatedOrder.includes(p.id));
  const eliminated = players.filter((p) => state.eliminatedOrder.includes(p.id));

  alive.sort((a, b) => (state.chips[b.id] ?? 0) - (state.chips[a.id] ?? 0));
  eliminated.sort(
    (a, b) => state.eliminatedOrder.indexOf(b.id) - state.eliminatedOrder.indexOf(a.id)
  );

  const ordered = [...alive, ...eliminated];
  return ordered.map((p, idx) => {
    const elimIdx = state.eliminatedOrder.indexOf(p.id);
    const chips = state.chips[p.id] ?? 0;
    const isAlive = elimIdx === -1;
    return {
      playerId: p.id,
      rank: idx + 1,
      rawScore: isAlive ? 100 + chips * 4 : Math.max(0, elimIdx * 10),
      note: isAlive
        ? `最終存活（持有 ${chips} 枚籌碼）`
        : `第 ${elimIdx + 1} 位淘汰`,
    };
  });
}

function applyRevealCard(
  state: HitStayState,
  playerId: string,
  cardIndex: number,
  players: PlayerProfile[],
  now: number
): void {
  if (state.subPhase !== 'REVEAL_ONE') return;
  const alive = getAliveIds(state);
  if (!alive.includes(playerId)) return;
  if (state.revealedPickIds.includes(playerId)) return;

  const hidden = state.hiddenCards[playerId] ?? [];
  if (hidden.length === 0) return;

  const clampedIdx = Number.isInteger(cardIndex) && cardIndex >= 0 && cardIndex < hidden.length ? cardIndex : 0;
  const [revealed] = hidden.splice(clampedIdx, 1);
  state.openCards[playerId].push(revealed);
  state.revealedPickIds.push(playerId);

  appendLog(state, `${playerName(players, playerId)} 公開手牌 ${revealed}。`);

  if (alive.every((id) => state.revealedPickIds.includes(id))) {
    enterBetPhase(state, 'BET_1', players, now);
  }
}

export const hitStayCartridge: ServerGameCartridge<HitStayState> = {
  id: 'hit_stay',

  init({ players, now }) {
    const seatIds = players.map((p) => p.id);
    const chips: Record<string, number> = {};
    for (const p of players) {
      chips[p.id] = STARTING_CHIPS;
    }

    const drawPouch = createDrawPouch(seatIds, now);
    const state: HitStayState = {
      round: 1,
      maxRounds: null,
      ante: 1,
      limitNumber: 8,
      deck: [],
      subPhase: 'DRAW_ORDER',
      drawPouch,
      phaseStartedAt: drawPouch.startedAt,
      phaseEndsAt: drawPouch.endsAt,
      seatIds,
      firstPlayerIndex: 0,
      activePlayerId: null,
      pot: 0,
      currentBet: 0,
      maxBetCap: STARTING_CHIPS,
      chips,
      bets: {},
      roundStakes: {},
      lastPlayerAction: {},
      actedInBetRound: [],
      foldedIds: [],
      stayedIds: [],
      eliminatedOrder: [],
      revealedPickIds: [],
      hiddenCards: {},
      openCards: {},
      showdown: null,
      actionLog: ['遊戲開始前，請點擊抽籤布袋抽出號碼球決定先手與座位順序。'],
    };

    return {
      state,
      finished: false,
      nextAlarmAt: state.phaseEndsAt,
      announcement: `HIT, STAY 開始。每人持有 ${STARTING_CHIPS} 枚籌碼，請先點擊布袋抽出號碼球決定先手。`,
    };
  },

  onAction(state, playerId, action, players, now) {
    const type = String(action.type ?? '');

    if (state.subPhase === 'DRAW_ORDER' && type === 'DRAW_BALL' && state.drawPouch) {
      const enteredReveal = recordPouchDraw(state.drawPouch, playerId, state.seatIds, now);
      state.phaseStartedAt = state.drawPouch.startedAt;
      state.phaseEndsAt = state.drawPouch.endsAt;
      if (enteredReveal) {
        appendLog(state, '全員抽球完畢，即將揭曉號碼球順序。');
        return {
          state,
          finished: false,
          nextAlarmAt: state.phaseEndsAt,
          announcement: '全員抽球完畢，號碼球揭曉！',
        };
      }
      return { state, finished: false, nextAlarmAt: state.phaseEndsAt };
    }

    if (state.subPhase === 'REVEAL_ONE' && type === 'REVEAL_CARD') {
      const cardIndex = Number(action.cardIndex ?? 0);
      applyRevealCard(state, playerId, cardIndex, players, now);
      return { state, finished: false, nextAlarmAt: state.phaseEndsAt };
    }

    if ((state.subPhase === 'BET_1' || state.subPhase === 'BET_2') && type === 'BET') {
      if (state.activePlayerId !== playerId) {
        return { state, finished: false, nextAlarmAt: state.phaseEndsAt };
      }

      const move = String(action.move ?? 'check');
      const myBet = state.bets[playerId] ?? 0;
      const myChips = state.chips[playerId] ?? 0;
      const toCall = Math.max(0, state.currentBet - myBet);
      const cap = computeMaxBetCap(state);
      const maxRaise = Math.max(0, cap - state.currentBet);
      const name = playerName(players, playerId);

      if (move === 'fold') {
        if (!state.foldedIds.includes(playerId)) {
          state.foldedIds.push(playerId);
        }
        state.lastPlayerAction[playerId] = '棄牌';
        appendLog(state, `${name} 選擇棄牌。`);
        advanceBetTurn(state, players, now);
        return { state, finished: false, nextAlarmAt: state.phaseEndsAt };
      }

      if (move === 'check') {
        if (toCall > 0) {
          return { state, finished: false, nextAlarmAt: state.phaseEndsAt };
        }
        if (!state.actedInBetRound.includes(playerId)) {
          state.actedInBetRound.push(playerId);
        }
        state.lastPlayerAction[playerId] = '過牌';
        appendLog(state, `${name} 選擇過牌。`);
        advanceBetTurn(state, players, now);
        return { state, finished: false, nextAlarmAt: state.phaseEndsAt };
      }

      if (move === 'call') {
        const pay = Math.min(toCall, myChips);
        state.chips[playerId] = myChips - pay;
        state.bets[playerId] = myBet + pay;
        state.roundStakes[playerId] = (state.roundStakes[playerId] ?? 0) + pay;
        state.pot += pay;
        if (!state.actedInBetRound.includes(playerId)) {
          state.actedInBetRound.push(playerId);
        }
        state.lastPlayerAction[playerId] =
          pay === 0 ? '過牌' : state.chips[playerId] === 0 ? `全下 +${pay}` : `跟注 +${pay}`;
        appendLog(state, pay > 0 ? `${name} 跟注 ${pay} 枚籌碼。` : `${name} 選擇過牌。`);
        advanceBetTurn(state, players, now);
        return { state, finished: false, nextAlarmAt: state.phaseEndsAt };
      }

      if (move === 'raise') {
        if (maxRaise <= 0) {
          const pay = Math.min(toCall, myChips);
          state.chips[playerId] = myChips - pay;
          state.bets[playerId] = myBet + pay;
          state.roundStakes[playerId] = (state.roundStakes[playerId] ?? 0) + pay;
          state.pot += pay;
          if (!state.actedInBetRound.includes(playerId)) {
            state.actedInBetRound.push(playerId);
          }
          state.lastPlayerAction[playerId] =
            pay === 0 ? '過牌' : state.chips[playerId] === 0 ? `全下 +${pay}` : `跟注 +${pay}`;
          appendLog(state, pay > 0 ? `${name} 跟注 ${pay} 枚籌碼。` : `${name} 選擇過牌。`);
          advanceBetTurn(state, players, now);
          return { state, finished: false, nextAlarmAt: state.phaseEndsAt };
        }

        const rawRaise = Math.floor(Number(action.raiseBy ?? 1));
        const raiseBy = Math.max(1, Math.min(maxRaise, Number.isFinite(rawRaise) ? rawRaise : 1));
        const targetBet = state.currentBet + raiseBy;
        const pay = Math.min(myChips, Math.max(0, targetBet - myBet));
        state.chips[playerId] = myChips - pay;
        state.bets[playerId] = myBet + pay;
        state.roundStakes[playerId] = (state.roundStakes[playerId] ?? 0) + pay;
        state.pot += pay;
        state.currentBet = state.bets[playerId];
        state.actedInBetRound = [playerId];
        state.lastPlayerAction[playerId] =
          state.chips[playerId] === 0 ? `全下 +${pay}` : `加注 +${pay}`;
        appendLog(state, `${name} 加注 ${raiseBy} 枚（目前單注 ${state.currentBet} 枚）。`);
        advanceBetTurn(state, players, now);
        return { state, finished: false, nextAlarmAt: state.phaseEndsAt };
      }

      return { state, finished: false, nextAlarmAt: state.phaseEndsAt };
    }

    if (state.subPhase === 'HIT_STAY' && type === 'HIT_OR_STAY') {
      if (state.activePlayerId !== playerId) {
        return { state, finished: false, nextAlarmAt: state.phaseEndsAt };
      }

      const choice = String(action.choice ?? 'stay');
      const name = playerName(players, playerId);

      if (choice === 'hit' && state.deck.length > 0) {
        const card = state.deck.pop();
        if (card !== undefined) {
          state.openCards[playerId].push(card);
          state.lastPlayerAction[playerId] = 'HIT';
          appendLog(state, `${name} 選擇拿牌，翻出 ${card}。`);
        }
      } else {
        if (!state.stayedIds.includes(playerId)) {
          state.stayedIds.push(playerId);
        }
        state.lastPlayerAction[playerId] = 'STAY';
        appendLog(state, `${name} 選擇停牌。`);
      }

      advanceHitStayTurn(state, players, now);
      return { state, finished: false, nextAlarmAt: state.phaseEndsAt };
    }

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

    if (state.subPhase === 'REVEAL_ONE') {
      const alive = getAliveIds(state);
      for (const bot of bots) {
        if (!alive.includes(bot.id) || state.revealedPickIds.includes(bot.id)) continue;
        const hidden = state.hiddenCards[bot.id] ?? [];
        if (hidden.length === 0) continue;
        let bestIdx = 0;
        let bestDist = Number.POSITIVE_INFINITY;
        hidden.forEach((v, idx) => {
          const dist = Math.abs(v - 2.5);
          if (dist < bestDist) {
            bestDist = dist;
            bestIdx = idx;
          }
        });
        this.onAction(state, bot.id, { type: 'REVEAL_CARD', cardIndex: bestIdx }, allPlayers, now);
      }
      return { state, finished: false, nextAlarmAt: state.phaseEndsAt };
    }

    if (state.subPhase === 'BET_1' || state.subPhase === 'BET_2') {
      const activeId = state.activePlayerId;
      const bot = bots.find((b) => b.id === activeId);
      if (!bot) return { state, finished: false, nextAlarmAt: state.phaseEndsAt };

      const sum = handSum(state, bot.id);
      const limit = state.limitNumber;
      const myBet = state.bets[bot.id] ?? 0;
      const toCall = Math.max(0, state.currentBet - myBet);
      const cap = computeMaxBetCap(state);
      const maxRaise = Math.max(0, cap - state.currentBet);
      const busted = sum > limit;
      const margin = limit - sum;

      if (busted) {
        if (toCall > 0) {
          this.onAction(state, bot.id, { type: 'BET', move: 'fold' }, allPlayers, now);
        } else {
          this.onAction(state, bot.id, { type: 'BET', move: 'check' }, allPlayers, now);
        }
        return { state, finished: false, nextAlarmAt: state.phaseEndsAt };
      }

      if (margin <= 1 && maxRaise > 0 && Math.random() < (state.subPhase === 'BET_2' ? 0.65 : 0.4)) {
        const raiseBy = Math.min(maxRaise, Math.max(1, Math.min(3, Math.floor(cap / 5) || 1)));
        this.onAction(state, bot.id, { type: 'BET', move: 'raise', raiseBy }, allPlayers, now);
      } else if (toCall === 0) {
        if (margin <= 2 && maxRaise > 0 && Math.random() < 0.35) {
          this.onAction(state, bot.id, { type: 'BET', move: 'raise', raiseBy: 1 }, allPlayers, now);
        } else {
          this.onAction(state, bot.id, { type: 'BET', move: 'check' }, allPlayers, now);
        }
      } else if (toCall <= 4 || margin <= 2 || (state.subPhase === 'BET_1' && toCall <= 6)) {
        this.onAction(state, bot.id, { type: 'BET', move: 'call' }, allPlayers, now);
      } else {
        this.onAction(state, bot.id, { type: 'BET', move: 'fold' }, allPlayers, now);
      }
      return { state, finished: false, nextAlarmAt: state.phaseEndsAt };
    }

    if (state.subPhase === 'HIT_STAY') {
      const activeId = state.activePlayerId;
      const bot = bots.find((b) => b.id === activeId);
      if (!bot) return { state, finished: false, nextAlarmAt: state.phaseEndsAt };

      const sum = handSum(state, bot.id);
      const margin = state.limitNumber - sum;
      const shouldHit =
        state.deck.length > 0 &&
        (margin >= 3 || (margin === 2 && Math.random() < 0.45));

      this.onAction(
        state,
        bot.id,
        { type: 'HIT_OR_STAY', choice: shouldHit ? 'hit' : 'stay' },
        allPlayers,
        now
      );
      return { state, finished: false, nextAlarmAt: state.phaseEndsAt };
    }

    return { state, finished: false, nextAlarmAt: state.phaseEndsAt };
  },

  onAlarm(state, players, now) {
    if (now < state.phaseEndsAt) {
      return { state, finished: false, nextAlarmAt: state.phaseEndsAt };
    }

    if (state.subPhase === 'DRAW_ORDER' && state.drawPouch) {
      const status = advancePouchOnAlarm(state.drawPouch, state.seatIds, now);
      state.phaseStartedAt = state.drawPouch.startedAt;
      state.phaseEndsAt = state.drawPouch.endsAt;
      if (status === 'ENTERED_REVEAL') {
        appendLog(state, '抽球時間結束，系統已自動完成抽球並揭曉順序。');
        return {
          state,
          finished: false,
          nextAlarmAt: state.phaseEndsAt,
          announcement: '全員抽球完畢，號碼球揭曉！',
        };
      }
      if (status === 'FINISHED') {
        state.seatIds = orderedSeatIdsFromPouch(state.drawPouch, state.seatIds);
        state.firstPlayerIndex = 0;
        state.drawPouch = null;
        startRound(state, now);
        return {
          state,
          finished: false,
          nextAlarmAt: state.phaseEndsAt,
          announcement: `由 ${playerName(players, state.seatIds[0])}（1 號）擔任先手，正在擲出八面骰決定第 1 回合極限數字。`,
        };
      }
      return { state, finished: false, nextAlarmAt: state.phaseEndsAt };
    }

    if (state.subPhase === 'ROLL_DICE') {
      state.subPhase = 'REVEAL_ONE';
      state.phaseStartedAt = now;
      state.phaseEndsAt = now + REVEAL_MS;
      appendLog(state, `八面骰結果揭曉：本回合極限數字為 ${state.limitNumber}。`);
      return {
        state,
        finished: false,
        nextAlarmAt: state.phaseEndsAt,
        announcement: `第 ${state.round} 回合極限數字為 ${state.limitNumber}，請各玩家選擇一張牌公開。`,
      };
    }

    if (state.subPhase === 'REVEAL_ONE') {
      const alive = getAliveIds(state);
      for (const id of alive) {
        if (!state.revealedPickIds.includes(id)) {
          applyRevealCard(state, id, 0, players, now);
        }
      }
      if (state.subPhase === 'REVEAL_ONE') {
        enterBetPhase(state, 'BET_1', players, now);
      }
      return { state, finished: false, nextAlarmAt: state.phaseEndsAt };
    }

    if (state.subPhase === 'BET_1' || state.subPhase === 'BET_2') {
      const activeId = state.activePlayerId;
      if (!activeId) {
        if (state.subPhase === 'BET_1') {
          enterHitStayPhase(state, players, now);
        } else {
          resolveShowdown(state, players, now);
        }
        return { state, finished: false, nextAlarmAt: state.phaseEndsAt };
      }

      const myBet = state.bets[activeId] ?? 0;
      const toCall = Math.max(0, state.currentBet - myBet);
      const move = toCall === 0 ? 'check' : 'fold';
      appendLog(state, `${playerName(players, activeId)} 下注逾時，系統代為${move === 'check' ? '過牌' : '棄牌'}。`);
      return this.onAction(state, activeId, { type: 'BET', move }, players, now);
    }

    if (state.subPhase === 'HIT_STAY') {
      const activeId = state.activePlayerId;
      if (!activeId) {
        enterBetPhase(state, 'BET_2', players, now);
        return { state, finished: false, nextAlarmAt: state.phaseEndsAt };
      }
      appendLog(state, `${playerName(players, activeId)} 決定逾時，系統代為停牌。`);
      return this.onAction(state, activeId, { type: 'HIT_OR_STAY', choice: 'stay' }, players, now);
    }

    // SHOWDOWN expired — no round cap; play until elimination leaves <= 1 survivor
    const alive = getAliveIds(state);
    if (alive.length <= 1) {
      return {
        state,
        finished: true,
        nextAlarmAt: null,
        rankings: buildRankings(state, players),
        announcement: 'HIT, STAY 比賽結束，正在結算最終順位。',
      };
    }

    state.round += 1;
    const nextFirst = findNextClockwiseFrom(
      state.seatIds,
      state.firstPlayerIndex,
      (id) => !state.eliminatedOrder.includes(id),
      false
    );
    if (nextFirst) {
      state.firstPlayerIndex = state.seatIds.indexOf(nextFirst);
    }
    startRound(state, now);
    return {
      state,
      finished: false,
      nextAlarmAt: state.phaseEndsAt,
      announcement: `第 ${state.round} 回合開始，正在擲出八面骰決定極限數字。`,
    };
  },

  projectPublic(state) {
    const hiddenCounts: Record<string, number> = {};
    for (const id of state.seatIds) {
      hiddenCounts[id] = (state.hiddenCards[id] ?? []).length;
    }
    return {
      round: state.round,
      maxRounds: state.maxRounds,
      ante: state.ante,
      limitNumber: state.limitNumber,
      deckRemaining: state.deck.length,
      subPhase: state.subPhase,
      drawPouch: projectPublicPouch(state.drawPouch),
      phaseStartedAt: state.phaseStartedAt,
      phaseEndsAt: state.phaseEndsAt,
      seatIds: state.seatIds,
      firstPlayerId: state.seatIds[state.firstPlayerIndex] ?? '',
      activePlayerId: state.activePlayerId,
      pot: state.pot,
      currentBet: state.currentBet,
      maxBetCap: state.maxBetCap,
      chips: state.chips,
      bets: state.bets,
      roundStakes: state.roundStakes,
      lastPlayerAction: state.lastPlayerAction,
      foldedIds: state.foldedIds,
      stayedIds: state.stayedIds,
      eliminatedOrder: state.eliminatedOrder,
      revealedPickIds: state.revealedPickIds,
      openCards: state.openCards,
      hiddenCounts,
      showdown: state.showdown,
      actionLog: state.actionLog.slice(-8),
    };
  },

  projectPrivate(state, playerId) {
    const hiddenCards = state.hiddenCards[playerId] ?? [];
    const openCards = state.openCards[playerId] ?? [];
    const inBet =
      (state.subPhase === 'BET_1' || state.subPhase === 'BET_2') &&
      state.activePlayerId === playerId;
    const myBet = state.bets[playerId] ?? 0;
    const myChips = state.chips[playerId] ?? 0;
    const toCall = inBet ? Math.max(0, state.currentBet - myBet) : 0;
    const cap = inBet ? computeMaxBetCap(state) : 0;
    const maxRaise = inBet ? Math.max(0, cap - state.currentBet) : 0;

    return {
      myDrawnBall: projectPrivatePouchBall(state.drawPouch, playerId),
      hiddenCards,
      openCards,
      mySum: handSum(state, playerId),
      myChips,
      hasPickedReveal: state.revealedPickIds.includes(playerId),
      toCall,
      canCheck: inBet && toCall === 0,
      maxRaise,
      betCap: cap,
    };
  },

  forceFinish(state, players, now) {
    if (state.subPhase !== 'SHOWDOWN') {
      resolveShowdown(state, players, now);
    }
    return {
      state,
      finished: true,
      nextAlarmAt: null,
      rankings: buildRankings(state, players),
      announcement: 'HIT, STAY 提前結束，已依現有籌碼結算順位。',
    };
  },
};
