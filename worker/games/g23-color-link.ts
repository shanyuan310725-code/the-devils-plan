import type { PlayerProfile } from '../../shared/types.ts';
import type { GameRankEntry, ServerGameCartridge } from './types.ts';

export type ColorLinkSubPhase = 'CHOOSE_FIRST' | 'PLACE' | 'PROVE' | 'ROUND_REVEAL';

export interface ColorLinkState {
  round: number;
  maxRounds: number;
  targetScore: number;
  size: number;
  subPhase: ColorLinkSubPhase;
  phaseEndsAt: number;
  seatIds: string[];
  activePlayerId: string;
  lastPlacerId: string | null;
  lastRoundLoserId: string | null;
  turnNumber: number;
  requiredPlacements: 1 | 2;
  board: Array<string | null>;
  colorCounts: Record<string, number>;
  proofPaths: Record<string, number[]> | null;
  lastOutcome: string | null;
  scores: Record<string, number>;
}

const GRID_SIZE = 7;
const CELL_COUNT = GRID_SIZE * GRID_SIZE;
const MIN_PATH_LEN = 6;
const MAX_ROUNDS = 5;
const TARGET_SCORE = 3;
const CHOOSE_FIRST_MS = 10000;
const PLACE_MS = 180000;
const PROVE_MS = 300000;
const REVEAL_MS = 5000;

const COLORS: string[] = [
  'A',
  'B',
  'C',
  'D',
  'E',
  'F',
  'G',
  'H',
  'I',
  'J',
  'K',
  'L',
  'M',
  'N',
];

const NEIGHBORS: number[][] = Array.from({ length: CELL_COUNT }, (_, cell) => {
  const r = Math.floor(cell / GRID_SIZE);
  const c = cell % GRID_SIZE;
  const list: number[] = [];
  if (r > 0) list.push(cell - GRID_SIZE);
  if (r < GRID_SIZE - 1) list.push(cell + GRID_SIZE);
  if (c > 0) list.push(cell - 1);
  if (c < GRID_SIZE - 1) list.push(cell + 1);
  return list;
});

function manhattan(a: number, b: number): number {
  const ra = Math.floor(a / GRID_SIZE);
  const ca = a % GRID_SIZE;
  const rb = Math.floor(b / GRID_SIZE);
  const cb = b % GRID_SIZE;
  return Math.abs(ra - rb) + Math.abs(ca - cb);
}

function isOrthAdjacent(a: number, b: number): boolean {
  return manhattan(a, b) === 1;
}

function getOpponentId(state: ColorLinkState, playerId: string): string {
  return state.seatIds[0] === playerId ? (state.seatIds[1] ?? playerId) : state.seatIds[0];
}

function playerName(players: PlayerProfile[], playerId: string): string {
  return players.find((p) => p.id === playerId)?.name ?? '參賽者';
}

function getAvailableColors(colorCounts: Record<string, number>): string[] {
  return COLORS.filter((c) => (colorCounts[c] ?? 0) < 2);
}

function getPresentColors(board: Array<string | null>): Map<string, number[]> {
  const map = new Map<string, number[]>();
  for (let i = 0; i < board.length; i++) {
    const col = board[i];
    if (!col) continue;
    const arr = map.get(col);
    if (arr) {
      arr.push(i);
    } else {
      map.set(col, [i]);
    }
  }
  return map;
}

