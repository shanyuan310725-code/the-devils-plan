import type { PlayerProfile } from '../../shared/types.ts';
import type { GameRankEntry, ServerGameCartridge } from './types.ts';

export type HiLoCardColor = 'gold' | 'silver' | 'bronze' | 'black';
export type HiLoSymbol = 'root' | 'times';
export type HiLoOperator = '+' | '-' | '÷' | '×';
export type HiLoChoice = 'high' | 'low' | 'swing';

export interface HiLoNumberCard {
  kind: 'number';
  value: number;
  color: HiLoCardColor;
}

export interface HiLoSymbolCard {
  kind: 'symbol';
  symbol: HiLoSymbol;
}

export type HiLoCard = HiLoNumberCard | HiLoSymbolCard;

export interface EquationPayload {
  nums: number[];
  ops: string[];
  rootIdx: number | null;
}

export interface SubmittedEquation {
  choice: HiLoChoice;
  eq1: EquationPayload;
  eq1Text: string;
  eq1Val: number;
  eq2?: EquationPayload;
  eq2Text?: string;
  eq2Val?: number;
}

export interface ShowdownEntry {
  playerId: string;
  choice: string;
  hiddenCard: HiLoNumberCard | null;
  eq1Text: string;
  eq1Val: number | null;
  eq1?: EquationPayload;
  eq2Text?: string;
  eq2Val?: number | null;
  eq2?: EquationPayload;
  numberCards?: Array<{ value: number; color: HiLoCardColor }>;
  wonChips: number;
}

export interface EquationHiLoState {
  round: number;
  maxRounds: number;
  subPhase: 'DISCARD_OP' | 'BET_1' | 'BET_2' | 'BUILD_EQ' | 'REVEAL';
  afterDiscardPhase: 'BET_1' | 'BET_2';
  phaseStartedAt: number;
  phaseEndsAt: number;
  deck: HiLoCard[];
  pot: number;
  currentBet: number;
  maxBetCap: number;
  activePlayerId: string | null;
  firstPlayerId: string;
  dealerIndex: number;
  chips: Record<string, number>;
  bets: Record<string, number>;
  roundStakes: Record<string, number>;
  lastPlayerAction: Record<string, string>;
  actedInStreet: string[];
  foldedIds: string[];
  eliminatedIds: string[];
  hiddenCards: Record<string, HiLoNumberCard | null>;
  openCards: Record<string, HiLoCard[]>;
  operators: Record<string, HiLoOperator[]>;
  hasRoot: Record<string, boolean>;
  pendingDiscardCounts: Record<string, number>;
  submittedEqs: Record<string, SubmittedEquation>;
  showdown: ShowdownEntry[] | null;
  actionLog: string[];
  finished: boolean;
}

const COLORS: HiLoCardColor[] = ['gold', 'silver', 'bronze', 'black'];
const COLOR_RANK_HIGH: Record<HiLoCardColor, number> = {
  gold: 4,
  silver: 3,
  bronze: 2,
  black: 1,
};
const COLOR_RANK_LOW: Record<HiLoCardColor, number> = {
  black: 4,
  bronze: 3,
  silver: 2,
  gold: 1,
};

const STARTING_CHIPS = 20;
const MAX_ROUNDS = 6;
const DISCARD_DURATION_MS = 10_000;
const BET_TURN_DURATION_MS = 15_000;
const BUILD_EQ_DURATION_MS = 90_000;
const REVEAL_DURATION_MS = 6_000;
const EPS = 1e-9;

function shuffle<T>(items: T[]): T[] {
  const arr = [...items];
  for (let i = arr.length - 1; i > 0; i--) {
    const j = Math.floor(Math.random() * (i + 1));
    const tmp = arr[i];
    arr[i] = arr[j];
    arr[j] = tmp;
  }
  return arr;
}

function buildFreshDeck(): HiLoCard[] {
  const cards: HiLoCard[] = [];
  for (const color of COLORS) {
    for (let value = 0; value <= 10; value++) {
      cards.push({ kind: 'number', value, color });
    }
  }
  for (let i = 0; i < 4; i++) {
    cards.push({ kind: 'symbol', symbol: 'root' });
    cards.push({ kind: 'symbol', symbol: 'times' });
  }
  return shuffle(cards);
}

function drawNumberCard(deck: HiLoCard[], returnSymbolsToDeck: boolean): HiLoNumberCard {
  const skippedSymbols: HiLoCard[] = [];
  while (deck.length > 0) {
    const card = deck.pop()!;
    if (card.kind === 'number') {
      if (returnSymbolsToDeck && skippedSymbols.length > 0) {
        deck.unshift(...skippedSymbols);
        const reshuffled = shuffle(deck);
        deck.splice(0, deck.length, ...reshuffled);
      }
      return card;
    }
    skippedSymbols.push(card);
  }
  return { kind: 'number', value: 5, color: 'black' };
}

function dealOneOpenCard(state: EquationHiLoState, playerId: string): void {
  const card = state.deck.pop();
  if (!card) return;
  state.openCards[playerId].push(card);

  if (card.kind === 'symbol') {
    if (card.symbol === 'root') {
      state.hasRoot[playerId] = true;
    } else if (card.symbol === 'times') {
      state.operators[playerId].push('×');
      state.pendingDiscardCounts[playerId] =
        (state.pendingDiscardCounts[playerId] ?? 0) + 1;
    }
    // Replacement draw skips further symbol cards until a number card is obtained
    const replacement = drawNumberCard(state.deck, false);
    state.openCards[playerId].push(replacement);
  }
}

function getAlivePlayerIds(state: EquationHiLoState, players: PlayerProfile[]): string[] {
  return players
    .filter((p) => !state.eliminatedIds.includes(p.id))
    .map((p) => p.id);
}

function getInHandPlayerIds(state: EquationHiLoState, players: PlayerProfile[]): string[] {
  return players
    .filter(
      (p) => !state.eliminatedIds.includes(p.id) && !state.foldedIds.includes(p.id)
    )
    .map((p) => p.id);
}

function getPlayerNumberCards(
  state: EquationHiLoState,
  playerId: string
): Array<{ value: number; color: HiLoCardColor }> {
  const result: Array<{ value: number; color: HiLoCardColor }> = [];
  const hidden = state.hiddenCards[playerId];
  if (hidden) result.push({ value: hidden.value, color: hidden.color });
  for (const c of state.openCards[playerId] ?? []) {
    if (c.kind === 'number') {
      result.push({ value: c.value, color: c.color });
    }
  }
  return result;
}

