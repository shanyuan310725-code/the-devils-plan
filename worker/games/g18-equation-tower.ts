import type { PlayerProfile } from '../../shared/types.ts';
import type { GameRankEntry, ServerGameCartridge } from './types.ts';

export type TowerBlockKind = 'num' | 'add' | 'sub' | 'mul';

export interface TowerBlock {
  id: number;
  kind: TowerBlockKind;
  value: number;
  label: string;
}

export interface TowerMove {
  from: number;
  count: number;
  to: number;
  flip: boolean;
}

export interface TowerOutcome {
  playerId: string;
  success: boolean;
  delta: number;
  formulaText: string;
  resultValue: number | null;
}

export type EquationTowerSubPhase = 'SEARCH' | 'EXTRA_SEARCH' | 'MANIPULATE' | 'REVEAL';

export interface EquationTowerState {
  round: number;
  maxRounds: number;
  targetScore: number;
  subPhase: EquationTowerSubPhase;
  phaseEndsAt: number;
  searchStartedAt: number;
  playerIds: string[];
  bases: number[][]; // 4 bases, index 0 is bottom, length - 1 is top
  preManipulateBases: number[][] | null;
  targetNumber: number;
  targetLayers: number;
  sampleSolutionMoves: TowerMove[];
  buzzerPlayerId: string | null;
  buzzerEndsAt: number | null;
  lowestBidderId: string | null;
  lowestMoves: number | null;
  initialBidderId: string | null;
  isExtraBid: boolean;
  declaredIds: string[];
  gaveUpIds: string[];
  lockedOutIds: string[];
  movesUsed: number;
  lastOutcome: TowerOutcome | null;
  scores: Record<string, number>;
}

const MAX_ROUNDS = 10;
const TARGET_SCORE = 5;
const SEARCH_MS = 180_000;
const BUZZER_MS = 10_000;
const EXTRA_SEARCH_MS = 60_000;
const MANIPULATE_MS = 60_000;
const REVEAL_MS = 5_000;
const MAX_DECLARED_MOVES = 12;

const PRIMES = [2, 3, 5, 7] as const;

export const TOWER_BLOCKS: readonly TowerBlock[] = (() => {
  const list: TowerBlock[] = [];
  let id = 0;
  const specs: Array<{ kind: TowerBlockKind; prefix: string }> = [
    { kind: 'num', prefix: '' },
    { kind: 'add', prefix: '+' },
    { kind: 'sub', prefix: '-' },
    { kind: 'mul', prefix: '×' },
  ];
  for (const spec of specs) {
    for (const value of PRIMES) {
      list.push({
        id,
        kind: spec.kind,
        value,
        label: `${spec.prefix}${value}`,
      });
      id += 1;
    }
  }
  return list;
})();

function shuffle<T>(arr: readonly T[]): T[] {
  const copy = [...arr];
  for (let i = copy.length - 1; i > 0; i--) {
    const j = Math.floor(Math.random() * (i + 1));
    [copy[i], copy[j]] = [copy[j], copy[i]];
  }
  return copy;
}

function cloneBases(bases: number[][]): number[][] {
  return bases.map((stack) => [...stack]);
}

function applyMoveToBases(bases: number[][], move: TowerMove): boolean {
  if (
    !Number.isInteger(move.from) ||
    !Number.isInteger(move.to) ||
    !Number.isInteger(move.count)
  ) {
    return false;
  }
  if (move.from < 0 || move.from >= 4 || move.to < 0 || move.to >= 4) return false;
  const source = bases[move.from];
  if (move.count < 1 || move.count > source.length) return false;
  if (move.from === move.to && !move.flip) return false;

  const picked = source.splice(source.length - move.count, move.count);
  if (move.flip) {
    picked.reverse();
  }
  bases[move.to].push(...picked);
  return true;
}

