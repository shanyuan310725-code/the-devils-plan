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

export type WallDir = 'N' | 'E' | 'S' | 'W';
export type PieceKind = 'SQUARE' | 'CIRCLE';

export interface WallGoPiece {
  id: string;
  ownerId: string;
  kind: PieceKind;
  r: number;
  c: number;
}

export interface WallEdgeRef {
  type: 'H' | 'V';
  r: number;
  c: number;
}

export interface ReachableMove {
  r: number;
  c: number;
  path: Array<[number, number]>;
  brokenEdge?: WallEdgeRef;
}

export interface WallGoSetupSlot {
  slotIndex: number;
  kind: PieceKind;
  available: boolean;
}

export interface WallGoState {
  subPhase: 'DRAW_ORDER' | 'SETUP' | 'PLAY' | 'REVEAL';
  drawPouch: DrawPouchState | null;
  phaseStartedAt: number;
  phaseEndsAt: number;
  boardSize: number; // 7
  playerIds: string[];
  isTwoPlayer: boolean;
  wallBreakEnabled: boolean;
  setupOrder: string[];
  setupCursor: number;
  turnIndex: number;
  turnsPlayed: number;
  pieces: WallGoPiece[];
  // Horizontal walls below row r (0..5, col 0..6): hWalls[r][c] blocks (r,c)<->(r+1,c)
  hWalls: boolean[][];
  hWallOwners: (string | null)[][];
  // Vertical walls right of col c (row 0..6, col 0..5): vWalls[r][c] blocks (r,c)<->(r,c+1)
  vWalls: boolean[][];
  vWallOwners: (string | null)[][];
  lastWall: (WallEdgeRef & { seq: number }) | null;
  wallSeq: number;
  wallBreakLeft: Record<string, number>;
  territories: Record<string, { total: number; largest: number }>;
  territoryCells: Record<string, string>;
  lastActionNote: string;
}

const BOARD_N = 7;
const SETUP_MS = 30000;
const PLAY_MS = 90000;
const REVEAL_MS = 5000;

function edgeBetween(r1: number, c1: number, r2: number, c2: number): WallEdgeRef | null {
  if (r2 === r1 - 1 && c2 === c1) return { type: 'H', r: r2, c: c1 };
  if (r2 === r1 + 1 && c2 === c1) return { type: 'H', r: r1, c: c1 };
  if (c2 === c1 - 1 && r2 === r1) return { type: 'V', r: r1, c: c2 };
  if (c2 === c1 + 1 && r2 === r1) return { type: 'V', r: r1, c: c1 };
  return null;
}

function hasWallOnEdge(state: WallGoState, edge: WallEdgeRef): boolean {
  if (edge.type === 'H') return Boolean(state.hWalls[edge.r]?.[edge.c]);
  return Boolean(state.vWalls[edge.r]?.[edge.c]);
}

function hasWallBetween(
  state: WallGoState,
  r1: number,
  c1: number,
  r2: number,
  c2: number
): boolean {
  const edge = edgeBetween(r1, c1, r2, c2);
  if (!edge) return true;
  return hasWallOnEdge(state, edge);
}

function edgeForDir(r: number, c: number, dir: WallDir): WallEdgeRef | null {
  if (dir === 'N' && r > 0) return { type: 'H', r: r - 1, c };
  if (dir === 'S' && r < BOARD_N - 1) return { type: 'H', r, c };
  if (dir === 'W' && c > 0) return { type: 'V', r, c: c - 1 };
  if (dir === 'E' && c < BOARD_N - 1) return { type: 'V', r, c };
  return null;
}

function canPlaceWallOnDir(
  state: WallGoState,
  r: number,
  c: number,
  dir: WallDir,
  justBrokenEdge?: WallEdgeRef
): boolean {
  const edge = edgeForDir(r, c, dir);
  if (!edge) return false;
  if (
    justBrokenEdge &&
    justBrokenEdge.type === edge.type &&
    justBrokenEdge.r === edge.r &&
    justBrokenEdge.c === edge.c
  ) {
    return true;
  }
  return !hasWallOnEdge(state, edge);
}