function getPendingDiscardIds(state: EquationHiLoState): string[] {
  return Object.keys(state.pendingDiscardCounts).filter(
    (id) => (state.pendingDiscardCounts[id] ?? 0) > 0
  );
}

function normalizeOp(raw: string): HiLoOperator | null {
  const s = raw.trim();
  if (s === '+') return '+';
  if (s === '-') return '-';
  if (s === '×' || s === '*') return '×';
  if (s === '÷' || s === '/') return '÷';
  return null;
}

function formatEquation(nums: number[], ops: HiLoOperator[], rootIdx: number | null): string {
  let out = '';
  for (let i = 0; i < nums.length; i++) {
    out += rootIdx === i ? `√${nums[i]}` : String(nums[i]);
    if (i < ops.length) {
      out += ` ${ops[i]} `;
    }
  }
  return out;
}

function evaluateEquation(nums: number[], ops: HiLoOperator[], rootIdx: number | null): number {
  const vals: number[] = nums.map((n, idx) => (rootIdx === idx ? Math.sqrt(n) : n));
  const remainingOps: HiLoOperator[] = [];
  const reducedVals: number[] = [vals[0]];

  // Pass 1: × and ÷
  for (let i = 0; i < ops.length; i++) {
    const op = ops[i];
    const nextVal = vals[i + 1];
    if (op === '×') {
      reducedVals[reducedVals.length - 1] *= nextVal;
    } else if (op === '÷') {
      if (Math.abs(nextVal) < EPS) {
        return Infinity;
      }
      reducedVals[reducedVals.length - 1] /= nextVal;
    } else {
      remainingOps.push(op);
      reducedVals.push(nextVal);
    }
  }

  // Pass 2: + and -
  let total = reducedVals[0];
  for (let i = 0; i < remainingOps.length; i++) {
    total =
      remainingOps[i] === '+'
        ? total + reducedVals[i + 1]
        : total - reducedVals[i + 1];
  }
  return Number.isFinite(total) ? total : Infinity;
}

function validateAndParseEquation(
  raw: unknown,
  handNums: number[],
  handOps: HiLoOperator[],
  hasRoot: boolean
): { payload: EquationPayload; text: string; value: number } | null {
  if (!raw || typeof raw !== 'object') return null;
  const obj = raw as Record<string, unknown>;
  if (!Array.isArray(obj.nums) || !Array.isArray(obj.ops)) return null;
  if (obj.nums.length !== handNums.length || obj.ops.length !== handOps.length) {
    return null;
  }

  const nums: number[] = [];
  for (const n of obj.nums) {
    const v = Number(n);
    if (!Number.isInteger(v)) return null;
    nums.push(v);
  }
  const sortedGiven = [...nums].sort((a, b) => a - b);
  const sortedHand = [...handNums].sort((a, b) => a - b);
  for (let i = 0; i < sortedHand.length; i++) {
    if (sortedGiven[i] !== sortedHand[i]) return null;
  }

  const ops: HiLoOperator[] = [];
  for (const o of obj.ops) {
    if (typeof o !== 'string') return null;
    const norm = normalizeOp(o);
    if (!norm) return null;
    ops.push(norm);
  }
  const sortedOpsGiven = [...ops].sort();
  const sortedOpsHand = [...handOps].sort();
  for (let i = 0; i < sortedOpsHand.length; i++) {
    if (sortedOpsGiven[i] !== sortedOpsHand[i]) return null;
  }

  let rootIdx: number | null = null;
  if (obj.rootIdx !== null && obj.rootIdx !== undefined) {
    if (!hasRoot) return null;
    const ri = Number(obj.rootIdx);
    if (!Number.isInteger(ri) || ri < 0 || ri >= nums.length) return null;
    rootIdx = ri;
  }

  const value = evaluateEquation(nums, ops, rootIdx);
  const text = formatEquation(nums, ops, rootIdx);
  return {
    payload: { nums, ops, rootIdx },
    text,
    value,
  };
}

function permute<T>(arr: T[]): T[][] {
  if (arr.length <= 1) return [[...arr]];
  const res: T[][] = [];
  for (let i = 0; i < arr.length; i++) {
    const rest = [...arr.slice(0, i), ...arr.slice(i + 1)];
    for (const p of permute(rest)) {
      res.push([arr[i], ...p]);
    }
  }
  return res;
}

function findBestEquationForTarget(
  handNums: number[],
  handOps: HiLoOperator[],
  hasRoot: boolean,
  target: number
): { payload: EquationPayload; text: string; value: number; dist: number } {
  const numPerms = permute(handNums);
  const opPerms = permute(handOps);
  const rootOptions: Array<number | null> = hasRoot
    ? [null, 0, 1, 2, 3].filter((idx) => idx === null || idx < handNums.length)
    : [null];

  let bestPayload: EquationPayload = {
    nums: [...handNums],
    ops: [...handOps],
    rootIdx: null,
  };
  let bestVal = evaluateEquation(handNums, handOps, null);
  let bestDist = Number.isFinite(bestVal) ? Math.abs(bestVal - target) : Infinity;

  for (const np of numPerms) {
    for (const op of opPerms) {
      for (const rIdx of rootOptions) {
        const val = evaluateEquation(np, op, rIdx);
        const dist = Number.isFinite(val) ? Math.abs(val - target) : Infinity;
        if (dist + EPS < bestDist) {
          bestDist = dist;
          bestVal = val;
          bestPayload = { nums: np, ops: op, rootIdx: rIdx };
          if (bestDist < EPS) {
            return {
              payload: bestPayload,
              text: formatEquation(bestPayload.nums, bestPayload.ops as HiLoOperator[], bestPayload.rootIdx),
              value: bestVal,
              dist: bestDist,
            };
          }
        }
      }
    }
  }

  return {
    payload: bestPayload,
    text: formatEquation(
      bestPayload.nums,
      bestPayload.ops as HiLoOperator[],
      bestPayload.rootIdx
    ),
    value: bestVal,
    dist: bestDist,
  };
}

