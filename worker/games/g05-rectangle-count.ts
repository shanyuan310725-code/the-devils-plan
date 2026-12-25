import type { PlayerProfile } from '../../shared/types.ts';
import type { GameRankEntry, ServerGameCartridge } from './types.ts';

export interface RectCoords {
  r1: number;
  c1: number;
  r2: number;
  c2: number;
}

export interface RectWrongAttempt {
  playerId: string;
  guess: number | null; // null = 10s buzz timeout
  at: number;
}

export interface RectangleCountState {
  round: number;
  maxRounds: number;
  subPhase: 'OPEN' | 'BUZZED' | 'REVEAL';
  phaseStartedAt: number;
  phaseEndsAt: number;
  remainingOpenMs: number;
  rows: number;
  cols: number;
  seedCode: string;
  grid: Array<Array<number | null>>;
  targetSum: number;
  exactAnswer: number;
  solutionRects: RectCoords[];
  buzzerId: string | null;
  buzzStartedAt: number | null;
  buzzEndsAt: number | null;
  wrongAttempts: RectWrongAttempt[];
  wrongIds: string[];
  roundWinnerId: string | null;
  scores: Record<string, number>; // wins count (e.g. 0 勝 / 1 勝)
  solveSpeedTotalMs: Record<string, number>;
}

const OPEN_DURATION_MS = 120_000;
const BUZZ_DURATION_MS = 10_000;
const REVEAL_DURATION_MS = 6_000;

function randomSeedCode(): string {
  const chars = 'ABCDEFGHJKLMNPQRSTUVWXYZ23456789';
  let out = '';
  for (let i = 0; i < 7; i++) {
    out += chars[Math.floor(Math.random() * chars.length)];
  }
  return out;
}

/**
 * Counts all axis-aligned sub-rectangles whose cell sum equals `targetSum`.
 * Matches devilsplan.jaehan.blog rules:
 * - `null` = hole (no cell exists): any rectangle covering a hole is INVALID.
 * - `0` = blank cell (visible empty tile): allowed inside rectangles, contributes 0.
 * - `> 0` = number cell: contributes its face value.
 * - 1x1 tiles and squares are valid rectangles.
 */
export function findMatchingRects(
  grid: Array<Array<number | null>>,
  targetSum: number
): RectCoords[] {
  const rows = grid.length;
  const cols = grid[0]?.length ?? 0;
  const rects: RectCoords[] = [];
  for (let r1 = 0; r1 < rows; r1++) {
    for (let r2 = r1; r2 < rows; r2++) {
      for (let c1 = 0; c1 < cols; c1++) {
        for (let c2 = c1; c2 < cols; c2++) {
          let sum = 0;
          let hasHole = false;
          for (let r = r1; r <= r2; r++) {
            for (let c = c1; c <= c2; c++) {
              const v = grid[r][c];
              if (v === null) {
                hasHole = true;
                break;
              }
              sum += v;
            }
            if (hasHole) break;
          }
          if (!hasHole && sum === targetSum) {
            rects.push({ r1, c1, r2, c2 });
          }
        }
      }
    }
  }
  return rects;
}