function setWallOnDir(
  state: WallGoState,
  r: number,
  c: number,
  dir: WallDir,
  ownerId: string | null
): WallEdgeRef | null {
  const edge = edgeForDir(r, c, dir);
  if (!edge) return null;
  const val = ownerId !== null;
  if (edge.type === 'H') {
    state.hWalls[edge.r][edge.c] = val;
    state.hWallOwners[edge.r][edge.c] = ownerId;
  } else {
    state.vWalls[edge.r][edge.c] = val;
    state.vWallOwners[edge.r][edge.c] = ownerId;
  }
  return edge;
}

function clearWallEdge(state: WallGoState, edge: WallEdgeRef): void {
  if (edge.type === 'H') {
    state.hWalls[edge.r][edge.c] = false;
    state.hWallOwners[edge.r][edge.c] = null;
  } else {
    state.vWalls[edge.r][edge.c] = false;
    state.vWallOwners[edge.r][edge.c] = null;
  }
}

function getReachableMoves(
  state: WallGoState,
  piece: WallGoPiece,
  allowWallBreak: boolean
): ReachableMove[] {
  const occupied = new Set(
    state.pieces.filter((p) => p.id !== piece.id).map((p) => `${p.r},${p.c}`)
  );
  const dirs: Array<[number, number]> = [
    [-1, 0],
    [1, 0],
    [0, -1],
    [0, 1],
  ];
  const results = new Map<string, ReachableMove>();
  const freeDestinations = new Set<string>();

  const register = (mv: ReachableMove) => {
    const destKey = `${mv.r},${mv.c}`;
    if (!mv.brokenEdge) {
      // If a free (non-wall-break) path exists, remove any wall-break alternatives to the same destination
      if (!freeDestinations.has(destKey)) {
        for (const k of Array.from(results.keys())) {
          if (k === destKey || k.startsWith(`${destKey}:`)) {
            results.delete(k);
          }
        }
        freeDestinations.add(destKey);
        results.set(destKey, mv);
      }
      return;
    }
    if (freeDestinations.has(destKey)) return;
    // Keep each distinct broken wall edge so CIRCLE pieces can choose which L-path wall to break
    const edgeKey = `${destKey}:${mv.brokenEdge.type},${mv.brokenEdge.r},${mv.brokenEdge.c}`;
    if (!results.has(edgeKey)) {
      results.set(edgeKey, mv);
    }
  };

  for (const [dr1, dc1] of dirs) {
    const r1 = piece.r + dr1;
    const c1 = piece.c + dc1;
    if (r1 < 0 || r1 >= BOARD_N || c1 < 0 || c1 >= BOARD_N) continue;
    if (occupied.has(`${r1},${c1}`)) continue;

    const edge1 = edgeBetween(piece.r, piece.c, r1, c1)!;
    const blocked1 = hasWallOnEdge(state, edge1);
    if (blocked1 && !allowWallBreak) continue;
    const broken1 = blocked1 ? edge1 : undefined;

    if (
      (['N', 'E', 'S', 'W'] as const).some((d) =>
        canPlaceWallOnDir(state, r1, c1, d, broken1)
      )
    ) {
      register({
        r: r1,
        c: c1,
        path: [
          [piece.r, piece.c],
          [r1, c1],
        ],
        brokenEdge: broken1,
      });
    }

    // Step 2: SQUARE goes straight (dr1, dc1); CIRCLE turns 90° left or right
    const step2Dirs: Array<[number, number]> =
      piece.kind === 'SQUARE'
        ? [[dr1, dc1]]
        : dirs.filter(
            ([dr2, dc2]) =>
              (dr2 !== -dr1 || dc2 !== -dc1) && (dr2 !== dr1 || dc2 !== dc1)
          );

    for (const [dr2, dc2] of step2Dirs) {
      const r2 = r1 + dr2;
      const c2 = c1 + dc2;
      if (r2 < 0 || r2 >= BOARD_N || c2 < 0 || c2 >= BOARD_N) continue;
      if (occupied.has(`${r2},${c2}`)) continue;

      const edge2 = edgeBetween(r1, c1, r2, c2)!;
      const blocked2 = hasWallOnEdge(state, edge2);
      if (blocked2 && (broken1 || !allowWallBreak)) continue;
      const broken = broken1 ?? (blocked2 ? edge2 : undefined);

      if (
        (['N', 'E', 'S', 'W'] as const).some((d) =>
          canPlaceWallOnDir(state, r2, c2, d, broken)
        )
      ) {
        register({
          r: r2,
          c: c2,
          path: [
            [piece.r, piece.c],
            [r1, c1],
            [r2, c2],
          ],
          brokenEdge: broken,
        });
      }
    }
  }

  return Array.from(results.values());
}

