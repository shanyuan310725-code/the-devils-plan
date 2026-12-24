import type { PlayerProfile } from '../../shared/types.ts';
import type { GameRankEntry, ServerGameCartridge } from './types.ts';

export type FlagLayout =
  | 'h3'
  | 'v3'
  | 'h2'
  | 'cross'
  | 'nordic'
  | 'canton'
  | 'circle'
  | 'diag'
  | 'triangle';

export interface PublicFlagSpec {
  code: string;
  nameZh: string;
  layout: FlagLayout;
  colors: string[];
  accent?: string;
}

interface FlagCatalogEntry extends PublicFlagSpec {
  emoji: string;
  paletteGroup: string;
}

export type WorldFlagsDifficulty = 'easy' | 'normal' | 'hard';
export type WorldFlagsSubPhase = 'SHOW' | 'PICK' | 'REVEAL';

export interface WorldFlagsState {
  round: number;
  maxRounds: number;
  difficulty: WorldFlagsDifficulty;
  subPhase: WorldFlagsSubPhase;
  phaseEndsAt: number;
  showStartedAt: number;
  eachMs: number;
  repeats: number;
  playerIds: string[];
  shownCodes: string[];
  gridCodes: string[];
  answerCodes: string[];
  submissions: Record<string, string[]>;
  roundHits: Record<string, number> | null;
  scores: Record<string, number>;
}

const MAX_ROUNDS = 3;
const SHOW_COUNT = 10;
const EACH_MS = 1_000;
const REPEATS = 3;
const SHOW_MS = SHOW_COUNT * EACH_MS * REPEATS; // 30_000 ms
const PICK_MS = 60_000;
const REVEAL_MS = 5_000;
const GRID_SIZE = 25;
const ANSWERS_PER_ROUND = 5;