function validateProofPaths(
  board: Array<string | null>,
  rawPaths: unknown
): Record<string, number[]> | null {
  if (!rawPaths || typeof rawPaths !== 'object' || Array.isArray(rawPaths)) {
    return null;
  }

  const record = rawPaths as Record<string, unknown>;
  const present = getPresentColors(board);
  if (present.size === 0) return {};

  // Reject extra unknown colors
  for (const key of Object.keys(record)) {
    if (!present.has(key)) return null;
  }

  const globalUsed = new Set<number>();
  const validated: Record<string, number[]> = {};

  for (const [color, positions] of present.entries()) {
    const rawPath = record[color];
    if (!Array.isArray(rawPath) || rawPath.length < MIN_PATH_LEN) {
      return null;
    }

    const path: number[] = [];
    for (let i = 0; i < rawPath.length; i++) {
      const cell = Number(rawPath[i]);
      if (!Number.isInteger(cell) || cell < 0 || cell >= CELL_COUNT) {
        return null;
      }
      if (globalUsed.has(cell)) {
        return null;
      }
      if (i > 0 && !isOrthAdjacent(path[i - 1], cell)) {
        return null;
      }
      globalUsed.add(cell);
      path.push(cell);
    }

    // Interior cells must be empty
    for (let i = 1; i < path.length - 1; i++) {
      if (board[path[i]] !== null) {
        return null;
      }
    }

    const start = path[0];
    const end = path[path.length - 1];

    if (positions.length === 2) {
      const matchesForward = start === positions[0] && end === positions[1];
      const matchesBackward = start === positions[1] && end === positions[0];
      if (!matchesForward && !matchesBackward) {
        return null;
      }
    } else if (positions.length === 1) {
      const anchor = positions[0];
      if (start === anchor) {
        if (board[end] !== null) return null;
      } else if (end === anchor) {
        if (board[start] !== null) return null;
      } else {
        return null;
      }
    } else {
      return null;
    }

    validated[color] = path;
  }

  return validated;
}

function isReachable(
  start: number,
  target: number,
  blocked: Uint8Array
): boolean {
  const visited = new Uint8Array(CELL_COUNT);
  const queue: number[] = [start];
  visited[start] = 1;
  let head = 0;
  while (head < queue.length) {
    const cur = queue[head++];
    for (const nb of NEIGHBORS[cur]) {
      if (nb === target) return true;
      if (!visited[nb] && blocked[nb] === 0) {
        visited[nb] = 1;
        queue.push(nb);
      }
    }
  }
  return false;
}

/**
 * Bounded backtracking solver for Color Link disjoint paths of length >= 6.
 */
