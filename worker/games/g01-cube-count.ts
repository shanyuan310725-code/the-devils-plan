import type { PlayerProfile } from '../../shared/types.ts';
import type { GameRankEntry, ServerGameCartridge } from './types.ts';

export interface CubeSolveRecord {
  playerId: string;
  rank: number;
  elapsedMs: number;
  points: number;
}

export interface CubeCountState {
  round: number;
  maxRounds: number;
  subPhase: 'PLAY' | 'REVEAL';
  phaseStartedAt: number;
  phaseEndsAt: number;
  gridSize: number;
  maxHeight: number;
  seedCode: string;
  heights: number[][]; // solid column stacks from floor (0..maxHeight), zero hollow voids
  targetCount: number;
  solvedOrder: CubeSolveRecord[];
  solvedAt: Record<string, number>;
  lockedUntil: Record<string, number>;
  lastGuess: Record<string, number>;
  wrongCount: Record<string, number>;
  scores: Record<string, number>;
  suddenDeathTriggered: boolean;
}

const PLAY_DURATION_MS = 120_000;
const SUDDEN_DEATH_MS = 20_000;
const WRONG_LOCK_MS = 20_000;
const REVEAL_DURATION_MS = 5_500;

function randomSeedCode(): string {
  const chars = 'ABCDEFGHJKLMNPQRSTUVWXYZ23456789';
  let out = '';
  for (let i = 0; i < 7; i++) {
    out += chars[Math.floor(Math.random() * chars.length)];
  }
  return out;
}

function generateSculptedVoxelPuzzle(round: number): {
  gridSize: number;
  maxHeight: number;
  seedCode: string;
  heights: number[][];
  targetCount: number;
} {
  const gridSize = round === 1 ? 5 : round === 2 ? 6 : 7;
  const maxHeight = round === 1 ? 4 : round === 2 ? 5 : 6;
  const heights: number[][] = Array.from({ length: gridSize }, () =>
    Array.from({ length: gridSize }, () => 1)
  );

  const template = Math.floor(Math.random() * 4);
  const center = (gridSize - 1) / 2;

  if (template === 0) {
    // Stepped Courtyard Monolith (like devilsplan.jaehan.blog mobile ref)
    const rimH = maxHeight;
    const innerH = Math.max(1, maxHeight - 2);
    const trenchRow = Math.floor(gridSize / 2) + 1;
    for (let r = 0; r < gridSize; r++) {
      for (let c = 0; c < gridSize; c++) {
        const isEdge = r === 0 || r === gridSize - 1 || c === 0 || c === gridSize - 1;
        let h = isEdge ? rimH : innerH;
        if (r === trenchRow && c > 0 && c < gridSize - 1) {
          h = Math.max(1, rimH - 1);
        }
        if (Math.random() < 0.2) {
          h = Math.max(1, Math.min(maxHeight, h + (Math.random() < 0.5 ? -1 : 1)));
        }
        heights[r][c] = h;
      }
    }
    // Optional front notch for silhouette variety
    const notchCol = Math.floor(Math.random() * (gridSize - 2)) + 1;
    heights[gridSize - 1][notchCol] = Math.max(1, rimH - 2);
  } else if (template === 1) {
    // Tiered Pyramid with Front Ridge (like devilsplan.jaehan.blog desktop ref)
    for (let r = 0; r < gridSize; r++) {
      for (let c = 0; c < gridSize; c++) {
        const dist = Math.max(Math.abs(r - center), Math.abs(c - center));
        let h = Math.max(1, Math.round(maxHeight - dist));
        if (r === gridSize - 2 && c >= 1 && c <= gridSize - 2) {
          h = Math.max(h, 2);
        }
        if (Math.random() < 0.16 && h > 1) {
          h = Math.max(1, h - 1);
        }
        heights[r][c] = Math.min(maxHeight, h);
      }
    }
    // Crown peak
    const peakR = Math.floor(center);
    const peakC = Math.floor(center);
    heights[peakR][peakC] = maxHeight;
  } else if (template === 2) {
    // Dual-Tower Plaza with Carved Corner
    for (let r = 0; r < gridSize; r++) {
      for (let c = 0; c < gridSize; c++) {
        let h = 1;
        if (r <= 1 && c <= 1) h = maxHeight;
        else if (r >= gridSize - 2 && c >= gridSize - 2) h = Math.max(2, maxHeight - 1);
        else if (r === c || r + c === gridSize - 1) h = Math.max(2, Math.floor(maxHeight * 0.65));
        else if (Math.random() < 0.38) h = Math.min(maxHeight - 1, 2 + Math.floor(Math.random() * 2));
        heights[r][c] = h;
      }
    }
    // Carve 1-3 empty perimeter cells so base isn't always a full square
    heights[0][gridSize - 1] = 0;
    if (Math.random() < 0.6) heights[gridSize - 1][0] = 0;
  } else {
    // Twin Staircase Terraces
    const flip = Math.random() < 0.5;
    for (let r = 0; r < gridSize; r++) {
      for (let c = 0; c < gridSize; c++) {
        const idx = flip ? r : c;
        const step = Math.max(
          1,
          Math.min(maxHeight, Math.ceil(((gridSize - idx) / gridSize) * maxHeight))
        );
        const mod = (r + c) % 3 === 0 && step > 1 && Math.random() < 0.4 ? -1 : 0;
        heights[r][c] = Math.max(1, step + mod);
      }
    }
    // Carve an asymmetric front corner step
    heights[gridSize - 1][gridSize - 1] = 0;
    if (gridSize >= 6) heights[gridSize - 1][gridSize - 2] = 0;
  }

  let total = 0;
  for (let r = 0; r < gridSize; r++) {
    for (let c = 0; c < gridSize; c++) {
      total += heights[r][c];
    }
  }

  return {
    gridSize,
    maxHeight,
    seedCode: randomSeedCode(),
    heights,
    targetCount: total,
  };
}

