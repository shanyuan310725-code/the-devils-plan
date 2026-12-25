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

  if (insideCount < 6 || insideCount > size * size - 6) return false;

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
    const [r, c] = qIn.pop()!;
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
    const [r, c] = qOut.pop()!;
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

/**
 * Exact Slitherlink solution counter (Jordan Curve duality on cell inside/outside).
 * Every simple closed loop on an N×N dot-grid corresponds 1-to-1 to a non-empty,
 * 4-connected interior cell set with no holes and no 2×2 diagonal checkerboards.
 * Stops early once `limit` valid solutions are found (default 2 for strict uniqueness).
 */
export function countFenceSolutions(clues: (number | null)[][], limit = 2): number {
  const size = clues.length;
  const total = size * size;
  const clueFlat = new Int8Array(total);
  for (let r = 0; r < size; r++) {
    for (let c = 0; c < size; c++) {
      const v = clues[r][c];
      clueFlat[r * size + c] = v === null ? -1 : v;
    }
  }

  const grid = new Int8Array(total).fill(-1);
  const seen = new Uint8Array(total);
  const stack = new Int8Array(total);
  let found = 0;

  function checkClue(r: number, c: number): boolean {
    if (r < 0 || r >= size || c < 0 || c >= size) return true;
    const idx = r * size + c;
    const cl = clueFlat[idx];
    if (cl === -1) return true;
    const me = grid[idx];
    if (me === -1) return true;

    let diff = 0;
    let unk = 0;
    const u = r > 0 ? grid[idx - size] : 0;
    if (u === -1) unk++;
    else if (u !== me) diff++;
    const d = r + 1 < size ? grid[idx + size] : 0;
    if (d === -1) unk++;
    else if (d !== me) diff++;
    const l = c > 0 ? grid[idx - 1] : 0;
    if (l === -1) unk++;
    else if (l !== me) diff++;
    const ri = c + 1 < size ? grid[idx + 1] : 0;
    if (ri === -1) unk++;
    else if (ri !== me) diff++;

    return diff <= cl && diff + unk >= cl;
  }

  function isSimpleLoopFlat(): boolean {
    let insideCount = 0;
    let firstIn = -1;
    for (let i = 0; i < total; i++) {
      if (grid[i] === 1) {
        insideCount++;
        if (firstIn === -1) firstIn = i;
      }
    }
    if (insideCount === 0) return false;

    seen.fill(0);
    let sp = 0;
    stack[sp++] = firstIn;
    seen[firstIn] = 1;
    let vIn = 0;
    while (sp > 0) {
      const cur = stack[--sp];
      vIn++;
      const r = (cur / size) | 0;
      const c = cur % size;
      if (r > 0) {
        const n = cur - size;
        if (grid[n] === 1 && !seen[n]) {
          seen[n] = 1;
          stack[sp++] = n;
        }
      }
      if (r + 1 < size) {
        const n = cur + size;
        if (grid[n] === 1 && !seen[n]) {
          seen[n] = 1;
          stack[sp++] = n;
        }
      }
      if (c > 0) {
        const n = cur - 1;
        if (grid[n] === 1 && !seen[n]) {
          seen[n] = 1;
          stack[sp++] = n;
        }
      }
      if (c + 1 < size) {
        const n = cur + 1;
        if (grid[n] === 1 && !seen[n]) {
          seen[n] = 1;
          stack[sp++] = n;
        }
      }
    }
    if (vIn !== insideCount) return false;

    seen.fill(0);
    sp = 0;
    for (let r = 0; r < size; r++) {
      for (let c = 0; c < size; c++) {
        if (r === 0 || r === size - 1 || c === 0 || c === size - 1) {
          const i = r * size + c;
          if (grid[i] === 0 && !seen[i]) {
            seen[i] = 1;
            stack[sp++] = i;
          }
        }
      }
    }
    let vOut = 0;
    while (sp > 0) {
      const cur = stack[--sp];
      vOut++;
      const r = (cur / size) | 0;
      const c = cur % size;
      if (r > 0) {
        const n = cur - size;
        if (grid[n] === 0 && !seen[n]) {
          seen[n] = 1;
          stack[sp++] = n;
        }
      }
      if (r + 1 < size) {
        const n = cur + size;
        if (grid[n] === 0 && !seen[n]) {
          seen[n] = 1;
          stack[sp++] = n;
        }
      }
      if (c > 0) {
        const n = cur - 1;
        if (grid[n] === 0 && !seen[n]) {
          seen[n] = 1;
          stack[sp++] = n;
        }
      }
      if (c + 1 < size) {
        const n = cur + 1;
        if (grid[n] === 0 && !seen[n]) {
          seen[n] = 1;
          stack[sp++] = n;
        }
      }
    }
    return vOut === total - insideCount;
  }

  function dfs(idx: number) {
    if (found >= limit) return;
    if (idx === total) {
      if (isSimpleLoopFlat()) found++;
      return;
    }
    const r = (idx / size) | 0;
    const c = idx % size;
    for (let val = 0; val <= 1; val++) {
      grid[idx] = val;
      let ok = true;
      if (r > 0 && c > 0) {
        const a = grid[idx - size - 1];
        const b = grid[idx - size];
        const d = grid[idx - 1];
        if (a === val && b === d && a !== b) ok = false;
      }
      if (ok && checkClue(r, c) && checkClue(r - 1, c) && checkClue(r, c - 1)) {
        dfs(idx + 1);
      }
      grid[idx] = -1;
      if (found >= limit) return;
    }
  }

  dfs(0);
  return found;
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

function hasStartingHook(clues: (number | null)[][]): boolean {
  const n = clues.length;
  for (let r = 0; r < n; r++) {
    for (let c = 0; c < n; c++) {
      const v = clues[r][c];
      if (v === 3 || v === 0) return true;
      if (v === 2 && (r === 0 || r === n - 1) && (c === 0 || c === n - 1)) return true;
    }
  }
  return false;
}

// Verified unique-solution minimal 5x5 fallback (11 clues, 24 edges, 0 redundant clues)
const FALLBACK_5X5_INSIDE: boolean[][] = [
  [false, false, false, true, false],
  [true, true, false, true, false],
  [true, false, false, true, false],
  [true, true, true, true, false],
  [true, true, true, false, false],
];
const FALLBACK_5X5_CLUES: (number | null)[][] = [
  [null, null, 1, null, 1],
  [2, 3, null, null, null],
  [null, 3, 2, 2, null],
  [null, null, null, null, 1],
  [2, 1, 2, null, null],
];

function generateFencePuzzle(size: number): {
  clues: (number | null)[][];
  solutionH: boolean[][];
  solutionV: boolean[][];
} {
  let fallbackCandidate: {
    clues: (number | null)[][];
    solutionH: boolean[][];
    solutionV: boolean[][];
  } | null = null;

  for (let outer = 0; outer < 24; outer++) {
    // 1. Build a rich, winding simple closed loop spanning >= 4 rows and >= 4 cols
    let bestInside: boolean[][] | null = null;
    let bestEdges = -1;

    for (let attempt = 0; attempt < 12; attempt++) {
      const inside = createBoolGrid(size, size, false);
      const startR = Math.floor(Math.random() * Math.max(1, size - 2));
      const startC = Math.floor(Math.random() * Math.max(1, size - 2));
      for (let r = startR; r < Math.min(size, startR + 3); r++) {
        for (let c = startC; c < Math.min(size, startC + 3); c++) {
          inside[r][c] = true;
        }
      }

      // Randomly grow or carve cells while preserving single simple loop invariant
      for (let step = 0; step < 50; step++) {
        const r = Math.floor(Math.random() * size);
        const c = Math.floor(Math.random() * size);
        inside[r][c] = !inside[r][c];
        if (!isSimpleRegion(inside, size)) {
          inside[r][c] = !inside[r][c];
        }
      }

      let minR = size;
      let maxR = -1;
      let minC = size;
      let maxC = -1;
      for (let r = 0; r < size; r++) {
        for (let c = 0; c < size; c++) {
          if (inside[r][c]) {
            if (r < minR) minR = r;
            if (r > maxR) maxR = r;
            if (c < minC) minC = c;
            if (c > maxC) maxC = c;
          }
        }
      }
      if (maxR - minR < 3 || maxC - minC < 3) continue;

      const { hEdges, vEdges } = extractBoundaryEdges(inside, size);
      let edgeCount = 0;
      for (const row of hEdges) for (const e of row) if (e) edgeCount++;
      for (const row of vEdges) for (const e of row) if (e) edgeCount++;
      if (edgeCount > bestEdges) {
        bestEdges = edgeCount;
        bestInside = inside;
      }
      if (edgeCount >= 22) break;
    }

    if (!bestInside || bestEdges < 18) continue;

    const { hEdges: solutionH, vEdges: solutionV } = extractBoundaryEdges(bestInside, size);
    const clues: (number | null)[][] = Array.from({ length: size }, (_, r) =>
      Array.from({ length: size }, (_, c) => {
        return (
          (solutionH[r][c] ? 1 : 0) +
          (solutionH[r + 1][c] ? 1 : 0) +
          (solutionV[r][c] ? 1 : 0) +
          (solutionV[r][c + 1] ? 1 : 0)
        );
      })
    );

    // 2. Irreducible minimal-clue digging with exact Slitherlink uniqueness solver:
    // Every removed clue is verified to preserve EXACTLY 1 valid loop.
    // Gently try dropping 0-clues slightly earlier to avoid cluttered dead-zero walls.
    const order: Array<{ r: number; c: number; sortKey: number }> = [];
    for (let r = 0; r < size; r++) {
      for (let c = 0; c < size; c++) {
        const val = clues[r][c]!;
        const bias = val === 0 ? -0.35 : 0;
        order.push({ r, c, sortKey: Math.random() + bias });
      }
    }
    order.sort((a, b) => a.sortKey - b.sortKey);

    for (const { r, c } of order) {
      const saved = clues[r][c];
      clues[r][c] = null;
      if (countFenceSolutions(clues, 2) !== 1) {
        clues[r][c] = saved;
      }
    }

    // Hard verification: solution is valid & strictly unique
    if (
      !validateFenceLoop(clues, solutionH, solutionV).valid ||
      countFenceSolutions(clues, 2) !== 1
    ) {
      continue;
    }

    if (!fallbackCandidate) {
      fallbackCandidate = { clues, solutionH, solutionV };
    }

    let clueCount = 0;
    let zeroCount = 0;
    for (let r = 0; r < size; r++) {
      for (let c = 0; c < size; c++) {
        if (clues[r][c] !== null) {
          clueCount++;
          if (clues[r][c] === 0) zeroCount++;
        }
      }
    }

    // Match devilsplan.jaehan.blog Easy 5x5 quality band (8-14 minimal clues, crisp starting hook)
    if (clueCount >= 8 && clueCount <= 14 && zeroCount <= 4 && hasStartingHook(clues)) {
      return { clues, solutionH, solutionV };
    }
  }

  if (fallbackCandidate) return fallbackCandidate;

  const fb = extractBoundaryEdges(FALLBACK_5X5_INSIDE, size);
  return {
    clues: FALLBACK_5X5_CLUES.map((row) => [...row]),
    solutionH: fb.hEdges,
    solutionV: fb.vEdges,
  };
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