function playerHasAnyLegalMove(state: WallGoState, pid: string): boolean {
  const canBreak =
    state.wallBreakEnabled && (state.wallBreakLeft[pid] ?? 0) > 0;
  const myPieces = state.pieces.filter((p) => p.ownerId === pid);
  return myPieces.some((pc) => getReachableMoves(state, pc, canBreak).length > 0);
}

function advanceTurnOrFinish(state: WallGoState, now: number): void {
  const check = evaluateTerritoriesAndIsolation(state);
  state.territories = check.territories;
  state.territoryCells = check.territoryCells;

  if (check.isolated || state.turnsPlayed >= 64) {
    state.subPhase = 'REVEAL';
    state.phaseStartedAt = now;
    state.phaseEndsAt = now + REVEAL_MS;
    return;
  }

  const n = state.playerIds.length;
  for (let offset = 1; offset <= n; offset++) {
    const nextIdx = (state.turnIndex + offset) % n;
    const nextPid = state.playerIds[nextIdx];
    if (playerHasAnyLegalMove(state, nextPid)) {
      state.turnIndex = nextIdx;
      state.phaseStartedAt = now;
      state.phaseEndsAt = now + PLAY_MS;
      return;
    }
  }

  // Nobody can move -> game ends immediately
  state.subPhase = 'REVEAL';
  state.phaseStartedAt = now;
  state.phaseEndsAt = now + REVEAL_MS;
}

function evaluateTerritoriesAndIsolation(state: WallGoState): {
  isolated: boolean;
  territories: Record<string, { total: number; largest: number }>;
  territoryCells: Record<string, string>;
} {
  const visited = Array.from({ length: BOARD_N }, () =>
    Array.from({ length: BOARD_N }, () => false)
  );
  const territories: Record<string, { total: number; largest: number }> = {};
  const territoryCells: Record<string, string> = {};
  for (const pid of state.playerIds) {
    territories[pid] = { total: 0, largest: 0 };
  }
  let sharedComponentExists = false;

  for (let sr = 0; sr < BOARD_N; sr++) {
    for (let sc = 0; sc < BOARD_N; sc++) {
      if (visited[sr][sc]) continue;
      const queue: Array<[number, number]> = [[sr, sc]];
      visited[sr][sc] = true;
      const cells: Array<[number, number]> = [];
      const ownersInComp = new Set<string>();

      while (queue.length > 0) {
        const [r, c] = queue.shift()!;
        cells.push([r, c]);
        for (const p of state.pieces) {
          if (p.r === r && p.c === c) ownersInComp.add(p.ownerId);
        }
        for (const [dr, dc] of [
          [-1, 0],
          [1, 0],
          [0, -1],
          [0, 1],
        ]) {
          const nr = r + dr;
          const nc = c + dc;
          if (
            nr < 0 ||
            nr >= BOARD_N ||
            nc < 0 ||
            nc >= BOARD_N ||
            visited[nr][nc]
          ) {
            continue;
          }
          if (!hasWallBetween(state, r, c, nr, nc)) {
            visited[nr][nc] = true;
            queue.push([nr, nc]);
          }
        }
      }

      if (ownersInComp.size > 1) {
        sharedComponentExists = true;
      } else if (ownersInComp.size === 1) {
        const [owner] = Array.from(ownersInComp);
        territories[owner].total += cells.length;
        territories[owner].largest = Math.max(
          territories[owner].largest,
          cells.length
        );
        for (const [cr, cc] of cells) {
          territoryCells[`${cr},${cc}`] = owner;
        }
      }
    }
  }

  return {
    isolated: !sharedComponentExists,
    territories,
    territoryCells,
  };
}