function buildRankings(state: CubeCountState, players: PlayerProfile[]): GameRankEntry[] {
  return [...players]
    .sort((a, b) => {
      const sDiff = (state.scores[b.id] ?? 0) - (state.scores[a.id] ?? 0);
      if (sDiff !== 0) return sDiff;
      const aTime = state.solvedAt[a.id] ?? Number.MAX_SAFE_INTEGER;
      const bTime = state.solvedAt[b.id] ?? Number.MAX_SAFE_INTEGER;
      return aTime - bTime;
    })
    .map((p, idx) => ({
      playerId: p.id,
      rank: idx + 1,
      rawScore: state.scores[p.id] ?? 0,
      note: `${state.scores[p.id] ?? 0} 分`,
    }));
}

export const cubeCountCartridge: ServerGameCartridge<CubeCountState> = {
  id: 'cube_count',

  init({ players, now }) {
    const puzzle = generateSculptedVoxelPuzzle(1);
    const scores: Record<string, number> = {};
    for (const p of players) scores[p.id] = 0;
    const endsAt = now + PLAY_DURATION_MS;
    return {
      state: {
        round: 1,
        maxRounds: 3,
        subPhase: 'PLAY',
        phaseStartedAt: now,
        phaseEndsAt: endsAt,
        ...puzzle,
        solvedOrder: [],
        solvedAt: {},
        lockedUntil: {},
        lastGuess: {},
        wrongCount: {},
        scores,
        suddenDeathTriggered: false,
      },
      finished: false,
      nextAlarmAt: endsAt,
    };
  },

  onAction(state, playerId, action, players, now) {
    if (state.subPhase !== 'PLAY') {
      return { state, finished: false, nextAlarmAt: state.phaseEndsAt };
    }
    if (state.solvedAt[playerId]) {
      return { state, finished: false, nextAlarmAt: state.phaseEndsAt };
    }
    if ((state.lockedUntil[playerId] ?? 0) > now) {
      return { state, finished: false, nextAlarmAt: state.phaseEndsAt };
    }

    const guess = Math.floor(Number(action.guess));
    if (!Number.isFinite(guess) || guess < 0 || guess > 9999) {
      return { state, finished: false, nextAlarmAt: state.phaseEndsAt };
    }

    state.lastGuess[playerId] = guess;
    if (guess === state.targetCount) {
      const rank = state.solvedOrder.length + 1;
      const bonus = Math.max(40, 120 - (rank - 1) * 20);
      const elapsedMs = Math.max(0, now - state.phaseStartedAt);
      state.solvedAt[playerId] = now;
      state.solvedOrder.push({ playerId, rank, elapsedMs, points: bonus });
      state.scores[playerId] = (state.scores[playerId] ?? 0) + bonus;

      let announcement: string | undefined;
      if (!state.suddenDeathTriggered) {
        state.suddenDeathTriggered = true;
        const sdEnd = Math.min(state.phaseEndsAt, now + SUDDEN_DEATH_MS);
        state.phaseEndsAt = sdEnd;
        const solver = players.find((p) => p.id === playerId);
        announcement = `${solver?.name ?? '玩家'} 搶先答對（第 1 名）！驟死倒數 20 秒開始。`;
      }

      if (players.every((p) => Boolean(state.solvedAt[p.id]))) {
        state.subPhase = 'REVEAL';
        state.phaseStartedAt = now;
        state.phaseEndsAt = now + REVEAL_DURATION_MS;
      }
      return {
        state,
        finished: false,
        nextAlarmAt: state.phaseEndsAt,
        announcement,
      };
    } else {
      state.lockedUntil[playerId] = now + WRONG_LOCK_MS;
      state.wrongCount[playerId] = (state.wrongCount[playerId] ?? 0) + 1;
      return { state, finished: false, nextAlarmAt: state.phaseEndsAt };
    }
  },

  runBots(state, bots, allPlayers, now) {
    if (state.subPhase !== 'PLAY') {
      return { state, finished: false, nextAlarmAt: state.phaseEndsAt };
    }
    const elapsed = now - state.phaseStartedAt;
    if (elapsed < 5000) {
      return { state, finished: false, nextAlarmAt: state.phaseEndsAt };
    }
    for (const bot of bots) {
      if (state.solvedAt[bot.id] || (state.lockedUntil[bot.id] ?? 0) > now) continue;
      // Gradual attempt curve so human players have time to orbit & count
      const chance = elapsed > 35000 ? 0.32 : 0.14;
      if (Math.random() < chance) {
        const accurate = Math.random() < 0.6;
        const delta = (Math.random() < 0.5 ? 1 : -1) * (1 + Math.floor(Math.random() * 3));
        const guess = accurate ? state.targetCount : Math.max(1, state.targetCount + delta);
        this.onAction(state, bot.id, { guess }, allPlayers, now);
      }
    }
    return { state, finished: false, nextAlarmAt: state.phaseEndsAt };
  },

  onAlarm(state, players, now) {
    if (now < state.phaseEndsAt) {
      return { state, finished: false, nextAlarmAt: state.phaseEndsAt };
    }
    if (state.subPhase === 'PLAY') {
      state.subPhase = 'REVEAL';
      state.phaseStartedAt = now;
      state.phaseEndsAt = now + REVEAL_DURATION_MS;
      return { state, finished: false, nextAlarmAt: state.phaseEndsAt };
    }

    if (state.round >= state.maxRounds) {
      return {
        state,
        finished: true,
        nextAlarmAt: null,
        rankings: buildRankings(state, players),
      };
    }

    const nextRound = state.round + 1;
    const puzzle = generateSculptedVoxelPuzzle(nextRound);
    state.round = nextRound;
    state.subPhase = 'PLAY';
    state.phaseStartedAt = now;
    state.phaseEndsAt = now + PLAY_DURATION_MS;
    state.gridSize = puzzle.gridSize;
    state.maxHeight = puzzle.maxHeight;
    state.seedCode = puzzle.seedCode;
    state.heights = puzzle.heights;
    state.targetCount = puzzle.targetCount;
    state.solvedOrder = [];
    state.solvedAt = {};
    state.lockedUntil = {};
    state.lastGuess = {};
    state.wrongCount = {};
    state.suddenDeathTriggered = false;
    return { state, finished: false, nextAlarmAt: state.phaseEndsAt };
  },

  projectPublic(state) {
    return {
      round: state.round,
      maxRounds: state.maxRounds,
      subPhase: state.subPhase,
      phaseStartedAt: state.phaseStartedAt,
      phaseEndsAt: state.phaseEndsAt,
      gridSize: state.gridSize,
      maxHeight: state.maxHeight,
      seedCode: state.seedCode,
      heights: state.heights,
      targetCount: state.subPhase === 'REVEAL' ? state.targetCount : null,
      solvedIds: state.solvedOrder.map((r) => r.playerId),
      solvedOrder: state.solvedOrder,
      scores: state.scores,
      suddenDeathTriggered: state.suddenDeathTriggered,
    };
  },

  projectPrivate(state, playerId) {
    const rec = state.solvedOrder.find((r) => r.playerId === playerId);
    return {
      solved: Boolean(rec),
      myRank: rec?.rank ?? null,
      myElapsedMs: rec?.elapsedMs ?? null,
      lockedUntil: state.lockedUntil[playerId] ?? 0,
      lastGuess: state.lastGuess[playerId] ?? null,
      wrongCount: state.wrongCount[playerId] ?? 0,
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