export function generateRectanglePuzzle(round: number): {
  rows: number;
  cols: number;
  seedCode: string;
  grid: Array<Array<number | null>>;
  targetSum: number;
  exactAnswer: number;
  solutionRects: RectCoords[];
} {
  const rows = round === 1 ? 5 : round === 2 ? 5 : 6;
  const cols = round === 1 ? 5 : 6;
  const targetChoices =
    round === 1 ? [6, 7, 8, 9, 10] : round === 2 ? [8, 9, 10, 11, 12] : [9, 10, 11, 12, 14];

  for (let attempt = 0; attempt < 60; attempt++) {
    const shapeMode = attempt < 40 ? attempt % 4 : 3;
    const targetSum = targetChoices[Math.floor(Math.random() * targetChoices.length)];
    // `null` = hole (forbidden), `0` = visible blank tile (allowed), `1..6` = number
    const grid: Array<Array<number | null>> = Array.from({ length: rows }, () =>
      Array.from({ length: cols }, () => null)
    );

    if (shapeMode === 0) {
      // Staircase silhouette with `null` holes outside the stairs; uses every row & col
      const flipC = Math.random() < 0.5;
      const uniformRoll = Math.random() < 0.3;
      const colSlack = Math.max(0, cols - rows);
      for (let r = 0; r < rows; r++) {
        for (let c = 0; c < cols; c++) {
          const active = flipC ? r + c >= rows - 1 : c <= r + colSlack;
          if (active) {
            if (uniformRoll) {
              grid[r][c] = 2;
            } else {
              grid[r][c] = Math.random() < 0.14 ? 0 : 1 + Math.floor(Math.random() * 5);
            }
          }
        }
      }
    } else if (shapeMode === 1) {
      // Architectural diamond / cross cluster with open `null` corners and visible blank cells inside
      const cr = (rows - 1) / 2;
      const cc = (cols - 1) / 2;
      const maxDist = (rows + cols) * 0.38;
      for (let r = 0; r < rows; r++) {
        for (let c = 0; c < cols; c++) {
          const dist = Math.abs(r - cr) + Math.abs(c - cc);
          if (dist <= maxDist) {
            grid[r][c] = Math.random() < 0.18 ? 0 : 1 + Math.floor(Math.random() * 6);
          }
        }
      }
    } else if (shapeMode === 2) {
      // Sculpted rectangular frame with a clean hollow `null` center void
      const voidR1 = Math.floor(rows / 2) - (rows >= 6 ? 1 : 0);
      const voidR2 = Math.floor(rows / 2);
      const voidC1 = Math.floor(cols / 2) - (cols >= 6 ? 1 : 0);
      const voidC2 = Math.floor(cols / 2);
      for (let r = 0; r < rows; r++) {
        for (let c = 0; c < cols; c++) {
          const isCenterVoid = r >= voidR1 && r <= voidR2 && c >= voidC1 && c <= voidC2;
          if (!isCenterVoid) {
            grid[r][c] = Math.random() < 0.16 ? 0 : 1 + Math.floor(Math.random() * 5);
          }
        }
      }
    } else {
      // Full rectangular board (zero holes) with visible blank cells (`0`) & numbers (`1..6`)
      for (let r = 0; r < rows; r++) {
        for (let c = 0; c < cols; c++) {
          grid[r][c] = Math.random() < 0.3 ? 0 : 1 + Math.floor(Math.random() * 6);
        }
      }
    }

    // Guarantee every outer row & column has at least one visible cell (no invisible empty strips)
    const rowHasCell = grid.every((row) => row.some((v) => v !== null));
    const colHasCell = Array.from({ length: cols }, (_, c) =>
      grid.some((row) => row[c] !== null)
    ).every(Boolean);
    if (!rowHasCell || !colHasCell) continue;

    const rects = findMatchingRects(grid, targetSum);
    if (rects.length >= 4 && rects.length <= 22) {
      return {
        rows,
        cols,
        seedCode: randomSeedCode(),
        grid,
        targetSum,
        exactAnswer: rects.length,
        solutionRects: rects,
      };
    }
  }

  // Deterministic sculpted fallback: 5x5 staircase with `null` holes, exactAnswer = 9
  const fallbackGrid: Array<Array<number | null>> = [
    [null, null, null, null, 2],
    [null, null, null, null, 2],
    [null, null, null, 2, 2],
    [null, 2, 2, 2, 2],
    [2, 2, 2, 2, 2],
  ];
  const fallbackRects = findMatchingRects(fallbackGrid, 8);
  return {
    rows: 5,
    cols: 5,
    seedCode: randomSeedCode(),
    grid: fallbackGrid,
    targetSum: 8,
    exactAnswer: fallbackRects.length,
    solutionRects: fallbackRects,
  };
}

