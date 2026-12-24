import type { PlayerProfile } from '../../shared/types.ts';
import type { GameRankEntry, ServerGameCartridge } from './types.ts';

export interface RectangleCountState {
  round: number;
  maxRounds: number;
  subPhase: 'PLAY' | 'REVEAL';
  phaseEndsAt: number;
  rows: number;
  cols: number;
  grid: Array<Array<number | null>>;
  targetSum: number;
  exactAnswer: number;
  sampleRects: Array<{ r1: number; c1: number; r2: number; c2: number }>;
  submissions: Record<string, { guess: number; correct: boolean; at: number }>;
  scores: Record<string, number>;
}

function generateRectanglePuzzle(round: number): {
  rows: number;
  cols: number;
  grid: Array<Array<number | null>>;
  targetSum: number;
  exactAnswer: number;
  sampleRects: Array<{ r1: number; c1: number; r2: number; c2: number }>;
} {
  const rows = 4;
  const cols = round >= 2 ? 5 : 4;
  const targetSum = round === 1 ? 8 : round === 2 ? 10 : 12;

  for (let attempt = 0; attempt < 30; attempt++) {
    const grid: Array<Array<number | null>> = Array.from({ length: rows }, () =>
      Array.from({ length: cols }, () =>
        Math.random() < 0.22 ? null : 1 + Math.floor(Math.random() * 6)
      )
    );

    const rects: Array<{ r1: number; c1: number; r2: number; c2: number }> = [];
    for (let r1 = 0; r1 < rows; r1++) {
      for (let r2 = r1; r2 < rows; r2++) {
        for (let c1 = 0; c1 < cols; c1++) {
          for (let c2 = c1; c2 < cols; c2++) {
            let sum = 0;
            let hasNumber = false;
            for (let r = r1; r <= r2; r++) {
              for (let c = c1; c <= c2; c++) {
                const v = grid[r][c];
                if (v !== null) {
                  sum += v;
                  hasNumber = true;
                }
              }
            }
            if (hasNumber && sum === targetSum) {
              rects.push({ r1, c1, r2, c2 });
            }
          }
        }
      }
    }

    if (rects.length >= 4 && rects.length <= 16) {
      return {
        rows,
        cols,
        grid,
        targetSum,
        exactAnswer: rects.length,
        sampleRects: rects,
      };
    }
  }

  return {
    rows: 4,
    cols: 4,
    grid: [
      [3, 5, null, 2],
      [5, null, 3, 6],
      [2, 3, 5, null],
      [1, 5, null, 3],
    ],
    targetSum: 8,
    exactAnswer: 9,
    sampleRects: [],
  };
}

function buildRankings(state: RectangleCountState, players: PlayerProfile[]): GameRankEntry[] {
  return [...players]
    .sort((a, b) => (state.scores[b.id] ?? 0) - (state.scores[a.id] ?? 0))
    .map((p, idx) => ({
      playerId: p.id,
      rank: idx + 1,
      rawScore: state.scores[p.id] ?? 0,
      note: `${state.scores[p.id] ?? 0} 分`,
    }));
}

export const rectangleCountCartridge: ServerGameCartridge<RectangleCountState> = {
  id: 'rectangle_count',

  init({ players, now }) {
    const puzzle = generateRectanglePuzzle(1);
    const scores: Record<string, number> = {};
    for (const p of players) scores[p.id] = 0;
    const endsAt = now + 45000;
    return {
      state: {
        round: 1,
        maxRounds: 3,
        subPhase: 'PLAY',
        phaseEndsAt: endsAt,
        ...puzzle,
        submissions: {},
        scores,
      },
      finished: false,
      nextAlarmAt: endsAt,
    };
  },

  onAction(state, playerId, action, players, now) {
    if (state.subPhase !== 'PLAY' || state.submissions[playerId]) {
      return { state, finished: false, nextAlarmAt: state.phaseEndsAt };
    }
    const guess = Number(action.guess);
    if (!Number.isInteger(guess) || guess < 0 || guess > 99) {
      return { state, finished: false, nextAlarmAt: state.phaseEndsAt };
    }

    const correct = guess === state.exactAnswer;
    const correctBefore = Object.values(state.submissions).filter((s) => s.correct).length;
    state.submissions[playerId] = { guess, correct, at: now };

    if (correct) {
      const pts = Math.max(70, 140 - correctBefore * 20);
      state.scores[playerId] = (state.scores[playerId] ?? 0) + pts;
    }

    if (players.every((p) => Boolean(state.submissions[p.id]))) {
      state.subPhase = 'REVEAL';
      state.phaseEndsAt = now + 5000;
    }
    return { state, finished: false, nextAlarmAt: state.phaseEndsAt };
  },

  runBots(state, bots, allPlayers, now) {
    if (state.subPhase !== 'PLAY') {
      return { state, finished: false, nextAlarmAt: state.phaseEndsAt };
    }
    for (const bot of bots) {
      if (state.submissions[bot.id]) continue;
      if (Math.random() < 0.2) {
        const offset = Math.random() < 0.55 ? 0 : Math.random() < 0.5 ? -1 : 1;
        this.onAction(
          state,
          bot.id,
          { guess: Math.max(1, state.exactAnswer + offset) },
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
      state.phaseEndsAt = now + 5000;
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
    const puzzle = generateRectanglePuzzle(nextRound);
    state.round = nextRound;
    state.subPhase = 'PLAY';
    state.phaseEndsAt = now + 45000;
    state.rows = puzzle.rows;
    state.cols = puzzle.cols;
    state.grid = puzzle.grid;
    state.targetSum = puzzle.targetSum;
    state.exactAnswer = puzzle.exactAnswer;
    state.sampleRects = puzzle.sampleRects;
    state.submissions = {};
    return { state, finished: false, nextAlarmAt: state.phaseEndsAt };
  },

  projectPublic(state) {
    return {
      round: state.round,
      maxRounds: state.maxRounds,
      subPhase: state.subPhase,
      phaseEndsAt: state.phaseEndsAt,
      rows: state.rows,
      cols: state.cols,
      grid: state.grid,
      targetSum: state.targetSum,
      submittedIds: Object.keys(state.submissions),
      exactAnswer: state.subPhase === 'REVEAL' ? state.exactAnswer : null,
      sampleRects: state.subPhase === 'REVEAL' ? state.sampleRects.slice(0, 12) : null,
      submissions: state.subPhase === 'REVEAL' ? state.submissions : null,
      scores: state.scores,
    };
  },

  projectPrivate(state, playerId) {
    return {
      mySubmission: state.submissions[playerId] ?? null,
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