export function findColorLinkProof(
  board: Array<string | null>,
  maxNodes = 28000
): Record<string, number[]> | null {
  const present = getPresentColors(board);
  if (present.size === 0) return {};

  // Hard pigeonhole limit: at most floor(49 / 6) = 8 colors can coexist
  if (present.size * MIN_PATH_LEN > CELL_COUNT) {
    return null;
  }

  let emptyCount = 0;
  for (let i = 0; i < CELL_COUNT; i++) {
    if (board[i] === null) emptyCount++;
  }

  let requiredEmpty = 0;
  for (const positions of present.values()) {
    requiredEmpty += positions.length === 2 ? MIN_PATH_LEN - 2 : MIN_PATH_LEN - 1;
    // Every placed piece must have at least one empty orthogonal neighbor
    for (const pos of positions) {
      const hasEmptyNb = NEIGHBORS[pos].some((nb) => board[nb] === null);
      if (!hasEmptyNb) return null;
    }
  }
  if (requiredEmpty > emptyCount) return null;

  interface ColorTask {
    color: string;
    positions: number[];
  }

  const tasks: ColorTask[] = [];
  for (const [color, positions] of present.entries()) {
    tasks.push({ color, positions });
  }

  // Process 2-piece colors first (most constrained), then 1-piece colors
  tasks.sort((a, b) => {
    if (a.positions.length !== b.positions.length) {
      return b.positions.length - a.positions.length;
    }
    if (a.positions.length === 2) {
      return (
        manhattan(a.positions[0], a.positions[1]) -
        manhattan(b.positions[0], b.positions[1])
      );
    }
    return 0;
  });

  // blocked[cell] === 1 means cell is occupied by a piece or an already-assigned path
  const blocked = new Uint8Array(CELL_COUNT);
  for (let i = 0; i < CELL_COUNT; i++) {
    if (board[i] !== null) blocked[i] = 1;
  }

  const solution: Record<string, number[]> = {};
  const budget = { remaining: maxNodes };

  function freeDegree(cell: number): number {
    let deg = 0;
    for (const nb of NEIGHBORS[cell]) {
      if (blocked[nb] === 0) deg++;
    }
    return deg;
  }

  function findCandidatePathsForPair(
    start: number,
    target: number,
    maxPaths: number,
    maxLen: number
  ): number[][] {
    const found: number[][] = [];
    if (!isReachable(start, target, blocked)) return found;

    const path: number[] = [start];

    function dfs(cur: number): void {
      if (found.length >= maxPaths || budget.remaining <= 0) return;
      budget.remaining--;

      const len = path.length;
      if (len >= maxLen) return;

      // Check direct finish if len + 1 >= MIN_PATH_LEN
      if (len + 1 >= MIN_PATH_LEN) {
        for (const nb of NEIGHBORS[cur]) {
          if (nb === target) {
            found.push([...path, target]);
            return;
          }
        }
      }

      const distToTarget = manhattan(cur, target);
      if (len + distToTarget > maxLen) return;

      const cands: number[] = [];
      for (const nb of NEIGHBORS[cur]) {
        if (blocked[nb] === 0) {
          cands.push(nb);
        }
      }

      // Order neighbors: if we still need length to reach >= 6, prefer cells near target without arriving too early
      cands.sort((a, b) => {
        const da = manhattan(a, target);
        const db = manhattan(b, target);
        const needSteps = Math.max(1, MIN_PATH_LEN - 1 - len);
        const scoreA = Math.abs(da - needSteps) * 3 + freeDegree(a);
        const scoreB = Math.abs(db - needSteps) * 3 + freeDegree(b);
        return scoreA - scoreB;
      });

      for (const nb of cands) {
        blocked[nb] = 1;
        path.push(nb);
        dfs(nb);
        path.pop();
        blocked[nb] = 0;
        if (found.length >= maxPaths || budget.remaining <= 0) return;
      }
    }

    dfs(start);
    return found;
  }

  function findCandidatePathsForSingle(start: number, maxPaths: number): number[][] {
    const found: number[][] = [];
    const path: number[] = [start];

    function dfs(cur: number): void {
      if (found.length >= maxPaths || budget.remaining <= 0) return;
      budget.remaining--;

      if (path.length === MIN_PATH_LEN) {
        found.push([...path]);
        return;
      }

      const cands: number[] = [];
      for (const nb of NEIGHBORS[cur]) {
        if (blocked[nb] === 0) {
          cands.push(nb);
        }
      }

      // Hug edges/corners (Warnsdorff-like) to preserve center connectivity
      cands.sort((a, b) => freeDegree(a) - freeDegree(b));

      for (const nb of cands) {
        blocked[nb] = 1;
        path.push(nb);
        dfs(nb);
        path.pop();
        blocked[nb] = 0;
        if (found.length >= maxPaths || budget.remaining <= 0) return;
      }
    }

    dfs(start);
    return found;
  }

  function solveTask(idx: number): boolean {
    if (idx >= tasks.length) return true;
    if (budget.remaining <= 0) return false;

    // Quick forward check: every remaining 2-piece color must still be reachable
    for (let k = idx; k < tasks.length; k++) {
      const t = tasks[k];
      if (t.positions.length === 2) {
        if (!isReachable(t.positions[0], t.positions[1], blocked)) {
          return false;
        }
      } else {
        const hasNb = NEIGHBORS[t.positions[0]].some((nb) => blocked[nb] === 0);
        if (!hasNb) return false;
      }
    }

    const task = tasks[idx];
    let candidates: number[][];
    if (task.positions.length === 2) {
      const [s, t] = task.positions;
      const dist = manhattan(s, t);
      const maxLen = Math.min(14, Math.max(MIN_PATH_LEN + 4, dist + 4));
      candidates = findCandidatePathsForPair(s, t, 8, maxLen);
    } else {
      candidates = findCandidatePathsForSingle(task.positions[0], 6);
    }

    for (const path of candidates) {
      // Mark interior cells (and free endpoint for 1-piece color) as blocked
      const newlyBlocked: number[] = [];
      for (const cell of path) {
        if (blocked[cell] === 0) {
          blocked[cell] = 1;
          newlyBlocked.push(cell);
        }
      }
      solution[task.color] = path;
      if (solveTask(idx + 1)) {
        return true;
      }
      delete solution[task.color];
      for (const cell of newlyBlocked) {
        blocked[cell] = 0;
      }
      if (budget.remaining <= 0) return false;
    }

    return false;
  }

  if (!solveTask(0)) return null;
  return validateProofPaths(board, solution);
}

