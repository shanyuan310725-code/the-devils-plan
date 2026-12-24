import type { PlayerProfile } from '../../shared/types.ts';
import type { GameRankEntry, ServerGameCartridge } from './types.ts';

interface PriceItem {
  name: string;
  category: string;
  emoji: string;
  price: number; // NT$
  unitNote: string;
}

const TAIWAN_ITEMS: PriceItem[] = [
  { name: '台灣高鐵 台北→左營 標準車廂全票', category: '交通與規費', emoji: '🚄', price: 1490, unitNote: '單程成人官方票價' },
  { name: '中華民國晶片護照 新辦規費', category: '交通與規費', emoji: '🛂', price: 1300, unitNote: '外交部領務局 14 歲以上規費' },
  { name: 'Apple AirPods 4 主動式降噪款', category: '3C 配件', emoji: '🎧', price: 5990, unitNote: '台灣 Apple 官網定價' },
  { name: '好市多 美式大烤雞（整隻袋裝）', category: '好市多購物車', emoji: '🍗', price: 189, unitNote: '賣場熟食區經典售價' },
  { name: '鼎泰豐 原味小籠包（一籠 10 顆）', category: '餐飲美食', emoji: '🥟', price: 280, unitNote: '門市內用單點定價（不含服務費）' },
  { name: '台北 101 觀景台 國人全票', category: '景點門票', emoji: '🏙️', price: 420, unitNote: '89 樓觀景台本地成人票' },
  { name: 'IKEA RÅSKOG 三層活動推車', category: '居家佈置', emoji: '🛒', price: 799, unitNote: '台灣宜家家居標準款售價' },
  { name: 'Netflix 高級方案（4K 超高畫質）月費', category: '每月訂閱', emoji: '🎬', price: 460, unitNote: '台灣區每月扣款定價' },
  { name: 'Nintendo Switch OLED 款主機', category: '3C 電玩', emoji: '🎮', price: 10480, unitNote: '台灣公司貨官方建議售價' },
  { name: '星巴克 特大杯（Venti）那堤', category: '咖啡手搖', emoji: '☕', price: 155, unitNote: '一般門市常態定價' },
  { name: '故宮博物院 北部院區國人參觀券', category: '景點門票', emoji: '🏺', price: 150, unitNote: '本國籍成人憑證優惠票價' },
  { name: '無印良品 超音波芬香噴霧器（大）', category: '居家佈置', emoji: '🌿', price: 2590, unitNote: '台灣門市官方定價' },
];

export interface GoldenAppraiserState {
  round: number;
  maxRounds: number;
  mode: 'HIGHER_LOWER' | 'EXACT_BID';
  subPhase: 'PLAY' | 'REVEAL';
  phaseEndsAt: number;
  usedIndices: number[];
  item: PriceItem;
  decoyPrice: number;
  hlAnswers: Record<string, 'H' | 'L'>;
  bids: Record<string, number>;
  roundPoints: Record<string, number>;
  scores: Record<string, number>;
}

function pickNextItem(used: number[]): { idx: number; item: PriceItem; decoyPrice: number } {
  const avail = TAIWAN_ITEMS.map((_, i) => i).filter((i) => !used.includes(i));
  const idx = avail[Math.floor(Math.random() * avail.length)] ?? 0;
  const item = TAIWAN_ITEMS[idx];
  const dir = Math.random() < 0.5 ? 1 : -1;
  const pct = 0.18 + Math.random() * 0.14;
  const decoyPrice = Math.max(10, Math.round((item.price * (1 + dir * pct)) / 10) * 10);
  return { idx, item, decoyPrice: decoyPrice === item.price ? item.price + 30 : decoyPrice };
}

function settlePriceRound(state: GoldenAppraiserState, players: PlayerProfile[]): void {
  state.roundPoints = {};
  if (state.mode === 'HIGHER_LOWER') {
    const truth: 'H' | 'L' = state.item.price > state.decoyPrice ? 'H' : 'L';
    for (const p of players) {
      if (state.hlAnswers[p.id] === truth) {
        state.roundPoints[p.id] = 100;
        state.scores[p.id] = (state.scores[p.id] ?? 0) + 100;
      } else {
        state.roundPoints[p.id] = 0;
      }
    }
    return;
  }

  // EXACT_BID: exact = 220; closest <= price = 130; if all overbid, lowest overbid revival = 65!
  const entries = players
    .filter((p) => Number.isFinite(state.bids[p.id]))
    .map((p) => ({ id: p.id, bid: state.bids[p.id] }));

  if (entries.length === 0) return;

  const exacts = entries.filter((e) => e.bid === state.item.price);
  if (exacts.length > 0) {
    for (const e of exacts) {
      state.roundPoints[e.id] = 220;
      state.scores[e.id] = (state.scores[e.id] ?? 0) + 220;
    }
    return;
  }

  const underOrEqual = entries.filter((e) => e.bid <= state.item.price);
  if (underOrEqual.length > 0) {
    const bestBid = Math.max(...underOrEqual.map((e) => e.bid));
    for (const e of underOrEqual) {
      if (e.bid === bestBid) {
        state.roundPoints[e.id] = 130;
        state.scores[e.id] = (state.scores[e.id] ?? 0) + 130;
      }
    }
  } else {
    // Revival rule: everyone busted, closest overbid gets half points!
    const minOver = Math.min(...entries.map((e) => e.bid));
    for (const e of entries) {
      if (e.bid === minOver) {
        state.roundPoints[e.id] = 65;
        state.scores[e.id] = (state.scores[e.id] ?? 0) + 65;
      }
    }
  }
}