function buildRankings(state: RectangleCountState, players: PlayerProfile[]): GameRankEntry[] {
  return [...players]
    .sort((a, b) => {
      const sDiff = (state.scores[b.id] ?? 0) - (state.scores[a.id] ?? 0);
      if (sDiff !== 0) return sDiff;
      return (state.solveSpeedTotalMs[a.id] ?? 0) - (state.solveSpeedTotalMs[b.id] ?? 0);
    })
    .map((p, idx) => ({
      playerId: p.id,
      rank: idx + 1,
      rawScore: state.scores[p.id] ?? 0,
      note: `${state.scores[p.id] ?? 0} 勝`,
    }));
}

function resolveWrongBuzz(
  state: RectangleCountState,
  playerId: string,
  guess: number | null,
  players: PlayerProfile[],
  now: number
): string {
  const actorName = players.find((p) => p.id === playerId)?.name ?? '玩家';
  state.wrongAttempts.push({ playerId, guess, at: now });
  if (!state.wrongIds.includes(playerId)) {
    state.wrongIds.push(playerId);
  }
  state.buzzerId = null;
  state.buzzStartedAt = null;
  state.buzzEndsAt = null;

  const reason =
    guess === null ? `${actorName} 搶答超時（10 秒未作答）` : `${actorName} 作答「${guess}」錯誤`;

  if (state.wrongIds.length >= players.length) {
    state.subPhase = 'REVEAL';
    state.phaseStartedAt = now;
    state.phaseEndsAt = now + REVEAL_DURATION_MS;
    return `${reason}，全體皆未答對，公開正解（${state.exactAnswer} 個）。`;
  }

  state.subPhase = 'OPEN';
  state.phaseStartedAt = now;
  state.phaseEndsAt = now + Math.max(5_000, state.remainingOpenMs);
  return `${reason}，本題無法再作答；其餘玩家可繼續搶答。`;
}