export function evaluateTower(stack: number[]): { value: number; formulaText: string } | null {
  if (stack.length < 2) return null;
  // Read top-to-bottom
  const topToBottom = [...stack].reverse().map((id) => TOWER_BLOCKS[id]);
  if (topToBottom.some((b) => !b)) return null;

  const first = topToBottom[0];
  if (first.kind !== 'num') return null;

  const terms: number[] = [first.value];
  const parts: string[] = [String(first.value)];

  for (let i = 1; i < topToBottom.length; i++) {
    const block = topToBottom[i];
    if (block.kind === 'num') return null;

    if (block.kind === 'add') {
      terms.push(block.value);
      parts.push(`+ ${block.value}`);
    } else if (block.kind === 'sub') {
      terms.push(-block.value);
      parts.push(`- ${block.value}`);
    } else {
      terms[terms.length - 1] = terms[terms.length - 1] * block.value;
      parts.push(`× ${block.value}`);
    }
  }

  const value = terms.reduce((sum, n) => sum + n, 0);
  return {
    value,
    formulaText: `${parts.join(' ')} = ${value}`,
  };
}

function findMatchingTower(
  bases: number[][],
  targetLayers: number,
  targetNumber: number
): { value: number; formulaText: string } | null {
  for (const stack of bases) {
    if (stack.length !== targetLayers) continue;
    const evaluated = evaluateTower(stack);
    if (evaluated && evaluated.value === targetNumber) {
      return evaluated;
    }
  }
  return null;
}

function generateRoundPuzzle(
  bases: number[][],
  round: number
): { targetNumber: number; targetLayers: number; sampleSolutionMoves: TowerMove[] } {
  const preferredLayers = round % 2 === 1 ? 3 : 4;
  const initialSolved = new Set<string>();
  for (const stack of bases) {
    if (stack.length === 3 || stack.length === 4) {
      const ev = evaluateTower(stack);
      if (ev) initialSolved.add(`${stack.length}:${ev.value}`);
    }
  }

  interface Candidate {
    targetNumber: number;
    targetLayers: number;
    moves: TowerMove[];
    score: number;
  }

  const candidates: Candidate[] = [];

  const runTrials = (trials: number, maxSteps: number) => {
    for (let t = 0; t < trials; t++) {
      const sim = cloneBases(bases);
      const moves: TowerMove[] = [];

      for (let step = 1; step <= maxSteps; step++) {
        const nonEmpty = [0, 1, 2, 3].filter((idx) => sim[idx].length > 0);
        const from = nonEmpty[Math.floor(Math.random() * nonEmpty.length)];
        const maxCount = sim[from].length;
        const count = 1 + Math.floor(Math.random() * maxCount);
        const to = Math.floor(Math.random() * 4);
        const flip = from === to ? true : Math.random() < 0.5;
        const move: TowerMove = { from, count, to, flip };
        if (!applyMoveToBases(sim, move)) continue;
        moves.push(move);

        for (const stack of sim) {
          if (stack.length !== 3 && stack.length !== 4) continue;
          const ev = evaluateTower(stack);
          if (!ev) continue;
          if (initialSolved.has(`${stack.length}:${ev.value}`)) continue;

          let quality = 0;
          if (stack.length === preferredLayers) quality += 25;
          if (moves.length >= 2 && moves.length <= 4) quality += 30;
          else if (moves.length === 1) quality += 5;
          if (ev.value >= -25 && ev.value <= 75) quality += 20;
          if (ev.value !== 0) quality += 5;
          quality += Math.random() * 10;

          candidates.push({
            targetNumber: ev.value,
            targetLayers: stack.length,
            moves: moves.map((m) => ({ ...m })),
            score: quality,
          });
        }
      }
    }
  };

  runTrials(140, 4);
  if (candidates.length === 0) {
    runTrials(140, 6);
  }

  if (candidates.length > 0) {
    candidates.sort((a, b) => b.score - a.score);
    const chosen = candidates[0];
    return {
      targetNumber: chosen.targetNumber,
      targetLayers: chosen.targetLayers,
      sampleSolutionMoves: chosen.moves,
    };
  }

  // Deterministic fallback: construct a valid 3-layer tower directly
  const sim = cloneBases(bases);
  const moves: TowerMove[] = [];
  // Find any base with a num block and build a 3-layer stack on base 0 or another empty/small base
  let numBase = 0;
  let numPos = 0;
  for (let b = 0; b < 4; b++) {
    for (let i = sim[b].length - 1; i >= 0; i--) {
      if (TOWER_BLOCKS[sim[b][i]].kind === 'num') {
        numBase = b;
        numPos = i;
        break;
      }
    }
  }
  const dest = (numBase + 1) % 4;
  const dump = (numBase + 2) % 4;
  if (sim[dest].length > 0) {
    const mv: TowerMove = { from: dest, count: sim[dest].length, to: dump, flip: false };
    if (applyMoveToBases(sim, mv)) moves.push(mv);
  }
  // Collect 2 operator blocks onto dest
  for (let needed = 0; needed < 2; needed++) {
    for (let b = 0; b < 4; b++) {
      if (b === dest) continue;
      const topIdx = sim[b].length - 1;
      if (topIdx >= 0 && TOWER_BLOCKS[sim[b][topIdx]].kind !== 'num') {
        const mv: TowerMove = { from: b, count: 1, to: dest, flip: false };
        if (applyMoveToBases(sim, mv)) {
          moves.push(mv);
          break;
        }
      }
    }
  }
  // Move the num block onto dest (unbury if needed)
  for (let b = 0; b < 4; b++) {
    if (b === dest) continue;
    const idx = sim[b].findIndex((id) => TOWER_BLOCKS[id].kind === 'num');
    if (idx !== -1) {
      const above = sim[b].length - 1 - idx;
      if (above > 0) {
        const mv1: TowerMove = { from: b, count: above, to: (dest + 1) % 4 === b ? (dest + 2) % 4 : (dest + 1) % 4, flip: false };
        if (applyMoveToBases(sim, mv1)) moves.push(mv1);
      }
      const mv2: TowerMove = { from: b, count: 1, to: dest, flip: false };
      if (applyMoveToBases(sim, mv2)) moves.push(mv2);
      break;
    }
  }
  void numPos;
  const ev = evaluateTower(sim[dest]);
  return {
    targetNumber: ev?.value ?? 10,
    targetLayers: sim[dest].length >= 2 ? sim[dest].length : 3,
    sampleSolutionMoves: moves,
  };
}