function buildAutoSubmission(
  state: EquationHiLoState,
  playerId: string,
  allowSwing: boolean
): SubmittedEquation {
  const cards = getPlayerNumberCards(state, playerId);
  const handNums = cards.map((c) => c.value);
  const handOps = state.operators[playerId] ?? ['+', '-', '÷'];
  const hasRoot = Boolean(state.hasRoot[playerId]);

  const bestHigh = findBestEquationForTarget(handNums, handOps, hasRoot, 20);
  const bestLow = findBestEquationForTarget(handNums, handOps, hasRoot, 1);

  if (allowSwing && bestHigh.dist <= 1.2 && bestLow.dist <= 0.8 && Math.random() < 0.35) {
    return {
      choice: 'swing',
      eq1: bestHigh.payload,
      eq1Text: bestHigh.text,
      eq1Val: bestHigh.value,
      eq2: bestLow.payload,
      eq2Text: bestLow.text,
      eq2Val: bestLow.value,
    };
  }

  if (bestHigh.dist <= bestLow.dist) {
    return {
      choice: 'high',
      eq1: bestHigh.payload,
      eq1Text: bestHigh.text,
      eq1Val: bestHigh.value,
    };
  }
  return {
    choice: 'low',
    eq1: bestLow.payload,
    eq1Text: bestLow.text,
    eq1Val: bestLow.value,
  };
}

/**
 * Simple default submission for AFK human timeouts: uses the player's current hand
 * in natural order without running the 720-permutation optimal solver.
 */
function buildTimeoutFallbackSubmission(
  state: EquationHiLoState,
  playerId: string
): SubmittedEquation {
  const cards = getPlayerNumberCards(state, playerId);
  const nums = cards.map((c) => c.value);
  const ops = [...(state.operators[playerId] ?? ['+', '-', '÷'])];
  const val = evaluateEquation(nums, ops, null);
  const payload: EquationPayload = { nums, ops, rootIdx: null };
  return {
    choice: 'high',
    eq1: payload,
    eq1Text: formatEquation(nums, ops, null),
    eq1Val: val,
  };
}

function compareHighTiebreak(
  cardsA: Array<{ value: number; color: HiLoCardColor }>,
  cardsB: Array<{ value: number; color: HiLoCardColor }>
): number {
  const sortDesc = (cards: Array<{ value: number; color: HiLoCardColor }>) =>
    [...cards].sort((x, y) => {
      if (x.value !== y.value) return y.value - x.value;
      return COLOR_RANK_HIGH[y.color] - COLOR_RANK_HIGH[x.color];
    });
  const a = sortDesc(cardsA);
  const b = sortDesc(cardsB);
  const len = Math.min(a.length, b.length);
  for (let i = 0; i < len; i++) {
    if (a[i].value !== b[i].value) return b[i].value - a[i].value;
    if (COLOR_RANK_HIGH[a[i].color] !== COLOR_RANK_HIGH[b[i].color]) {
      return COLOR_RANK_HIGH[b[i].color] - COLOR_RANK_HIGH[a[i].color];
    }
  }
  return 0;
}

function compareLowTiebreak(
  cardsA: Array<{ value: number; color: HiLoCardColor }>,
  cardsB: Array<{ value: number; color: HiLoCardColor }>
): number {
  const sortAsc = (cards: Array<{ value: number; color: HiLoCardColor }>) =>
    [...cards].sort((x, y) => {
      if (x.value !== y.value) return x.value - y.value;
      return COLOR_RANK_LOW[y.color] - COLOR_RANK_LOW[x.color];
    });
  const a = sortAsc(cardsA);
  const b = sortAsc(cardsB);
  const len = Math.min(a.length, b.length);
  for (let i = 0; i < len; i++) {
    if (a[i].value !== b[i].value) return a[i].value - b[i].value;
    if (COLOR_RANK_LOW[a[i].color] !== COLOR_RANK_LOW[b[i].color]) {
      return COLOR_RANK_LOW[b[i].color] - COLOR_RANK_LOW[a[i].color];
    }
  }
  return 0;
}

function pickBestContender(
  state: EquationHiLoState,
  candidateIds: string[],
  side: 'high' | 'low'
): string | null {
  if (candidateIds.length === 0) return null;
  const target = side === 'high' ? 20 : 1;

  const sorted = [...candidateIds].sort((idA, idB) => {
    const subA = state.submittedEqs[idA];
    const subB = state.submittedEqs[idB];
    const valA =
      side === 'high'
        ? subA.eq1Val
        : subA.choice === 'swing'
        ? (subA.eq2Val ?? Infinity)
        : subA.eq1Val;
    const valB =
      side === 'high'
        ? subB.eq1Val
        : subB.choice === 'swing'
        ? (subB.eq2Val ?? Infinity)
        : subB.eq1Val;

    const distA = Number.isFinite(valA) ? Math.abs(valA - target) : Infinity;
    const distB = Number.isFinite(valB) ? Math.abs(valB - target) : Infinity;

    if (Math.abs(distA - distB) > EPS) {
      if (distA === Infinity) return 1;
      if (distB === Infinity) return -1;
      return distA - distB;
    }

    const cardsA = getPlayerNumberCards(state, idA);
    const cardsB = getPlayerNumberCards(state, idB);
    return side === 'high'
      ? compareHighTiebreak(cardsA, cardsB)
      : compareLowTiebreak(cardsA, cardsB);
  });

  return sorted[0];
}

function checkEliminations(state: EquationHiLoState, players: PlayerProfile[]): void {
  for (const p of players) {
    if (!state.eliminatedIds.includes(p.id) && (state.chips[p.id] ?? 0) <= 0) {
      state.eliminatedIds.push(p.id);
      state.actionLog.push(`${p.name} 籌碼歸零，本局淘汰。`);
    }
  }
}