function buildRankings(state: WallGoState, players: PlayerProfile[]): GameRankEntry[] {
  const sorted = [...players].sort((a, b) => {
    const ta = state.territories[a.id] ?? { total: 0, largest: 0 };
    const tb = state.territories[b.id] ?? { total: 0, largest: 0 };
    return tb.total - ta.total || tb.largest - ta.largest;
  });

  let currentRank = 1;
  return sorted.map((p, idx) => {
    const t = state.territories[p.id] ?? { total: 0, largest: 0 };
    const prev = idx > 0 ? sorted[idx - 1] : null;
    if (prev) {
      const tp = state.territories[prev.id] ?? { total: 0, largest: 0 };
      if (tp.total !== t.total || tp.largest !== t.largest) {
        currentRank = idx + 1;
      }
    }
    return {
      playerId: p.id,
      rank: currentRank,
      rawScore: t.total * 100 + t.largest,
      note: `領地 ${t.total} 格（最大塊 ${t.largest} 格）`,
    };
  });
}

function getSetupTray(state: WallGoState, playerId: string): WallGoSetupSlot[] {
  const mine = state.pieces.filter((p) => p.ownerId === playerId);
  if (state.isTwoPlayer) {
    // 2-player: 2 pre-placed Circles, player freely places 2 Squares
    const squaresPlaced = mine.filter((p) => p.kind === 'SQUARE').length;
    return [
      { slotIndex: 0, kind: 'SQUARE', available: squaresPlaced < 1 },
      { slotIndex: 1, kind: 'SQUARE', available: squaresPlaced < 2 },
    ];
  }
  const hasSquare = mine.some((p) => p.kind === 'SQUARE');
  const hasCircle = mine.some((p) => p.kind === 'CIRCLE');
  return [
    { slotIndex: 0, kind: 'SQUARE', available: !hasSquare },
    { slotIndex: 1, kind: 'CIRCLE', available: !hasCircle },
  ];
}

function getUnplacedKinds(state: WallGoState, playerId: string): PieceKind[] {
  return getSetupTray(state, playerId)
    .filter((s) => s.available)
    .map((s) => s.kind);
}

function pickBestSetupCell(state: WallGoState): [number, number] {
  const occupied = new Set(state.pieces.map((p) => `${p.r},${p.c}`));
  const candidates: Array<{ r: number; c: number; score: number }> = [];
  for (let r = 0; r < BOARD_N; r++) {
    for (let c = 0; c < BOARD_N; c++) {
      if (occupied.has(`${r},${c}`)) continue;
      const centerDist = Math.abs(r - 3) + Math.abs(c - 3);
      let minPieceDist = 99;
      for (const pc of state.pieces) {
        const d = Math.abs(pc.r - r) + Math.abs(pc.c - c);
        if (d < minPieceDist) minPieceDist = d;
      }
      const interiorBonus = r >= 1 && r <= 5 && c >= 1 && c <= 5 ? 6 : 0;
      const spreadBonus = Math.min(4, minPieceDist);
      const score = interiorBonus + spreadBonus * 2 - centerDist * 0.4 + Math.random() * 1.6;
      candidates.push({ r, c, score });
    }
  }
  candidates.sort((a, b) => b.score - a.score);
  return candidates.length > 0 ? [candidates[0].r, candidates[0].c] : [0, 0];
}

