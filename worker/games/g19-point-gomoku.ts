import type { PlayerProfile } from '../../shared/types.ts';
import {
  COIN_TOSS_MS,
  type CoinTossState,
  createCoinToss,
  projectPublicCoinToss,
} from './coin-toss.ts';
import type { GameRankEntry, ServerGameCartridge } from './types.ts';

export type PointGomokuSubPhase = 'COIN_TOSS' | 'SELECT' | 'BID' | 'REVEAL';

export interface GridPoint {
  x: number;
  y: number;
}

export interface GomokuPlacement {
  x: number;
  y: number;
  winnerId: string;
}

export interface GomokuWinningLine {
  playerId: string;
  cells: GridPoint[];
}

export interface PointGomokuState {
  round: number;
  rematchCount: number;
  pendingRematch: boolean;
  size: number;
  subPhase: PointGomokuSubPhase;
  phaseStartedAt: number;
  phaseDurationMs: number;
  phaseEndsAt: number;
  seatIds: string[];
  chooserId: string;
  coinToss: CoinTossState | null;
  board: (string | null)[];
  selectedCells: GridPoint[] | null;
  points: Record<string, number>;
  carryover: Record<string, number>;
  bids: Record<string, [number, number, number]>;
  lastPlacements: GomokuPlacement[] | null;
  winningLines: GomokuWinningLine[] | null;
  stoneCounts: Record<string, number>;
  gameEnded: boolean;
}

const BOARD_SIZE = 19;
const BASE_ROUND_POINTS = 10;
const SELECT_MS = 90_000;
const BID_MS = 90_000;
const REVEAL_MS = 4_000;

const AXES: ReadonlyArray<readonly [number, number]> = [
  [1, 0],
  [0, 1],
  [1, 1],
  [1, -1],
];

function idxOf(x: number, y: number): number {
  return y * BOARD_SIZE + x;
}

function inBounds(x: number, y: number): boolean {
  return x >= 0 && x < BOARD_SIZE && y >= 0 && y < BOARD_SIZE;
}

function getNonChooserId(state: PointGomokuState): string {
  return state.seatIds.find((id) => id !== state.chooserId) ?? state.seatIds[0];
}

function getPlayerName(players: PlayerProfile[], playerId: string): string {
  return players.find((p) => p.id === playerId)?.name ?? '玩家';
}

function validateThreeLine(board: (string | null)[], rawCells: unknown): GridPoint[] | null {
  if (!Array.isArray(rawCells) || rawCells.length !== 3) return null;

  const parsed: GridPoint[] = [];
  const seen = new Set<string>();
  for (const item of rawCells) {
    if (!item || typeof item !== 'object') return null;
    const x = Number((item as Record<string, unknown>).x);
    const y = Number((item as Record<string, unknown>).y);
    if (!Number.isInteger(x) || !Number.isInteger(y) || !inBounds(x, y)) return null;
    if (board[idxOf(x, y)] !== null) return null;
    const key = `${x},${y}`;
    if (seen.has(key)) return null;
    seen.add(key);
    parsed.push({ x, y });
  }

  // Sort along (x, y) to verify exact 3 consecutive collinear points
  const sorted = [...parsed].sort((a, b) => a.x - b.x || a.y - b.y);
  const dx = sorted[1].x - sorted[0].x;
  const dy = sorted[1].y - sorted[0].y;
  if (Math.abs(dx) > 1 || Math.abs(dy) > 1 || (dx === 0 && dy === 0)) return null;
  if (sorted[2].x - sorted[1].x !== dx || sorted[2].y - sorted[1].y !== dy) return null;

  // Preserve original click order if already consecutive, otherwise return canonical order
  const rdx = parsed[1].x - parsed[0].x;
  const rdy = parsed[1].y - parsed[0].y;
  if (parsed[2].x - parsed[1].x === rdx && parsed[2].y - parsed[1].y === rdy) {
    return parsed;
  }
  return sorted;
}

