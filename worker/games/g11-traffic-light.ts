import type { PlayerProfile } from '../../shared/types.ts';
import {
  normalizeEquationSymbols,
  validateTrafficLightEquation,
} from '../../shared/traffic-light-math.ts';
import type { GameRankEntry, ServerGameCartridge } from './types.ts';

export type LampColor = 'G' | 'Y' | 'R'; // Green / Yellow / Red

export interface TrafficGuessRow {
  expr: string;
  lamps: LampColor[];
  greenCount: number;
}

export interface TrafficLightState {
  subPhase: 'SETUP' | 'GUESS' | 'REVEAL';
  turn: number;
  maxTurns: number;
  rematchCount: number;
  phaseStartedAt: number;
  phaseEndsAt: number;
  playerIds: string[];
  secrets: Record<string, string>; // 7-char valid equation per player
  pendingGuesses: Record<string, string>;
  histories: Record<string, TrafficGuessRow[]>;
  solvedTurn: Record<string, number>; // turn solved
}

export const PRESET_EQUATIONS_7 = [
  '12+6=18',
  '20-8=12',
  '3*6-9=9',
  '4*3-5=7',
  '2^3+1=9',
  '7+8-6=9',
  '15+9=24',
  '9*2-9=9',
  '5*3-8=7',
  '6+9-8=7',
  '14+7=21',
  '25-9=16',
  '8*2-7=9',
  '3^2-4=5',
  '8/2+5=9',
  '6/2*3=9',
  '9/3+4=7',
  '3^2^0=3',
];

const SETUP_MS = 180_000;
const GUESS_MS = 300_000;
const REVEAL_MS = 6_500;

export function isValidEquation7(raw: string): boolean {
  return validateTrafficLightEquation(raw, 7).ok;
}

function computeLamps(guessRaw: string, targetRaw: string): LampColor[] {
  const g = guessRaw.replace(/×/g, '*').replace(/÷/g, '/').replace(/−/g, '-').split('');
  const t = targetRaw.replace(/×/g, '*').replace(/÷/g, '/').replace(/−/g, '-').split('');
  const lamps: LampColor[] = Array(7).fill('R');
  const remaining = new Map<string, number>();

  for (let i = 0; i < 7; i++) {
    if (g[i] === t[i]) {
      lamps[i] = 'G';
    } else {
      remaining.set(t[i], (remaining.get(t[i]) ?? 0) + 1);
    }
  }

  for (let i = 0; i < 7; i++) {
    if (lamps[i] === 'G') continue;
    const cnt = remaining.get(g[i]) ?? 0;
    if (cnt > 0) {
      lamps[i] = 'Y';
      remaining.set(g[i], cnt - 1);
    }
  }

  return lamps;
}

function opponentOf(playerIds: string[], pid: string): string {
  const idx = playerIds.indexOf(pid);
  return playerIds[(idx + 1) % playerIds.length] ?? pid;
}

function resolveGuessTurn(state: TrafficLightState, now: number): string {
  const newlySolved: string[] = [];
  for (const pid of state.playerIds) {
    const guess = state.pendingGuesses[pid];
    if (!guess || guess.length !== 7) continue;
    const oppId = opponentOf(state.playerIds, pid);
    const oppSecret = state.secrets[oppId];
    const lamps = computeLamps(guess, oppSecret);
    const greenCount = lamps.filter((l) => l === 'G').length;
    state.histories[pid].push({ expr: guess, lamps, greenCount });
    if (greenCount === 7 && !state.solvedTurn[pid]) {
      state.solvedTurn[pid] = state.turn;
      newlySolved.push(pid);
    }
  }

  state.pendingGuesses = {};

  // Verbatim rule: if both players crack each other's equation on the exact same turn, rematch!
  if (
    state.playerIds.length === 2 &&
    newlySolved.length === 2 &&
    state.rematchCount < 2
  ) {
    state.rematchCount += 1;
    state.subPhase = 'SETUP';
    state.turn = 1;
    state.secrets = {};
    state.pendingGuesses = {};
    state.solvedTurn = {};
    for (const pid of state.playerIds) state.histories[pid] = [];
    state.phaseStartedAt = now;
    state.phaseEndsAt = now + SETUP_MS;
    return '雙方同回合完全破解正解，依規則重新出題加賽！';
  }

  if (Object.keys(state.solvedTurn).length > 0 || state.turn >= state.maxTurns) {
    state.subPhase = 'REVEAL';
    state.phaseStartedAt = now;
    state.phaseEndsAt = now + REVEAL_MS;
    return '本局勝負已定，公開雙方正解算式。';
  }

  state.turn += 1;
  state.phaseStartedAt = now;
  state.phaseEndsAt = now + GUESS_MS;
  return `第 ${state.turn - 1} 回合顏色提示已公開，進入第 ${state.turn} 回合推理。`;
}