const FLAG_CATALOG: FlagCatalogEntry[] = [
  { code: 'jp', nameZh: '日本', emoji: '🇯🇵', layout: 'circle', colors: ['#FFFFFF', '#BC002D'], paletteGroup: 'red_white' },
  { code: 'kr', nameZh: '韓國', emoji: '🇰🇷', layout: 'circle', colors: ['#FFFFFF', '#CD2E3A'], accent: '#0047A0', paletteGroup: 'rwb' },
  { code: 'tw', nameZh: '台灣', emoji: '🇹🇼', layout: 'canton', colors: ['#FE0000', '#000095'], accent: '#FFFFFF', paletteGroup: 'rwb' },
  { code: 'us', nameZh: '美國', emoji: '🇺🇸', layout: 'canton', colors: ['#B22234', '#FFFFFF', '#3C3B6E'], accent: '#FFFFFF', paletteGroup: 'rwb' },
  { code: 'gb', nameZh: '英國', emoji: '🇬🇧', layout: 'cross', colors: ['#012169', '#FFFFFF', '#C8102E'], accent: '#C8102E', paletteGroup: 'rwb' },
  { code: 'fr', nameZh: '法國', emoji: '🇫🇷', layout: 'v3', colors: ['#0055A4', '#FFFFFF', '#EF4135'], paletteGroup: 'rwb' },
  { code: 'de', nameZh: '德國', emoji: '🇩🇪', layout: 'h3', colors: ['#000000', '#DD0000', '#FFCE00'], paletteGroup: 'black_red_gold' },
  { code: 'it', nameZh: '義大利', emoji: '🇮🇹', layout: 'v3', colors: ['#009246', '#FFFFFF', '#CE2B37'], paletteGroup: 'rwg' },
  { code: 'es', nameZh: '西班牙', emoji: '🇪🇸', layout: 'h3', colors: ['#AA151B', '#F1BF00', '#AA151B'], accent: '#8B1A1A', paletteGroup: 'red_gold' },
  { code: 'pt', nameZh: '葡萄牙', emoji: '🇵🇹', layout: 'v3', colors: ['#006600', '#FF0000', '#FF0000'], accent: '#FFCC00', paletteGroup: 'rwg' },
  { code: 'br', nameZh: '巴西', emoji: '🇧🇷', layout: 'circle', colors: ['#009C3B', '#FFDF00'], accent: '#002776', paletteGroup: 'green_gold' },
  { code: 'ar', nameZh: '阿根廷', emoji: '🇦🇷', layout: 'h3', colors: ['#74ACDF', '#FFFFFF', '#74ACDF'], accent: '#F6B40E', paletteGroup: 'blue_white' },
  { code: 'ca', nameZh: '加拿大', emoji: '🇨🇦', layout: 'v3', colors: ['#FF0000', '#FFFFFF', '#FF0000'], accent: '#FF0000', paletteGroup: 'red_white' },
  { code: 'mx', nameZh: '墨西哥', emoji: '🇲🇽', layout: 'v3', colors: ['#006847', '#FFFFFF', '#CE1126'], accent: '#6B4423', paletteGroup: 'rwg' },
  { code: 'au', nameZh: '澳洲', emoji: '🇦🇺', layout: 'canton', colors: ['#00008B', '#012169'], accent: '#FFFFFF', paletteGroup: 'rwb' },
  { code: 'nz', nameZh: '紐西蘭', emoji: '🇳🇿', layout: 'canton', colors: ['#00247D', '#012169'], accent: '#CC142B', paletteGroup: 'rwb' },
  { code: 'in', nameZh: '印度', emoji: '🇮🇳', layout: 'h3', colors: ['#FF9933', '#FFFFFF', '#138808'], accent: '#000080', paletteGroup: 'rwg' },
  { code: 'th', nameZh: '泰國', emoji: '🇹🇭', layout: 'h3', colors: ['#A51931', '#FFFFFF', '#2D2A4A'], accent: '#F4F5F8', paletteGroup: 'rwb' },
  { code: 'vn', nameZh: '越南', emoji: '🇻🇳', layout: 'circle', colors: ['#DA251D', '#FFFF00'], paletteGroup: 'red_gold' },
  { code: 'sg', nameZh: '新加坡', emoji: '🇸🇬', layout: 'h2', colors: ['#EF3340', '#FFFFFF'], accent: '#FFFFFF', paletteGroup: 'red_white' },
  { code: 'id', nameZh: '印尼', emoji: '🇮🇩', layout: 'h2', colors: ['#CE1126', '#FFFFFF'], paletteGroup: 'red_white' },
  { code: 'my', nameZh: '馬來西亞', emoji: '🇲🇾', layout: 'canton', colors: ['#CC0001', '#FFFFFF', '#010066'], accent: '#FFCC00', paletteGroup: 'rwb' },
  { code: 'ph', nameZh: '菲律賓', emoji: '🇵🇭', layout: 'triangle', colors: ['#0038A8', '#CE1126', '#FFFFFF'], accent: '#FCD116', paletteGroup: 'rwb' },
  { code: 'tr', nameZh: '土耳其', emoji: '🇹🇷', layout: 'circle', colors: ['#E30A17', '#FFFFFF'], paletteGroup: 'red_white' },
  { code: 'eg', nameZh: '埃及', emoji: '🇪🇬', layout: 'h3', colors: ['#CE1126', '#FFFFFF', '#000000'], accent: '#C09300', paletteGroup: 'black_red_gold' },
  { code: 'za', nameZh: '南非', emoji: '🇿🇦', layout: 'triangle', colors: ['#E03C31', '#001489', '#007749'], accent: '#FFB81C', paletteGroup: 'green_gold' },
  { code: 'ng', nameZh: '奈及利亞', emoji: '🇳🇬', layout: 'v3', colors: ['#008751', '#FFFFFF', '#008751'], paletteGroup: 'green_gold' },
  { code: 'ke', nameZh: '肯亞', emoji: '🇰🇪', layout: 'h3', colors: ['#000000', '#BB0000', '#006600'], accent: '#FFFFFF', paletteGroup: 'black_red_gold' },
  { code: 'se', nameZh: '瑞典', emoji: '🇸🇪', layout: 'nordic', colors: ['#006AA7', '#FECC00'], paletteGroup: 'nordic' },
  { code: 'no', nameZh: '挪威', emoji: '🇳🇴', layout: 'nordic', colors: ['#BA0C2F', '#00205B'], accent: '#FFFFFF', paletteGroup: 'nordic' },
  { code: 'fi', nameZh: '芬蘭', emoji: '🇫🇮', layout: 'nordic', colors: ['#FFFFFF', '#003580'], paletteGroup: 'nordic' },
  { code: 'dk', nameZh: '丹麥', emoji: '🇩🇰', layout: 'nordic', colors: ['#C60C30', '#FFFFFF'], paletteGroup: 'nordic' },
  { code: 'nl', nameZh: '荷蘭', emoji: '🇳🇱', layout: 'h3', colors: ['#AE1C28', '#FFFFFF', '#21468B'], paletteGroup: 'rwb' },
  { code: 'be', nameZh: '比利時', emoji: '🇧🇪', layout: 'v3', colors: ['#000000', '#FDDA24', '#EF3340'], paletteGroup: 'black_red_gold' },
  { code: 'ch', nameZh: '瑞士', emoji: '🇨🇭', layout: 'cross', colors: ['#FF0000', '#FFFFFF'], paletteGroup: 'red_white' },
  { code: 'at', nameZh: '奧地利', emoji: '🇦🇹', layout: 'h3', colors: ['#ED2939', '#FFFFFF', '#ED2939'], paletteGroup: 'red_white' },
  { code: 'pl', nameZh: '波蘭', emoji: '🇵🇱', layout: 'h2', colors: ['#FFFFFF', '#DC143C'], paletteGroup: 'red_white' },
  { code: 'cz', nameZh: '捷克', emoji: '🇨🇿', layout: 'triangle', colors: ['#FFFFFF', '#D7141A', '#11457E'], paletteGroup: 'rwb' },
  { code: 'gr', nameZh: '希臘', emoji: '🇬🇷', layout: 'canton', colors: ['#0D5EAF', '#FFFFFF'], accent: '#FFFFFF', paletteGroup: 'blue_white' },
  { code: 'ie', nameZh: '愛爾蘭', emoji: '🇮🇪', layout: 'v3', colors: ['#169B62', '#FFFFFF', '#FF883E'], paletteGroup: 'rwg' },
  { code: 'ua', nameZh: '烏克蘭', emoji: '🇺🇦', layout: 'h2', colors: ['#005BBB', '#FFD500'], paletteGroup: 'blue_white' },
  { code: 'cl', nameZh: '智利', emoji: '🇨🇱', layout: 'canton', colors: ['#D52B1E', '#FFFFFF', '#0039A6'], accent: '#FFFFFF', paletteGroup: 'rwb' },
  { code: 'co', nameZh: '哥倫比亞', emoji: '🇨🇴', layout: 'h3', colors: ['#FCD116', '#003893', '#CE1126'], paletteGroup: 'red_gold' },
  { code: 'pe', nameZh: '秘魯', emoji: '🇵🇪', layout: 'v3', colors: ['#D91023', '#FFFFFF', '#D91023'], paletteGroup: 'red_white' },
  { code: 'sa', nameZh: '沙烏地阿拉伯', emoji: '🇸🇦', layout: 'diag', colors: ['#006C35', '#006C35'], accent: '#FFFFFF', paletteGroup: 'green_gold' },
  { code: 'ae', nameZh: '阿聯', emoji: '🇦🇪', layout: 'h3', colors: ['#00732F', '#FFFFFF', '#000000'], accent: '#FF0000', paletteGroup: 'rwg' },
  { code: 'il', nameZh: '以色列', emoji: '🇮🇱', layout: 'h3', colors: ['#FFFFFF', '#0038B8', '#FFFFFF'], accent: '#0038B8', paletteGroup: 'blue_white' },
  { code: 'is', nameZh: '冰島', emoji: '🇮🇸', layout: 'nordic', colors: ['#02529C', '#DC1E35'], accent: '#FFFFFF', paletteGroup: 'nordic' },
];

