import type { PlayerProfile } from '../../shared/types.ts';
import type { GameRankEntry, ServerGameCartridge } from './types.ts';

export type PyramidOp = '+' | '-' | '*' | '/';

export interface EquationPyramidState {
  round: number;
  maxRounds: number;
  subPhase: 'PLAY' | 'REVEAL';
  roundStartedAt: number;
  phaseEndsAt: number;
  digits: number[]; // 6 tiles (1..9)
  target: number;
  sampleSolution: string;
  solvedFormula: Record<string, string>;
  scores: Record<string, number>;
}

const OPS: PyramidOp[] = ['+', '-', '*', '/'];

function evalTwoOp(a: number, op1: PyramidOp, b: number, op2: PyramidOp, c: number): number | null {
  const apply = (x: number, op: PyramidOp, y: number): number | null => {
    if (op === '+') return x + y;
    if (op === '-') return x - y;
    if (op === '*') return x * y;
    if (op === '/') {
      if (y === 0 || x % y !== 0) return null;
      return x / y;
    }
    return null;
  };

  const high1 = op1 === '*' || op1 === '/';
  const high2 = op2 === '*' || op2 === '/';

  if (!high1 && high2) {
    const right = apply(b, op2, c);
    if (right === null) return null;
    return apply(a, op1, right);
  }
  const left = apply(a, op1, b);
  if (left === null) return null;
  return apply(left, op2, c);
}

function formatOp(op: PyramidOp): string {
  return op === '*' ? '×' : op === '/' ? '÷' : op;
}

function generatePyramidPuzzle(round: number): {
  digits: number[];
  target: number;
  sampleSolution: string;
  validSolutions: Array<{ indices: [number, number, number]; op1: PyramidOp; op2: PyramidOp }>;
} {
  const minTarget = round === 1 ? 14 : round === 2 ? 28 : 42;
  const maxTarget = round === 1 ? 40 : round === 2 ? 75 : 120;

  for (let attempt = 0; attempt < 40; attempt++) {
    const digits = Array.from({ length: 6 }, () => 1 + Math.floor(Math.random() * 9));
    const byTarget = new Map<
      number,
      Array<{ indices: [number, number, number]; op1: PyramidOp; op2: PyramidOp }>
    >();

    for (let i = 0; i < 6; i++) {
      for (let j = 0; j < 6; j++) {
        if (j === i) continue;
        for (let k = 0; k < 6; k++) {
          if (k === i || k === j) continue;
          for (const op1 of OPS) {
            for (const op2 of OPS) {
              const val = evalTwoOp(digits[i], op1, digits[j], op2, digits[k]);
              if (val !== null && val >= minTarget && val <= maxTarget) {
                const list = byTarget.get(val) ?? [];
                list.push({ indices: [i, j, k], op1, op2 });
                byTarget.set(val, list);
              }
            }
          }
        }
      }
    }

    const richTargets = Array.from(byTarget.entries()).filter(([, sols]) => sols.length >= 3);
    if (richTargets.length > 0) {
      const [target, sols] = richTargets[Math.floor(Math.random() * richTargets.length)];
      const s0 = sols[0];
      const sampleSolution = `${digits[s0.indices[0]]} ${formatOp(s0.op1)} ${digits[s0.indices[1]]} ${formatOp(s0.op2)} ${digits[s0.indices[2]]} = ${target}`;
      return { digits, target, sampleSolution, validSolutions: sols };
    }
  }

  return {
    digits: [2, 4, 5, 6, 8, 9],
    target: 26,
    sampleSolution: '4 × 5 + 6 = 26',
    validSolutions: [{ indices: [1, 2, 3], op1: '*', op2: '+' }],
  };
}

function buildRankings(state: EquationPyramidState, players: PlayerProfile[]): GameRankEntry[] {
  return [...players]
    .sort((a, b) => (state.scores[b.id] ?? 0) - (state.scores[a.id] ?? 0))
    .map((p, idx) => ({
      playerId: p.id,
      rank: idx + 1,
      rawScore: state.scores[p.id] ?? 0,
      note: `${state.scores[p.id] ?? 0} 分`,
    }));
}

