import type { PlayerProfile } from '../../shared/types.ts';
import {
  type CoinTossState,
  createCoinToss,
  projectPublicCoinToss,
} from './coin-toss.ts';
import type { GameRankEntry, ServerGameCartridge } from './types.ts';

export type JanggiSide = 'red' | 'blue';
export type JanggiPieceKind = 'big' | 'small';
export type AnimalCard = 'rat' | 'monkey' | 'elephant' | 'giraffe' | 'horse';
export type CardJanggiSubPhase =
  | 'COIN_TOSS'
  | 'ORDER_INIT'
  | 'MOVE'
  | 'FORCING'
  | 'REORDER'
  | 'GAME_REVEAL';

export interface JanggiPiece {
  id: string;
  side: JanggiSide;
  kind: JanggiPieceKind;
  col: number;
  row: number;
}

export interface JanggiLegalMove {
  pieceId: string;
  col: number;
  row: number;
}

export interface JanggiLastMove {
  playerId: string;
  card: AnimalCard;
  fromCol: number;
  fromRow: number;
  toCol: number;
  toRow: number;
  captured: boolean;
}

export interface CardJanggiState {
  gameNumber: number;
  maxGames: number;
  targetWins: number;
  subPhase: CardJanggiSubPhase;
  phaseEndsAt: number;
  coinToss: CoinTossState | null;
  cols: number;
  rows: number;
  redPlayerId: string;
  bluePlayerId: string;
  firstPlayerId: string;
  activePlayerId: string;
  forcingActorId: string | null;
  forcedTargetId: string | null;
  reorderPlayerId: string | null;
  pendingNextPlayerId: string | null;
  replaySameFirst: boolean;
  stepCount: number;
  maxSteps: number;
  pieces: JanggiPiece[];
  queues: Record<string, AnimalCard[]>;
  revealedCards: Record<string, AnimalCard | null>;
  orderSubmittedIds: string[];
  gameWins: Record<string, number>;
  lastMove: JanggiLastMove | null;
  lastGameSummary: string | null;
}

const COLS = 6;
const ROWS = 5;
const MAX_GAMES = 3;
const TARGET_WINS = 2;
const MAX_STEPS = 60;
const ORDER_INIT_MS = 60000;
const MOVE_MS = 90000;
const FORCING_MS = 30000;
const REORDER_MS = 45000;
const GAME_REVEAL_MS = 5000;

const ALL_CARDS: AnimalCard[] = ['rat', 'monkey', 'elephant', 'giraffe', 'horse'];

const CARD_NAMES: Record<AnimalCard, string> = {
  rat: '老鼠',
  monkey: '猴子',
  elephant: '大象',
  giraffe: '長頸鹿',
  horse: '馬',
};

function createInitialPieces(): JanggiPiece[] {
  return [
    { id: 'red_big', side: 'red', kind: 'big', col: 0, row: 2 },
    { id: 'red_s1', side: 'red', kind: 'small', col: 0, row: 1 },
    { id: 'red_s2', side: 'red', kind: 'small', col: 1, row: 2 },
    { id: 'red_s3', side: 'red', kind: 'small', col: 0, row: 3 },
    { id: 'blue_big', side: 'blue', kind: 'big', col: 5, row: 2 },
    { id: 'blue_s1', side: 'blue', kind: 'small', col: 5, row: 1 },
    { id: 'blue_s2', side: 'blue', kind: 'small', col: 4, row: 2 },
    { id: 'blue_s3', side: 'blue', kind: 'small', col: 5, row: 3 },
  ];
}

function getGoalCell(side: JanggiSide): { col: number; row: number } {
  return side === 'red' ? { col: 5, row: 2 } : { col: 0, row: 2 };
}

function getSide(state: CardJanggiState, playerId: string): JanggiSide {
  return playerId === state.redPlayerId ? 'red' : 'blue';
}

function getOpponentId(state: CardJanggiState, playerId: string): string {
  return playerId === state.redPlayerId ? state.bluePlayerId : state.redPlayerId;
}

function playerName(players: PlayerProfile[], playerId: string): string {
  return players.find((p) => p.id === playerId)?.name ?? '參賽者';
}

function isInBounds(col: number, row: number): boolean {
  return col >= 0 && col < COLS && row >= 0 && row < ROWS;
}

function pieceAt(pieces: JanggiPiece[], col: number, row: number): JanggiPiece | undefined {
  return pieces.find((p) => p.col === col && p.row === row);
}