function resolveShowdown(
  state: EquationHiLoState,
  players: PlayerProfile[],
  now: number
): string {
  const inHand = getInHandPlayerIds(state, players);

  // Fill any missing submissions with natural-order fallback (never grants brute-force optimal solution on AFK)
  for (const pid of inHand) {
    if (!state.submittedEqs[pid]) {
      state.submittedEqs[pid] = buildTimeoutFallbackSubmission(state, pid);
    }
  }

  const wonChipsMap: Record<string, number> = {};
  for (const pid of inHand) wonChipsMap[pid] = 0;

  // Evaluate overall High & Low winners across ALL contenders first.
  // A Swing succeeds ONLY if that player wins BOTH overall High AND overall Low.
  // Any Swinger who fails either side is eliminated and cannot win via another Swinger's disqualification.
  const allHighContenders = inHand.filter((pid) => {
    const c = state.submittedEqs[pid].choice;
    return c === 'high' || c === 'swing';
  });
  const allLowContenders = inHand.filter((pid) => {
    const c = state.submittedEqs[pid].choice;
    return c === 'low' || c === 'swing';
  });

  const overallHighWinner = pickBestContender(state, allHighContenders, 'high');
  const overallLowWinner = pickBestContender(state, allLowContenders, 'low');

  let highWinner: string | null = null;
  let lowWinner: string | null = null;

  if (
    overallHighWinner &&
    overallLowWinner &&
    overallHighWinner === overallLowWinner &&
    state.submittedEqs[overallHighWinner].choice === 'swing'
  ) {
    highWinner = overallHighWinner;
    lowWinner = overallLowWinner;
  } else {
    // No Swinger won both sides; all Swing declarations fail. Pure High & Low contenders compete for their sides.
    const pureHigh = inHand.filter((pid) => state.submittedEqs[pid].choice === 'high');
    const pureLow = inHand.filter((pid) => state.submittedEqs[pid].choice === 'low');
    highWinner = pickBestContender(state, pureHigh, 'high');
    lowWinner = pickBestContender(state, pureLow, 'low');
  }

  let summary = '';
  const nameOf = (id: string) => players.find((p) => p.id === id)?.name ?? '玩家';

  if (highWinner && lowWinner && highWinner === lowWinner) {
    wonChipsMap[highWinner] = state.pot;
    state.chips[highWinner] += state.pot;
    summary = `${nameOf(highWinner)} 宣告全贏（Swing）成功，獨得底池 ${state.pot} 枚籌碼。`;
  } else if (highWinner && lowWinner) {
    const half = Math.floor(state.pot / 2);
    wonChipsMap[highWinner] = half;
    wonChipsMap[lowWinner] = half;
    state.chips[highWinner] += half;
    state.chips[lowWinner] += half;
    const burned = state.pot - half * 2;
    summary = `高位由 ${nameOf(highWinner)} 勝出、低位由 ${nameOf(lowWinner)} 勝出，各得 ${half} 枚籌碼${burned > 0 ? '（餘數 1 枚作廢）' : ''}。`;
  } else if (highWinner) {
    wonChipsMap[highWinner] = state.pot;
    state.chips[highWinner] += state.pot;
    summary = `僅高位有效，${nameOf(highWinner)} 獨得底池 ${state.pot} 枚籌碼。`;
  } else if (lowWinner) {
    wonChipsMap[lowWinner] = state.pot;
    state.chips[lowWinner] += state.pot;
    summary = `僅低位有效，${nameOf(lowWinner)} 獨得底池 ${state.pot} 枚籌碼。`;
  } else if (inHand.length > 0) {
    const share = Math.floor(state.pot / inHand.length);
    for (const pid of inHand) {
      wonChipsMap[pid] = share;
      state.chips[pid] += share;
    }
    summary = `所有全贏宣告均失敗，底池平分退還（每人 ${share} 枚）。`;
  }

  state.showdown = inHand.map((pid) => {
    const sub = state.submittedEqs[pid];
    return {
      playerId: pid,
      choice: sub.choice,
      hiddenCard: state.hiddenCards[pid] ?? null,
      eq1Text: sub.eq1Text,
      eq1Val: Number.isFinite(sub.eq1Val) ? Math.round(sub.eq1Val * 1000) / 1000 : null,
      eq1: sub.eq1,
      eq2Text: sub.eq2Text,
      eq2Val:
        sub.eq2Val !== undefined
          ? Number.isFinite(sub.eq2Val)
            ? Math.round(sub.eq2Val * 1000) / 1000
            : null
          : undefined,
      eq2: sub.eq2,
      numberCards: getPlayerNumberCards(state, pid),
      wonChips: wonChipsMap[pid] ?? 0,
    };
  });

  state.actionLog.push(summary);
  checkEliminations(state, players);

  state.subPhase = 'REVEAL';
  state.activePlayerId = null;
  state.phaseStartedAt = now;
  state.phaseEndsAt = now + REVEAL_DURATION_MS;
  return summary;
}

function orderedInHandFromFirst(
  state: EquationHiLoState,
  players: PlayerProfile[]
): string[] {
  const n = players.length;
  const firstIdx = Math.max(
    0,
    players.findIndex((p) => p.id === state.firstPlayerId)
  );
  const order: string[] = [];
  for (let offset = 0; offset < n; offset++) {
    const p = players[(firstIdx + offset) % n];
    if (!state.eliminatedIds.includes(p.id) && !state.foldedIds.includes(p.id)) {
      order.push(p.id);
    }
  }
  return order;
}

function enterBettingStreet(
  state: EquationHiLoState,
  street: 'BET_1' | 'BET_2',
  players: PlayerProfile[],
  now: number
): string {
  const order = orderedInHandFromFirst(state, players);
  if (order.length <= 1) {
    return awardByFold(state, order[0] ?? null, players, now);
  }

  state.bets = {};
  for (const pid of order) {
    state.bets[pid] = 0;
    delete state.lastPlayerAction[pid];
  }
  state.currentBet = 0;
  state.actedInStreet = [];

  const minStack = Math.min(...order.map((pid) => state.chips[pid] ?? 0));
  state.maxBetCap = Math.max(0, minStack);

  if (state.maxBetCap === 0) {
    state.actionLog.push(`因部分玩家已全下，跳過${street === 'BET_1' ? '第一輪' : '第二輪'}下注。`);
    if (street === 'BET_1') {
      return dealThirdOpenAndProceed(state, players, now);
    }
    state.subPhase = 'BUILD_EQ';
    state.activePlayerId = null;
    state.phaseStartedAt = now;
    state.phaseEndsAt = now + BUILD_EQ_DURATION_MS;
    return '進入算式組合階段，請完成算式並選擇高位、低位或全贏。';
  }

  state.subPhase = street;
  state.activePlayerId = order[0];
  state.phaseStartedAt = now;
  state.phaseEndsAt = now + BET_TURN_DURATION_MS;
  const actorName = players.find((p) => p.id === order[0])?.name ?? '玩家';
  return `${street === 'BET_1' ? '第一輪' : '第二輪'}下注開始，上限 ${state.maxBetCap} 枚，由 ${actorName} 先行表態。`;
}