function findExactFiveLines(board: (string | null)[]): GomokuWinningLine[] {
  const lines: GomokuWinningLine[] = [];

  for (let y = 0; y < BOARD_SIZE; y++) {
    for (let x = 0; x < BOARD_SIZE; x++) {
      const owner = board[idxOf(x, y)];
      if (!owner) continue;

      for (const [dx, dy] of AXES) {
        const px = x - dx;
        const py = y - dy;
        if (inBounds(px, py) && board[idxOf(px, py)] === owner) continue;

        const run: GridPoint[] = [];
        let cx = x;
        let cy = y;
        while (inBounds(cx, cy) && board[idxOf(cx, cy)] === owner) {
          run.push({ x: cx, y: cy });
          cx += dx;
          cy += dy;
        }

        // Strict exact-5 rule: 6 or more in a row does NOT count
        if (run.length === 5) {
          lines.push({ playerId: owner, cells: run });
        }
      }
    }
  }

  return lines;
}

function hasAnyValidThreeLine(board: (string | null)[]): boolean {
  for (let y = 0; y < BOARD_SIZE; y++) {
    for (let x = 0; x < BOARD_SIZE; x++) {
      if (board[idxOf(x, y)] !== null) continue;
      for (const [dx, dy] of AXES) {
        const x1 = x + dx;
        const y1 = y + dy;
        const x2 = x + dx * 2;
        const y2 = y + dy * 2;
        if (
          inBounds(x2, y2) &&
          board[idxOf(x1, y1)] === null &&
          board[idxOf(x2, y2)] === null
        ) {
          return true;
        }
      }
    }
  }
  return false;
}

function evaluateCellForPlayer(
  board: (string | null)[],
  x: number,
  y: number,
  playerId: string
): number {
  let score = 0;
  // Slight center preference
  const centerDist = Math.abs(x - 9) + Math.abs(y - 9);
  score += Math.max(0, 12 - centerDist) * 0.4;

  for (const [dx, dy] of AXES) {
    let left = 0;
    let right = 0;
    let cx = x - dx;
    let cy = y - dy;
    while (inBounds(cx, cy) && board[idxOf(cx, cy)] === playerId) {
      left += 1;
      cx -= dx;
      cy -= dy;
    }
    const leftOpen = inBounds(cx, cy) && board[idxOf(cx, cy)] === null ? 1 : 0;

    cx = x + dx;
    cy = y + dy;
    while (inBounds(cx, cy) && board[idxOf(cx, cy)] === playerId) {
      right += 1;
      cx += dx;
      cy += dy;
    }
    const rightOpen = inBounds(cx, cy) && board[idxOf(cx, cy)] === null ? 1 : 0;

    const total = left + 1 + right;
    const openEnds = leftOpen + rightOpen;

    if (total === 5) {
      score += 10_000;
    } else if (total > 5) {
      // Overline is invalid as an exact 5, penalize slightly
      score -= 15;
    } else if (total === 4) {
      score += openEnds === 2 ? 1_200 : openEnds === 1 ? 380 : 10;
    } else if (total === 3) {
      score += openEnds === 2 ? 260 : openEnds === 1 ? 65 : 5;
    } else if (total === 2) {
      score += openEnds === 2 ? 42 : openEnds === 1 ? 14 : 2;
    }
  }

  return score;
}