function getLegalMovesForCard(
  pieces: JanggiPiece[],
  side: JanggiSide,
  card: AnimalCard | null
): JanggiLegalMove[] {
  if (!card) return [];
  const moves: JanggiLegalMove[] = [];
  const ownPieces = pieces.filter((p) => p.side === side);

  for (const piece of ownPieces) {
    if (card === 'rat') {
      const deltas: Array<[number, number]> = [
        [1, 0],
        [-1, 0],
        [0, 1],
        [0, -1],
      ];
      for (const [dc, dr] of deltas) {
        const nc = piece.col + dc;
        const nr = piece.row + dr;
        if (!isInBounds(nc, nr)) continue;
        const occ = pieceAt(pieces, nc, nr);
        if (!occ || occ.side !== side) {
          moves.push({ pieceId: piece.id, col: nc, row: nr });
        }
      }
    } else if (card === 'monkey') {
      for (let dc = -1; dc <= 1; dc++) {
        for (let dr = -1; dr <= 1; dr++) {
          if (dc === 0 && dr === 0) continue;
          const nc = piece.col + dc;
          const nr = piece.row + dr;
          if (!isInBounds(nc, nr)) continue;
          const occ = pieceAt(pieces, nc, nr);
          if (!occ || occ.side !== side) {
            moves.push({ pieceId: piece.id, col: nc, row: nr });
          }
        }
      }
    } else if (card === 'elephant') {
      const dirs: Array<[number, number]> = [
        [1, 1],
        [1, -1],
        [-1, 1],
        [-1, -1],
      ];
      for (const [dc, dr] of dirs) {
        const c1 = piece.col + dc;
        const r1 = piece.row + dr;
        if (!isInBounds(c1, r1)) continue;
        const occ1 = pieceAt(pieces, c1, r1);
        if (!occ1 || occ1.side !== side) {
          moves.push({ pieceId: piece.id, col: c1, row: r1 });
        }
        // 2-step diagonal requires intermediate cell to be empty
        if (!occ1) {
          const c2 = piece.col + dc * 2;
          const r2 = piece.row + dr * 2;
          if (!isInBounds(c2, r2)) continue;
          const occ2 = pieceAt(pieces, c2, r2);
          if (!occ2 || occ2.side !== side) {
            moves.push({ pieceId: piece.id, col: c2, row: r2 });
          }
        }
      }
    } else if (card === 'giraffe') {
      const dirs: Array<[number, number]> = [
        [1, 0],
        [-1, 0],
        [0, 1],
        [0, -1],
      ];
      for (const [dc, dr] of dirs) {
        const midC = piece.col + dc;
        const midR = piece.row + dr;
        const c2 = piece.col + dc * 2;
        const r2 = piece.row + dr * 2;
        if (!isInBounds(c2, r2)) continue;
        // Exact 2 orthogonal steps; intermediate cell must be empty
        if (pieceAt(pieces, midC, midR)) continue;
        const occ2 = pieceAt(pieces, c2, r2);
        if (!occ2 || occ2.side !== side) {
          moves.push({ pieceId: piece.id, col: c2, row: r2 });
        }
      }
    } else if (card === 'horse') {
      const jumps: Array<[number, number]> = [
        [1, 2],
        [1, -2],
        [-1, 2],
        [-1, -2],
        [2, 1],
        [2, -1],
        [-2, 1],
        [-2, -1],
      ];
      for (const [dc, dr] of jumps) {
        const nc = piece.col + dc;
        const nr = piece.row + dr;
        if (!isInBounds(nc, nr)) continue;
        const occ = pieceAt(pieces, nc, nr);
        if (!occ || occ.side !== side) {
          moves.push({ pieceId: piece.id, col: nc, row: nr });
        }
      }
    }
  }

  return moves;
}

function validateCardOrder(raw: unknown, neededCount: number): AnimalCard[] | null {
  if (!Array.isArray(raw) || raw.length !== neededCount) return null;
  const seen = new Set<AnimalCard>();
  const result: AnimalCard[] = [];
  for (const item of raw) {
    const card = String(item) as AnimalCard;
    if (!ALL_CARDS.includes(card) || seen.has(card)) return null;
    seen.add(card);
    result.push(card);
  }
  return result;
}

function generateBotOrder(neededCount: number): AnimalCard[] {
  const pool: AnimalCard[] = [...ALL_CARDS];
  for (let i = pool.length - 1; i > 0; i--) {
    const j = Math.floor(Math.random() * (i + 1));
    [pool[i], pool[j]] = [pool[j], pool[i]];
  }
  if (neededCount === 4) {
    // Slightly prefer keeping high-mobility cards when dropping 1 of 5
    return pool.slice(0, 4);
  }
  return pool;
}