function awardByFold(
  state: EquationHiLoState,
  winnerId: string | null,
  players: PlayerProfile[],
  now: number
): string {
  if (winnerId) {
    state.chips[winnerId] = (state.chips[winnerId] ?? 0) + state.pot;
    const winnerName = players.find((p) => p.id === winnerId)?.name ?? '玩家';
    const msg = `其餘玩家均已棄牌，${winnerName} 直接贏得底池 ${state.pot} 枚籌碼。`;
    state.showdown = [
      {
        playerId: winnerId,
        choice: 'fold_win',
        hiddenCard: state.hiddenCards[winnerId] ?? null,
        eq1Text: '對手全數棄牌',
        eq1Val: null,
        numberCards: getPlayerNumberCards(state, winnerId),
        wonChips: state.pot,
      },
    ];
    state.actionLog.push(msg);
    checkEliminations(state, players);
    state.subPhase = 'REVEAL';
    state.activePlayerId = null;
    state.phaseStartedAt = now;
    state.phaseEndsAt = now + REVEAL_DURATION_MS;
    return msg;
  }
  state.subPhase = 'REVEAL';
  state.activePlayerId = null;
  state.phaseStartedAt = now;
  state.phaseEndsAt = now + REVEAL_DURATION_MS;
  return '本回合結束。';
}

function dealThirdOpenAndProceed(
  state: EquationHiLoState,
  players: PlayerProfile[],
  now: number
): string {
  const order = orderedInHandFromFirst(state, players);
  for (const pid of order) {
    dealOneOpenCard(state, pid);
  }
  state.actionLog.push('已發放第三張公開牌。');

  if (getPendingDiscardIds(state).length > 0) {
    state.subPhase = 'DISCARD_OP';
    state.afterDiscardPhase = 'BET_2';
    state.activePlayerId = null;
    state.phaseStartedAt = now;
    state.phaseEndsAt = now + DISCARD_DURATION_MS;
    return '抽中乘號（×）之玩家請選擇捨棄一張運算符號（不可捨棄 ÷）。';
  }

  return enterBettingStreet(state, 'BET_2', players, now);
}

function advanceBettingTurn(
  state: EquationHiLoState,
  players: PlayerProfile[],
  now: number
): string {
  const order = orderedInHandFromFirst(state, players);
  if (order.length <= 1) {
    return awardByFold(state, order[0] ?? null, players, now);
  }

  const allSettled = order.every(
    (pid) =>
      state.actedInStreet.includes(pid) &&
      ((state.bets[pid] ?? 0) >= state.currentBet || (state.chips[pid] ?? 0) === 0)
  );

  if (allSettled) {
    if (state.subPhase === 'BET_1') {
      return dealThirdOpenAndProceed(state, players, now);
    }
    state.subPhase = 'BUILD_EQ';
    state.activePlayerId = null;
    state.phaseStartedAt = now;
    state.phaseEndsAt = now + BUILD_EQ_DURATION_MS;
    return '下注結束，進入 90 秒算式組合階段。';
  }

  // Find next clockwise in-hand player after current activePlayerId who still needs to act
  const n = players.length;
  const curIdx = Math.max(
    0,
    players.findIndex((p) => p.id === state.activePlayerId)
  );
  for (let step = 1; step <= n; step++) {
    const candidate = players[(curIdx + step) % n];
    if (
      state.eliminatedIds.includes(candidate.id) ||
      state.foldedIds.includes(candidate.id)
    ) {
      continue;
    }
    const needsAct =
      !state.actedInStreet.includes(candidate.id) ||
      ((state.bets[candidate.id] ?? 0) < state.currentBet &&
        (state.chips[candidate.id] ?? 0) > 0);
    if (needsAct) {
      state.activePlayerId = candidate.id;
      state.phaseStartedAt = now;
      state.phaseEndsAt = now + BET_TURN_DURATION_MS;
      return `輪到 ${candidate.name} 下注表態。`;
    }
  }

  // Fallback if everyone settled
  if (state.subPhase === 'BET_1') {
    return dealThirdOpenAndProceed(state, players, now);
  }
  state.subPhase = 'BUILD_EQ';
  state.activePlayerId = null;
  state.phaseStartedAt = now;
  state.phaseEndsAt = now + BUILD_EQ_DURATION_MS;
  return '下注結束，進入 90 秒算式組合階段。';
}

function startNewRound(
  state: EquationHiLoState,
  players: PlayerProfile[],
  round: number,
  now: number
): string {
  state.round = round;
  state.deck = buildFreshDeck();
  state.pot = 0;
  state.currentBet = 0;
  state.maxBetCap = 0;
  state.bets = {};
  state.roundStakes = {};
  state.lastPlayerAction = {};
  state.actedInStreet = [];
  state.foldedIds = [];
  state.hiddenCards = {};
  state.openCards = {};
  state.operators = {};
  state.hasRoot = {};
  state.pendingDiscardCounts = {};
  state.submittedEqs = {};
  state.showdown = null;

  const aliveIds = getAlivePlayerIds(state, players);
  if (round === 1 || !state.firstPlayerId) {
    state.firstPlayerId = aliveIds[0] ?? players[0].id;
  } else {
    // Advance clockwise from previous firstPlayerId to next surviving player without skipping
    const prevSeatIdx = players.findIndex((p) => p.id === state.firstPlayerId);
    let nextFirst = aliveIds[0] ?? players[0].id;
    if (prevSeatIdx >= 0 && players.length > 0) {
      for (let step = 1; step <= players.length; step++) {
        const cand = players[(prevSeatIdx + step) % players.length].id;
        if (aliveIds.includes(cand)) {
          nextFirst = cand;
          break;
        }
      }
    }
    state.firstPlayerId = nextFirst;
  }

  for (const pid of aliveIds) {
    state.operators[pid] = ['+', '-', '÷'];
    state.hasRoot[pid] = false;
    state.openCards[pid] = [];
    state.pendingDiscardCounts[pid] = 0;

    // Post 1-chip ante
    const ante = Math.min(1, state.chips[pid] ?? 0);
    state.chips[pid] = (state.chips[pid] ?? 0) - ante;
    state.pot += ante;
    state.roundStakes[pid] = ante;

    // Deal 1 hidden number card (return symbols to deck)
    state.hiddenCards[pid] = drawNumberCard(state.deck, true);
  }

  // Deal 2 open cards to each active player
  for (const pid of aliveIds) {
    dealOneOpenCard(state, pid);
    dealOneOpenCard(state, pid);
  }

  state.actionLog.push(`第 ${round} 回合開始，各投入底注 1 枚，底池共 ${state.pot} 枚。`);

  if (getPendingDiscardIds(state).length > 0) {
    state.subPhase = 'DISCARD_OP';
    state.afterDiscardPhase = 'BET_1';
    state.activePlayerId = null;
    state.phaseStartedAt = now;
    state.phaseEndsAt = now + DISCARD_DURATION_MS;
    return `第 ${round} 回合發牌完成，抽中乘號（×）之玩家請選擇捨棄一張運算符號。`;
  }

  return enterBettingStreet(state, 'BET_1', players, now);
}