const FLAG_BY_CODE = new Map<string, FlagCatalogEntry>(FLAG_CATALOG.map((f) => [f.code, f]));

function shuffle<T>(arr: readonly T[]): T[] {
  const copy = [...arr];
  for (let i = copy.length - 1; i > 0; i--) {
    const j = Math.floor(Math.random() * (i + 1));
    [copy[i], copy[j]] = [copy[j], copy[i]];
  }
  return copy;
}

function toPublicFlag(code: string): PublicFlagSpec {
  const entry = FLAG_BY_CODE.get(code)!;
  return entry.accent
    ? {
        code: entry.code,
        nameZh: entry.nameZh,
        layout: entry.layout,
        colors: entry.colors,
        accent: entry.accent,
      }
    : {
        code: entry.code,
        nameZh: entry.nameZh,
        layout: entry.layout,
        colors: entry.colors,
      };
}

function difficultyForRound(round: number): WorldFlagsDifficulty {
  if (round <= 1) return 'easy';
  if (round === 2) return 'normal';
  return 'hard';
}

function difficultyLabel(diff: WorldFlagsDifficulty): string {
  if (diff === 'easy') return '初階';
  if (diff === 'normal') return '進階';
  return '高難度';
}

function selectRoundFlags(difficulty: WorldFlagsDifficulty): {
  shownCodes: string[];
  gridCodes: string[];
  answerCodes: string[];
} {
  let pool: FlagCatalogEntry[];

  if (difficulty === 'easy') {
    // Spread across distinct palette groups and layouts for clearer visual contrast
    const byGroup = new Map<string, FlagCatalogEntry[]>();
    for (const flag of shuffle(FLAG_CATALOG)) {
      const list = byGroup.get(flag.paletteGroup) ?? [];
      list.push(flag);
      byGroup.set(flag.paletteGroup, list);
    }
    const ordered: FlagCatalogEntry[] = [];
    const groups = shuffle(Array.from(byGroup.keys()));
    let added = true;
    while (added) {
      added = false;
      for (const g of groups) {
        const list = byGroup.get(g)!;
        const item = list.pop();
        if (item) {
          ordered.push(item);
          added = true;
        }
      }
    }
    pool = ordered;
  } else if (difficulty === 'hard') {
    // Concentrate on visually similar palettes (rwb, red_white, nordic, rwg)
    const hardGroups = shuffle(['rwb', 'red_white', 'nordic', 'rwg']);
    const prioritized: FlagCatalogEntry[] = [];
    const rest: FlagCatalogEntry[] = [];
    for (const flag of shuffle(FLAG_CATALOG)) {
      if (hardGroups.includes(flag.paletteGroup)) {
        prioritized.push(flag);
      } else {
        rest.push(flag);
      }
    }
    pool = [...prioritized, ...rest];
  } else {
    pool = shuffle(FLAG_CATALOG);
  }

  const chosen30 = pool.slice(0, SHOW_COUNT + (GRID_SIZE - ANSWERS_PER_ROUND));
  const shown = shuffle(chosen30.slice(0, SHOW_COUNT));
  const distractors = chosen30.slice(SHOW_COUNT, SHOW_COUNT + (GRID_SIZE - ANSWERS_PER_ROUND));
  const answers = shuffle(shown).slice(0, ANSWERS_PER_ROUND);
  const grid = shuffle([...answers, ...distractors]);

  return {
    shownCodes: shown.map((f) => f.code),
    gridCodes: grid.map((f) => f.code),
    answerCodes: answers.map((f) => f.code),
  };
}

