import type { PlayerProfile } from '../../shared/types.ts';
import type { GameRankEntry, ServerGameCartridge } from './types.ts';

interface BotFencePlan {
  mistakeAt: number | null;
  solveAt: number;
}

export interface FenceSolveRecord {
  playerId: string;
  rank: number;
  elapsedMs: number;
  points: number;
}

export interface FenceLoopState {
  round: number;
  maxRounds: number;
  subPhase: 'PLAY' | 'REVEAL';
  phaseStartedAt: number;
  phaseEndsAt: number;
  size: number;
  seedCode: string;
  clues: (number | null)[][];
  solutionH: boolean[][];
  solutionV: boolean[][];
  solvedIds: string[];
  solvedOrder: FenceSolveRecord[];
  scores: Record<string, number>;
  lockedUntil: Record<string, number>;
  lastErrors: Record<string, string | null>;
  suddenDeath: boolean;
  botPlans: Record<string, BotFencePlan>;
}

const GRID_SIZE = 5;
const ROUND_DURATION_MS = 180_000;
const LOCK_DURATION_MS = 20_000;
const SUDDEN_DEATH_MS = 30_000;
const REVEAL_DURATION_MS = 5_500;

function randomSeedCode(): string {
  const chars = 'ABCDEFGHJKLMNPQRSTUVWXYZ23456789';
  let out = '';
  for (let i = 0; i < 7; i++) {
    out += chars[Math.floor(Math.random() * chars.length)];
  }
  return out;
}

function createBoolGrid(rows: number, cols: number, fill = false): boolean[][] {
  return Array.from({ length: rows }, () => Array.from({ length: cols }, () => fill));
}

function isSimpleRegion(inside: boolean[][], size: number): boolean {
  let insideCount = 0;
  let firstR = -1;
  let firstC = -1;

  for (let r = 0; r < size; r++) {
    for (let c = 0; c < size; c++) {
      if (inside[r][c]) {
        insideCount += 1;
        if (firstR === -1) {
          firstR = r;
          firstC = c;
        }
      }
    }
  }

  if (insideCount < 4 || insideCount > size * size - 4) return false;

  // 1. Disallow 2x2 diagonal checkerboards (prevents degree-4 vertices)
  for (let r = 0; r < size - 1; r++) {
    for (let c = 0; c < size - 1; c++) {
      const a = inside[r][c];
      const b = inside[r][c + 1];
      const d = inside[r + 1][c];
      const e = inside[r + 1][c + 1];
      if (a === e && b === d && a !== b) return false;
    }
  }

  // 2. Check 4-connectivity of inside cells
  const seenIn = createBoolGrid(size, size, false);
  const qIn: Array<[number, number]> = [[firstR, firstC]];
  seenIn[firstR][firstC] = true;
  let visitedIn = 0;
  const dirs = [
    [-1, 0],
    [1, 0],
    [0, -1],
    [0, 1],
  ];

  while (qIn.length > 0) {
    const [r, c] = qIn.shift()!;
    visitedIn += 1;
    for (const [dr, dc] of dirs) {
      const nr = r + dr;
      const nc = c + dc;
      if (nr >= 0 && nr < size && nc >= 0 && nc < size && inside[nr][nc] && !seenIn[nr][nc]) {
        seenIn[nr][nc] = true;
        qIn.push([nr, nc]);
      }
    }
  }
  if (visitedIn !== insideCount) return false;

  // 3. Check all outside cells are 4-connected to the outer border (no internal holes)
  const seenOut = createBoolGrid(size, size, false);
  const qOut: Array<[number, number]> = [];
  for (let r = 0; r < size; r++) {
    for (let c = 0; c < size; c++) {
      if (!inside[r][c] && (r === 0 || r === size - 1 || c === 0 || c === size - 1)) {
        seenOut[r][c] = true;
        qOut.push([r, c]);
      }
    }
  }

  let visitedOut = 0;
  while (qOut.length > 0) {
    const [r, c] = qOut.shift()!;
    visitedOut += 1;
    for (const [dr, dc] of dirs) {
      const nr = r + dr;
      const nc = c + dc;
      if (nr >= 0 && nr < size && nc >= 0 && nc < size && !inside[nr][nc] && !seenOut[nr][nc]) {
        seenOut[nr][nc] = true;
        qOut.push([nr, nc]);
      }
    }
  }

  const totalOutside = size * size - insideCount;
  return visitedOut === totalOutside;
}