function concludeRound(
  state: ColorLinkState,
  winnerId: string,
  outcome: string,
  proofPaths: Record<string, number[]> | null,
  now: number
): void {
  state.scores[winnerId] = (state.scores[winnerId] ?? 0) + 1;
  state.lastRoundLoserId = getOpponentId(state, winnerId);
  state.proofPaths = proofPaths;
  state.lastOutcome = outcome;
  state.subPhase = 'ROUND_REVEAL';
  state.phaseEndsAt = now + REVEAL_MS;
}

function resetBoardForNewRound(state: ColorLinkState): void {
  state.board = Array<string | null>(CELL_COUNT).fill(null);
  state.colorCounts = {};
  state.proofPaths = null;
  state.lastOutcome = null;
  state.lastPlacerId = null;
  state.turnNumber = 1;
  state.requiredPlacements = 1;
}

function buildRankings(state: ColorLinkState, players: PlayerProfile[]): GameRankEntry[] {
  const sorted = [...players].sort(
    (a, b) => (state.scores[b.id] ?? 0) - (state.scores[a.id] ?? 0)
  );
  return sorted.map((p, idx) => {
    const score = state.scores[p.id] ?? 0;
    return {
      playerId: p.id,
      rank: idx + 1,
      rawScore: score * 100 + (idx === 0 ? 20 : 0),
      note: `五戰三勝制取得 ${score} 分`,
    };
  });
}

function pickBotPlacements(state: ColorLinkState): Array<{ cell: number; color: string }> | null {
  const emptyCells: number[] = [];
  for (let i = 0; i < CELL_COUNT; i++) {
    if (state.board[i] === null) emptyCells.push(i);
  }
  const available = getAvailableColors(state.colorCounts);
  const presentColors = Array.from(getPresentColors(state.board).keys());

  if (state.requiredPlacements === 1) {
    if (emptyCells.length === 0 || available.length === 0) return null;
    const cell = emptyCells[Math.floor(Math.random() * emptyCells.length)];
    return [{ cell, color: available[0] }];
  }

  if (emptyCells.length < 2 || available.length < 2) {
    return null;
  }

  // Prefer colors already on board with count 1 so we don't needlessly exceed 8 colors
  const onePieceColors = available.filter((c) => (state.colorCounts[c] ?? 0) === 1);
  const freshColors = available.filter((c) => (state.colorCounts[c] ?? 0) === 0);

  for (let attempt = 0; attempt < 14; attempt++) {
    let colorPool: string[];
    if (presentColors.length >= 7) {
      colorPool = [...onePieceColors];
      if (colorPool.length < 2 && presentColors.length < 8 && freshColors.length > 0) {
        colorPool.push(freshColors[0]);
      }
    } else {
      colorPool = [...onePieceColors, ...freshColors.slice(0, 3)];
    }

    if (colorPool.length < 2) {
      colorPool = available;
    }

    const shuffledColors = [...colorPool].sort(() => Math.random() - 0.5);
    const c1 = shuffledColors[0];
    const c2 = shuffledColors[1];

    const shuffledCells = [...emptyCells].sort(() => Math.random() - 0.5);
    const cell1 = shuffledCells[0];
    const cell2 = shuffledCells[1];

    const candidateBoard = [...state.board];
    candidateBoard[cell1] = c1;
    candidateBoard[cell2] = c2;

    if (findColorLinkProof(candidateBoard, 7000) !== null) {
      return [
        { cell: cell1, color: c1 },
        { cell: cell2, color: c2 },
      ];
    }
  }

  return null;
}