function getEligibleExtraPlayers(state: EquationTowerState): string[] {
  return state.playerIds.filter(
    (pid) =>
      !state.declaredIds.includes(pid) &&
      !state.lockedOutIds.includes(pid) &&
      !state.gaveUpIds.includes(pid)
  );
}

function getNextAlarm(state: EquationTowerState): number {
  if (state.subPhase === 'SEARCH' && state.buzzerEndsAt !== null) {
    return Math.min(state.phaseEndsAt, state.buzzerEndsAt);
  }
  return state.phaseEndsAt;
}

function getPlayerName(players: PlayerProfile[], playerId: string): string {
  return players.find((p) => p.id === playerId)?.name ?? '玩家';
}

function buildRankings(state: EquationTowerState, players: PlayerProfile[]): GameRankEntry[] {
  const sorted = [...players].sort(
    (a, b) => (state.scores[b.id] ?? 0) - (state.scores[a.id] ?? 0)
  );
  let lastScore: number | null = null;
  let lastRank = 1;
  return sorted.map((p, idx) => {
    const score = state.scores[p.id] ?? 0;
    const rank = lastScore !== null && score === lastScore ? lastRank : idx + 1;
    lastScore = score;
    lastRank = rank;
    return {
      playerId: p.id,
      rank,
      rawScore: score,
      note: `總分 ${score} 分`,
    };
  });
}

function enterManipulatePhase(
  state: EquationTowerState,
  players: PlayerProfile[],
  now: number
): string {
  state.subPhase = 'MANIPULATE';
  state.phaseEndsAt = now + MANIPULATE_MS;
  state.preManipulateBases = cloneBases(state.bases);
  state.movesUsed = 0;
  state.buzzerPlayerId = null;
  state.buzzerEndsAt = null;
  const winnerName = state.lowestBidderId ? getPlayerName(players, state.lowestBidderId) : '操作者';
  return `宣告結束，由 ${winnerName} 以 ${state.lowestMoves} 步進行移動操作（限時 60 秒）。`;
}