export const equationPyramidCartridge: ServerGameCartridge<EquationPyramidState> = {
  id: 'equation_pyramid',

  init({ players, now }) {
    const puzzle = generatePyramidPuzzle(1);
    const scores: Record<string, number> = {};
    for (const p of players) scores[p.id] = 0;
    const endsAt = now + 32000;
    return {
      state: {
        round: 1,
        maxRounds: 3,
        subPhase: 'PLAY',
        roundStartedAt: now,
        phaseEndsAt: endsAt,
        digits: puzzle.digits,
        target: puzzle.target,
        sampleSolution: puzzle.sampleSolution,
        solvedFormula: {},
        scores,
      },
      finished: false,
      nextAlarmAt: endsAt,
    };
  },

  onAction(state, playerId, action, players, now) {
    if (state.subPhase !== 'PLAY' || state.solvedFormula[playerId]) {
      return { state, finished: false, nextAlarmAt: state.phaseEndsAt };
    }
    const indices = action.indices;
    const op1 = action.op1 as PyramidOp;
    const op2 = action.op2 as PyramidOp;
    if (!Array.isArray(indices) || indices.length !== 3 || !OPS.includes(op1) || !OPS.includes(op2)) {
      return { state, finished: false, nextAlarmAt: state.phaseEndsAt };
    }
    const [i, j, k] = indices.map(Number);
    if (
      new Set([i, j, k]).size !== 3 ||
      [i, j, k].some((idx) => !Number.isInteger(idx) || idx < 0 || idx > 5)
    ) {
      return { state, finished: false, nextAlarmAt: state.phaseEndsAt };
    }

    const val = evalTwoOp(state.digits[i], op1, state.digits[j], op2, state.digits[k]);
    if (val === state.target) {
      const fastBonus = now - state.roundStartedAt <= 15000 ? 1.25 : 1.0;
      const pts = Math.round(100 * fastBonus);
      state.scores[playerId] = (state.scores[playerId] ?? 0) + pts;
      state.solvedFormula[playerId] = `${state.digits[i]} ${formatOp(op1)} ${state.digits[j]} ${formatOp(op2)} ${state.digits[k]} = ${state.target}`;

      if (players.every((p) => Boolean(state.solvedFormula[p.id]))) {
        state.subPhase = 'REVEAL';
        state.phaseEndsAt = now + 4500;
      }
    }
    return { state, finished: false, nextAlarmAt: state.phaseEndsAt };
  },

  runBots(state, bots, allPlayers, now) {
    if (state.subPhase !== 'PLAY') {
      return { state, finished: false, nextAlarmAt: state.phaseEndsAt };
    }
    for (const bot of bots) {
      if (state.solvedFormula[bot.id]) continue;
      if (Math.random() < 0.22) {
        // Find a valid solution on board
        for (let i = 0; i < 6 && !state.solvedFormula[bot.id]; i++) {
          for (let j = 0; j < 6 && !state.solvedFormula[bot.id]; j++) {
            if (j === i) continue;
            for (let k = 0; k < 6 && !state.solvedFormula[bot.id]; k++) {
              if (k === i || k === j) continue;
              for (const op1 of OPS) {
                for (const op2 of OPS) {
                  if (evalTwoOp(state.digits[i], op1, state.digits[j], op2, state.digits[k]) === state.target) {
                    this.onAction(state, bot.id, { indices: [i, j, k], op1, op2 }, allPlayers, now);
                    break;
                  }
                }
                if (state.solvedFormula[bot.id]) break;
              }
            }
          }
        }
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
      state.phaseEndsAt = now + 4500;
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
    const puzzle = generatePyramidPuzzle(nextRound);
    state.round = nextRound;
    state.subPhase = 'PLAY';
    state.roundStartedAt = now;
    state.phaseEndsAt = now + 32000;
    state.digits = puzzle.digits;
    state.target = puzzle.target;
    state.sampleSolution = puzzle.sampleSolution;
    state.solvedFormula = {};
    return { state, finished: false, nextAlarmAt: state.phaseEndsAt };
  },

  projectPublic(state) {
    return {
      round: state.round,
      maxRounds: state.maxRounds,
      subPhase: state.subPhase,
      phaseEndsAt: state.phaseEndsAt,
      digits: state.digits,
      target: state.target,
      solvedIds: Object.keys(state.solvedFormula),
      sampleSolution: state.subPhase === 'REVEAL' ? state.sampleSolution : null,
      solvedFormula: state.subPhase === 'REVEAL' ? state.solvedFormula : null,
      scores: state.scores,
    };
  },

  projectPrivate(state, playerId) {
    return {
      myFormula: state.solvedFormula[playerId] ?? null,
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