function pickSmartThreeLine(
  board: (string | null)[],
  myId: string,
  oppId: string
): GridPoint[] | null {
  const occupied: GridPoint[] = [];
  for (let y = 0; y < BOARD_SIZE; y++) {
    for (let x = 0; x < BOARD_SIZE; x++) {
      if (board[idxOf(x, y)] !== null) occupied.push({ x, y });
    }
  }

  // Opening move near board center
  if (occupied.length === 0) {
    const openings: GridPoint[][] = [
      [
        { x: 8, y: 9 },
        { x: 9, y: 9 },
        { x: 10, y: 9 },
      ],
      [
        { x: 9, y: 8 },
        { x: 9, y: 9 },
        { x: 9, y: 10 },
      ],
      [
        { x: 8, y: 8 },
        { x: 9, y: 9 },
        { x: 10, y: 10 },
      ],
    ];
    return openings[Math.floor(Math.random() * openings.length)];
  }

  // Collect candidate empty cells within radius 2 of existing stones
  const nearSet = new Set<number>();
  for (const pt of occupied) {
    for (let dy = -2; dy <= 2; dy++) {
      for (let dx = -2; dx <= 2; dx++) {
        const nx = pt.x + dx;
        const ny = pt.y + dy;
        if (inBounds(nx, ny) && board[idxOf(nx, ny)] === null) {
          nearSet.add(idxOf(nx, ny));
        }
      }
    }
  }

  const scoredLines: Array<{ cells: GridPoint[]; score: number }> = [];
  const seenLines = new Set<string>();

  for (const flatIdx of nearSet) {
    const x = flatIdx % BOARD_SIZE;
    const y = Math.floor(flatIdx / BOARD_SIZE);

    for (const [dx, dy] of AXES) {
      for (const offset of [-2, -1, 0]) {
        const sx = x + dx * offset;
        const sy = y + dy * offset;
        const mx = sx + dx;
        const my = sy + dy;
        const ex = sx + dx * 2;
        const ey = sy + dy * 2;
        if (!inBounds(sx, sy) || !inBounds(ex, ey)) continue;
        if (
          board[idxOf(sx, sy)] !== null ||
          board[idxOf(mx, my)] !== null ||
          board[idxOf(ex, ey)] !== null
        ) {
          continue;
        }
        const key = `${sx},${sy}|${ex},${ey}`;
        if (seenLines.has(key)) continue;
        seenLines.add(key);

        const cells: GridPoint[] = [
          { x: sx, y: sy },
          { x: mx, y: my },
          { x: ex, y: ey },
        ];
        let lineScore = 0;
        for (const c of cells) {
          const myVal = evaluateCellForPlayer(board, c.x, c.y, myId);
          const oppVal = evaluateCellForPlayer(board, c.x, c.y, oppId);
          lineScore += Math.max(myVal * 1.1, oppVal * 1.05);
        }
        scoredLines.push({ cells, score: lineScore });
      }
    }
  }

  if (scoredLines.length > 0) {
    scoredLines.sort((a, b) => b.score - a.score);
    const topK = Math.min(3, scoredLines.length);
    return scoredLines[Math.floor(Math.random() * topK)].cells;
  }

  // Fallback: scan entire board for any valid 3-line
  for (let y = 0; y < BOARD_SIZE; y++) {
    for (let x = 0; x < BOARD_SIZE; x++) {
      if (board[idxOf(x, y)] !== null) continue;
      for (const [dx, dy] of AXES) {
        const x1 = x + dx;
        const y1 = y + dy;
        const x2 = x + dx * 2;
        const y2 = y + dy * 2;
        if (
          inBounds(x2, y2) &&
          board[idxOf(x1, y1)] === null &&
          board[idxOf(x2, y2)] === null
        ) {
          return [
            { x, y },
            { x: x1, y: y1 },
            { x: x2, y: y2 },
          ];
        }
      }
    }
  }

  return null;
}

function computeBotBids(
  state: PointGomokuState,
  botId: string
): [number, number, number] {
  const budget = state.points[botId] ?? BASE_ROUND_POINTS;
  const cells = state.selectedCells;
  if (!cells || cells.length !== 3 || budget < 3) {
    return [1, 1, 1];
  }

  const oppId = state.seatIds.find((id) => id !== botId) ?? botId;
  const weights = cells.map((c) => {
    const myVal = evaluateCellForPlayer(state.board, c.x, c.y, botId);
    const oppVal = evaluateCellForPlayer(state.board, c.x, c.y, oppId);
    return Math.max(8, myVal * 1.05 + oppVal * 0.95);
  });

  const maxWeight = Math.max(...weights);
  const isCritical = maxWeight >= 900;
  // Save some points for floor(rem/2) carryover unless round is critical
  const spendRatio = isCritical ? 0.95 : 0.62 + Math.random() * 0.24;
  const totalSpend = Math.max(3, Math.min(budget, Math.round(budget * spendRatio)));
  const extraPool = totalSpend - 3;

  const weightSum = weights.reduce((a, b) => a + b, 0);
  const raw = weights.map((w) => (extraPool * w) / weightSum);
  const bids: [number, number, number] = [
    1 + Math.floor(raw[0]),
    1 + Math.floor(raw[1]),
    1 + Math.floor(raw[2]),
  ];

  let leftover = totalSpend - (bids[0] + bids[1] + bids[2]);
  const order = [0, 1, 2].sort((a, b) => weights[b] - weights[a]);
  let cursor = 0;
  while (leftover > 0) {
    bids[order[cursor % 3]] += 1;
    leftover -= 1;
    cursor += 1;
  }

  // Chooser loses ties, so bias +1 toward top-priority cell if budget permits
  if (botId === state.chooserId && bids[0] + bids[1] + bids[2] < budget) {
    bids[order[0]] += 1;
  }

  return bids;
}