function extractBoundaryEdges(
  inside: boolean[][],
  size: number
): { hEdges: boolean[][]; vEdges: boolean[][] } {
  const hEdges = createBoolGrid(size + 1, size, false);
  const vEdges = createBoolGrid(size, size + 1, false);

  for (let r = 0; r <= size; r++) {
    for (let c = 0; c < size; c++) {
      const top = r > 0 ? inside[r - 1][c] : false;
      const bottom = r < size ? inside[r][c] : false;
      hEdges[r][c] = top !== bottom;
    }
  }

  for (let r = 0; r < size; r++) {
    for (let c = 0; c <= size; c++) {
      const left = c > 0 ? inside[r][c - 1] : false;
      const right = c < size ? inside[r][c] : false;
      vEdges[r][c] = left !== right;
    }
  }

  return { hEdges, vEdges };
}

export function validateFenceLoop(
  clues: (number | null)[][],
  hEdges: boolean[][],
  vEdges: boolean[][]
): { valid: boolean; reason?: string } {
  const size = clues.length;
  if (
    !Array.isArray(hEdges) ||
    hEdges.length !== size + 1 ||
    !Array.isArray(vEdges) ||
    vEdges.length !== size
  ) {
    return { valid: false, reason: '圍欄資料格式不正確。' };
  }
  for (let r = 0; r <= size; r++) {
    if (!Array.isArray(hEdges[r]) || hEdges[r].length !== size) {
      return { valid: false, reason: '橫向圍欄格式不正確。' };
    }
  }
  for (let r = 0; r < size; r++) {
    if (!Array.isArray(vEdges[r]) || vEdges[r].length !== size + 1) {
      return { valid: false, reason: '縱向圍欄格式不正確。' };
    }
  }

  // 1. Check all revealed clue counts
  for (let r = 0; r < size; r++) {
    for (let c = 0; c < size; c++) {
      const clue = clues[r][c];
      if (clue === null) continue;
      const count =
        (hEdges[r][c] ? 1 : 0) +
        (hEdges[r + 1][c] ? 1 : 0) +
        (vEdges[r][c] ? 1 : 0) +
        (vEdges[r][c + 1] ? 1 : 0);
      if (count !== clue) {
        return { valid: false, reason: '部分數字格周圍的圍欄數量與提示不符。' };
      }
    }
  }

  // 2. Build vertex adjacency on (size + 1) x (size + 1) dots
  const dotDim = size + 1;
  const totalDots = dotDim * dotDim;
  const adj: number[][] = Array.from({ length: totalDots }, () => []);
  let activeEdgeCount = 0;

  for (let r = 0; r <= size; r++) {
    for (let c = 0; c < size; c++) {
      if (hEdges[r][c]) {
        const u = r * dotDim + c;
        const v = r * dotDim + (c + 1);
        adj[u].push(v);
        adj[v].push(u);
        activeEdgeCount += 1;
      }
    }
  }

  for (let r = 0; r < size; r++) {
    for (let c = 0; c <= size; c++) {
      if (vEdges[r][c]) {
        const u = r * dotDim + c;
        const v = (r + 1) * dotDim + c;
        adj[u].push(v);
        adj[v].push(u);
        activeEdgeCount += 1;
      }
    }
  }

  if (activeEdgeCount === 0) {
    return { valid: false, reason: '尚未繪製任何圍欄線段。' };
  }

  let startDot = -1;
  let activeDotCount = 0;
  for (let i = 0; i < totalDots; i++) {
    const deg = adj[i].length;
    if (deg !== 0 && deg !== 2) {
      return { valid: false, reason: '圍欄線段存在缺口或分岔，無法形成單一封閉迴路。' };
    }
    if (deg === 2) {
      activeDotCount += 1;
      if (startDot === -1) startDot = i;
    }
  }

  // 3. Check all active edges belong to a single connected cycle
  const visited = new Set<number>([startDot]);
  const queue: number[] = [startDot];
  while (queue.length > 0) {
    const cur = queue.shift()!;
    for (const nxt of adj[cur]) {
      if (!visited.has(nxt)) {
        visited.add(nxt);
        queue.push(nxt);
      }
    }
  }

  if (visited.size !== activeDotCount) {
    return { valid: false, reason: '圍欄分散為多條獨立迴路，必須連成單一封閉迴路。' };
  }

  return { valid: true };
}