function finishManipulation(
  state: EquationTowerState,
  players: PlayerProfile[],
  now: number,
  timedOut: boolean
): string {
  const bidderId = state.lowestBidderId ?? state.playerIds[0];
  const bidderName = getPlayerName(players, bidderId);
  const matched = timedOut
    ? null
    : findMatchingTower(state.bases, state.targetLayers, state.targetNumber);

  if (matched) {
    const delta = state.isExtraBid ? 2 : 1;
    state.scores[bidderId] = (state.scores[bidderId] ?? 0) + delta;
    state.lastOutcome = {
      playerId: bidderId,
      success: true,
      delta,
      formulaText: matched.formulaText,
      resultValue: matched.value,
    };
    state.preManipulateBases = null;
    state.subPhase = 'REVEAL';
    state.phaseEndsAt = now + REVEAL_MS;
    return `${bidderName} 完成目標算式（${matched.formulaText}），獲得 +${delta} 分。`;
  }

  // Failed or timed out -> revert bases to pre-manipulation snapshot
  const delta = state.isExtraBid ? -2 : -1;
  state.scores[bidderId] = (state.scores[bidderId] ?? 0) + delta;

  let attemptedFormula = timedOut ? '操作超時，未完成移動' : '未構成指定層數之目標算式';
  let attemptedVal: number | null = null;
  if (!timedOut) {
    for (const stack of state.bases) {
      if (stack.length === state.targetLayers) {
        const ev = evaluateTower(stack);
        if (ev) {
          attemptedFormula = ev.formulaText;
          attemptedVal = ev.value;
          break;
        }
      }
    }
  }

  if (state.preManipulateBases) {
    state.bases = cloneBases(state.preManipulateBases);
  }
  state.preManipulateBases = null;
  state.lastOutcome = {
    playerId: bidderId,
    success: false,
    delta,
    formulaText: attemptedFormula,
    resultValue: attemptedVal,
  };
  state.subPhase = 'REVEAL';
  state.phaseEndsAt = now + REVEAL_MS;
  return `${bidderName} 挑戰失敗（${attemptedFormula}），扣除 ${Math.abs(delta)} 分，積木已復原。`;
}