function neededOrderCount(state: CardJanggiState, playerId: string): number {
  if (state.subPhase === 'ORDER_INIT') {
    return playerId === state.firstPlayerId ? 5 : 4;
  }
  if (state.subPhase === 'REORDER') {
    return playerId === state.reorderPlayerId ? 5 : 0;
  }
  return 0;
}

function startNewGame(state: CardJanggiState, firstPlayerId: string, now: number): void {
  state.coinToss = null;
  state.firstPlayerId = firstPlayerId;
  state.activePlayerId = firstPlayerId;
  state.forcingActorId = null;
  state.forcedTargetId = null;
  state.reorderPlayerId = null;
  state.pendingNextPlayerId = null;
  state.replaySameFirst = false;
  state.stepCount = 0;
  state.pieces = createInitialPieces();
  state.queues = {
    [state.redPlayerId]: [],
    [state.bluePlayerId]: [],
  };
  state.revealedCards = {
    [state.redPlayerId]: null,
    [state.bluePlayerId]: null,
  };
  state.orderSubmittedIds = [];
  state.lastMove = null;
  state.lastGameSummary = null;
  state.subPhase = 'ORDER_INIT';
  state.phaseEndsAt = now + ORDER_INIT_MS;
}

function finishSingleGame(
  state: CardJanggiState,
  winnerId: string | null,
  summary: string,
  now: number
): void {
  if (winnerId) {
    state.gameWins[winnerId] = (state.gameWins[winnerId] ?? 0) + 1;
    state.replaySameFirst = false;
  } else {
    state.replaySameFirst = true;
  }
  state.lastGameSummary = summary;
  state.subPhase = 'GAME_REVEAL';
  state.forcingActorId = null;
  state.forcedTargetId = null;
  state.reorderPlayerId = null;
  state.pendingNextPlayerId = null;
  state.phaseEndsAt = now + GAME_REVEAL_MS;
}

function resolveStepLimitWinner(
  state: CardJanggiState,
  players: PlayerProfile[]
): { winnerId: string | null; summary: string } {
  const redPieces = state.pieces.filter((p) => p.side === 'red');
  const bluePieces = state.pieces.filter((p) => p.side === 'blue');

  if (redPieces.length !== bluePieces.length) {
    const winnerId = redPieces.length > bluePieces.length ? state.redPlayerId : state.bluePlayerId;
    return {
      winnerId,
      summary: `已達 ${MAX_STEPS} 步上限，紅方剩餘 ${redPieces.length} 枚、藍方剩餘 ${bluePieces.length} 枚，${playerName(players, winnerId)} 獲勝。`,
    };
  }

  const redBig = redPieces.find((p) => p.kind === 'big');
  const blueBig = bluePieces.find((p) => p.kind === 'big');
  const redGoal = getGoalCell('red');
  const blueGoal = getGoalCell('blue');
  const redDist = redBig
    ? Math.abs(redBig.col - redGoal.col) + Math.abs(redBig.row - redGoal.row)
    : 99;
  const blueDist = blueBig
    ? Math.abs(blueBig.col - blueGoal.col) + Math.abs(blueBig.row - blueGoal.row)
    : 99;

  if (redDist !== blueDist) {
    const winnerId = redDist < blueDist ? state.redPlayerId : state.bluePlayerId;
    return {
      winnerId,
      summary: `已達 ${MAX_STEPS} 步且子數相同，依大棋距終點步數判定（紅 ${redDist}、藍 ${blueDist}），${playerName(players, winnerId)} 獲勝。`,
    };
  }

  return {
    winnerId: null,
    summary: `已達 ${MAX_STEPS} 步且剩餘棋子與大棋距離皆相同，局勢相當，將以相同先攻重新進行本局。`,
  };
}

function advanceAfterCardUsed(
  state: CardJanggiState,
  actorId: string,
  players: PlayerProfile[],
  now: number
): void {
  const nextPlayerId = getOpponentId(state, actorId);
  state.forcingActorId = null;
  state.forcedTargetId = null;

  if (state.stepCount >= state.maxSteps) {
    const { winnerId, summary } = resolveStepLimitWinner(state, players);
    finishSingleGame(state, winnerId, summary, now);
    return;
  }

  const remaining = state.queues[actorId] ?? [];
  if (remaining.length === 0) {
    state.revealedCards[actorId] = null;
    state.subPhase = 'REORDER';
    state.reorderPlayerId = actorId;
    state.pendingNextPlayerId = nextPlayerId;
    state.activePlayerId = actorId;
    state.phaseEndsAt = now + REORDER_MS;
    return;
  }

  state.subPhase = 'MOVE';
  state.revealedCards[actorId] = remaining[0];
  state.activePlayerId = nextPlayerId;
  state.phaseEndsAt = now + MOVE_MS;
}