export const colorLinkCartridge: ServerGameCartridge<ColorLinkState> = {
  id: 'color_link',

  init({ players, now }) {
    const p0 = players[0]?.id ?? '';
    const p1 = players[1]?.id ?? p0;
    const seatIds = p0 === p1 ? [p0] : [p0, p1];
    const firstPlayerId = seatIds[Math.floor(Math.random() * seatIds.length)] ?? p0;

    const scores: Record<string, number> = {};
    for (const id of seatIds) {
      scores[id] = 0;
    }

    const state: ColorLinkState = {
      round: 1,
      maxRounds: MAX_ROUNDS,
      targetScore: TARGET_SCORE,
      size: GRID_SIZE,
      subPhase: 'PLACE',
      phaseEndsAt: now + PLACE_MS,
      seatIds,
      activePlayerId: firstPlayerId,
      lastPlacerId: null,
      lastRoundLoserId: null,
      turnNumber: 1,
      requiredPlacements: 1,
      board: Array<string | null>(CELL_COUNT).fill(null),
      colorCounts: {},
      proofPaths: null,
      lastOutcome: null,
      scores,
    };

    return {
      state,
      finished: false,
      nextAlarmAt: state.phaseEndsAt,
      announcement: `色彩連線第 1 回合開始。由 ${playerName(players, firstPlayerId)} 先手放置 1 枚棋子。`,
    };
  },

  onAction(state, playerId, action, players, now) {
    const type = String(action.type ?? '');

    if (state.subPhase === 'CHOOSE_FIRST' && type === 'CHOOSE_ORDER') {
      if (playerId !== state.activePlayerId) {
        return { state, finished: false, nextAlarmAt: state.phaseEndsAt };
      }
      const goFirst = Boolean(action.goFirst);
      const firstId = goFirst ? playerId : getOpponentId(state, playerId);
      state.activePlayerId = firstId;
      state.subPhase = 'PLACE';
      state.turnNumber = 1;
      state.requiredPlacements = 1;
      state.lastPlacerId = null;
      state.phaseEndsAt = now + PLACE_MS;
      return {
        state,
        finished: false,
        nextAlarmAt: state.phaseEndsAt,
        announcement: `第 ${state.round} 回合由 ${playerName(players, firstId)} 先手放置 1 枚棋子。`,
      };
    }

    if (state.subPhase === 'PLACE') {
      if (playerId !== state.activePlayerId) {
        return { state, finished: false, nextAlarmAt: state.phaseEndsAt };
      }

      if (type === 'DECLARE_IMPOSSIBLE') {
        if (!state.lastPlacerId) {
          return { state, finished: false, nextAlarmAt: state.phaseEndsAt };
        }
        const proverId = state.lastPlacerId;
        state.subPhase = 'PROVE';
        state.activePlayerId = proverId;
        state.phaseEndsAt = now + PROVE_MS;
        return {
          state,
          finished: false,
          nextAlarmAt: state.phaseEndsAt,
          announcement: `${playerName(players, playerId)} 宣告不可能。請 ${playerName(players, proverId)} 於限時內提交所有色彩長度至少為 6 的不相交連線證明。`,
        };
      }

      if (type === 'PLACE_PIECES') {
        const rawPlacements = action.placements;
        if (!Array.isArray(rawPlacements) || rawPlacements.length !== state.requiredPlacements) {
          return { state, finished: false, nextAlarmAt: state.phaseEndsAt };
        }

        const parsed: Array<{ cell: number; color: string }> = [];
        const seenCells = new Set<number>();
        const seenColors = new Set<string>();

        for (const item of rawPlacements) {
          if (!item || typeof item !== 'object') {
            return { state, finished: false, nextAlarmAt: state.phaseEndsAt };
          }
          const rec = item as Record<string, unknown>;
          const cell = Number(rec.cell);
          const color = String(rec.color ?? '');
          if (!Number.isInteger(cell) || cell < 0 || cell >= CELL_COUNT) {
            return { state, finished: false, nextAlarmAt: state.phaseEndsAt };
          }
          if (state.board[cell] !== null || seenCells.has(cell)) {
            return { state, finished: false, nextAlarmAt: state.phaseEndsAt };
          }
          if (!COLORS.includes(color) || seenColors.has(color)) {
            return { state, finished: false, nextAlarmAt: state.phaseEndsAt };
          }
          if ((state.colorCounts[color] ?? 0) >= 2) {
            return { state, finished: false, nextAlarmAt: state.phaseEndsAt };
          }
          seenCells.add(cell);
          seenColors.add(color);
          parsed.push({ cell, color });
        }

        for (const p of parsed) {
          state.board[p.cell] = p.color;
          state.colorCounts[p.color] = (state.colorCounts[p.color] ?? 0) + 1;
        }

        state.lastPlacerId = playerId;
        state.activePlayerId = getOpponentId(state, playerId);
        state.turnNumber += 1;
        state.requiredPlacements = 2;
        state.phaseEndsAt = now + PLACE_MS;
        return { state, finished: false, nextAlarmAt: state.phaseEndsAt };
      }

      return { state, finished: false, nextAlarmAt: state.phaseEndsAt };
    }

    if (state.subPhase === 'PROVE') {
      if (playerId !== state.activePlayerId) {
        return { state, finished: false, nextAlarmAt: state.phaseEndsAt };
      }

      const challengerId = getOpponentId(state, playerId);

      if (type === 'CONCEDE_PROOF') {
        const outcome = `${playerName(players, playerId)} 放棄證明，宣告不可能成立，${playerName(players, challengerId)} 獲得 1 分。`;
        concludeRound(state, challengerId, outcome, null, now);
        return {
          state,
          finished: false,
          nextAlarmAt: state.phaseEndsAt,
          announcement: outcome,
        };
      }

      if (type === 'SUBMIT_PROOF') {
        const validated = validateProofPaths(state.board, action.paths);
        if (validated) {
          const outcome = `${playerName(players, playerId)} 成功完成所有色彩的連線證明，獲得 1 分。`;
          concludeRound(state, playerId, outcome, validated, now);
          return {
            state,
            finished: false,
            nextAlarmAt: state.phaseEndsAt,
            announcement: outcome,
          };
        }
        const outcome = `${playerName(players, playerId)} 提交的連線證明不符規則，${playerName(players, challengerId)} 獲得 1 分。`;
        concludeRound(state, challengerId, outcome, null, now);
        return {
          state,
          finished: false,
          nextAlarmAt: state.phaseEndsAt,
          announcement: outcome,
        };
      }
    }

    return { state, finished: false, nextAlarmAt: state.phaseEndsAt };
  },

  runBots(state, bots, allPlayers, now) {
    if (state.subPhase === 'ROUND_REVEAL') {
      return { state, finished: false, nextAlarmAt: state.phaseEndsAt };
    }
    const bot = bots.find((b) => b.id === state.activePlayerId);
    if (!bot) {
      return { state, finished: false, nextAlarmAt: state.phaseEndsAt };
    }

    if (state.subPhase === 'CHOOSE_FIRST') {
      return this.onAction(
        state,
        bot.id,
        { type: 'CHOOSE_ORDER', goFirst: Math.random() < 0.5 },
        allPlayers,
        now
      );
    }

    if (state.subPhase === 'PLACE') {
      if (state.lastPlacerId !== null) {
        const available = getAvailableColors(state.colorCounts);
        if (available.length < 2) {
          return this.onAction(state, bot.id, { type: 'DECLARE_IMPOSSIBLE' }, allPlayers, now);
        }
        const currentProof = findColorLinkProof(state.board, 25000);
        if (currentProof === null) {
          return this.onAction(state, bot.id, { type: 'DECLARE_IMPOSSIBLE' }, allPlayers, now);
        }
      }

      const placements = pickBotPlacements(state);
      if (placements) {
        return this.onAction(state, bot.id, { type: 'PLACE_PIECES', placements }, allPlayers, now);
      }

      if (state.lastPlacerId !== null) {
        return this.onAction(state, bot.id, { type: 'DECLARE_IMPOSSIBLE' }, allPlayers, now);
      }

      // Fallback for turn 1 if needed
      const emptyCell = state.board.findIndex((c) => c === null);
      if (emptyCell >= 0) {
        return this.onAction(
          state,
          bot.id,
          { type: 'PLACE_PIECES', placements: [{ cell: emptyCell, color: 'A' }] },
          allPlayers,
          now
        );
      }
      return { state, finished: false, nextAlarmAt: state.phaseEndsAt };
    }

    if (state.subPhase === 'PROVE') {
      const proof = findColorLinkProof(state.board, 45000);
      if (proof) {
        return this.onAction(state, bot.id, { type: 'SUBMIT_PROOF', paths: proof }, allPlayers, now);
      }
      return this.onAction(state, bot.id, { type: 'CONCEDE_PROOF' }, allPlayers, now);
    }

    return { state, finished: false, nextAlarmAt: state.phaseEndsAt };
  },

  onAlarm(state, players, now) {
    if (now < state.phaseEndsAt) {
      return { state, finished: false, nextAlarmAt: state.phaseEndsAt };
    }

    if (state.subPhase === 'CHOOSE_FIRST') {
      return this.onAction(state, state.activePlayerId, { type: 'CHOOSE_ORDER', goFirst: true }, players, now);
    }

    if (state.subPhase === 'PLACE') {
      const loserId = state.activePlayerId;
      const winnerId = getOpponentId(state, loserId);
      const outcome = `${playerName(players, loserId)} 落子逾時，由 ${playerName(players, winnerId)} 獲得本回合 1 分。`;
      concludeRound(state, winnerId, outcome, null, now);
      return {
        state,
        finished: false,
        nextAlarmAt: state.phaseEndsAt,
        announcement: outcome,
      };
    }

    if (state.subPhase === 'PROVE') {
      const proverId = state.activePlayerId;
      const challengerId = getOpponentId(state, proverId);
      const outcome = `${playerName(players, proverId)} 證明逾時，${playerName(players, challengerId)} 獲得本回合 1 分。`;
      concludeRound(state, challengerId, outcome, null, now);
      return {
        state,
        finished: false,
        nextAlarmAt: state.phaseEndsAt,
        announcement: outcome,
      };
    }

    // ROUND_REVEAL expired
    const reachedTarget = state.seatIds.some((id) => (state.scores[id] ?? 0) >= state.targetScore);
    if (reachedTarget || state.round >= state.maxRounds) {
      return {
        state,
        finished: true,
        nextAlarmAt: null,
        rankings: buildRankings(state, players),
        announcement: '色彩連線比賽結束，正在結算最終勝負。',
      };
    }

    state.round += 1;
    resetBoardForNewRound(state);
    state.subPhase = 'CHOOSE_FIRST';
    state.activePlayerId = state.lastRoundLoserId ?? state.seatIds[0] ?? '';
    state.phaseEndsAt = now + CHOOSE_FIRST_MS;
    return {
      state,
      finished: false,
      nextAlarmAt: state.phaseEndsAt,
      announcement: `進入第 ${state.round} 回合，請 ${playerName(players, state.activePlayerId)} 決定先手或後手。`,
    };
  },

  projectPublic(state) {
    return {
      round: state.round,
      maxRounds: state.maxRounds,
      targetScore: state.targetScore,
      size: state.size,
      subPhase: state.subPhase,
      phaseEndsAt: state.phaseEndsAt,
      seatIds: state.seatIds,
      activePlayerId: state.activePlayerId,
      lastPlacerId: state.lastPlacerId,
      turnNumber: state.turnNumber,
      requiredPlacements: state.requiredPlacements,
      board: state.board,
      colorCounts: state.colorCounts,
      proofPaths: state.proofPaths,
      lastOutcome: state.lastOutcome,
      scores: state.scores,
    };
  },

  projectPrivate(state, playerId) {
    return {
      isMyTurn: state.activePlayerId === playerId && state.subPhase !== 'ROUND_REVEAL',
      canDeclareImpossible:
        state.subPhase === 'PLACE' &&
        state.activePlayerId === playerId &&
        state.lastPlacerId !== null,
      isProver: state.subPhase === 'PROVE' && state.activePlayerId === playerId,
      availableColors: getAvailableColors(state.colorCounts),
    };
  },

  forceFinish(state, players, now) {
    if (state.subPhase !== 'ROUND_REVEAL') {
      state.subPhase = 'ROUND_REVEAL';
      state.phaseEndsAt = now;
    }
    return {
      state,
      finished: true,
      nextAlarmAt: null,
      rankings: buildRankings(state, players),
      announcement: '色彩連線提前結束，已依目前得分結算順位。',
    };
  },
};