export const equationTowerCartridge: ServerGameCartridge<EquationTowerState> = {
  id: 'equation_tower',

  init({ players, now }) {
    const playerIds = players.map((p) => p.id);
    const scores: Record<string, number> = {};
    for (const pid of playerIds) scores[pid] = 0;

    const shuffledIds = shuffle(TOWER_BLOCKS.map((b) => b.id));
    const bases: number[][] = [
      shuffledIds.slice(0, 4),
      shuffledIds.slice(4, 8),
      shuffledIds.slice(8, 12),
      shuffledIds.slice(12, 16),
    ];

    const puzzle = generateRoundPuzzle(bases, 1);
    const phaseEndsAt = now + SEARCH_MS;

    return {
      state: {
        round: 1,
        maxRounds: MAX_ROUNDS,
        targetScore: TARGET_SCORE,
        subPhase: 'SEARCH',
        phaseEndsAt,
        searchStartedAt: now,
        playerIds,
        bases,
        preManipulateBases: null,
        targetNumber: puzzle.targetNumber,
        targetLayers: puzzle.targetLayers,
        sampleSolutionMoves: puzzle.sampleSolutionMoves,
        buzzerPlayerId: null,
        buzzerEndsAt: null,
        lowestBidderId: null,
        lowestMoves: null,
        initialBidderId: null,
        isExtraBid: false,
        declaredIds: [],
        gaveUpIds: [],
        lockedOutIds: [],
        movesUsed: 0,
        lastOutcome: null,
        scores,
      },
      finished: false,
      nextAlarmAt: phaseEndsAt,
      announcement: `第 1 回合開始。目標為 ${puzzle.targetLayers} 層算式之塔，運算結果須等於 ${puzzle.targetNumber}。`,
    };
  },

  onAction(state, playerId, action, players, now) {
    if (!state.playerIds.includes(playerId)) {
      return { state, finished: false, nextAlarmAt: getNextAlarm(state) };
    }

    const type = String(action.type ?? '');

    if (state.subPhase === 'SEARCH') {
      if (state.lockedOutIds.includes(playerId) || state.declaredIds.includes(playerId)) {
        return { state, finished: false, nextAlarmAt: getNextAlarm(state) };
      }

      if (type === 'BUZZ') {
        if (state.buzzerPlayerId !== null) {
          return { state, finished: false, nextAlarmAt: getNextAlarm(state) };
        }
        state.buzzerPlayerId = playerId;
        state.buzzerEndsAt = now + BUZZER_MS;
        return {
          state,
          finished: false,
          nextAlarmAt: getNextAlarm(state),
          announcement: `${getPlayerName(players, playerId)} 按下搶答鈴，請於 10 秒內宣告移動步數。`,
        };
      }

      if (type === 'DECLARE') {
        if (state.buzzerPlayerId !== null && state.buzzerPlayerId !== playerId) {
          return { state, finished: false, nextAlarmAt: getNextAlarm(state) };
        }
        const moves = Number(action.moves);
        if (!Number.isInteger(moves) || moves < 1 || moves > MAX_DECLARED_MOVES) {
          return { state, finished: false, nextAlarmAt: getNextAlarm(state) };
        }

        state.buzzerPlayerId = null;
        state.buzzerEndsAt = null;
        state.lowestBidderId = playerId;
        state.lowestMoves = moves;
        state.initialBidderId = playerId;
        state.isExtraBid = false;
        state.declaredIds.push(playerId);

        const eligible = getEligibleExtraPlayers(state);
        if (eligible.length === 0 || moves <= 1) {
          const announcement = enterManipulatePhase(state, players, now);
          return { state, finished: false, nextAlarmAt: getNextAlarm(state), announcement };
        }

        state.subPhase = 'EXTRA_SEARCH';
        state.phaseEndsAt = now + EXTRA_SEARCH_MS;
        return {
          state,
          finished: false,
          nextAlarmAt: getNextAlarm(state),
          announcement: `${getPlayerName(players, playerId)} 率先宣告 ${moves} 步。進入 60 秒追加探索時間，其餘玩家可宣告更低步數或選擇放棄。`,
        };
      }

      return { state, finished: false, nextAlarmAt: getNextAlarm(state) };
    }

    if (state.subPhase === 'EXTRA_SEARCH') {
      if (
        state.declaredIds.includes(playerId) ||
        state.lockedOutIds.includes(playerId) ||
        state.gaveUpIds.includes(playerId)
      ) {
        return { state, finished: false, nextAlarmAt: getNextAlarm(state) };
      }

      if (type === 'DECLARE') {
        const moves = Number(action.moves);
        if (
          !Number.isInteger(moves) ||
          moves < 1 ||
          state.lowestMoves === null ||
          moves >= state.lowestMoves
        ) {
          return { state, finished: false, nextAlarmAt: getNextAlarm(state) };
        }

        state.lowestBidderId = playerId;
        state.lowestMoves = moves;
        state.isExtraBid = true;
        state.declaredIds.push(playerId);

        const remaining = getEligibleExtraPlayers(state);
        if (remaining.length === 0 || moves <= 1) {
          const announcement = enterManipulatePhase(state, players, now);
          return { state, finished: false, nextAlarmAt: getNextAlarm(state), announcement };
        }

        return {
          state,
          finished: false,
          nextAlarmAt: getNextAlarm(state),
          announcement: `${getPlayerName(players, playerId)} 追加宣告更低步數：${moves} 步。`,
        };
      }

      if (type === 'GIVE_UP') {
        state.gaveUpIds.push(playerId);
        const remaining = getEligibleExtraPlayers(state);
        if (remaining.length === 0) {
          const announcement = enterManipulatePhase(state, players, now);
          return { state, finished: false, nextAlarmAt: getNextAlarm(state), announcement };
        }
        return { state, finished: false, nextAlarmAt: getNextAlarm(state) };
      }

      return { state, finished: false, nextAlarmAt: getNextAlarm(state) };
    }

    if (state.subPhase === 'MANIPULATE') {
      if (playerId !== state.lowestBidderId || type !== 'MOVE') {
        return { state, finished: false, nextAlarmAt: getNextAlarm(state) };
      }

      const move: TowerMove = {
        from: Number(action.from),
        count: Number(action.count),
        to: Number(action.to),
        flip: Boolean(action.flip),
      };

      if (!applyMoveToBases(state.bases, move)) {
        return { state, finished: false, nextAlarmAt: getNextAlarm(state) };
      }

      state.movesUsed += 1;

      if (state.lowestMoves !== null && state.movesUsed >= state.lowestMoves) {
        const announcement = finishManipulation(state, players, now, false);
        return { state, finished: false, nextAlarmAt: getNextAlarm(state), announcement };
      }

      return { state, finished: false, nextAlarmAt: getNextAlarm(state) };
    }

    return { state, finished: false, nextAlarmAt: getNextAlarm(state) };
  },

  runBots(state, bots, allPlayers, now) {
    if (bots.length === 0) {
      return { state, finished: false, nextAlarmAt: getNextAlarm(state) };
    }

    if (state.subPhase === 'SEARCH') {
      // If a bot already buzzed, immediately declare
      if (state.buzzerPlayerId) {
        const buzzingBot = bots.find((b) => b.id === state.buzzerPlayerId);
        if (buzzingBot) {
          const baseLen = Math.max(1, state.sampleSolutionMoves.length);
          const declared = Math.min(MAX_DECLARED_MOVES, baseLen + (Math.random() < 0.45 ? 1 : 0));
          return this.onAction(
            state,
            buzzingBot.id,
            { type: 'DECLARE', moves: declared },
            allPlayers,
            now
          );
        }
        return { state, finished: false, nextAlarmAt: getNextAlarm(state) };
      }

      const hasHuman = allPlayers.some((p) => !p.isBot);
      const elapsed = now - state.searchStartedAt;
      if (hasHuman && elapsed < 15_000) {
        return { state, finished: false, nextAlarmAt: getNextAlarm(state) };
      }

      const eligibleBots = bots.filter(
        (b) => !state.lockedOutIds.includes(b.id) && !state.declaredIds.includes(b.id)
      );
      if (eligibleBots.length > 0 && (!hasHuman || Math.random() < 0.35)) {
        const chosenBot = eligibleBots[Math.floor(Math.random() * eligibleBots.length)];
        const baseLen = Math.max(1, state.sampleSolutionMoves.length);
        const declared = Math.min(MAX_DECLARED_MOVES, baseLen + (Math.random() < 0.55 ? 1 : 0));
        return this.onAction(
          state,
          chosenBot.id,
          { type: 'DECLARE', moves: declared },
          allPlayers,
          now
        );
      }

      return { state, finished: false, nextAlarmAt: getNextAlarm(state) };
    }

    if (state.subPhase === 'EXTRA_SEARCH') {
      let lastRes: ReturnType<ServerGameCartridge<EquationTowerState>['onAction']> = {
        state,
        finished: false,
        nextAlarmAt: getNextAlarm(state),
      };

      for (const bot of bots) {
        if (state.subPhase !== 'EXTRA_SEARCH') return lastRes;
        if (
          state.declaredIds.includes(bot.id) ||
          state.lockedOutIds.includes(bot.id) ||
          state.gaveUpIds.includes(bot.id)
        ) {
          continue;
        }

        const optimal = Math.max(1, state.sampleSolutionMoves.length);
        if (state.lowestMoves !== null && optimal < state.lowestMoves && Math.random() < 0.5) {
          lastRes = this.onAction(
            state,
            bot.id,
            { type: 'DECLARE', moves: optimal },
            allPlayers,
            now
          );
        } else {
          lastRes = this.onAction(state, bot.id, { type: 'GIVE_UP' }, allPlayers, now);
        }
      }

      return lastRes;
    }

    if (state.subPhase === 'MANIPULATE') {
      const bot = bots.find((b) => b.id === state.lowestBidderId);
      if (!bot || state.lowestMoves === null) {
        return { state, finished: false, nextAlarmAt: getNextAlarm(state) };
      }

      const canSucceed =
        state.sampleSolutionMoves.length <= state.lowestMoves && Math.random() < 0.72;
      let lastRes: ReturnType<ServerGameCartridge<EquationTowerState>['onAction']> = {
        state,
        finished: false,
        nextAlarmAt: getNextAlarm(state),
      };

      if (canSucceed) {
        for (const mv of state.sampleSolutionMoves) {
          if (state.subPhase !== 'MANIPULATE') return lastRes;
          lastRes = this.onAction(state, bot.id, { type: 'MOVE', ...mv }, allPlayers, now);
        }
        // Pad any extra declared moves using a single-block same-base flip (preserving tower state)
        while (state.subPhase === 'MANIPULATE') {
          const nonEmptyIdx = state.bases.findIndex((b) => b.length > 0);
          if (nonEmptyIdx === -1) break;
          lastRes = this.onAction(
            state,
            bot.id,
            { type: 'MOVE', from: nonEmptyIdx, count: 1, to: nonEmptyIdx, flip: true },
            allPlayers,
            now
          );
        }
        return lastRes;
      }

      // Realistic ~28% blunder attempt
      while (state.subPhase === 'MANIPULATE') {
        const nonEmpty = [0, 1, 2, 3].filter((idx) => state.bases[idx].length > 0);
        if (nonEmpty.length === 0) break;
        const from = nonEmpty[Math.floor(Math.random() * nonEmpty.length)];
        const count = 1 + Math.floor(Math.random() * state.bases[from].length);
        const to = (from + 1 + Math.floor(Math.random() * 3)) % 4;
        lastRes = this.onAction(
          state,
          bot.id,
          { type: 'MOVE', from, count, to, flip: Math.random() < 0.5 },
          allPlayers,
          now
        );
      }
      return lastRes;
    }

    return { state, finished: false, nextAlarmAt: getNextAlarm(state) };
  },

  onAlarm(state, players, now) {
    // Handle 10s buzzer expiration first
    if (
      state.subPhase === 'SEARCH' &&
      state.buzzerPlayerId !== null &&
      state.buzzerEndsAt !== null &&
      now >= state.buzzerEndsAt
    ) {
      const timedOutId = state.buzzerPlayerId;
      if (!state.lockedOutIds.includes(timedOutId)) {
        state.lockedOutIds.push(timedOutId);
      }
      state.buzzerPlayerId = null;
      state.buzzerEndsAt = null;

      const allLocked = state.playerIds.every((pid) => state.lockedOutIds.includes(pid));
      if (allLocked) {
        state.lastOutcome = null;
        state.subPhase = 'REVEAL';
        state.phaseEndsAt = now + REVEAL_MS;
        return {
          state,
          finished: false,
          nextAlarmAt: state.phaseEndsAt,
          announcement: '所有玩家皆已失去本回合宣告資格，即將進入下一回合。',
        };
      }

      return {
        state,
        finished: false,
        nextAlarmAt: getNextAlarm(state),
        announcement: `${getPlayerName(players, timedOutId)} 未於 10 秒內宣告步數，本回合失去宣告資格。`,
      };
    }

    if (now < state.phaseEndsAt) {
      return { state, finished: false, nextAlarmAt: getNextAlarm(state) };
    }

    if (state.subPhase === 'SEARCH') {
      state.buzzerPlayerId = null;
      state.buzzerEndsAt = null;
      state.lastOutcome = null;
      state.subPhase = 'REVEAL';
      state.phaseEndsAt = now + REVEAL_MS;
      return {
        state,
        finished: false,
        nextAlarmAt: state.phaseEndsAt,
        announcement: '探索時間結束且無人宣告步數，本回合無人得分。',
      };
    }

    if (state.subPhase === 'EXTRA_SEARCH') {
      const announcement = enterManipulatePhase(state, players, now);
      return { state, finished: false, nextAlarmAt: state.phaseEndsAt, announcement };
    }

    if (state.subPhase === 'MANIPULATE') {
      const announcement = finishManipulation(state, players, now, true);
      return { state, finished: false, nextAlarmAt: state.phaseEndsAt, announcement };
    }

    // REVEAL finished -> check win condition or start next round
    const someoneReachedTarget = state.playerIds.some(
      (pid) => (state.scores[pid] ?? 0) >= state.targetScore
    );
    if (someoneReachedTarget || state.round >= state.maxRounds) {
      return {
        state,
        finished: true,
        nextAlarmAt: null,
        rankings: buildRankings(state, players),
        announcement: someoneReachedTarget
          ? `已有玩家率先達成 ${state.targetScore} 分，算式之塔結束。`
          : '算式之塔已達最高回合數，以下為最終排名。',
      };
    }

    state.round += 1;
    const nextPuzzle = generateRoundPuzzle(state.bases, state.round);
    state.subPhase = 'SEARCH';
    state.searchStartedAt = now;
    state.phaseEndsAt = now + SEARCH_MS;
    state.targetNumber = nextPuzzle.targetNumber;
    state.targetLayers = nextPuzzle.targetLayers;
    state.sampleSolutionMoves = nextPuzzle.sampleSolutionMoves;
    state.buzzerPlayerId = null;
    state.buzzerEndsAt = null;
    state.lowestBidderId = null;
    state.lowestMoves = null;
    state.initialBidderId = null;
    state.isExtraBid = false;
    state.declaredIds = [];
    state.gaveUpIds = [];
    state.lockedOutIds = [];
    state.movesUsed = 0;
    state.lastOutcome = null;

    return {
      state,
      finished: false,
      nextAlarmAt: state.phaseEndsAt,
      announcement: `第 ${state.round} 回合開始（積木狀態延續）。目標為 ${nextPuzzle.targetLayers} 層算式之塔，運算結果須等於 ${nextPuzzle.targetNumber}。`,
    };
  },

  projectPublic(state) {
    return {
      round: state.round,
      maxRounds: state.maxRounds,
      targetScore: state.targetScore,
      subPhase: state.subPhase,
      phaseEndsAt: state.phaseEndsAt,
      bases: state.bases.map((stack) => stack.map((id) => TOWER_BLOCKS[id])),
      targetNumber: state.targetNumber,
      targetLayers: state.targetLayers,
      buzzerPlayerId: state.buzzerPlayerId,
      buzzerEndsAt: state.buzzerEndsAt,
      lowestBidderId: state.lowestBidderId,
      lowestMoves: state.lowestMoves,
      isExtraBid: state.isExtraBid,
      declaredIds: state.declaredIds,
      gaveUpIds: state.gaveUpIds,
      lockedOutIds: state.lockedOutIds,
      movesUsed: state.movesUsed,
      lastOutcome: state.subPhase === 'REVEAL' ? state.lastOutcome : null,
      scores: state.scores,
    };
  },

  projectPrivate(state, playerId) {
    const alreadyDeclared = state.declaredIds.includes(playerId);
    const isLocked = state.lockedOutIds.includes(playerId);
    const hasGaveUp = state.gaveUpIds.includes(playerId);

    let canDeclare = false;
    if (!alreadyDeclared && !isLocked && !hasGaveUp) {
      if (state.subPhase === 'SEARCH') {
        canDeclare = state.buzzerPlayerId === null || state.buzzerPlayerId === playerId;
      } else if (state.subPhase === 'EXTRA_SEARCH') {
        canDeclare = state.lowestMoves !== null && state.lowestMoves > 1;
      }
    }

    return {
      canDeclare,
      hasGaveUp,
      isManipulator: state.subPhase === 'MANIPULATE' && state.lowestBidderId === playerId,
    };
  },

  forceFinish(state, players) {
    return {
      state,
      finished: true,
      nextAlarmAt: null,
      rankings: buildRankings(state, players),
    };
  },
};