export const wallGoCartridge: ServerGameCartridge<WallGoState> = {
  id: 'wall_go',

  init({ players, now }) {
    const pIds = players.map((p) => p.id);
    const isTwoPlayer = pIds.length === 2;
    const wallBreakEnabled = !isTwoPlayer;
    const drawPouch = createDrawPouch(pIds, now);

    const wallBreakLeft: Record<string, number> = {};
    const territories: Record<string, { total: number; largest: number }> = {};
    for (const pid of pIds) {
      wallBreakLeft[pid] = wallBreakEnabled ? 1 : 0;
      territories[pid] = { total: 0, largest: 0 };
    }

    return {
      state: {
        subPhase: 'DRAW_ORDER',
        drawPouch,
        phaseStartedAt: drawPouch.startedAt,
        phaseEndsAt: drawPouch.endsAt,
        boardSize: BOARD_N,
        playerIds: pIds,
        isTwoPlayer,
        wallBreakEnabled,
        setupOrder: [...pIds, ...[...pIds].reverse()],
        setupCursor: 0,
        turnIndex: 0,
        turnsPlayed: 0,
        pieces: [],
        hWalls: Array.from({ length: BOARD_N - 1 }, () =>
          Array.from({ length: BOARD_N }, () => false)
        ),
        hWallOwners: Array.from({ length: BOARD_N - 1 }, () =>
          Array.from({ length: BOARD_N }, () => null)
        ),
        vWalls: Array.from({ length: BOARD_N }, () =>
          Array.from({ length: BOARD_N - 1 }, () => false)
        ),
        vWallOwners: Array.from({ length: BOARD_N }, () =>
          Array.from({ length: BOARD_N - 1 }, () => null)
        ),
        lastWall: null,
        wallSeq: 0,
        wallBreakLeft,
        territories,
        territoryCells: {},
        lastActionNote: '遊戲開始前，請點擊抽籤布袋抽出號碼球決定遊戲順序。',
      },
      finished: false,
      nextAlarmAt: drawPouch.endsAt,
      announcement: '牆壁圍棋 2 開始。請先點擊抽籤布袋抽出號碼球決定先手與順序。',
    };
  },

  onAction(state, playerId, action, players, now) {
    if (state.subPhase === 'DRAW_ORDER' && String(action.type ?? '') === 'DRAW_BALL' && state.drawPouch) {
      const enteredReveal = recordPouchDraw(state.drawPouch, playerId, state.playerIds, now);
      state.phaseStartedAt = state.drawPouch.startedAt;
      state.phaseEndsAt = state.drawPouch.endsAt;
      if (enteredReveal) {
        state.lastActionNote = '全員抽球完畢，即將揭曉順序。';
        return {
          state,
          finished: false,
          nextAlarmAt: state.phaseEndsAt,
          announcement: '全員抽球完畢，號碼球揭曉！',
        };
      }
      return { state, finished: false, nextAlarmAt: state.phaseEndsAt };
    }

    if (state.subPhase === 'SETUP') {
      const expectedPid = state.setupOrder[state.setupCursor];
      if (playerId !== expectedPid) {
        return { state, finished: false, nextAlarmAt: state.phaseEndsAt };
      }

      const r = Number(action.r);
      const c = Number(action.c);
      const unplaced = getUnplacedKinds(state, playerId);
      const requestedKind = action.kind as PieceKind | undefined;
      const kind: PieceKind =
        requestedKind && unplaced.includes(requestedKind)
          ? requestedKind
          : unplaced[0];

      if (
        !kind ||
        !Number.isInteger(r) ||
        !Number.isInteger(c) ||
        r < 0 ||
        r >= BOARD_N ||
        c < 0 ||
        c >= BOARD_N ||
        state.pieces.some((p) => p.r === r && p.c === c)
      ) {
        return { state, finished: false, nextAlarmAt: state.phaseEndsAt };
      }

      const sameKindCount = state.pieces.filter(
        (p) => p.ownerId === playerId && p.kind === kind
      ).length;
      state.pieces.push({
        id: `${playerId}-${kind.toLowerCase()}-${sameKindCount + 1}`,
        ownerId: playerId,
        kind,
        r,
        c,
      });

      const actor = players.find((p) => p.id === playerId);
      state.lastActionNote = `${actor?.name ?? '玩家'} 放置了${kind === 'SQUARE' ? '方棋' : '圓棋'}。`;
      state.setupCursor += 1;
      state.phaseStartedAt = now;

      if (state.setupCursor >= state.setupOrder.length) {
        state.subPhase = 'PLAY';
        state.turnIndex = 0;
        state.phaseEndsAt = now + PLAY_MS;
      } else {
        state.phaseEndsAt = now + SETUP_MS;
      }
      return { state, finished: false, nextAlarmAt: state.phaseEndsAt };
    }

    if (state.subPhase !== 'PLAY') {
      return { state, finished: false, nextAlarmAt: state.phaseEndsAt };
    }

    const activePid = state.playerIds[state.turnIndex];
    if (playerId !== activePid) {
      return { state, finished: false, nextAlarmAt: state.phaseEndsAt };
    }

    const pieceId = String(action.pieceId ?? '');
    const toR = Number(action.toR);
    const toC = Number(action.toC);
    const wallDir = action.wallDir as WallDir;
    const useBreak =
      state.wallBreakEnabled &&
      Boolean(action.useBreak) &&
      (state.wallBreakLeft[playerId] ?? 0) > 0;

    const piece = state.pieces.find(
      (p) => p.id === pieceId && p.ownerId === playerId
    );
    if (!piece || !['N', 'E', 'S', 'W'].includes(wallDir)) {
      return { state, finished: false, nextAlarmAt: state.phaseEndsAt };
    }

    const reachable = getReachableMoves(state, piece, useBreak);
    const reqBroken = action.brokenWall as WallEdgeRef | undefined;
    const matchedMove =
      (reqBroken &&
        reachable.find(
          (m) =>
            m.r === toR &&
            m.c === toC &&
            m.brokenEdge &&
            m.brokenEdge.type === reqBroken.type &&
            m.brokenEdge.r === reqBroken.r &&
            m.brokenEdge.c === reqBroken.c
        )) ||
      reachable.find((m) => m.r === toR && m.c === toC);
    if (!matchedMove) {
      return { state, finished: false, nextAlarmAt: state.phaseEndsAt };
    }

    if (!canPlaceWallOnDir(state, toR, toC, wallDir, matchedMove.brokenEdge)) {
      return { state, finished: false, nextAlarmAt: state.phaseEndsAt };
    }

    // Apply wall break if move crossed a wall
    if (matchedMove.brokenEdge) {
      clearWallEdge(state, matchedMove.brokenEdge);
      state.wallBreakLeft[playerId] = 0;
    }

    piece.r = toR;
    piece.c = toC;
    const placedEdge = setWallOnDir(state, toR, toC, wallDir, playerId);
    if (placedEdge) {
      state.wallSeq += 1;
      state.lastWall = { ...placedEdge, seq: state.wallSeq };
    }
    state.turnsPlayed += 1;

    const actor = players.find((p) => p.id === playerId);
    state.lastActionNote = `${actor?.name ?? '玩家'} 移動${
      piece.kind === 'SQUARE' ? '方棋' : '圓棋'
    }${matchedMove.brokenEdge ? '並破牆' : ''}立牆。`;

    advanceTurnOrFinish(state, now);
    return { state, finished: false, nextAlarmAt: state.phaseEndsAt };
  },

  runBots(state, bots, allPlayers, now) {
    if (state.subPhase === 'DRAW_ORDER' && state.drawPouch?.stage === 'PICKING') {
      const nextBot = bots.find(
        (b) => state.playerIds.includes(b.id) && !state.drawPouch!.drawnIds.includes(b.id)
      );
      if (nextBot) {
        return this.onAction(state, nextBot.id, { type: 'DRAW_BALL' }, allPlayers, now);
      }
      return { state, finished: false, nextAlarmAt: state.phaseEndsAt };
    }

    if (state.subPhase === 'SETUP') {
      const expectedPid = state.setupOrder[state.setupCursor];
      const bot = bots.find((b) => b.id === expectedPid);
      if (!bot) {
        return { state, finished: false, nextAlarmAt: state.phaseEndsAt };
      }
      const unplaced = getUnplacedKinds(state, bot.id);
      const kind = unplaced[Math.floor(Math.random() * unplaced.length)] ?? 'SQUARE';
      const [r, c] = pickBestSetupCell(state);
      return this.onAction(
        state,
        bot.id,
        { move: 'PLACE_PIECE', kind, r, c },
        allPlayers,
        now
      );
    }

    if (state.subPhase !== 'PLAY') {
      return { state, finished: false, nextAlarmAt: state.phaseEndsAt };
    }
    const activePid = state.playerIds[state.turnIndex];
    const bot = bots.find((b) => b.id === activePid);
    if (!bot) {
      return { state, finished: false, nextAlarmAt: state.phaseEndsAt };
    }

    const myPieces = state.pieces.filter((p) => p.ownerId === bot.id);
    const shuffledPieces = [...myPieces].sort(() => Math.random() - 0.5);
    const canBreak =
      state.wallBreakEnabled && (state.wallBreakLeft[bot.id] ?? 0) > 0;

    // Prefer non-break moves first, fall back to wall-break if trapped
    for (const allowBreak of canBreak ? [false, true] : [false]) {
      for (const pc of shuffledPieces) {
        const moves = getReachableMoves(state, pc, allowBreak).sort(
          () => Math.random() - 0.5
        );
        for (const mv of moves) {
          const dirs = (['N', 'E', 'S', 'W'] as const).filter((d) =>
            canPlaceWallOnDir(state, mv.r, mv.c, d, mv.brokenEdge)
          );
          if (dirs.length > 0) {
            const pickedDir = dirs[Math.floor(Math.random() * dirs.length)];
            return this.onAction(
              state,
              bot.id,
              {
                pieceId: pc.id,
                toR: mv.r,
                toC: mv.c,
                wallDir: pickedDir,
                useBreak: Boolean(mv.brokenEdge),
              },
              allPlayers,
              now
            );
          }
        }
      }
    }

    state.turnsPlayed += 1;
    advanceTurnOrFinish(state, now);
    return { state, finished: false, nextAlarmAt: state.phaseEndsAt };
  },

  onAlarm(state, players, now) {
    if (now < state.phaseEndsAt) {
      return { state, finished: false, nextAlarmAt: state.phaseEndsAt };
    }
    if (state.subPhase === 'DRAW_ORDER' && state.drawPouch) {
      const status = advancePouchOnAlarm(state.drawPouch, state.playerIds, now);
      state.phaseStartedAt = state.drawPouch.startedAt;
      state.phaseEndsAt = state.drawPouch.endsAt;
      if (status === 'ENTERED_REVEAL') {
        state.lastActionNote = '抽球時間結束，系統已自動完成抽球並揭曉順序。';
        return {
          state,
          finished: false,
          nextAlarmAt: state.phaseEndsAt,
          announcement: '全員抽球完畢，號碼球揭曉！',
        };
      }
      if (status === 'FINISHED') {
        const ordered = orderedSeatIdsFromPouch(state.drawPouch, state.playerIds);
        state.playerIds = ordered;
        state.setupOrder = [...ordered, ...[...ordered].reverse()];
        state.setupCursor = 0;
        state.turnIndex = 0;
        state.drawPouch = null;
        if (state.isTwoPlayer && ordered.length >= 2) {
          state.pieces = [
            { id: `${ordered[0]}-circle-1`, ownerId: ordered[0], kind: 'CIRCLE', r: 1, c: 1 },
            { id: `${ordered[0]}-circle-2`, ownerId: ordered[0], kind: 'CIRCLE', r: 5, c: 5 },
            { id: `${ordered[1]}-circle-1`, ownerId: ordered[1], kind: 'CIRCLE', r: 1, c: 5 },
            { id: `${ordered[1]}-circle-2`, ownerId: ordered[1], kind: 'CIRCLE', r: 5, c: 1 },
          ];
        }
        state.subPhase = 'SETUP';
        state.phaseStartedAt = now;
        state.phaseEndsAt = now + SETUP_MS;
        state.lastActionNote = state.isTwoPlayer
          ? '雙方圓棋已就位，依抽籤順序自由放置 2 個方棋（本局不可破牆）。'
          : '依抽籤順序輪流放置方棋與圓棋。';
        const firstName = players.find((p) => p.id === ordered[0])?.name ?? '參賽者';
        return {
          state,
          finished: false,
          nextAlarmAt: state.phaseEndsAt,
          announcement: `由 ${firstName}（1 號）擔任先手，請依序放置起始棋子。`,
        };
      }
      return { state, finished: false, nextAlarmAt: state.phaseEndsAt };
    }
    if (state.subPhase === 'SETUP') {
      const expectedPid = state.setupOrder[state.setupCursor];
      const fakeBot = players.find((p) => p.id === expectedPid);
      if (fakeBot) {
        return this.runBots(state, [fakeBot], players, now);
      }
      state.subPhase = 'PLAY';
      state.phaseStartedAt = now;
      state.phaseEndsAt = now + PLAY_MS;
      return { state, finished: false, nextAlarmAt: state.phaseEndsAt };
    }

    if (state.subPhase === 'PLAY') {
      const activePid = state.playerIds[state.turnIndex];
      const fakeBot = players.find((p) => p.id === activePid);
      if (fakeBot) {
        return this.runBots(state, [fakeBot], players, now);
      }
      advanceTurnOrFinish(state, now);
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
    const activePlayerId =
      state.subPhase === 'SETUP'
        ? state.setupOrder[state.setupCursor] ?? state.playerIds[0]
        : state.playerIds[state.turnIndex];

    return {
      subPhase: state.subPhase,
      drawPouch: projectPublicPouch(state.drawPouch),
      phaseStartedAt: state.phaseStartedAt,
      phaseEndsAt: state.phaseEndsAt,
      boardSize: state.boardSize,
      playerIds: state.playerIds,
      isTwoPlayer: state.isTwoPlayer,
      wallBreakEnabled: state.wallBreakEnabled,
      turnIndex: state.turnIndex,
      activePlayerId,
      pieces: state.pieces,
      hWalls: state.hWalls,
      hWallOwners: state.hWallOwners,
      vWalls: state.vWalls,
      vWallOwners: state.vWallOwners,
      lastWall: state.lastWall,
      wallBreakLeft: state.wallBreakLeft,
      territories: state.territories,
      territoryCells: state.subPhase === 'REVEAL' ? state.territoryCells : {},
      lastActionNote: state.lastActionNote,
    };
  },

  projectPrivate(state, playerId) {
    const myPieces = state.pieces.filter((p) => p.ownerId === playerId);
    const legalMoves: Record<
      string,
      Array<{
        r: number;
        c: number;
        needsBreak: boolean;
        path: Array<[number, number]>;
        brokenWall?: WallEdgeRef;
      }>
    > = {};
    const canBreak =
      state.wallBreakEnabled && (state.wallBreakLeft[playerId] ?? 0) > 0;
    if (state.subPhase === 'PLAY') {
      for (const pc of myPieces) {
        legalMoves[pc.id] = getReachableMoves(state, pc, canBreak).map((m) => ({
          r: m.r,
          c: m.c,
          needsBreak: Boolean(m.brokenEdge),
          path: m.path,
          brokenWall: m.brokenEdge,
        }));
      }
    }
    return {
      myDrawnBall: projectPrivatePouchBall(state.drawPouch, playerId),
      setupTray: getSetupTray(state, playerId),
      unplacedKinds: getUnplacedKinds(state, playerId),
      legalMoves,
      wallBreakLeft: state.wallBreakLeft[playerId] ?? 0,
    };
  },

  forceFinish(state, players) {
    const check = evaluateTerritoriesAndIsolation(state);
    state.territories = check.territories;
    state.territoryCells = check.territoryCells;
    return {
      state,
      finished: true,
      nextAlarmAt: null,
      rankings: buildRankings(state, players),
    };
  },
};