function autoCompletePendingDiscards(
  state: EquationHiLoState,
  players: PlayerProfile[],
  now: number
): string {
  for (const pid of getPendingDiscardIds(state)) {
    while ((state.pendingDiscardCounts[pid] ?? 0) > 0) {
      const ops = state.operators[pid] ?? [];
      const discardIdx =
        ops.indexOf('-') >= 0
          ? ops.indexOf('-')
          : ops.indexOf('+') >= 0
          ? ops.indexOf('+')
          : ops.indexOf('×');
      if (discardIdx >= 0) {
        ops.splice(discardIdx, 1);
      }
      state.pendingDiscardCounts[pid] -= 1;
    }
  }
  return enterBettingStreet(state, state.afterDiscardPhase, players, now);
}

function buildRankings(state: EquationHiLoState, players: PlayerProfile[]): GameRankEntry[] {
  return [...players]
    .sort((a, b) => {
      const aElimIdx = state.eliminatedIds.indexOf(a.id);
      const bElimIdx = state.eliminatedIds.indexOf(b.id);
      const aElim = aElimIdx !== -1 ? 1 : 0;
      const bElim = bElimIdx !== -1 ? 1 : 0;
      if (aElim !== bElim) return aElim - bElim;
      if (aElim && bElim) {
        // Later-eliminated player ranks higher!
        return bElimIdx - aElimIdx;
      }
      return (state.chips[b.id] ?? 0) - (state.chips[a.id] ?? 0);
    })
    .map((p, idx) => {
      const elimIdx = state.eliminatedIds.indexOf(p.id);
      const chips = state.chips[p.id] ?? 0;
      return {
        playerId: p.id,
        rank: idx + 1,
        rawScore: elimIdx !== -1 ? Math.max(0, elimIdx) : 100 + chips * 4,
        note:
          elimIdx !== -1
            ? `第 ${elimIdx + 1} 位淘汰`
            : `剩餘籌碼 ${chips} 枚`,
      };
    });
}

function shouldEndGame(state: EquationHiLoState, players: PlayerProfile[]): boolean {
  const aliveCount = getAlivePlayerIds(state, players).length;
  const minAliveToContinue = players.length >= 4 ? 3 : 2;
  return state.round >= state.maxRounds || aliveCount < minAliveToContinue;
}