function buildRankings(state: WorldFlagsState, players: PlayerProfile[]): GameRankEntry[] {
  const sorted = [...players].sort(
    (a, b) => (state.scores[b.id] ?? 0) - (state.scores[a.id] ?? 0)
  );
  let lastScore: number | null = null;
  let lastRank = 1;
  return sorted.map((p, idx) => {
    const score = state.scores[p.id] ?? 0;
    const rank = lastScore !== null && score === lastScore ? lastRank : idx + 1;
    lastScore = score;
    lastRank = rank;
    return {
      playerId: p.id,
      rank,
      rawScore: score,
      note: `累計答對 ${score} 面國旗`,
    };
  });
}

function resolvePickPhase(state: WorldFlagsState, now: number): string {
  const answerSet = new Set(state.answerCodes);
  const hits: Record<string, number> = {};

  for (const pid of state.playerIds) {
    const picked = state.submissions[pid] ?? [];
    const count = picked.filter((code) => answerSet.has(code)).length;
    hits[pid] = count;
    state.scores[pid] = (state.scores[pid] ?? 0) + count;
  }

  state.roundHits = hits;
  state.subPhase = 'REVEAL';
  state.phaseEndsAt = now + REVEAL_MS;

  const answerNames = state.answerCodes
    .map((c) => FLAG_BY_CODE.get(c)?.nameZh ?? c)
    .join('、');
  return `第 ${state.round} 回合結算完成。正確國旗為：${answerNames}。`;
}