function buildRankings(state: PointGomokuState, players: PlayerProfile[]): GameRankEntry[] {
  const lineCounts: Record<string, number> = {};
  for (const p of players) lineCounts[p.id] = 0;
  for (const line of state.winningLines ?? []) {
    lineCounts[line.playerId] = (lineCounts[line.playerId] ?? 0) + 1;
  }

  // Strictly rank by exact-5 count only (equal exact-5 count is a true tie, never broken by stone count!)
  const sorted = [...players].sort(
    (a, b) => (lineCounts[b.id] ?? 0) - (lineCounts[a.id] ?? 0)
  );

  let currentRank = 1;
  return sorted.map((p, idx) => {
    const lines = lineCounts[p.id] ?? 0;
    const stones = state.stoneCounts[p.id] ?? 0;
    const prev = idx > 0 ? sorted[idx - 1] : null;
    if (prev !== null && (lineCounts[prev.id] ?? 0) !== lines) {
      currentRank = idx + 1;
    }
    return {
      playerId: p.id,
      rank: currentRank,
      rawScore: lines * 1000,
      note:
        lines > 0
          ? `完成 ${lines} 條精準五連`
          : `落子 ${stones} 顆`,
    };
  });
}

function resetBoardForRematch(state: PointGomokuState, now: number): void {
  state.rematchCount += 1;
  state.pendingRematch = false;
  state.gameEnded = false;
  state.round = 1;
  state.board = Array(BOARD_SIZE * BOARD_SIZE).fill(null);
  state.selectedCells = null;
  state.bids = {};
  state.lastPlacements = null;
  state.winningLines = null;
  state.chooserId = getNonChooserId(state);
  for (const pid of state.seatIds) {
    state.points[pid] = BASE_ROUND_POINTS;
    state.carryover[pid] = 0;
    state.stoneCounts[pid] = 0;
  }
  state.subPhase = 'SELECT';
  state.phaseStartedAt = now;
  state.phaseDurationMs = SELECT_MS;
  state.phaseEndsAt = now + SELECT_MS;
}