function evaluateBotMove(
  state: CardJanggiState,
  side: JanggiSide,
  move: JanggiLegalMove
): number {
  const piece = state.pieces.find((p) => p.id === move.pieceId);
  if (!piece) return -1000;
  const goal = getGoalCell(side);
  const target = pieceAt(state.pieces, move.col, move.row);

  let score = 0;
  if (target && target.side !== side) {
    score += target.kind === 'big' ? 10000 : 120;
  }
  if (piece.kind === 'big' && move.col === goal.col && move.row === goal.row) {
    score += 10000;
  }

  const oldDist = Math.abs(piece.col - goal.col) + Math.abs(piece.row - goal.row);
  const newDist = Math.abs(move.col - goal.col) + Math.abs(move.row - goal.row);
  score += (oldDist - newDist) * (piece.kind === 'big' ? 28 : 10);

  // Small center preference
  score += (2 - Math.abs(move.row - 2)) * 4;

  // Penalize moving big piece onto a square threatened by opponent's revealed card
  const oppSide: JanggiSide = side === 'red' ? 'blue' : 'red';
  const oppId = oppSide === 'red' ? state.redPlayerId : state.bluePlayerId;
  const oppCard = state.revealedCards[oppId];
  if (oppCard) {
    const simPieces = state.pieces
      .filter((p) => !(p.col === move.col && p.row === move.row && p.side !== side))
      .map((p) => (p.id === piece.id ? { ...p, col: move.col, row: move.row } : p));
    const oppReplies = getLegalMovesForCard(simPieces, oppSide, oppCard);
    const myBigPos =
      piece.kind === 'big'
        ? { col: move.col, row: move.row }
        : simPieces.find((p) => p.side === side && p.kind === 'big');
    if (myBigPos && oppReplies.some((r) => r.col === myBigPos.col && r.row === myBigPos.row)) {
      score -= 1500;
    }
    if (oppReplies.some((r) => r.col === move.col && r.row === move.row)) {
      score -= piece.kind === 'big' ? 500 : 45;
    }
  }

  score += Math.random() * 6;
  return score;
}

function buildRankings(state: CardJanggiState, players: PlayerProfile[]): GameRankEntry[] {
  const sorted = [...players].sort((a, b) => {
    const aw = state.gameWins[a.id] ?? 0;
    const bw = state.gameWins[b.id] ?? 0;
    if (aw !== bw) return bw - aw;
    const aPieces = state.pieces.filter((p) => p.side === getSide(state, a.id)).length;
    const bPieces = state.pieces.filter((p) => p.side === getSide(state, b.id)).length;
    return bPieces - aPieces;
  });

  return sorted.map((p, idx) => {
    const wins = state.gameWins[p.id] ?? 0;
    return {
      playerId: p.id,
      rank: idx + 1,
      rawScore: wins * 100 + (idx === 0 ? 25 : 0),
      note: `三戰兩勝制取得 ${wins} 勝`,
    };
  });
}