export const worldFlagsCartridge: ServerGameCartridge<WorldFlagsState> = {
  id: 'world_flags',

  init({ players, now }) {
    const playerIds = players.map((p) => p.id);
    const scores: Record<string, number> = {};
    for (const pid of playerIds) scores[pid] = 0;

    const difficulty = difficultyForRound(1);
    const roundFlags = selectRoundFlags(difficulty);
    const phaseEndsAt = now + SHOW_MS;

    return {
      state: {
        round: 1,
        maxRounds: MAX_ROUNDS,
        difficulty,
        subPhase: 'SHOW',
        phaseEndsAt,
        showStartedAt: now,
        eachMs: EACH_MS,
        repeats: REPEATS,
        playerIds,
        shownCodes: roundFlags.shownCodes,
        gridCodes: roundFlags.gridCodes,
        answerCodes: roundFlags.answerCodes,
        submissions: {},
        roundHits: null,
        scores,
      },
      finished: false,
      nextAlarmAt: phaseEndsAt,
      announcement: `第 1 回合（${difficultyLabel(difficulty)}）開始。接下來 30 秒將依序展示 10 面國旗，重複 3 輪，請專注記憶。`,
    };
  },

  onAction(state, playerId, action, _players, now) {
    if (state.subPhase !== 'PICK') {
      return { state, finished: false, nextAlarmAt: state.phaseEndsAt };
    }
    if (!state.playerIds.includes(playerId) || state.submissions[playerId]) {
      return { state, finished: false, nextAlarmAt: state.phaseEndsAt };
    }
    if (action.type !== 'SUBMIT_FLAGS' || !Array.isArray(action.codes)) {
      return { state, finished: false, nextAlarmAt: state.phaseEndsAt };
    }

    const gridSet = new Set(state.gridCodes);
    const uniqueCodes = Array.from(
      new Set(action.codes.map((c) => String(c).toLowerCase()))
    ).filter((c) => gridSet.has(c));

    if (uniqueCodes.length !== ANSWERS_PER_ROUND) {
      return { state, finished: false, nextAlarmAt: state.phaseEndsAt };
    }

    state.submissions[playerId] = uniqueCodes;

    const allSubmitted = state.playerIds.every((pid) => Boolean(state.submissions[pid]));
    if (allSubmitted) {
      const announcement = resolvePickPhase(state, now);
      return { state, finished: false, nextAlarmAt: state.phaseEndsAt, announcement };
    }

    return { state, finished: false, nextAlarmAt: state.phaseEndsAt };
  },

  runBots(state, bots, allPlayers, now) {
    if (state.subPhase !== 'PICK') {
      return { state, finished: false, nextAlarmAt: state.phaseEndsAt };
    }

    const answerSet = new Set(state.answerCodes);
    const distractors = state.gridCodes.filter((c) => !answerSet.has(c));

    let lastRes: ReturnType<ServerGameCartridge<WorldFlagsState>['onAction']> = {
      state,
      finished: false,
      nextAlarmAt: state.phaseEndsAt,
    };

    for (const bot of bots) {
      if (state.submissions[bot.id]) continue;
      const minCorrect = state.difficulty === 'easy' ? 4 : 3;
      const maxCorrect = state.difficulty === 'hard' ? 4 : 5;
      const correctCount =
        minCorrect + Math.floor(Math.random() * (maxCorrect - minCorrect + 1));

      const pickedAnswers = shuffle(state.answerCodes).slice(0, correctCount);
      const pickedDistractors = shuffle(distractors).slice(
        0,
        ANSWERS_PER_ROUND - pickedAnswers.length
      );
      const codes = shuffle([...pickedAnswers, ...pickedDistractors]);

      lastRes = this.onAction(state, bot.id, { type: 'SUBMIT_FLAGS', codes }, allPlayers, now);
      if (state.subPhase !== 'PICK') return lastRes;
    }

    return lastRes;
  },

  onAlarm(state, players, now) {
    if (now < state.phaseEndsAt) {
      return { state, finished: false, nextAlarmAt: state.phaseEndsAt };
    }

    if (state.subPhase === 'SHOW') {
      state.subPhase = 'PICK';
      state.phaseEndsAt = now + PICK_MS;
      return {
        state,
        finished: false,
        nextAlarmAt: state.phaseEndsAt,
        announcement: '記憶階段結束。請於 60 秒內從 25 面國旗中選出方才出現過的 5 面國旗。',
      };
    }

    if (state.subPhase === 'PICK') {
      const announcement = resolvePickPhase(state, now);
      return { state, finished: false, nextAlarmAt: state.phaseEndsAt, announcement };
    }

    // REVEAL finished
    if (state.round >= state.maxRounds) {
      return {
        state,
        finished: true,
        nextAlarmAt: null,
        rankings: buildRankings(state, players),
        announcement: '萬國旗 3 個回合已全數結束，以下為最終排名。',
      };
    }

    state.round += 1;
    state.difficulty = difficultyForRound(state.round);
    const nextFlags = selectRoundFlags(state.difficulty);
    state.subPhase = 'SHOW';
    state.showStartedAt = now;
    state.phaseEndsAt = now + SHOW_MS;
    state.shownCodes = nextFlags.shownCodes;
    state.gridCodes = nextFlags.gridCodes;
    state.answerCodes = nextFlags.answerCodes;
    state.submissions = {};
    state.roundHits = null;

    return {
      state,
      finished: false,
      nextAlarmAt: state.phaseEndsAt,
      announcement: `第 ${state.round} 回合（${difficultyLabel(state.difficulty)}）開始。請專注記憶接下來的 10 面國旗。`,
    };
  },

  projectPublic(state) {
    return {
      round: state.round,
      maxRounds: state.maxRounds,
      difficulty: state.difficulty,
      subPhase: state.subPhase,
      phaseEndsAt: state.phaseEndsAt,
      showStartedAt: state.showStartedAt,
      eachMs: state.eachMs,
      repeats: state.repeats,
      shownFlags: state.subPhase === 'SHOW' ? state.shownCodes.map(toPublicFlag) : null,
      gridFlags: state.subPhase !== 'SHOW' ? state.gridCodes.map(toPublicFlag) : null,
      answerCodes: state.subPhase === 'REVEAL' ? state.answerCodes : null,
      submittedIds: Object.keys(state.submissions),
      roundHits: state.subPhase === 'REVEAL' ? state.roundHits : null,
      scores: state.scores,
    };
  },

  projectPrivate(state, playerId) {
    const myCodes = state.submissions[playerId] ?? [];
    return {
      submitted: Boolean(state.submissions[playerId]),
      myCodes,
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