function resolveBids(
  state: PointGomokuState,
  players: PlayerProfile[],
  now: number
): string {
  const chooserId = state.chooserId;
  const nonChooserId = getNonChooserId(state);

  // Fill default minimum bid [1, 1, 1] for any timed-out player
  for (const pid of state.seatIds) {
    if (!state.bids[pid]) {
      state.bids[pid] = [1, 1, 1];
    }
  }

  const cells = state.selectedCells ?? [];
  const chooserBids = state.bids[chooserId] ?? [1, 1, 1];
  const nonChooserBids = state.bids[nonChooserId] ?? [1, 1, 1];
  const placements: GomokuPlacement[] = [];

  for (let i = 0; i < cells.length; i++) {
    const cell = cells[i];
    // Higher bidder wins; on tie, NON-chooser wins!
    const winnerId = chooserBids[i] > nonChooserBids[i] ? chooserId : nonChooserId;
    state.board[idxOf(cell.x, cell.y)] = winnerId;
    state.stoneCounts[winnerId] = (state.stoneCounts[winnerId] ?? 0) + 1;
    placements.push({ x: cell.x, y: cell.y, winnerId });
  }

  // Update private points with floor(remaining / 2) carryover
  for (const pid of state.seatIds) {
    const spent = state.bids[pid].reduce((a, b) => a + b, 0);
    const remaining = Math.max(0, (state.points[pid] ?? BASE_ROUND_POINTS) - spent);
    const nextCarry = Math.floor(remaining / 2);
    state.carryover[pid] = nextCarry;
    state.points[pid] = BASE_ROUND_POINTS + nextCarry;
  }

  state.lastPlacements = placements;
  const exactFives = findExactFiveLines(state.board);
  state.winningLines = exactFives.length > 0 ? exactFives : null;

  const countBySeat: Record<string, number> = {};
  for (const pid of state.seatIds) countBySeat[pid] = 0;
  for (const line of exactFives) {
    countBySeat[line.playerId] = (countBySeat[line.playerId] ?? 0) + 1;
  }

  const [p0, p1] = state.seatIds;
  const c0 = countBySeat[p0] ?? 0;
  const c1 = p1 ? (countBySeat[p1] ?? 0) : 0;
  const hasDecisiveWinner = exactFives.length > 0 && c0 !== c1;
  const isEqualFiveDraw = exactFives.length > 0 && c0 === c1;
  const noLineLeft = !hasAnyValidThreeLine(state.board);

  state.gameEnded = hasDecisiveWinner;
  state.pendingRematch = !hasDecisiveWinner && (isEqualFiveDraw || noLineLeft);

  state.subPhase = 'REVEAL';
  state.phaseStartedAt = now;
  state.phaseDurationMs = REVEAL_MS;
  state.phaseEndsAt = now + REVEAL_MS;

  if (hasDecisiveWinner) {
    if (c0 > c1) {
      return `${getPlayerName(players, p0)} 達成精準五連（${c0} 條），鎖定勝利。`;
    }
    return `${getPlayerName(players, p1)} 達成精準五連（${c1} 條），鎖定勝利。`;
  }

  if (isEqualFiveDraw) {
    return `雙方同時完成相同數量的精準五連（各 ${c0} 條）平手，將於空棋盤重賽直到分出勝負。`;
  }

  if (noLineLeft) {
    return '棋盤已無可選的三連空位形成平手，將於空棋盤重賽直到分出勝負。';
  }

  return `第 ${state.round} 回合點數競標結算完成，3 處棋位歸屬已公開。`;
}