export const cardJanggiCartridge: ServerGameCartridge<CardJanggiState> = {
  id: 'card_janggi',

  init({ players, now }) {
    const redPlayerId = players[0]?.id ?? '';
    const bluePlayerId = players[1]?.id ?? redPlayerId;
    const firstPlayerId = Math.random() < 0.5 ? redPlayerId : bluePlayerId;
    const coinToss = createCoinToss([redPlayerId, bluePlayerId], firstPlayerId, now);

    const state: CardJanggiState = {
      gameNumber: 1,
      maxGames: MAX_GAMES,
      targetWins: TARGET_WINS,
      subPhase: 'COIN_TOSS',
      phaseEndsAt: coinToss.endsAt,
      coinToss,
      cols: COLS,
      rows: ROWS,
      redPlayerId,
      bluePlayerId,
      firstPlayerId,
      activePlayerId: firstPlayerId,
      forcingActorId: null,
      forcedTargetId: null,
      reorderPlayerId: null,
      pendingNextPlayerId: null,
      replaySameFirst: false,
      stepCount: 0,
      maxSteps: MAX_STEPS,
      pieces: createInitialPieces(),
      queues: {
        [redPlayerId]: [],
        [bluePlayerId]: [],
      },
      revealedCards: {
        [redPlayerId]: null,
        [bluePlayerId]: null,
      },
      orderSubmittedIds: [],
      gameWins: {
        [redPlayerId]: 0,
        [bluePlayerId]: 0,
      },
      lastMove: null,
      lastGameSummary: null,
    };

    return {
      state,
      finished: false,
      nextAlarmAt: state.phaseEndsAt,
      announcement: '卡牌韓國象棋開始，正在擲硬幣決定第 1 局先攻玩家。',
    };
  },

  onAction(state, playerId, action, players, now) {
    const type = String(action.type ?? '');

    if (state.subPhase === 'ORDER_INIT' && type === 'SUBMIT_ORDER') {
      if (playerId !== state.redPlayerId && playerId !== state.bluePlayerId) {
        return { state, finished: false, nextAlarmAt: state.phaseEndsAt };
      }
      if (state.orderSubmittedIds.includes(playerId)) {
        return { state, finished: false, nextAlarmAt: state.phaseEndsAt };
      }

      const needed = neededOrderCount(state, playerId);
      const valid = validateCardOrder(action.order, needed);
      if (!valid) {
        return { state, finished: false, nextAlarmAt: state.phaseEndsAt };
      }

      state.queues[playerId] = valid;
      state.orderSubmittedIds.push(playerId);

      const bothReady =
        state.orderSubmittedIds.includes(state.redPlayerId) &&
        state.orderSubmittedIds.includes(state.bluePlayerId);
      if (bothReady) {
        state.revealedCards[state.redPlayerId] = state.queues[state.redPlayerId][0] ?? null;
        state.revealedCards[state.bluePlayerId] = state.queues[state.bluePlayerId][0] ?? null;
        state.subPhase = 'MOVE';
        state.activePlayerId = state.firstPlayerId;
        state.phaseEndsAt = now + MOVE_MS;
        return {
          state,
          finished: false,
          nextAlarmAt: state.phaseEndsAt,
          announcement: `雙方首張行棋卡已公開，由 ${playerName(players, state.firstPlayerId)} 開始行棋。`,
        };
      }
      return { state, finished: false, nextAlarmAt: state.phaseEndsAt };
    }

    if (state.subPhase === 'REORDER' && type === 'SUBMIT_ORDER') {
      if (playerId !== state.reorderPlayerId) {
        return { state, finished: false, nextAlarmAt: state.phaseEndsAt };
      }
      const valid = validateCardOrder(action.order, 5);
      if (!valid) {
        return { state, finished: false, nextAlarmAt: state.phaseEndsAt };
      }

      state.queues[playerId] = valid;
      state.revealedCards[playerId] = valid[0];
      state.subPhase = 'MOVE';
      state.reorderPlayerId = null;
      state.activePlayerId = state.pendingNextPlayerId ?? getOpponentId(state, playerId);
      state.pendingNextPlayerId = null;
      state.phaseEndsAt = now + MOVE_MS;
      return {
        state,
        finished: false,
        nextAlarmAt: state.phaseEndsAt,
        announcement: `${playerName(players, playerId)} 已重新排列 5 張卡牌，首張為「${CARD_NAMES[valid[0]]}」。`,
      };
    }

    if (state.subPhase === 'MOVE' || state.subPhase === 'FORCING') {
      const isForcing = state.subPhase === 'FORCING';
      const expectedActor = isForcing ? state.forcingActorId : state.activePlayerId;
      const pieceOwnerId = isForcing ? state.forcedTargetId : state.activePlayerId;

      if (!expectedActor || !pieceOwnerId || playerId !== expectedActor) {
        return { state, finished: false, nextAlarmAt: state.phaseEndsAt };
      }

      if (!isForcing && type === 'SURRENDER_GAME') {
        const winnerId = getOpponentId(state, playerId);
        const summary = `${playerName(players, playerId)} 棄權本局，${playerName(players, winnerId)} 贏得第 ${state.gameNumber} 局。`;
        finishSingleGame(state, winnerId, summary, now);
        return {
          state,
          finished: false,
          nextAlarmAt: state.phaseEndsAt,
          announcement: summary,
        };
      }

      const side = getSide(state, pieceOwnerId);
      const currentCard = state.queues[pieceOwnerId]?.[0] ?? null;
      const legalMoves = getLegalMovesForCard(state.pieces, side, currentCard);

      if (type === 'PASS_NO_MOVE') {
        if (legalMoves.length > 0 || !currentCard) {
          return { state, finished: false, nextAlarmAt: state.phaseEndsAt };
        }
        state.queues[pieceOwnerId].shift();
        state.stepCount += 1;
        advanceAfterCardUsed(state, pieceOwnerId, players, now);
        return {
          state,
          finished: false,
          nextAlarmAt: state.phaseEndsAt,
          announcement: `${playerName(players, pieceOwnerId)} 的「${CARD_NAMES[currentCard]}」無合法步可走，棄牌換手。`,
        };
      }

      if (type === 'MOVE_PIECE' && currentCard) {
        const pieceId = String(action.pieceId ?? '');
        const col = Number(action.col);
        const row = Number(action.row);
        const isLegal = legalMoves.some(
          (m) => m.pieceId === pieceId && m.col === col && m.row === row
        );
        if (!isLegal) {
          return { state, finished: false, nextAlarmAt: state.phaseEndsAt };
        }

        const piece = state.pieces.find((p) => p.id === pieceId);
        if (!piece) {
          return { state, finished: false, nextAlarmAt: state.phaseEndsAt };
        }

        const fromCol = piece.col;
        const fromRow = piece.row;
        const targetIdx = state.pieces.findIndex(
          (p) => p.col === col && p.row === row && p.side !== side
        );
        const capturedPiece = targetIdx >= 0 ? state.pieces[targetIdx] : null;
        if (targetIdx >= 0) {
          state.pieces.splice(targetIdx, 1);
        }

        piece.col = col;
        piece.row = row;
        state.queues[pieceOwnerId].shift();
        state.stepCount += 1;
        state.lastMove = {
          playerId: pieceOwnerId,
          card: currentCard,
          fromCol,
          fromRow,
          toCol: col,
          toRow: row,
          captured: capturedPiece !== null,
        };

        if (capturedPiece && capturedPiece.kind === 'big') {
          const summary = `${playerName(players, pieceOwnerId)} 吃掉對手大棋子，贏得第 ${state.gameNumber} 局。`;
          finishSingleGame(state, pieceOwnerId, summary, now);
          return {
            state,
            finished: false,
            nextAlarmAt: state.phaseEndsAt,
            announcement: summary,
          };
        }

        const goal = getGoalCell(side);
        if (piece.kind === 'big' && piece.col === goal.col && piece.row === goal.row) {
          const summary = `${playerName(players, pieceOwnerId)} 的大棋子抵達對手大棋子起始格，贏得第 ${state.gameNumber} 局。`;
          finishSingleGame(state, pieceOwnerId, summary, now);
          return {
            state,
            finished: false,
            nextAlarmAt: state.phaseEndsAt,
            announcement: summary,
          };
        }

        advanceAfterCardUsed(state, pieceOwnerId, players, now);
        return { state, finished: false, nextAlarmAt: state.phaseEndsAt };
      }
    }

    return { state, finished: false, nextAlarmAt: state.phaseEndsAt };
  },

  runBots(state, bots, allPlayers, now) {
    if (state.subPhase === 'COIN_TOSS') {
      return { state, finished: false, nextAlarmAt: state.phaseEndsAt };
    }

    if (state.subPhase === 'ORDER_INIT') {
      for (const bot of bots) {
        if (
          (bot.id !== state.redPlayerId && bot.id !== state.bluePlayerId) ||
          state.orderSubmittedIds.includes(bot.id)
        ) {
          continue;
        }
        const needed = neededOrderCount(state, bot.id);
        this.onAction(
          state,
          bot.id,
          { type: 'SUBMIT_ORDER', order: generateBotOrder(needed) },
          allPlayers,
          now
        );
      }
      return { state, finished: false, nextAlarmAt: state.phaseEndsAt };
    }

    if (state.subPhase === 'REORDER') {
      const bot = bots.find((b) => b.id === state.reorderPlayerId);
      if (!bot) return { state, finished: false, nextAlarmAt: state.phaseEndsAt };
      return this.onAction(
        state,
        bot.id,
        { type: 'SUBMIT_ORDER', order: generateBotOrder(5) },
        allPlayers,
        now
      );
    }

    if (state.subPhase === 'MOVE') {
      const bot = bots.find((b) => b.id === state.activePlayerId);
      if (!bot) return { state, finished: false, nextAlarmAt: state.phaseEndsAt };

      const side = getSide(state, bot.id);
      const currentCard = state.queues[bot.id]?.[0] ?? null;
      const legalMoves = getLegalMovesForCard(state.pieces, side, currentCard);

      if (legalMoves.length === 0) {
        return this.onAction(state, bot.id, { type: 'PASS_NO_MOVE' }, allPlayers, now);
      }

      let bestMove = legalMoves[0];
      let bestScore = Number.NEGATIVE_INFINITY;
      for (const mv of legalMoves) {
        const sc = evaluateBotMove(state, side, mv);
        if (sc > bestScore) {
          bestScore = sc;
          bestMove = mv;
        }
      }

      return this.onAction(
        state,
        bot.id,
        { type: 'MOVE_PIECE', pieceId: bestMove.pieceId, col: bestMove.col, row: bestMove.row },
        allPlayers,
        now
      );
    }

    if (state.subPhase === 'FORCING' && state.forcingActorId && state.forcedTargetId) {
      const bot = bots.find((b) => b.id === state.forcingActorId);
      if (!bot) return { state, finished: false, nextAlarmAt: state.phaseEndsAt };

      const forcedSide = getSide(state, state.forcedTargetId);
      const currentCard = state.queues[state.forcedTargetId]?.[0] ?? null;
      const legalMoves = getLegalMovesForCard(state.pieces, forcedSide, currentCard);

      if (legalMoves.length === 0) {
        return this.onAction(state, bot.id, { type: 'PASS_NO_MOVE' }, allPlayers, now);
      }

      // Opponent forcing a timed-out player picks the weakest move for the timed-out player
      let worstMove = legalMoves[0];
      let worstScore = Number.POSITIVE_INFINITY;
      for (const mv of legalMoves) {
        const sc = evaluateBotMove(state, forcedSide, mv);
        if (sc < worstScore) {
          worstScore = sc;
          worstMove = mv;
        }
      }

      return this.onAction(
        state,
        bot.id,
        { type: 'MOVE_PIECE', pieceId: worstMove.pieceId, col: worstMove.col, row: worstMove.row },
        allPlayers,
        now
      );
    }

    return { state, finished: false, nextAlarmAt: state.phaseEndsAt };
  },

  onAlarm(state, players, now) {
    if (now < state.phaseEndsAt) {
      return { state, finished: false, nextAlarmAt: state.phaseEndsAt };
    }

    if (state.subPhase === 'COIN_TOSS') {
      state.coinToss = null;
      state.subPhase = 'ORDER_INIT';
      state.phaseEndsAt = now + ORDER_INIT_MS;
      return {
        state,
        finished: false,
        nextAlarmAt: state.phaseEndsAt,
        announcement: `硬幣落地！第 1 局由 ${playerName(players, state.firstPlayerId)} 擔任先攻，請雙方排列行棋卡順序。`,
      };
    }

    if (state.subPhase === 'ORDER_INIT') {
      for (const id of [state.redPlayerId, state.bluePlayerId]) {
        if (!state.orderSubmittedIds.includes(id)) {
          const needed = neededOrderCount(state, id);
          state.queues[id] = generateBotOrder(needed);
          state.orderSubmittedIds.push(id);
        }
      }
      state.revealedCards[state.redPlayerId] = state.queues[state.redPlayerId][0] ?? null;
      state.revealedCards[state.bluePlayerId] = state.queues[state.bluePlayerId][0] ?? null;
      state.subPhase = 'MOVE';
      state.activePlayerId = state.firstPlayerId;
      state.phaseEndsAt = now + MOVE_MS;
      return {
        state,
        finished: false,
        nextAlarmAt: state.phaseEndsAt,
        announcement: '排牌時間結束，系統已自動補齊順序並開始行棋。',
      };
    }

    if (state.subPhase === 'REORDER' && state.reorderPlayerId) {
      const pid = state.reorderPlayerId;
      return this.onAction(
        state,
        pid,
        { type: 'SUBMIT_ORDER', order: generateBotOrder(5) },
        players,
        now
      );
    }

    if (state.subPhase === 'MOVE') {
      const pid = state.activePlayerId;
      const side = getSide(state, pid);
      const currentCard = state.queues[pid]?.[0] ?? null;
      const legalMoves = getLegalMovesForCard(state.pieces, side, currentCard);
      if (legalMoves.length === 0) {
        return this.onAction(state, pid, { type: 'PASS_NO_MOVE' }, players, now);
      }
      // Official rule: on timeout, opponent moves one of the timed-out player's pieces
      const oppId = getOpponentId(state, pid);
      state.subPhase = 'FORCING';
      state.forcingActorId = oppId;
      state.forcedTargetId = pid;
      state.phaseEndsAt = now + FORCING_MS;
      return {
        state,
        finished: false,
        nextAlarmAt: state.phaseEndsAt,
        announcement: `${playerName(players, pid)} 回合逾時，由 ${playerName(players, oppId)} 依「${currentCard ? CARD_NAMES[currentCard] : ''}」代為移動對手一枚棋子。`,
      };
    }

    if (state.subPhase === 'FORCING' && state.forcingActorId && state.forcedTargetId) {
      const forcedId = state.forcedTargetId;
      const actorId = state.forcingActorId;
      const forcedSide = getSide(state, forcedId);
      const currentCard = state.queues[forcedId]?.[0] ?? null;
      const legalMoves = getLegalMovesForCard(state.pieces, forcedSide, currentCard);
      if (legalMoves.length === 0) {
        return this.onAction(state, actorId, { type: 'PASS_NO_MOVE' }, players, now);
      }
      let fallback = legalMoves[0];
      let worstScore = Number.POSITIVE_INFINITY;
      for (const mv of legalMoves) {
        const sc = evaluateBotMove(state, forcedSide, mv);
        if (sc < worstScore) {
          worstScore = sc;
          fallback = mv;
        }
      }
      return this.onAction(
        state,
        actorId,
        { type: 'MOVE_PIECE', pieceId: fallback.pieceId, col: fallback.col, row: fallback.row },
        players,
        now
      );
    }

    // GAME_REVEAL expired
    if (state.replaySameFirst) {
      const sameFirst = state.firstPlayerId;
      startNewGame(state, sameFirst, now);
      return {
        state,
        finished: false,
        nextAlarmAt: state.phaseEndsAt,
        announcement: `第 ${state.gameNumber} 局以相同先攻（${playerName(players, sameFirst)}）重新開始。`,
      };
    }

    const redWins = state.gameWins[state.redPlayerId] ?? 0;
    const blueWins = state.gameWins[state.bluePlayerId] ?? 0;
    if (redWins >= state.targetWins || blueWins >= state.targetWins || state.gameNumber >= state.maxGames) {
      return {
        state,
        finished: true,
        nextAlarmAt: null,
        rankings: buildRankings(state, players),
        announcement: '卡牌韓國象棋三戰兩勝賽結束，正在結算最終結果。',
      };
    }

    state.gameNumber += 1;
    const nextFirst = getOpponentId(state, state.firstPlayerId);
    startNewGame(state, nextFirst, now);
    return {
      state,
      finished: false,
      nextAlarmAt: state.phaseEndsAt,
      announcement: `第 ${state.gameNumber} 局開始，由 ${playerName(players, nextFirst)} 擔任先攻。`,
    };
  },

  projectPublic(state) {
    return {
      gameNumber: state.gameNumber,
      maxGames: state.maxGames,
      targetWins: state.targetWins,
      subPhase: state.subPhase,
      phaseEndsAt: state.phaseEndsAt,
      coinToss: projectPublicCoinToss(state.coinToss),
      cols: state.cols,
      rows: state.rows,
      redPlayerId: state.redPlayerId,
      bluePlayerId: state.bluePlayerId,
      firstPlayerId: state.firstPlayerId,
      activePlayerId: state.activePlayerId,
      forcingActorId: state.forcingActorId,
      forcedTargetId: state.forcedTargetId,
      reorderPlayerId: state.reorderPlayerId,
      stepCount: state.stepCount,
      maxSteps: state.maxSteps,
      pieces: state.pieces,
      revealedCards: state.revealedCards,
      remainingCardCounts: {
        [state.redPlayerId]: (state.queues[state.redPlayerId] ?? []).length,
        [state.bluePlayerId]: (state.queues[state.bluePlayerId] ?? []).length,
      },
      orderSubmittedIds: state.orderSubmittedIds,
      gameWins: state.gameWins,
      lastMove: state.lastMove,
      lastGameSummary: state.lastGameSummary,
    };
  },

  projectPrivate(state, playerId) {
    const mySide = getSide(state, playerId);
    const myQueue = state.queues[playerId] ?? [];
    const myNeededCount = neededOrderCount(state, playerId);
    const hasOrdered =
      state.subPhase === 'ORDER_INIT'
        ? state.orderSubmittedIds.includes(playerId)
        : state.subPhase === 'REORDER'
          ? state.reorderPlayerId !== playerId
          : true;

    let movableSide: JanggiSide | null = null;
    let legalMoves: JanggiLegalMove[] = [];
    if (state.subPhase === 'MOVE' && state.activePlayerId === playerId) {
      movableSide = mySide;
      legalMoves = getLegalMovesForCard(state.pieces, mySide, state.revealedCards[playerId] ?? null);
    } else if (
      state.subPhase === 'FORCING' &&
      state.forcingActorId === playerId &&
      state.forcedTargetId
    ) {
      const forcedSide = getSide(state, state.forcedTargetId);
      movableSide = forcedSide;
      legalMoves = getLegalMovesForCard(
        state.pieces,
        forcedSide,
        state.revealedCards[state.forcedTargetId] ?? null
      );
    }

    return {
      mySide,
      movableSide,
      myQueue,
      myNeededCount,
      hasOrdered,
      legalMoves,
    };
  },

  forceFinish(state, players, now) {
    if (state.subPhase !== 'GAME_REVEAL') {
      const { winnerId, summary } = resolveStepLimitWinner(state, players);
      finishSingleGame(state, winnerId, summary, now);
    }
    return {
      state,
      finished: true,
      nextAlarmAt: null,
      rankings: buildRankings(state, players),
      announcement: '卡牌韓國象棋提前結束，已依目前勝場結算順位。',
    };
  },
};