function buildRankings(state: TrafficLightState, players: PlayerProfile[]): GameRankEntry[] {
  return [...players]
    .sort((a, b) => {
      const sa = state.solvedTurn[a.id] ?? 99;
      const sb = state.solvedTurn[b.id] ?? 99;
      if (sa !== sb) return sa - sb;
      const bestA = Math.max(0, ...(state.histories[a.id] ?? []).map((h) => h.greenCount));
      const bestB = Math.max(0, ...(state.histories[b.id] ?? []).map((h) => h.greenCount));
      return bestB - bestA;
    })
    .map((p, idx) => {
      const st = state.solvedTurn[p.id];
      const bestG = Math.max(0, ...(state.histories[p.id] ?? []).map((h) => h.greenCount));
      return {
        playerId: p.id,
        rank: idx + 1,
        rawScore: st ? 200 - st * 15 : bestG * 20,
        note: st ? `第 ${st} 回合完全破解正解` : `最高命中 ${bestG} 格綠燈`,
      };
    });
}

export const trafficLightCartridge: ServerGameCartridge<TrafficLightState> = {
  id: 'traffic_light',

  init({ players, now }) {
    const pIds = players.map((p) => p.id);
    const histories: Record<string, TrafficGuessRow[]> = {};
    for (const id of pIds) histories[id] = [];
    const endsAt = now + SETUP_MS;
    return {
      state: {
        subPhase: 'SETUP',
        turn: 1,
        maxTurns: 8,
        rematchCount: 0,
        phaseStartedAt: now,
        phaseEndsAt: endsAt,
        playerIds: pIds,
        secrets: {},
        pendingGuesses: {},
        histories,
        solvedTurn: {},
      },
      finished: false,
      nextAlarmAt: endsAt,
      announcement: '算式紅綠燈開始，請在 3 分鐘內秘密提交 7 格成立算式。',
    };
  },

  onAction(state, playerId, action, _players, now) {
    const expr = normalizeEquationSymbols(String(action.expr ?? ''));

    if (state.subPhase === 'SETUP') {
      if (state.secrets[playerId]) {
        return { state, finished: false, nextAlarmAt: state.phaseEndsAt };
      }
      if (!isValidEquation7(expr)) {
        return { state, finished: false, nextAlarmAt: state.phaseEndsAt };
      }
      state.secrets[playerId] = expr;
      if (state.playerIds.every((id) => Boolean(state.secrets[id]))) {
        state.subPhase = 'GUESS';
        state.phaseStartedAt = now;
        state.phaseEndsAt = now + GUESS_MS;
        return {
          state,
          finished: false,
          nextAlarmAt: state.phaseEndsAt,
          announcement: '雙方算式皆已鎖定，進入第 1 回合推理。',
        };
      }
      return { state, finished: false, nextAlarmAt: state.phaseEndsAt };
    }

    if (state.subPhase === 'GUESS') {
      if (state.pendingGuesses[playerId]) {
        return { state, finished: false, nextAlarmAt: state.phaseEndsAt };
      }
      // Guesses only require 7 allowed symbols (need not be mathematically balanced!)
      if (expr.length !== 7 || !/^[0-9+\-*/^=]{7}$/.test(expr)) {
        return { state, finished: false, nextAlarmAt: state.phaseEndsAt };
      }
      state.pendingGuesses[playerId] = expr;
      if (state.playerIds.every((id) => Boolean(state.pendingGuesses[id]))) {
        const msg = resolveGuessTurn(state, now);
        return {
          state,
          finished: false,
          nextAlarmAt: state.phaseEndsAt,
          announcement: msg,
        };
      }
      return { state, finished: false, nextAlarmAt: state.phaseEndsAt };
    }

    return { state, finished: false, nextAlarmAt: state.phaseEndsAt };
  },

  runBots(state, bots, allPlayers, now) {
    let announcement: string | undefined;
    for (const bot of bots) {
      if (state.subPhase === 'SETUP' && !state.secrets[bot.id]) {
        const pick = PRESET_EQUATIONS_7[Math.floor(Math.random() * PRESET_EQUATIONS_7.length)];
        const res = this.onAction(state, bot.id, { expr: pick }, allPlayers, now);
        if (res.announcement) announcement = res.announcement;
      } else if (state.subPhase === 'GUESS' && !state.pendingGuesses[bot.id]) {
        // Fair deduction strictly from this bot's own lamp history (never peeks at opponent secret!)
        const hist = state.histories[bot.id] ?? [];
        const used = new Set(hist.map((h) => h.expr));
        const consistentPresets = PRESET_EQUATIONS_7.filter(
          (cand) =>
            !used.has(cand) &&
            hist.every((h) => {
              const sim = computeLamps(h.expr, cand);
              return sim.every((c, idx) => c === h.lamps[idx]);
            })
        );
        let guess: string;
        if (consistentPresets.length > 0) {
          guess = consistentPresets[Math.floor(Math.random() * consistentPresets.length)];
        } else {
          // Construct an exploratory guess honoring known green slots and yellow chars
          const slots: Array<string | null> = Array(7).fill(null);
          const forbidden = new Set<string>();
          const mustInclude: string[] = [];
          for (const h of hist) {
            const hasGY = new Set<string>();
            for (let i = 0; i < 7; i++) {
              if (h.lamps[i] === 'G') {
                slots[i] = h.expr[i];
                hasGY.add(h.expr[i]);
              } else if (h.lamps[i] === 'Y') {
                hasGY.add(h.expr[i]);
                if (!mustInclude.includes(h.expr[i])) mustInclude.push(h.expr[i]);
              }
            }
            for (let i = 0; i < 7; i++) {
              if (h.lamps[i] === 'R' && !hasGY.has(h.expr[i])) {
                forbidden.add(h.expr[i]);
              }
            }
          }
          const alphabet = '0123456789+-*/^='.split('').filter((ch) => !forbidden.has(ch));
          const pool = alphabet.length > 0 ? alphabet : '123456789+-*='.split('');
          const filled = slots.map((s) => s ?? pool[Math.floor(Math.random() * pool.length)]);
          for (const ch of mustInclude) {
            if (!filled.includes(ch)) {
              const openIdx = slots.findIndex((s) => s === null);
              if (openIdx >= 0) filled[openIdx] = ch;
            }
          }
          guess = filled.join('');
        }
        const res = this.onAction(state, bot.id, { expr: guess }, allPlayers, now);
        if (res.announcement) announcement = res.announcement;
      }
    }
    return { state, finished: false, nextAlarmAt: state.phaseEndsAt, announcement };
  },

  onAlarm(state, players, now) {
    if (now < state.phaseEndsAt) {
      return { state, finished: false, nextAlarmAt: state.phaseEndsAt };
    }
    if (state.subPhase === 'SETUP') {
      for (const pid of state.playerIds) {
        if (!state.secrets[pid]) {
          state.secrets[pid] =
            PRESET_EQUATIONS_7[Math.floor(Math.random() * PRESET_EQUATIONS_7.length)];
        }
      }
      state.subPhase = 'GUESS';
      state.phaseStartedAt = now;
      state.phaseEndsAt = now + GUESS_MS;
      return { state, finished: false, nextAlarmAt: state.phaseEndsAt };
    }
    if (state.subPhase === 'GUESS') {
      const msg = resolveGuessTurn(state, now);
      return {
        state,
        finished: false,
        nextAlarmAt: state.phaseEndsAt,
        announcement: msg,
      };
    }
    return {
      state,
      finished: true,
      nextAlarmAt: null,
      rankings: buildRankings(state, players),
    };
  },

  projectPublic(state) {
    // Public view discloses resolved guess characters & lamp colors per devilsplan.jaehan.blog rules;
    // secret equations remain strictly private until REVEAL!
    const publicLampProgress: Record<string, Array<{ expr: string; lamps: LampColor[]; greenCount: number }>> = {};
    for (const pid of state.playerIds) {
      publicLampProgress[pid] = (state.histories[pid] ?? []).map((h) => ({
        expr: h.expr,
        lamps: h.lamps,
        greenCount: h.greenCount,
      }));
    }
    return {
      subPhase: state.subPhase,
      turn: state.turn,
      maxTurns: state.maxTurns,
      rematchCount: state.rematchCount,
      phaseStartedAt: state.phaseStartedAt,
      phaseEndsAt: state.phaseEndsAt,
      playerIds: state.playerIds,
      setupReadyIds: Object.keys(state.secrets),
      guessReadyIds: Object.keys(state.pendingGuesses),
      publicLampProgress,
      secrets: state.subPhase === 'REVEAL' ? state.secrets : null,
      solvedTurn: state.solvedTurn,
    };
  },

  projectPrivate(state, playerId) {
    return {
      mySecret: state.secrets[playerId] ?? null,
      myPendingGuess: state.pendingGuesses[playerId] ?? null,
      myHistory: state.histories[playerId] ?? [],
      presets: PRESET_EQUATIONS_7,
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