export const rectangleCountCartridge: ServerGameCartridge<RectangleCountState> = {
  id: 'rectangle_count',

  init({ players, now }) {
    const puzzle = generateRectanglePuzzle(1);
    const scores: Record<string, number> = {};
    const solveSpeedTotalMs: Record<string, number> = {};
    for (const p of players) {
      scores[p.id] = 0;
      solveSpeedTotalMs[p.id] = 0;
    }
    const endsAt = now + OPEN_DURATION_MS;
    return {
      state: {
        round: 1,
        maxRounds: 3,
        subPhase: 'OPEN',
        phaseStartedAt: now,
        phaseEndsAt: endsAt,
        remainingOpenMs: OPEN_DURATION_MS,
        ...puzzle,
        buzzerId: null,
        buzzStartedAt: null,
        buzzEndsAt: null,
        wrongAttempts: [],
        wrongIds: [],
        roundWinnerId: null,
        scores,
        solveSpeedTotalMs,
      },
      finished: false,
      nextAlarmAt: endsAt,
      announcement: `數長方形第 1 題開始，請找出總和等於 ${puzzle.targetSum} 的長方形個數。`,
    };
  },

  onAction(state, playerId, action, players, now) {
    const type = String(action.type ?? (action.guess !== undefined ? 'ANSWER' : 'BUZZ'));

    if (type === 'BUZZ') {
      if (state.subPhase !== 'OPEN') {
        return { state, finished: false, nextAlarmAt: state.phaseEndsAt };
      }
      if (state.wrongIds.includes(playerId)) {
        return { state, finished: false, nextAlarmAt: state.phaseEndsAt };
      }
      state.remainingOpenMs = Math.max(5_000, state.phaseEndsAt - now);
      state.subPhase = 'BUZZED';
      state.buzzerId = playerId;
      state.buzzStartedAt = now;
      state.buzzEndsAt = now + BUZZ_DURATION_MS;
      state.phaseStartedAt = now;
      state.phaseEndsAt = state.buzzEndsAt;
      const actorName = players.find((p) => p.id === playerId)?.name ?? '玩家';
      return {
        state,
        finished: false,
        nextAlarmAt: state.phaseEndsAt,
        announcement: `${actorName} 按下搶答鈕，須於 10 秒內輸入答案。`,
      };
    }

    if (type === 'ANSWER') {
      const guess = Math.floor(Number(action.guess));
      if (!Number.isFinite(guess) || guess < 0 || guess > 999) {
        return { state, finished: false, nextAlarmAt: state.phaseEndsAt };
      }

      // Allow direct answer if player is current buzzer OR if OPEN and not yet eliminated
      if (state.subPhase === 'OPEN') {
        if (state.wrongIds.includes(playerId)) {
          return { state, finished: false, nextAlarmAt: state.phaseEndsAt };
        }
        state.remainingOpenMs = Math.max(5_000, state.phaseEndsAt - now);
        state.buzzerId = playerId;
      } else if (state.subPhase === 'BUZZED') {
        if (state.buzzerId !== playerId) {
          return { state, finished: false, nextAlarmAt: state.phaseEndsAt };
        }
      } else {
        return { state, finished: false, nextAlarmAt: state.phaseEndsAt };
      }

      if (guess === state.exactAnswer) {
        const actorName = players.find((p) => p.id === playerId)?.name ?? '玩家';
        state.scores[playerId] = (state.scores[playerId] ?? 0) + 1;
        state.solveSpeedTotalMs[playerId] =
          (state.solveSpeedTotalMs[playerId] ?? 0) +
          Math.max(0, OPEN_DURATION_MS - state.remainingOpenMs);
        state.roundWinnerId = playerId;
        state.buzzerId = null;
        state.buzzStartedAt = null;
        state.buzzEndsAt = null;
        state.subPhase = 'REVEAL';
        state.phaseStartedAt = now;
        state.phaseEndsAt = now + REVEAL_DURATION_MS;
        return {
          state,
          finished: false,
          nextAlarmAt: state.phaseEndsAt,
          announcement: `${actorName} 答對（${state.exactAnswer} 個）！獲得 1 勝。`,
        };
      }

      const announcement = resolveWrongBuzz(state, playerId, guess, players, now);
      return {
        state,
        finished: false,
        nextAlarmAt: state.phaseEndsAt,
        announcement,
      };
    }

    return { state, finished: false, nextAlarmAt: state.phaseEndsAt };
  },

  runBots(state, bots, allPlayers, now) {
    if (state.subPhase === 'REVEAL') {
      return { state, finished: false, nextAlarmAt: state.phaseEndsAt };
    }

    // If a bot currently holds the buzzer, answer quickly
    if (state.subPhase === 'BUZZED' && state.buzzerId) {
      const activeBot = bots.find((b) => b.id === state.buzzerId);
      if (activeBot && now - (state.buzzStartedAt ?? now) >= 1_200) {
        const accurate = Math.random() < 0.62;
        const delta = Math.random() < 0.5 ? -1 : 1;
        const guess = accurate ? state.exactAnswer : Math.max(1, state.exactAnswer + delta);
        return this.onAction(state, activeBot.id, { type: 'ANSWER', guess }, allPlayers, now);
      }
      return { state, finished: false, nextAlarmAt: state.phaseEndsAt };
    }

    // In OPEN phase: wait briefly if humans are still eligible so humans can count
    const humansEligible = allPlayers.some(
      (p) => !p.isBot && !state.wrongIds.includes(p.id)
    );
    const elapsed = now - state.phaseStartedAt;
    if (humansEligible && elapsed < 7_000) {
      return { state, finished: false, nextAlarmAt: state.phaseEndsAt };
    }

    const eligibleBots = bots.filter((b) => !state.wrongIds.includes(b.id));
    if (eligibleBots.length === 0) {
      return { state, finished: false, nextAlarmAt: state.phaseEndsAt };
    }

    const chance = humansEligible ? 0.16 : 0.65;
    if (Math.random() < chance) {
      const picker = eligibleBots[Math.floor(Math.random() * eligibleBots.length)];
      return this.onAction(state, picker.id, { type: 'BUZZ' }, allPlayers, now);
    }

    return { state, finished: false, nextAlarmAt: state.phaseEndsAt };
  },

  onAlarm(state, players, now) {
    if (now < state.phaseEndsAt) {
      return { state, finished: false, nextAlarmAt: state.phaseEndsAt };
    }

    if (state.subPhase === 'BUZZED' && state.buzzerId) {
      const announcement = resolveWrongBuzz(state, state.buzzerId, null, players, now);
      return {
        state,
        finished: false,
        nextAlarmAt: state.phaseEndsAt,
        announcement,
      };
    }

    if (state.subPhase === 'OPEN') {
      state.subPhase = 'REVEAL';
      state.phaseStartedAt = now;
      state.phaseEndsAt = now + REVEAL_DURATION_MS;
      return {
        state,
        finished: false,
        nextAlarmAt: state.phaseEndsAt,
        announcement: `時間結束，本題正解為 ${state.exactAnswer} 個長方形。`,
      };
    }

    if (state.round >= state.maxRounds) {
      return {
        state,
        finished: true,
        nextAlarmAt: null,
        rankings: buildRankings(state, players),
        announcement: '數長方形全部題目結束，正在結算最終名次。',
      };
    }

    const nextRound = state.round + 1;
    const puzzle = generateRectanglePuzzle(nextRound);
    state.round = nextRound;
    state.subPhase = 'OPEN';
    state.phaseStartedAt = now;
    state.phaseEndsAt = now + OPEN_DURATION_MS;
    state.remainingOpenMs = OPEN_DURATION_MS;
    state.rows = puzzle.rows;
    state.cols = puzzle.cols;
    state.seedCode = puzzle.seedCode;
    state.grid = puzzle.grid;
    state.targetSum = puzzle.targetSum;
    state.exactAnswer = puzzle.exactAnswer;
    state.solutionRects = puzzle.solutionRects;
    state.buzzerId = null;
    state.buzzStartedAt = null;
    state.buzzEndsAt = null;
    state.wrongAttempts = [];
    state.wrongIds = [];
    state.roundWinnerId = null;
    return {
      state,
      finished: false,
      nextAlarmAt: state.phaseEndsAt,
      announcement: `數長方形第 ${nextRound} 題開始，目標數字：${puzzle.targetSum}。`,
    };
  },

  projectPublic(state) {
    return {
      round: state.round,
      maxRounds: state.maxRounds,
      subPhase: state.subPhase,
      phaseStartedAt: state.phaseStartedAt,
      phaseEndsAt: state.phaseEndsAt,
      rows: state.rows,
      cols: state.cols,
      seedCode: state.seedCode,
      grid: state.grid,
      targetSum: state.targetSum,
      buzzerId: state.buzzerId,
      buzzStartedAt: state.buzzStartedAt,
      buzzEndsAt: state.buzzEndsAt,
      wrongAttempts: state.wrongAttempts,
      wrongIds: state.wrongIds,
      roundWinnerId: state.roundWinnerId,
      exactAnswer: state.subPhase === 'REVEAL' ? state.exactAnswer : null,
      solutionRects: state.subPhase === 'REVEAL' ? state.solutionRects : null,
      scores: state.scores,
    };
  },

  projectPrivate(state, playerId) {
    return {
      lockedOut: state.wrongIds.includes(playerId),
      isBuzzer: state.subPhase === 'BUZZED' && state.buzzerId === playerId,
      myWins: state.scores[playerId] ?? 0,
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