export const equationHiLoCartridge: ServerGameCartridge<EquationHiLoState> = {
  id: 'equation_hilo',

  init({ players, now }) {
    const chips: Record<string, number> = {};
    for (const p of players) chips[p.id] = STARTING_CHIPS;

    const state: EquationHiLoState = {
      round: 1,
      maxRounds: MAX_ROUNDS,
      subPhase: 'BET_1',
      afterDiscardPhase: 'BET_1',
      phaseStartedAt: now,
      phaseEndsAt: now + BET_TURN_DURATION_MS,
      deck: [],
      pot: 0,
      currentBet: 0,
      maxBetCap: 0,
      activePlayerId: null,
      firstPlayerId: players[0]?.id ?? '',
      dealerIndex: 0,
      chips,
      bets: {},
      roundStakes: {},
      lastPlayerAction: {},
      actedInStreet: [],
      foldedIds: [],
      eliminatedIds: [],
      hiddenCards: {},
      openCards: {},
      operators: {},
      hasRoot: {},
      pendingDiscardCounts: {},
      submittedEqs: {},
      showdown: null,
      actionLog: ['算式高低開始，每位玩家起始持有 20 枚籌碼與 +、-、÷ 運算牌。'],
      finished: false,
    };

    const announcement = startNewRound(state, players, 1, now);
    return {
      state,
      finished: false,
      nextAlarmAt: state.phaseEndsAt,
      announcement,
    };
  },

  onAction(state, playerId, action, players, now) {
    if (state.finished) {
      return {
        state,
        finished: true,
        nextAlarmAt: null,
        rankings: buildRankings(state, players),
      };
    }

    const type = String(action.type ?? '');
    const actorName = players.find((p) => p.id === playerId)?.name ?? '玩家';

    if (state.subPhase === 'DISCARD_OP' && type === 'DISCARD_OP') {
      if ((state.pendingDiscardCounts[playerId] ?? 0) <= 0) {
        return { state, finished: false, nextAlarmAt: state.phaseEndsAt };
      }
      const op = normalizeOp(String(action.op ?? ''));
      if (!op || op === '÷') {
        return { state, finished: false, nextAlarmAt: state.phaseEndsAt };
      }
      const ops = state.operators[playerId] ?? [];
      const idx = ops.indexOf(op);
      if (idx < 0) {
        return { state, finished: false, nextAlarmAt: state.phaseEndsAt };
      }

      ops.splice(idx, 1);
      state.pendingDiscardCounts[playerId] -= 1;
      state.actionLog.push(`${actorName} 捨棄了運算牌「${op}」。`);

      if (getPendingDiscardIds(state).length === 0) {
        const msg = enterBettingStreet(state, state.afterDiscardPhase, players, now);
        return {
          state,
          finished: false,
          nextAlarmAt: state.phaseEndsAt,
          announcement: msg,
        };
      }
      return { state, finished: false, nextAlarmAt: state.phaseEndsAt };
    }

    if ((state.subPhase === 'BET_1' || state.subPhase === 'BET_2') && type === 'BET') {
      if (state.activePlayerId !== playerId) {
        return { state, finished: false, nextAlarmAt: state.phaseEndsAt };
      }

      const move = String(action.move ?? '');
      const myBet = state.bets[playerId] ?? 0;
      const myChips = state.chips[playerId] ?? 0;
      const toCall = Math.max(0, state.currentBet - myBet);
      const maxRaise = Math.max(
        0,
        Math.min(state.maxBetCap, myBet + myChips) - state.currentBet
      );

      if (move === 'fold') {
        state.foldedIds.push(playerId);
        state.lastPlayerAction[playerId] = '棄牌';
        state.actionLog.push(`${actorName} 選擇棄牌。`);
      } else if (move === 'check') {
        if (toCall > 0) {
          return { state, finished: false, nextAlarmAt: state.phaseEndsAt };
        }
        if (!state.actedInStreet.includes(playerId)) {
          state.actedInStreet.push(playerId);
        }
        state.lastPlayerAction[playerId] = '過牌';
        state.actionLog.push(`${actorName} 選擇過牌。`);
      } else if (move === 'call') {
        const pay = Math.min(toCall, myChips);
        state.chips[playerId] -= pay;
        state.bets[playerId] = myBet + pay;
        state.roundStakes[playerId] = (state.roundStakes[playerId] ?? 0) + pay;
        state.pot += pay;
        if (!state.actedInStreet.includes(playerId)) {
          state.actedInStreet.push(playerId);
        }
        state.lastPlayerAction[playerId] = pay > 0 ? `跟注 +${pay}` : '過牌';
        state.actionLog.push(
          pay > 0 ? `${actorName} 跟注 ${pay} 枚籌碼。` : `${actorName} 選擇過牌。`
        );
      } else if (move === 'raise') {
        if (maxRaise <= 0) {
          // Fall back to call/check if no raise room remains
          const pay = Math.min(toCall, myChips);
          state.chips[playerId] -= pay;
          state.bets[playerId] = myBet + pay;
          state.roundStakes[playerId] = (state.roundStakes[playerId] ?? 0) + pay;
          state.pot += pay;
          if (!state.actedInStreet.includes(playerId)) {
            state.actedInStreet.push(playerId);
          }
          state.lastPlayerAction[playerId] = pay > 0 ? `跟注 +${pay}` : '過牌';
          state.actionLog.push(
            pay > 0 ? `${actorName} 跟注 ${pay} 枚籌碼。` : `${actorName} 選擇過牌。`
          );
        } else {
          const requested = Math.floor(Number(action.raiseBy ?? 1));
          const raiseAmt = Math.max(1, Math.min(maxRaise, Number.isFinite(requested) ? requested : 1));
          const wasZero = state.currentBet === 0;
          const targetBet = state.currentBet + raiseAmt;
          const pay = targetBet - myBet;
          state.chips[playerId] -= pay;
          state.bets[playerId] = targetBet;
          state.roundStakes[playerId] = (state.roundStakes[playerId] ?? 0) + pay;
          state.pot += pay;
          state.currentBet = targetBet;
          state.actedInStreet = [playerId];
          state.lastPlayerAction[playerId] = wasZero ? `下注 +${pay}` : `加注 +${pay}`;
          state.actionLog.push(
            `${actorName} 加注 ${raiseAmt} 枚，本輪注額提升至 ${targetBet} 枚。`
          );
        }
      } else {
        return { state, finished: false, nextAlarmAt: state.phaseEndsAt };
      }

      const announcement = advanceBettingTurn(state, players, now);
      return {
        state,
        finished: false,
        nextAlarmAt: state.phaseEndsAt,
        announcement,
      };
    }

    if (state.subPhase === 'BUILD_EQ' && type === 'SUBMIT_EQ') {
      if (
        state.eliminatedIds.includes(playerId) ||
        state.foldedIds.includes(playerId) ||
        state.submittedEqs[playerId]
      ) {
        return { state, finished: false, nextAlarmAt: state.phaseEndsAt };
      }

      const choice = String(action.choice ?? '') as HiLoChoice;
      if (choice !== 'high' && choice !== 'low' && choice !== 'swing') {
        return { state, finished: false, nextAlarmAt: state.phaseEndsAt };
      }

      const handNums = getPlayerNumberCards(state, playerId).map((c) => c.value);
      const handOps = state.operators[playerId] ?? ['+', '-', '÷'];
      const hasRoot = Boolean(state.hasRoot[playerId]);

      const parsed1 = validateAndParseEquation(action.eq1, handNums, handOps, hasRoot);
      if (!parsed1) {
        return { state, finished: false, nextAlarmAt: state.phaseEndsAt };
      }

      if (choice === 'swing') {
        const parsed2 = validateAndParseEquation(action.eq2, handNums, handOps, hasRoot);
        if (!parsed2) {
          return { state, finished: false, nextAlarmAt: state.phaseEndsAt };
        }
        state.submittedEqs[playerId] = {
          choice: 'swing',
          eq1: parsed1.payload,
          eq1Text: parsed1.text,
          eq1Val: parsed1.value,
          eq2: parsed2.payload,
          eq2Text: parsed2.text,
          eq2Val: parsed2.value,
        };
      } else {
        state.submittedEqs[playerId] = {
          choice,
          eq1: parsed1.payload,
          eq1Text: parsed1.text,
          eq1Val: parsed1.value,
        };
      }

      state.actionLog.push(`${actorName} 已鎖定算式與高低選擇。`);

      const inHand = getInHandPlayerIds(state, players);
      if (inHand.every((pid) => Boolean(state.submittedEqs[pid]))) {
        const summary = resolveShowdown(state, players, now);
        return {
          state,
          finished: false,
          nextAlarmAt: state.phaseEndsAt,
          announcement: summary,
        };
      }

      return { state, finished: false, nextAlarmAt: state.phaseEndsAt };
    }

    return { state, finished: false, nextAlarmAt: state.phaseEndsAt };
  },

  runBots(state, bots, allPlayers, now) {
    if (state.finished) {
      return {
        state,
        finished: true,
        nextAlarmAt: null,
        rankings: buildRankings(state, allPlayers),
      };
    }

    if (state.subPhase === 'DISCARD_OP') {
      for (const bot of bots) {
        if ((state.pendingDiscardCounts[bot.id] ?? 0) <= 0) continue;
        const ops = state.operators[bot.id] ?? [];
        const pick = ops.includes('-') ? '-' : ops.includes('+') ? '+' : '×';
        return this.onAction(
          state,
          bot.id,
          { type: 'DISCARD_OP', op: pick },
          allPlayers,
          now
        );
      }
      return { state, finished: false, nextAlarmAt: state.phaseEndsAt };
    }

    if (state.subPhase === 'BET_1' || state.subPhase === 'BET_2') {
      const bot = bots.find((b) => b.id === state.activePlayerId);
      if (bot) {
        const myBet = state.bets[bot.id] ?? 0;
        const myChips = state.chips[bot.id] ?? 0;
        const toCall = Math.max(0, state.currentBet - myBet);
        const maxRaise = Math.max(
          0,
          Math.min(state.maxBetCap, myBet + myChips) - state.currentBet
        );

        const roll = Math.random();
        if (toCall === 0) {
          if (maxRaise >= 1 && roll < 0.35) {
            const raiseBy = Math.min(maxRaise, 1 + Math.floor(Math.random() * 2));
            return this.onAction(
              state,
              bot.id,
              { type: 'BET', move: 'raise', raiseBy },
              allPlayers,
              now
            );
          }
          return this.onAction(state, bot.id, { type: 'BET', move: 'check' }, allPlayers, now);
        }

        if (toCall > myChips * 0.6 && roll < 0.45) {
          return this.onAction(state, bot.id, { type: 'BET', move: 'fold' }, allPlayers, now);
        }
        if (maxRaise >= 1 && roll < 0.2) {
          return this.onAction(
            state,
            bot.id,
            { type: 'BET', move: 'raise', raiseBy: 1 },
            allPlayers,
            now
          );
        }
        return this.onAction(state, bot.id, { type: 'BET', move: 'call' }, allPlayers, now);
      }
      return { state, finished: false, nextAlarmAt: state.phaseEndsAt };
    }

    if (state.subPhase === 'BUILD_EQ') {
      for (const bot of bots) {
        if (
          state.eliminatedIds.includes(bot.id) ||
          state.foldedIds.includes(bot.id) ||
          state.submittedEqs[bot.id]
        ) {
          continue;
        }
        const auto = buildAutoSubmission(state, bot.id, true);
        const res = this.onAction(
          state,
          bot.id,
          {
            type: 'SUBMIT_EQ',
            choice: auto.choice,
            eq1: auto.eq1,
            eq2: auto.eq2,
          },
          allPlayers,
          now
        );
        if (state.subPhase !== 'BUILD_EQ') return res;
      }
    }

    return { state, finished: false, nextAlarmAt: state.phaseEndsAt };
  },

  onAlarm(state, players, now) {
    if (state.finished) {
      return {
        state,
        finished: true,
        nextAlarmAt: null,
        rankings: buildRankings(state, players),
      };
    }

    if (now < state.phaseEndsAt) {
      return { state, finished: false, nextAlarmAt: state.phaseEndsAt };
    }

    if (state.subPhase === 'DISCARD_OP') {
      const msg = autoCompletePendingDiscards(state, players, now);
      return {
        state,
        finished: false,
        nextAlarmAt: state.phaseEndsAt,
        announcement: msg,
      };
    }

    if (state.subPhase === 'BET_1' || state.subPhase === 'BET_2') {
      const pid = state.activePlayerId;
      if (pid) {
        const myBet = state.bets[pid] ?? 0;
        const toCall = Math.max(0, state.currentBet - myBet);
        return this.onAction(
          state,
          pid,
          { type: 'BET', move: toCall === 0 ? 'check' : 'fold' },
          players,
          now
        );
      }
    }

    if (state.subPhase === 'BUILD_EQ') {
      const summary = resolveShowdown(state, players, now);
      return {
        state,
        finished: false,
        nextAlarmAt: state.phaseEndsAt,
        announcement: summary,
      };
    }

    // subPhase === 'REVEAL'
    if (shouldEndGame(state, players)) {
      state.finished = true;
      return {
        state,
        finished: true,
        nextAlarmAt: null,
        rankings: buildRankings(state, players),
        announcement: '算式高低全部回合結束，正在結算最終名次。',
      };
    }

    state.dealerIndex += 1;
    const msg = startNewRound(state, players, state.round + 1, now);
    return {
      state,
      finished: false,
      nextAlarmAt: state.phaseEndsAt,
      announcement: msg,
    };
  },

  projectPublic(state) {
    return {
      round: state.round,
      maxRounds: state.maxRounds,
      subPhase: state.subPhase,
      phaseStartedAt: state.phaseStartedAt,
      phaseEndsAt: state.phaseEndsAt,
      deckCount: state.deck.length,
      pot: state.pot,
      currentBet: state.currentBet,
      maxBetCap: state.maxBetCap,
      activePlayerId: state.activePlayerId,
      firstPlayerId: state.firstPlayerId,
      chips: state.chips,
      bets: state.bets,
      roundStakes: state.roundStakes,
      lastPlayerAction: state.lastPlayerAction,
      foldedIds: state.foldedIds,
      eliminatedIds: state.eliminatedIds,
      submittedEqIds: Object.keys(state.submittedEqs),
      openCards: state.openCards,
      operators: state.operators,
      pendingDiscardIds: getPendingDiscardIds(state),
      showdown: state.subPhase === 'REVEAL' ? state.showdown : null,
      actionLog: state.actionLog.slice(-16),
    };
  },

  projectPrivate(state, playerId) {
    const myChips = state.chips[playerId] ?? 0;
    const myBet = state.bets[playerId] ?? 0;
    const myRoundStake = state.roundStakes[playerId] ?? 0;
    const toCall = Math.max(0, state.currentBet - myBet);
    const maxRaise = Math.max(
      0,
      Math.min(state.maxBetCap, myBet + myChips) - state.currentBet
    );

    return {
      hiddenCard: state.hiddenCards[playerId] ?? null,
      allNumberCards: getPlayerNumberCards(state, playerId),
      hasRoot: Boolean(state.hasRoot[playerId]),
      operators: state.operators[playerId] ?? [],
      pendingDiscard: (state.pendingDiscardCounts[playerId] ?? 0) > 0,
      submitted: Boolean(state.submittedEqs[playerId]),
      myChips,
      myBet,
      myRoundStake,
      toCall,
      canCheck: toCall === 0,
      maxRaise,
    };
  },

  forceFinish(state, players) {
    state.finished = true;
    return {
      state,
      finished: true,
      nextAlarmAt: null,
      rankings: buildRankings(state, players),
    };
  },
};