function buildRankings(state: GoldenAppraiserState, players: PlayerProfile[]): GameRankEntry[] {
  return [...players]
    .sort((a, b) => (state.scores[b.id] ?? 0) - (state.scores[a.id] ?? 0))
    .map((p, idx) => ({
      playerId: p.id,
      rank: idx + 1,
      rawScore: state.scores[p.id] ?? 0,
      note: `${state.scores[p.id] ?? 0} 分`,
    }));
}

export const goldenAppraiserCartridge: ServerGameCartridge<GoldenAppraiserState> = {
  id: 'golden_appraiser',

  init({ players, now }) {
    const picked = pickNextItem([]);
    const scores: Record<string, number> = {};
    for (const p of players) scores[p.id] = 0;
    const endsAt = now + 18000;
    return {
      state: {
        round: 1,
        maxRounds: 4,
        mode: 'HIGHER_LOWER',
        subPhase: 'PLAY',
        phaseEndsAt: endsAt,
        usedIndices: [picked.idx],
        item: picked.item,
        decoyPrice: picked.decoyPrice,
        hlAnswers: {},
        bids: {},
        roundPoints: {},
        scores,
      },
      finished: false,
      nextAlarmAt: endsAt,
    };
  },

  onAction(state, playerId, action, players, now) {
    if (state.subPhase !== 'PLAY') {
      return { state, finished: false, nextAlarmAt: state.phaseEndsAt };
    }
    if (state.mode === 'HIGHER_LOWER') {
      const choice = action.choice;
      if (choice !== 'H' && choice !== 'L') {
        return { state, finished: false, nextAlarmAt: state.phaseEndsAt };
      }
      state.hlAnswers[playerId] = choice;
      if (players.every((p) => Boolean(state.hlAnswers[p.id]))) {
        settlePriceRound(state, players);
        state.subPhase = 'REVEAL';
        state.phaseEndsAt = now + 5000;
      }
    } else {
      const bid = Math.round(Number(action.bid));
      if (!Number.isFinite(bid) || bid <= 0) {
        return { state, finished: false, nextAlarmAt: state.phaseEndsAt };
      }
      state.bids[playerId] = bid;
      if (players.every((p) => Number.isFinite(state.bids[p.id]))) {
        settlePriceRound(state, players);
        state.subPhase = 'REVEAL';
        state.phaseEndsAt = now + 5000;
      }
    }
    return { state, finished: false, nextAlarmAt: state.phaseEndsAt };
  },

  runBots(state, bots, allPlayers, now) {
    if (state.subPhase !== 'PLAY') {
      return { state, finished: false, nextAlarmAt: state.phaseEndsAt };
    }
    for (const bot of bots) {
      if (state.mode === 'HIGHER_LOWER' && !state.hlAnswers[bot.id]) {
        const truth: 'H' | 'L' = state.item.price > state.decoyPrice ? 'H' : 'L';
        const pick = Math.random() < 0.65 ? truth : truth === 'H' ? 'L' : 'H';
        this.onAction(state, bot.id, { choice: pick }, allPlayers, now);
      } else if (state.mode === 'EXACT_BID' && !Number.isFinite(state.bids[bot.id])) {
        const factor = 0.72 + Math.random() * 0.42;
        const bid = Math.max(10, Math.round((state.item.price * factor) / 10) * 10);
        this.onAction(state, bot.id, { bid }, allPlayers, now);
      }
    }
    return { state, finished: false, nextAlarmAt: state.phaseEndsAt };
  },

  onAlarm(state, players, now) {
    if (now < state.phaseEndsAt) {
      return { state, finished: false, nextAlarmAt: state.phaseEndsAt };
    }
    if (state.subPhase === 'PLAY') {
      settlePriceRound(state, players);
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
    const picked = pickNextItem(state.usedIndices);
    state.round = nextRound;
    state.mode = nextRound % 2 === 1 ? 'HIGHER_LOWER' : 'EXACT_BID';
    state.subPhase = 'PLAY';
    state.phaseEndsAt = now + (state.mode === 'HIGHER_LOWER' ? 18000 : 25000);
    state.usedIndices.push(picked.idx);
    state.item = picked.item;
    state.decoyPrice = picked.decoyPrice;
    state.hlAnswers = {};
    state.bids = {};
    state.roundPoints = {};
    return { state, finished: false, nextAlarmAt: state.phaseEndsAt };
  },

  projectPublic(state) {
    const submittedIds =
      state.mode === 'HIGHER_LOWER' ? Object.keys(state.hlAnswers) : Object.keys(state.bids);
    return {
      round: state.round,
      maxRounds: state.maxRounds,
      mode: state.mode,
      subPhase: state.subPhase,
      phaseEndsAt: state.phaseEndsAt,
      item: {
        name: state.item.name,
        category: state.item.category,
        emoji: state.item.emoji,
        unitNote: state.item.unitNote,
        realPrice: state.subPhase === 'REVEAL' ? state.item.price : null,
      },
      decoyPrice: state.decoyPrice,
      submittedIds,
      hlAnswers: state.subPhase === 'REVEAL' ? state.hlAnswers : null,
      bids: state.subPhase === 'REVEAL' ? state.bids : null,
      roundPoints: state.subPhase === 'REVEAL' ? state.roundPoints : null,
      scores: state.scores,
    };
  },

  projectPrivate(state, playerId) {
    return {
      myChoice: state.hlAnswers[playerId] ?? null,
      myBid: state.bids[playerId] ?? null,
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