export const pointGomokuCartridge: ServerGameCartridge<PointGomokuState> = {
  id: 'point_gomoku',

  init({ players, now }) {
    const rawIds = players.slice(0, 2).map((p) => p.id);
    const seatIds =
      rawIds.length >= 2 && Math.random() < 0.5 ? [rawIds[1], rawIds[0]] : rawIds;
    const chooserId = seatIds[0];

    const points: Record<string, number> = {};
    const carryover: Record<string, number> = {};
    const stoneCounts: Record<string, number> = {};
    for (const pid of seatIds) {
      points[pid] = BASE_ROUND_POINTS;
      carryover[pid] = 0;
      stoneCounts[pid] = 0;
    }

    const coinToss = createCoinToss(rawIds, chooserId, now, COIN_TOSS_MS);
    return {
      state: {
        round: 1,
        rematchCount: 0,
        pendingRematch: false,
        size: BOARD_SIZE,
        subPhase: 'COIN_TOSS',
        phaseStartedAt: now,
        phaseDurationMs: COIN_TOSS_MS,
        phaseEndsAt: coinToss.endsAt,
        seatIds,
        chooserId,
        coinToss,
        board: Array.from({ length: BOARD_SIZE * BOARD_SIZE }, () => null),
        selectedCells: null,
        points,
        carryover,
        bids: {},
        lastPlacements: null,
        winningLines: null,
        stoneCounts,
        gameEnded: false,
      },
      finished: false,
      nextAlarmAt: coinToss.endsAt,
      announcement: '正在擲硬幣決定第 1 回合的先手選擇玩家…',
    };
  },

  onAction(state, playerId, action, players, now) {
    if (!state.seatIds.includes(playerId)) {
      return { state, finished: false, nextAlarmAt: state.phaseEndsAt };
    }

    const type = String(action.type ?? '');

    if (state.subPhase === 'SELECT') {
      if (playerId !== state.chooserId || type !== 'SELECT_LINE') {
        return { state, finished: false, nextAlarmAt: state.phaseEndsAt };
      }
      const validCells = validateThreeLine(state.board, action.cells);
      if (!validCells) {
        return { state, finished: false, nextAlarmAt: state.phaseEndsAt };
      }

      state.selectedCells = validCells;
      state.bids = {};
      state.subPhase = 'BID';
      state.phaseStartedAt = now;
      state.phaseDurationMs = BID_MS;
      state.phaseEndsAt = now + BID_MS;
      return {
        state,
        finished: false,
        nextAlarmAt: state.phaseEndsAt,
        announcement: `${getPlayerName(players, playerId)} 已選定連續 3 個點。請雙方秘密分配點數（每點至少 1 點，平手由非選擇玩家落子）。`,
      };
    }

    if (state.subPhase === 'BID') {
      if (type !== 'SUBMIT_BIDS' || state.bids[playerId]) {
        return { state, finished: false, nextAlarmAt: state.phaseEndsAt };
      }
      if (!Array.isArray(action.bids) || action.bids.length !== 3) {
        return { state, finished: false, nextAlarmAt: state.phaseEndsAt };
      }

      const b0 = Number(action.bids[0]);
      const b1 = Number(action.bids[1]);
      const b2 = Number(action.bids[2]);
      const budget = state.points[playerId] ?? BASE_ROUND_POINTS;

      if (
        !Number.isInteger(b0) ||
        !Number.isInteger(b1) ||
        !Number.isInteger(b2) ||
        b0 < 1 ||
        b1 < 1 ||
        b2 < 1 ||
        b0 + b1 + b2 > budget
      ) {
        return { state, finished: false, nextAlarmAt: state.phaseEndsAt };
      }

      state.bids[playerId] = [b0, b1, b2];

      const allBid = state.seatIds.every((pid) => Boolean(state.bids[pid]));
      if (allBid) {
        const announcement = resolveBids(state, players, now);
        return { state, finished: false, nextAlarmAt: state.phaseEndsAt, announcement };
      }

      return { state, finished: false, nextAlarmAt: state.phaseEndsAt };
    }

    return { state, finished: false, nextAlarmAt: state.phaseEndsAt };
  },

  runBots(state, bots, allPlayers, now) {
    if (state.subPhase === 'SELECT') {
      const bot = bots.find((b) => b.id === state.chooserId);
      if (!bot) {
        return { state, finished: false, nextAlarmAt: state.phaseEndsAt };
      }
      const oppId = getNonChooserId(state);
      const line = pickSmartThreeLine(state.board, bot.id, oppId);
      if (!line) {
        state.gameEnded = true;
        state.subPhase = 'REVEAL';
        state.phaseStartedAt = now;
        state.phaseDurationMs = REVEAL_MS;
        state.phaseEndsAt = now + REVEAL_MS;
        return { state, finished: false, nextAlarmAt: state.phaseEndsAt };
      }
      return this.onAction(state, bot.id, { type: 'SELECT_LINE', cells: line }, allPlayers, now);
    }

    if (state.subPhase === 'BID') {
      let lastRes: ReturnType<ServerGameCartridge<PointGomokuState>['onAction']> = {
        state,
        finished: false,
        nextAlarmAt: state.phaseEndsAt,
      };
      for (const bot of bots) {
        if (!state.seatIds.includes(bot.id) || state.bids[bot.id]) continue;
        const bids = computeBotBids(state, bot.id);
        lastRes = this.onAction(state, bot.id, { type: 'SUBMIT_BIDS', bids }, allPlayers, now);
        if (state.subPhase !== 'BID') return lastRes;
      }
      return lastRes;
    }

    return { state, finished: false, nextAlarmAt: state.phaseEndsAt };
  },

  onAlarm(state, players, now) {
    if (now < state.phaseEndsAt) {
      return { state, finished: false, nextAlarmAt: state.phaseEndsAt };
    }

    if (state.subPhase === 'COIN_TOSS') {
      state.coinToss = null;
      state.subPhase = 'SELECT';
      state.phaseStartedAt = now;
      state.phaseDurationMs = SELECT_MS;
      state.phaseEndsAt = now + SELECT_MS;
      return {
        state,
        finished: false,
        nextAlarmAt: state.phaseEndsAt,
        announcement: `第 1 回合開始，經擲硬幣決定由 ${getPlayerName(players, state.chooserId)}（黑棋）擔任選擇玩家，請選出連續的 3 個空點。`,
      };
    }

    if (state.subPhase === 'SELECT') {
      const oppId = getNonChooserId(state);
      const autoLine = pickSmartThreeLine(state.board, state.chooserId, oppId);
      if (!autoLine) {
        resetBoardForRematch(state, now);
        return {
          state,
          finished: false,
          nextAlarmAt: state.phaseEndsAt,
          announcement: `棋盤已無可選的三連空位形成平手，開始第 ${state.rematchCount} 次加賽，由 ${getPlayerName(players, state.chooserId)} 先手選點。`,
        };
      }
      state.selectedCells = autoLine;
      state.bids = {};
      state.subPhase = 'BID';
      state.phaseStartedAt = now;
      state.phaseDurationMs = BID_MS;
      state.phaseEndsAt = now + BID_MS;
      return {
        state,
        finished: false,
        nextAlarmAt: state.phaseEndsAt,
        announcement: '選點超時，系統已自動選定連續 3 個點。請雙方秘密分配點數。',
      };
    }

    if (state.subPhase === 'BID') {
      const announcement = resolveBids(state, players, now);
      return { state, finished: false, nextAlarmAt: state.phaseEndsAt, announcement };
    }

    // REVEAL finished
    if (state.gameEnded) {
      return {
        state,
        finished: true,
        nextAlarmAt: null,
        rankings: buildRankings(state, players),
        announcement: '點數五子棋對局結束，以下為最終勝負結果。',
      };
    }

    if (state.pendingRematch) {
      resetBoardForRematch(state, now);
      return {
        state,
        finished: false,
        nextAlarmAt: state.phaseEndsAt,
        announcement: `雙方平手，已清空棋盤進入第 ${state.rematchCount} 次加賽，由 ${getPlayerName(players, state.chooserId)} 先手選點。`,
      };
    }

    state.round += 1;
    state.chooserId = getNonChooserId(state);
    state.selectedCells = null;
    state.bids = {};
    state.lastPlacements = null;
    state.subPhase = 'SELECT';
    state.phaseStartedAt = now;
    state.phaseDurationMs = SELECT_MS;
    state.phaseEndsAt = now + SELECT_MS;

    return {
      state,
      finished: false,
      nextAlarmAt: state.phaseEndsAt,
      announcement: `第 ${state.round} 回合開始，輪由 ${getPlayerName(players, state.chooserId)} 擔任選擇玩家。`,
    };
  },

  projectPublic(state) {
    return {
      round: state.round,
      size: state.size,
      subPhase: state.subPhase,
      phaseStartedAt: state.phaseStartedAt,
      phaseDurationMs: state.phaseDurationMs,
      phaseEndsAt: state.phaseEndsAt,
      seatIds: state.seatIds,
      chooserId: state.chooserId,
      coinToss: projectPublicCoinToss(state.coinToss),
      board: state.board,
      selectedCells: state.selectedCells,
      bidSubmittedIds: Object.keys(state.bids),
      lastPlacements: state.subPhase === 'REVEAL' ? state.lastPlacements : null,
      winningLines: state.winningLines,
      stoneCounts: state.stoneCounts,
    };
  },

  projectPrivate(state, playerId) {
    return {
      myPoints: state.points[playerId] ?? BASE_ROUND_POINTS,
      myCarryover: state.carryover[playerId] ?? 0,
      hasBid: Boolean(state.bids[playerId]),
      myBids: state.bids[playerId] ?? null,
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