function generateFencePuzzle(size: number): {
  clues: (number | null)[][];
  solutionH: boolean[][];
  solutionV: boolean[][];
} {
  let bestInside = createBoolGrid(size, size, false);
  let bestScore = -1;

  for (let attempt = 0; attempt < 8; attempt++) {
    const inside = createBoolGrid(size, size, false);
    const rectH = Math.random() < 0.5 ? 2 : 3;
    const rectW = Math.random() < 0.5 ? 2 : 3;
    const startR = Math.floor(Math.random() * (size - rectH + 1));
    const startC = Math.floor(Math.random() * (size - rectW + 1));
    for (let r = startR; r < startR + rectH; r++) {
      for (let c = startC; c < startC + rectW; c++) {
        inside[r][c] = true;
      }
    }

    // Randomly grow or carve cells while preserving single simple loop invariant
    for (let step = 0; step < 36; step++) {
      const r = Math.floor(Math.random() * size);
      const c = Math.floor(Math.random() * size);
      inside[r][c] = !inside[r][c];
      if (!isSimpleRegion(inside, size)) {
        inside[r][c] = !inside[r][c];
      }
    }

    const { hEdges, vEdges } = extractBoundaryEdges(inside, size);
    const edgeCount =
      hEdges.flat().filter(Boolean).length + vEdges.flat().filter(Boolean).length;
    if (edgeCount > bestScore) {
      bestScore = edgeCount;
      bestInside = inside;
    }
    if (edgeCount >= 16) break;
  }

  const { hEdges: solutionH, vEdges: solutionV } = extractBoundaryEdges(bestInside, size);
  const fullCounts: number[][] = Array.from({ length: size }, (_, r) =>
    Array.from({ length: size }, (_, c) => {
      return (
        (solutionH[r][c] ? 1 : 0) +
        (solutionH[r + 1][c] ? 1 : 0) +
        (solutionV[r][c] ? 1 : 0) +
        (solutionV[r][c + 1] ? 1 : 0)
      );
    })
  );

  // Reveal ~60% (15-16) of cells, prioritizing informative 3s and 0s
  const cells: Array<{ r: number; c: number; priority: number }> = [];
  for (let r = 0; r < size; r++) {
    for (let c = 0; c < size; c++) {
      const val = fullCounts[r][c];
      const bonus = val === 3 || val === 0 ? 0.35 : 0;
      cells.push({ r, c, priority: Math.random() + bonus });
    }
  }
  cells.sort((a, b) => b.priority - a.priority);

  const revealCount = Math.round(size * size * (0.58 + Math.random() * 0.06));
  const clues: (number | null)[][] = Array.from({ length: size }, () =>
    Array.from({ length: size }, () => null)
  );
  for (let i = 0; i < revealCount; i++) {
    const { r, c } = cells[i];
    clues[r][c] = fullCounts[r][c];
  }

  return { clues, solutionH, solutionV };
}

function createBotPlans(players: PlayerProfile[], now: number): Record<string, BotFencePlan> {
  const plans: Record<string, BotFencePlan> = {};
  const hasHumans = players.some((p) => !p.isBot);
  for (const p of players) {
    if (!p.isBot) continue;
    if (!hasHumans) {
      plans[p.id] = {
        mistakeAt: null,
        solveAt: now + 1_800 + Math.floor(Math.random() * 3_500),
      };
      continue;
    }
    const makesMistake = Math.random() < 0.3;
    const mistakeAt = makesMistake ? now + 12_000 + Math.floor(Math.random() * 14_000) : null;
    const solveAt =
      mistakeAt !== null
        ? mistakeAt + LOCK_DURATION_MS + 6_000 + Math.floor(Math.random() * 16_000)
        : now + 22_000 + Math.floor(Math.random() * 48_000);
    plans[p.id] = { mistakeAt, solveAt };
  }
  return plans;
}

function buildRankings(state: FenceLoopState, players: PlayerProfile[]): GameRankEntry[] {
  return [...players]
    .sort((a, b) => (state.scores[b.id] ?? 0) - (state.scores[a.id] ?? 0))
    .map((p, idx) => {
      const score = state.scores[p.id] ?? 0;
      return {
        playerId: p.id,
        rank: idx + 1,
        rawScore: score,
        note: `累計積分 ${score} 分`,
      };
    });
}

function startNewRound(
  state: FenceLoopState,
  players: PlayerProfile[],
  round: number,
  now: number
): void {
  const puzzle = generateFencePuzzle(GRID_SIZE);
  state.round = round;
  state.subPhase = 'PLAY';
  state.phaseStartedAt = now;
  state.phaseEndsAt = now + ROUND_DURATION_MS;
  state.size = GRID_SIZE;
  state.seedCode = randomSeedCode();
  state.clues = puzzle.clues;
  state.solutionH = puzzle.solutionH;
  state.solutionV = puzzle.solutionV;
  state.solvedIds = [];
  state.solvedOrder = [];
  state.lockedUntil = {};
  state.lastErrors = {};
  state.suddenDeath = false;
  state.botPlans = createBotPlans(players, now);
}

export const fenceLoopCartridge: ServerGameCartridge<FenceLoopState> = {
  id: 'fence_loop',

  init({ players, now }) {
    const scores: Record<string, number> = {};
    for (const p of players) scores[p.id] = 0;

    const puzzle = generateFencePuzzle(GRID_SIZE);
    const endsAt = now + ROUND_DURATION_MS;
    const state: FenceLoopState = {
      round: 1,
      maxRounds: 3,
      subPhase: 'PLAY',
      phaseStartedAt: now,
      phaseEndsAt: endsAt,
      size: GRID_SIZE,
      seedCode: randomSeedCode(),
      clues: puzzle.clues,
      solutionH: puzzle.solutionH,
      solutionV: puzzle.solutionV,
      solvedIds: [],
      solvedOrder: [],
      scores,
      lockedUntil: {},
      lastErrors: {},
      suddenDeath: false,
      botPlans: createBotPlans(players, now),
    };

    return {
      state,
      finished: false,
      nextAlarmAt: endsAt,
      announcement: '圍籬笆第 1 回合開始，請依數字提示完成單一封閉迴路。',
    };
  },

  onAction(state, playerId, action, players, now) {
    if (state.subPhase !== 'PLAY') {
      return { state, finished: false, nextAlarmAt: state.phaseEndsAt };
    }
    if (String(action.type ?? '') !== 'SUBMIT_FENCE') {
      return { state, finished: false, nextAlarmAt: state.phaseEndsAt };
    }
    if (state.solvedIds.includes(playerId)) {
      return { state, finished: false, nextAlarmAt: state.phaseEndsAt };
    }

    const lockedUntil = state.lockedUntil[playerId] ?? 0;
    if (now < lockedUntil) {
      state.lastErrors[playerId] = '作答鎖定期間，暫時無法提交。';
      return { state, finished: false, nextAlarmAt: state.phaseEndsAt };
    }

    const hEdges = action.hEdges as boolean[][];
    const vEdges = action.vEdges as boolean[][];
    const verdict = validateFenceLoop(state.clues, hEdges, vEdges);
    const actorName = players.find((p) => p.id === playerId)?.name ?? '玩家';

    if (!verdict.valid) {
      state.lockedUntil[playerId] = now + LOCK_DURATION_MS;
      state.lastErrors[playerId] = verdict.reason ?? '答案有誤。';
      return {
        state,
        finished: false,
        nextAlarmAt: state.phaseEndsAt,
        announcement: `${actorName} 提交有誤，進入 20 秒鎖定懲罰。`,
      };
    }

    state.solvedIds.push(playerId);
    state.lastErrors[playerId] = null;
    const rank = state.solvedIds.length;
    const rankIdx = rank - 1;
    const maxPts = Math.max(4, players.length);
    const awarded = Math.max(1, maxPts - rankIdx);
    const elapsedMs = Math.max(0, now - state.phaseStartedAt);
    state.solvedOrder.push({ playerId, rank, elapsedMs, points: awarded });
    state.scores[playerId] = (state.scores[playerId] ?? 0) + awarded;

    let announcement = `${actorName} 完成圍籬笆第 ${rank} 名正解，獲得 ${awarded} 分。`;

    if (state.solvedIds.length >= players.length) {
      state.subPhase = 'REVEAL';
      state.phaseStartedAt = now;
      state.phaseEndsAt = now + REVEAL_DURATION_MS;
      announcement += ` 全員作答完畢，公開標準迴路。`;
    } else if (state.solvedIds.length === 1 && !state.suddenDeath) {
      state.suddenDeath = true;
      state.phaseEndsAt = Math.min(state.phaseEndsAt, now + SUDDEN_DEATH_MS);
      announcement += ` 其餘玩家進入 30 秒驟死倒數。`;
    }

    return {
      state,
      finished: false,
      nextAlarmAt: state.phaseEndsAt,
      announcement,
    };
  },

  runBots(state, bots, allPlayers, now) {
    if (state.subPhase !== 'PLAY') {
      return { state, finished: false, nextAlarmAt: state.phaseEndsAt };
    }

    const humansRemaining = allPlayers.some(
      (p) => !p.isBot && !state.solvedIds.includes(p.id)
    );

    for (const bot of bots) {
      if (state.solvedIds.includes(bot.id)) continue;
      if ((state.lockedUntil[bot.id] ?? 0) > now) continue;

      let plan = state.botPlans[bot.id];
      if (!plan) {
        plan = { mistakeAt: null, solveAt: now + 25_000 };
        state.botPlans[bot.id] = plan;
      }

      if (!humansRemaining && plan.solveAt > now + 2_500) {
        plan.mistakeAt = null;
        plan.solveAt = now;
      }

      if (plan.mistakeAt !== null && now >= plan.mistakeAt) {
        plan.mistakeAt = null;
        const emptyH = createBoolGrid(state.size + 1, state.size, false);
        const emptyV = createBoolGrid(state.size, state.size + 1, false);
        return this.onAction(
          state,
          bot.id,
          { type: 'SUBMIT_FENCE', hEdges: emptyH, vEdges: emptyV },
          allPlayers,
          now
        );
      }

      if (now >= plan.solveAt) {
        return this.onAction(
          state,
          bot.id,
          {
            type: 'SUBMIT_FENCE',
            hEdges: state.solutionH,
            vEdges: state.solutionV,
          },
          allPlayers,
          now
        );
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
      return {
        state,
        finished: false,
        nextAlarmAt: state.phaseEndsAt,
        announcement: `圍籬笆第 ${state.round} 回合時間結束，公開標準迴路。`,
      };
    }

    if (state.round >= state.maxRounds) {
      return {
        state,
        finished: true,
        nextAlarmAt: null,
        rankings: buildRankings(state, players),
        announcement: '圍籬笆全部回合結束，正在結算最終名次。',
      };
    }

    startNewRound(state, players, state.round + 1, now);
    return {
      state,
      finished: false,
      nextAlarmAt: state.phaseEndsAt,
      announcement: `圍籬笆第 ${state.round} 回合開始，請依新盤面完成封閉迴路。`,
    };
  },

  projectPublic(state) {
    return {
      round: state.round,
      maxRounds: state.maxRounds,
      subPhase: state.subPhase,
      phaseStartedAt: state.phaseStartedAt,
      phaseEndsAt: state.phaseEndsAt,
      size: state.size,
      seedCode: state.seedCode,
      clues: state.clues,
      solvedIds: state.solvedIds,
      solvedOrder: state.solvedOrder,
      scores: state.scores,
      solutionH: state.subPhase === 'REVEAL' ? state.solutionH : null,
      solutionV: state.subPhase === 'REVEAL' ? state.solutionV : null,
      suddenDeath: state.suddenDeath,
    };
  },

  projectPrivate(state, playerId) {
    const rec = state.solvedOrder.find((r) => r.playerId === playerId);
    return {
      solved: Boolean(rec),
      myRank: rec?.rank ?? null,
      myElapsedMs: rec?.elapsedMs ?? null,
      lockedUntil: state.lockedUntil[playerId] ?? 0,
      lastError: state.lastErrors[playerId] ?? null,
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
