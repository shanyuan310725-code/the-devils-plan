import { DurableObject } from 'cloudflare:workers';
import {
  AVATAR_EMOJIS,
  DEFAULT_PLAYABLE_GAME_ID,
  dispatchGameByPlayerCount,
  getGameMeta,
  isPlayableGameId,
} from '../shared/catalog.ts';
import type {
  ActiveMatchInfo,
  ChanceFateState,
  ClientToServerMessage,
  DraftState,
  EmoteEvent,
  JudgmentEntry,
  MatchKind,
  MatchResultSummary,
  PlayableGameId,
  PlayerProfile,
  ProjectedRoomView,
  RoomPhase,
  RoomSettings,
  SecretContract,
  ServerToClientMessage,
  TeamInfo,
} from '../shared/types.ts';
import { getServerGameCartridge } from './games/index.ts';
import type { GameRankEntry } from './games/types.ts';

interface SocketMeta {
  connId: string;
  role: 'PLAYER' | 'TV' | 'SPECTATOR';
  playerId: string | null;
  spectatorName?: string | null;
}

interface PodRuntime {
  podId: string;
  label: string;
  playerIds: string[];
  state: unknown;
  finished: boolean;
  rankings: GameRankEntry[];
}

interface InternalRoomState {
  initialized: boolean;
  roomCode: string;
  createdAt: number;
  seq: number;
  phase: RoomPhase;
  day: number;
  hostId: string | null;
  settings: RoomSettings;
  players: PlayerProfile[];
  contracts: Record<string, SecretContract>;
  teams: TeamInfo[];
  draft: DraftState | null;
  timer: { startedAt: number; endsAt: number; label: string } | null;
  exilePredictions: Record<string, string>;
  activeMatch: ActiveMatchInfo | null;
  podRuntimes: PodRuntime[];
  lastMatchResult: MatchResultSummary | null;
  chanceFate: ChanceFateState | null;
  preJudgmentPieces: Record<string, number>;
  judgmentLog: JudgmentEntry[];
  finalRankings: ProjectedRoomView['finalRankings'];
  playedGamesHistory: PlayableGameId[];
  pendingMainDispatch?: ReturnType<typeof dispatchGameByPlayerCount> | null;
  recentEmotes: EmoteEvent[];
  phaseReadyIds: string[];
  paused: boolean;
  pausedAt: number | null;
  pausedByName: string | null;
  announcement: string | null;
}

/** Estimate generous duration so zh-TW TTS narration finishes cleanly with breathing room */
function computeNarrationDurationMs(text: string, minMs = 8500, maxMs = 14000): number {
  const cleanLen = text.replace(/\s+/g, '').length;
  return Math.min(maxMs, Math.max(minMs, 2600 + cleanLen * 260));
}

const TIMESTAMP_KEY_RE = /(?:EndsAt|StartedAt)$|^(?:endsAt|startedAt)$/;
const ENDS_AT_KEY_RE = /(?:EndsAt|^endsAt)$/;
const EPOCH_FLOOR_MS = 1_700_000_000_000;

/** Recursively shift all epoch timestamp fields inside a cartridge state when resuming from pause */
function shiftTimestamps(node: unknown, deltaMs: number): void {
  if (!node || typeof node !== 'object' || deltaMs === 0) return;
  if (Array.isArray(node)) {
    for (const item of node) shiftTimestamps(item, deltaMs);
    return;
  }
  const rec = node as Record<string, unknown>;
  for (const key of Object.keys(rec)) {
    const val = rec[key];
    if (typeof val === 'number' && val > EPOCH_FLOOR_MS && TIMESTAMP_KEY_RE.test(key)) {
      rec[key] = val + deltaMs;
    } else if (val && typeof val === 'object') {
      shiftTimestamps(val, deltaMs);
    }
  }
}

/** Collect all existing future *EndsAt timestamps before a cartridge step */
function collectFutureEndsAt(node: unknown, out: Set<number>): void {
  if (!node || typeof node !== 'object') return;
  if (Array.isArray(node)) {
    for (const item of node) collectFutureEndsAt(item, out);
    return;
  }
  const rec = node as Record<string, unknown>;
  for (const key of Object.keys(rec)) {
    const val = rec[key];
    if (typeof val === 'number' && val > EPOCH_FLOOR_MS && ENDS_AT_KEY_RE.test(key)) {
      out.add(val);
    } else if (val && typeof val === 'object') {
      collectFutureEndsAt(val, out);
    }
  }
}

/**
 * Scale newly-issued interactive thinking timers (>= 8s) by room.settings.timerScale
 * while preserving short 2-6s cinematic ceremonies (dice roll, reveal, draw pouch).
 */
function scaleCartridgeTransition(
  state: unknown,
  nextAlarmAt: number | null | undefined,
  now: number,
  scale: number,
  beforeSet: Set<number>
): number | null | undefined {
  if (scale === 1) return nextAlarmAt;

  const scaleNode = (node: unknown) => {
    if (!node || typeof node !== 'object') return;
    if (Array.isArray(node)) {
      for (const item of node) scaleNode(item);
      return;
    }
    const rec = node as Record<string, unknown>;
    for (const key of Object.keys(rec)) {
      const val = rec[key];
      if (
        typeof val === 'number' &&
        val > EPOCH_FLOOR_MS &&
        ENDS_AT_KEY_RE.test(key) &&
        !beforeSet.has(val)
      ) {
        const dur = val - now;
        if (dur >= 8000) {
          rec[key] = now + Math.round(dur * scale);
        }
      } else if (val && typeof val === 'object') {
        scaleNode(val);
      }
    }
  };

  scaleNode(state);

  if (typeof nextAlarmAt === 'number' && !beforeSet.has(nextAlarmAt)) {
    const dur = nextAlarmAt - now;
    if (dur >= 8000) {
      return now + Math.round(dur * scale);
    }
  }
  return nextAlarmAt;
}

const TEAM_PALETTE = [
  { name: '紅隊', color: '#ef4444' },
  { name: '橘隊', color: '#f97316' },
  { name: '黃隊', color: '#facc15' },
  { name: '綠隊', color: '#10b981' },
  { name: '天藍隊', color: '#0ea5e9' },
  { name: '藍隊', color: '#2563eb' },
  { name: '紫隊', color: '#a855f7' },
  { name: '粉紅隊', color: '#ec4899' },
];

const BOT_NAMES = [
  '河錫辰', '軌道ORBIT', '徐東珠', '郭峻彬', '李世石', '圭賢',
  '尹邵熙', '鄭賢奎', '崔賢俊', '姜智英', '7High', '張東民',
];

function createDefaultState(roomCode = ''): InternalRoomState {
  return {
    initialized: false,
    roomCode,
    createdAt: Date.now(),
    seq: 1,
    phase: 'LOBBY',
    day: 1,
    hostId: null,
    settings: {
      displayMode: 'ALL_MOBILE',
      format: 'SURVIVAL_CAMPAIGN',
      eliminationMode: 'CLASSIC',
      durationMinutes: 60,
      timerScale: 1,
      startingPieces: 2,
      rewardLabel: '最終優勝者',
      quickGameId: DEFAULT_PLAYABLE_GAME_ID,
      enableContracts: true,
      enableChanceFate: true,
      maxLockedSlots: 40,
    },
    players: [],
    contracts: {},
    teams: [],
    draft: null,
    timer: null,
    exilePredictions: {},
    activeMatch: null,
    podRuntimes: [],
    lastMatchResult: null,
    chanceFate: null,
    preJudgmentPieces: {},
    judgmentLog: [],
    finalRankings: [],
    playedGamesHistory: [],
    pendingMainDispatch: null,
    recentEmotes: [],
    phaseReadyIds: [],
    paused: false,
    pausedAt: null,
    pausedByName: null,
    announcement: null,
  };
}

export class RoomDurableObject extends DurableObject {
  private room: InternalRoomState | null = null;
  private processedReqIds: string[] = [];
  private processedReqIdSet = new Set<string>();
  private static readonly MAX_TRACKED_REQ_IDS = 128;

  private isDuplicateReq(reqId?: string): boolean {
    if (!reqId) return false;
    if (this.processedReqIdSet.has(reqId)) return true;
    this.processedReqIdSet.add(reqId);
    this.processedReqIds.push(reqId);
    if (this.processedReqIds.length > RoomDurableObject.MAX_TRACKED_REQ_IDS) {
      const oldest = this.processedReqIds.shift();
      if (oldest) this.processedReqIdSet.delete(oldest);
    }
    return false;
  }

  private getEligibleReadyIds(room: InternalRoomState): string[] {
    if (room.phase === 'MATCH_TUTORIAL' && room.activeMatch) {
      return room.activeMatch.participantIds;
    }
    if (room.phase === 'MATCH_RESULT' && room.lastMatchResult) {
      return room.lastMatchResult.rankings.map((r) => r.playerId);
    }
    return [];
  }

  private reconcilePhaseReady(room: InternalRoomState): void {
    const eligibleIds = this.getEligibleReadyIds(room);
    const humanEligible = eligibleIds.filter((id) => {
      const pl = room.players.find((p) => p.id === id);
      return Boolean(pl && !pl.isBot);
    });
    const allHumansReady =
      humanEligible.length === 0 ||
      humanEligible.every((id) => (room.phaseReadyIds ?? []).includes(id));

    if (room.phase === 'MATCH_TUTORIAL') {
      if (allHumansReady) {
        const now = Date.now();
        room.timer = {
          startedAt: now,
          endsAt: now + 3100,
          label: '全員就緒 · 即將開賽',
        };
      } else {
        room.timer = null;
      }
    } else if (room.phase === 'MATCH_RESULT') {
      if (allHumansReady) {
        this.advancePhaseOnHostOrTimeout(room, false);
      }
    }
  }

  private async loadRoom(): Promise<InternalRoomState> {
    if (this.room) return this.room;
    const saved = await this.ctx.storage.get<InternalRoomState>('room_state');
    this.room = saved ?? createDefaultState();
    this.room.phaseReadyIds ??= [];
    this.room.paused ??= false;
    this.room.pausedAt ??= null;
    this.room.pausedByName ??= null;
    return this.room;
  }

  private async saveAndBroadcast(): Promise<void> {
    if (!this.room) return;
    this.room.seq += 1;
    await this.ctx.storage.put('room_state', this.room);
    await this.scheduleNextAlarm();
    this.broadcastAll();
  }

  private async scheduleNextAlarm(): Promise<void> {
    if (!this.room) return;
    if (this.room.paused) {
      await this.ctx.storage.deleteAlarm();
      return;
    }
    const candidates: number[] = [];

    if (this.room.timer) {
      candidates.push(this.room.timer.endsAt);
    }

    // If bots are active during interactive phases, schedule quick bot reaction tick
    const hasBots = this.room.players.some((p) => p.isBot && p.zone !== 'EXILE');
    if (
      hasBots &&
      (this.room.phase === 'MATCH_PLAY' ||
        this.room.phase === 'TEAM_DRAFT' ||
        this.room.phase === 'CHANCE_FATE')
    ) {
      candidates.push(Date.now() + 1400);
    }

    if (candidates.length > 0) {
      const earliest = Math.max(Date.now() + 250, Math.min(...candidates));
      await this.ctx.storage.setAlarm(earliest);
    } else {
      await this.ctx.storage.deleteAlarm();
    }
  }

  async fetch(request: Request): Promise<Response> {
    const url = new URL(request.url);
    const room = await this.loadRoom();

    if (url.pathname === '/init' && request.method === 'POST') {
      const body = (await request.json()) as {
        roomCode: string;
        settings?: Partial<RoomSettings>;
      };
      room.initialized = true;
      room.roomCode = body.roomCode.toUpperCase();
      room.createdAt = Date.now();
      const mergedSettings: RoomSettings = {
        ...room.settings,
        ...(body.settings ?? {}),
      };
      mergedSettings.quickGameId = isPlayableGameId(mergedSettings.quickGameId)
        ? mergedSettings.quickGameId
        : DEFAULT_PLAYABLE_GAME_ID;
      room.settings = mergedSettings;
      await this.ctx.storage.put('room_state', room);
      return new Response(JSON.stringify({ ok: true, roomCode: room.roomCode }), {
        headers: { 'content-type': 'application/json' },
      });
    }

    if (url.pathname === '/info') {
      const code = (url.searchParams.get('code') ?? room.roomCode).toUpperCase();
      if (!room.initialized && room.players.length === 0) {
        return new Response(
          JSON.stringify({
            exists: false,
            roomCode: code,
          }),
          { headers: { 'content-type': 'application/json' } }
        );
      }
      return new Response(
        JSON.stringify({
          exists: true,
          roomCode: room.roomCode,
          phase: room.phase,
          playerCount: room.players.length,
          displayMode: room.settings.displayMode,
          format: room.settings.format,
        }),
        { headers: { 'content-type': 'application/json' } }
      );
    }

    // WebSocket Upgrade
    if (request.headers.get('Upgrade')?.toLowerCase() === 'websocket') {
      if (!room.initialized) {
        const match = url.pathname.match(/\/api\/room\/([A-Za-z0-9]{4})\/ws/);
        if (match) {
          room.initialized = true;
          room.roomCode = match[1].toUpperCase();
          await this.ctx.storage.put('room_state', room);
        }
      }
      const pair = new WebSocketPair();
      const [client, server] = Object.values(pair);
      const meta: SocketMeta = {
        connId: crypto.randomUUID(),
        role: 'PLAYER',
        playerId: null,
      };
      this.ctx.acceptWebSocket(server);
      server.serializeAttachment(meta);
      this.sendToSocket(server, {
        type: 'STATE_SYNC',
        state: this.projectForSocket(room, meta),
      });
      return new Response(null, { status: 101, webSocket: client });
    }

    return new Response('Not Found', { status: 404 });
  }

  async webSocketMessage(ws: WebSocket, raw: string | ArrayBuffer): Promise<void> {
    const room = await this.loadRoom();
    const text = typeof raw === 'string' ? raw : new TextDecoder().decode(raw);
    let msg: ClientToServerMessage;
    try {
      msg = JSON.parse(text) as ClientToServerMessage;
    } catch {
      return;
    }

    const meta = (ws.deserializeAttachment() as SocketMeta | null) ?? {
      connId: crypto.randomUUID(),
      role: 'PLAYER',
      playerId: null,
    };

    if (msg.type === 'PING') {
      this.sendToSocket(ws, {
        type: 'PONG',
        clientTs: msg.clientTs,
        serverTs: Date.now(),
      });
      return;
    }

    if (this.isDuplicateReq(msg.reqId)) {
      return;
    }

    if (msg.type === 'JOIN_TV') {
      meta.role = 'TV';
      meta.playerId = null;
      meta.spectatorName = null;
      ws.serializeAttachment(meta);
      this.sendToSocket(ws, {
        type: 'STATE_SYNC',
        state: this.projectForSocket(room, meta),
      });
      return;
    }

    if (msg.type === 'JOIN_SPECTATOR') {
      const cleanSpecName = (msg.name || '').trim().slice(0, 10) || '觀戰觀眾';
      meta.role = 'SPECTATOR';
      meta.playerId = null;
      meta.spectatorName = cleanSpecName;
      ws.serializeAttachment(meta);
      this.broadcastAll();
      return;
    }

    if (msg.type === 'JOIN_PLAYER') {
      const cleanName = (msg.name || '').trim().slice(0, 10) || `玩家${room.players.length + 1}`;
      const avatar = msg.avatar || AVATAR_EMOJIS[room.players.length % AVATAR_EMOJIS.length];
      let existing = msg.playerId
        ? room.players.find((p) => p.id === msg.playerId)
        : undefined;

      if (!existing && room.phase === 'LOBBY') {
        if (room.players.length >= Math.min(40, room.settings.maxLockedSlots)) {
          this.sendToSocket(ws, { type: 'ERROR', message: '房間人數已滿（上限 40 人）' });
          return;
        }
        // Deduplicate nickname
        let uniqueName = cleanName;
        let suffix = 2;
        while (room.players.some((p) => p.name === uniqueName)) {
          uniqueName = `${cleanName.slice(0, 8)}${suffix++}`;
        }
        const newId = msg.playerId || crypto.randomUUID();
        const isFirstHuman = !room.players.some((p) => !p.isBot);
        existing = {
          id: newId,
          name: uniqueName,
          avatar,
          isBot: false,
          isHost: isFirstHuman,
          connected: true,
          joinedAt: Date.now(),
          pieces: room.settings.startingPieces,
          zone: 'LIVING',
          eliminatedDay: null,
          teamId: null,
          prisonSurvivals: 0,
          mainWins: 0,
        };
        room.players.push(existing);
        if (isFirstHuman) {
          room.hostId = existing.id;
        }
      } else if (existing) {
        existing.connected = true;
        if (room.phase === 'LOBBY') {
          existing.name = cleanName;
          existing.avatar = avatar;
        }
        // Single-session standby lock on older tabs
        for (const otherWs of this.ctx.getWebSockets()) {
          if (otherWs === ws) continue;
          const otherMeta = otherWs.deserializeAttachment() as SocketMeta | null;
          if (otherMeta?.playerId === existing.id) {
            this.sendToSocket(otherWs, {
              type: 'STANDBY_LOCKED',
              reason: '你的帳號已在另一個分頁或裝置接管連線。',
            });
            otherMeta.playerId = null;
            otherWs.serializeAttachment(otherMeta);
          }
        }
      } else {
        this.sendToSocket(ws, {
          type: 'ERROR',
          message: '本場賽局已開打，可點選「以觀戰身分加入」即時觀賽並為玩家加油。',
        });
        return;
      }

      meta.role = 'PLAYER';
      meta.playerId = existing.id;
      meta.spectatorName = null;
      ws.serializeAttachment(meta);
      await this.saveAndBroadcast();
      return;
    }

    const actor = meta.playerId ? room.players.find((p) => p.id === meta.playerId) : null;
    const isHostOrTv = meta.role === 'TV' || Boolean(actor?.isHost) || meta.playerId === room.hostId;

    switch (msg.type) {
      case 'UPDATE_SETTINGS': {
        if (!isHostOrTv || room.phase !== 'LOBBY') return;
        const nextSettings: RoomSettings = {
          ...room.settings,
          ...msg.settings,
        };
        if (!isPlayableGameId(nextSettings.quickGameId)) {
          nextSettings.quickGameId = isPlayableGameId(room.settings.quickGameId)
            ? room.settings.quickGameId
            : DEFAULT_PLAYABLE_GAME_ID;
        }
        room.settings = nextSettings;
        for (const p of room.players) {
          p.pieces = room.settings.startingPieces;
        }
        await this.saveAndBroadcast();
        return;
      }

      case 'ADD_BOT': {
        if (!isHostOrTv || room.phase !== 'LOBBY') return;
        if (room.players.length >= Math.min(40, room.settings.maxLockedSlots)) return;
        const usedNames = new Set(room.players.map((p) => p.name));
        const baseName =
          BOT_NAMES.find((n) => !usedNames.has(n)) ?? `傀儡玩家${room.players.length + 1}`;
        room.players.push({
          id: `bot-${crypto.randomUUID().slice(0, 8)}`,
          name: baseName,
          avatar: AVATAR_EMOJIS[room.players.length % AVATAR_EMOJIS.length],
          isBot: true,
          isHost: false,
          connected: true,
          joinedAt: Date.now(),
          pieces: room.settings.startingPieces,
          zone: 'LIVING',
          eliminatedDay: null,
          teamId: null,
          prisonSurvivals: 0,
          mainWins: 0,
        });
        await this.saveAndBroadcast();
        return;
      }

      case 'REMOVE_PLAYER': {
        if (!isHostOrTv || room.phase !== 'LOBBY') return;
        room.players = room.players.filter((p) => p.id !== msg.targetId);
        if (room.hostId === msg.targetId) {
          const nextHuman = room.players.find((p) => !p.isBot);
          room.hostId = nextHuman?.id ?? null;
          if (nextHuman) nextHuman.isHost = true;
        }
        await this.saveAndBroadcast();
        return;
      }

      case 'START_GAME': {
        if (!isHostOrTv || room.phase !== 'LOBBY') return;
        if (room.players.length < 2) {
          this.sendToSocket(ws, {
            type: 'ERROR',
            message: '至少需要 2 名玩家才能開始遊戲。',
          });
          return;
        }
        this.startNewSession(room);
        await this.saveAndBroadcast();
        return;
      }

      case 'SIGN_CONTRACT': {
        if (room.paused || !actor || room.phase !== 'CONTRACT') return;
        if (
          msg.contract.type === 'CURSE' &&
          (!msg.contract.targetId || msg.contract.targetId === actor.id)
        ) {
          return;
        }
        room.contracts[actor.id] = msg.contract;
        const allSigned = room.players.every((p) => Boolean(room.contracts[p.id]));
        if (allSigned) {
          this.enterDayBriefing(room, 1);
        }
        await this.saveAndBroadcast();
        return;
      }

      case 'DRAFT_PICK': {
        if (room.paused || !actor || room.phase !== 'TEAM_DRAFT' || !room.draft) return;
        const currentCaptainId = room.draft.pickOrder[room.draft.currentPickIndex];
        if (actor.id !== currentCaptainId) return;
        if (!room.draft.availableIds.includes(msg.targetId)) return;
        this.applyDraftPick(room, currentCaptainId, msg.targetId);
        await this.saveAndBroadcast();
        return;
      }

      case 'EXILE_PREDICT': {
        if (!actor || actor.zone !== 'EXILE' || !room.activeMatch) return;
        if (room.activeMatch.participantIds.includes(msg.targetId)) {
          room.exilePredictions[actor.id] = msg.targetId;
          await this.saveAndBroadcast();
        }
        return;
      }

      case 'GAME_ACTION': {
        if (room.paused || !actor || room.phase !== 'MATCH_PLAY' || !room.activeMatch) return;
        const pod = room.podRuntimes.find((pr) => pr.playerIds.includes(actor.id));
        if (!pod || pod.finished) return;
        const cartridge = getServerGameCartridge(room.activeMatch.gameId);
        const podPlayers = room.players.filter((p) => pod.playerIds.includes(p.id));
        const now = Date.now();
        const scale = room.settings.timerScale ?? 1;
        const beforeSet = new Set<number>();
        if (scale !== 1) collectFutureEndsAt(pod.state, beforeSet);
        const res = cartridge.onAction(
          pod.state,
          actor.id,
          (msg.action ?? {}) as Record<string, unknown>,
          podPlayers,
          now
        );
        const scaledAlarm = scaleCartridgeTransition(res.state, res.nextAlarmAt, now, scale, beforeSet);
        pod.state = res.state;
        if (res.announcement) {
          room.announcement = res.announcement;
        }
        if (res.finished && res.rankings) {
          pod.finished = true;
          pod.rankings = res.rankings;
        }
        if (scaledAlarm && (!room.timer || scaledAlarm !== room.timer.endsAt)) {
          room.timer = {
            startedAt: now,
            endsAt: scaledAlarm,
            label: '回合作答中',
          };
        }
        this.checkAllPodsCompleted(room);
        await this.saveAndBroadcast();
        return;
      }

      case 'CHANCE_BET': {
        if (room.paused || !actor || room.phase !== 'CHANCE_FATE' || !room.chanceFate) return;
        const cf = room.chanceFate;
        const activePlayerId = cf.turnOrder[cf.currentIndex];
        if (actor.id !== activePlayerId || cf.subPhase !== 'BET') return;
        if (msg.skip || actor.pieces <= 0 || msg.betPieces <= 0) {
          cf.lastOutcome = {
            playerId: actor.id,
            betPieces: 0,
            multiplier: 1,
            pieceDelta: 0,
          };
          this.advanceChanceTurn(room);
        } else {
          const isBottomHalf = cf.currentIndex < Math.ceil(cf.turnOrder.length / 2);
          const maxBet = isBottomHalf ? actor.pieces : Math.max(1, Math.floor(actor.pieces / 2));
          cf.currentBetPieces = Math.max(1, Math.min(maxBet, Math.round(msg.betPieces)));
          cf.cards = this.shuffleMultipliers();
          cf.chosenCardIndex = null;
          cf.subPhase = 'REVEAL';
          const scale = room.settings.timerScale ?? 1;
          room.timer = {
            startedAt: Date.now(),
            endsAt: Date.now() + Math.round(12000 * scale),
            label: '抽取倍率卡',
          };
        }
        await this.saveAndBroadcast();
        return;
      }

      case 'CHANCE_PICK_CARD': {
        if (room.paused || !actor || room.phase !== 'CHANCE_FATE' || !room.chanceFate) return;
        const cf = room.chanceFate;
        const activePlayerId = cf.turnOrder[cf.currentIndex];
        if (actor.id !== activePlayerId || cf.subPhase !== 'REVEAL') return;
        if (cf.chosenCardIndex !== null) return;
        const idx = Math.max(0, Math.min(cf.cards.length - 1, msg.cardIndex));
        this.resolveChanceCard(room, actor, idx);
        await this.saveAndBroadcast();
        return;
      }

      case 'TOGGLE_PHASE_READY': {
        if (room.paused || !actor || actor.isBot) return;
        if (room.phase !== 'MATCH_TUTORIAL' && room.phase !== 'MATCH_RESULT') return;
        const eligibleIds = this.getEligibleReadyIds(room);
        if (!eligibleIds.includes(actor.id)) return;

        room.phaseReadyIds = room.phaseReadyIds ?? [];
        const alreadyReady = room.phaseReadyIds.includes(actor.id);
        const targetReady = typeof msg.ready === 'boolean' ? msg.ready : !alreadyReady;
        if (targetReady === alreadyReady) return;

        if (!targetReady) {
          room.phaseReadyIds = room.phaseReadyIds.filter((id) => id !== actor.id);
        } else {
          room.phaseReadyIds = [...room.phaseReadyIds, actor.id];
        }

        this.reconcilePhaseReady(room);
        await this.saveAndBroadcast();
        return;
      }

      case 'SEND_EMOTE': {
        const senderName =
          actor?.name ??
          (meta.role === 'SPECTATOR'
            ? `${meta.spectatorName || '觀戰觀眾'}（觀戰）`
            : '主持人');
        const senderId =
          actor?.id ?? (meta.role === 'SPECTATOR' ? `spec-${meta.connId.slice(0, 6)}` : 'tv');
        const evt: EmoteEvent = {
          id: crypto.randomUUID().slice(0, 8),
          playerId: senderId,
          playerName: senderName,
          emote: msg.emote,
          ts: Date.now(),
        };
        room.recentEmotes = [...room.recentEmotes.slice(-11), evt];
        for (const clientWs of this.ctx.getWebSockets()) {
          this.sendToSocket(clientWs, { type: 'EMOTE_BROADCAST', event: evt });
        }
        return;
      }

      case 'HOST_TOGGLE_PAUSE': {
        if (!isHostOrTv) return;
        if (room.phase === 'LOBBY' || room.phase === 'FINAL') return;
        const targetPaused = typeof msg.paused === 'boolean' ? msg.paused : !room.paused;
        if (targetPaused === Boolean(room.paused)) return;

        const now = Date.now();
        if (targetPaused) {
          room.paused = true;
          room.pausedAt = now;
          room.pausedByName = actor?.name ?? '主持人';
        } else {
          const deltaMs = room.pausedAt ? Math.max(0, now - room.pausedAt) : 0;
          if (deltaMs > 0) {
            if (room.timer) {
              room.timer = {
                ...room.timer,
                startedAt: room.timer.startedAt + deltaMs,
                endsAt: room.timer.endsAt + deltaMs,
              };
            }
            for (const pod of room.podRuntimes) {
              shiftTimestamps(pod.state, deltaMs);
            }
          }
          room.paused = false;
          room.pausedAt = null;
          room.pausedByName = null;
        }
        await this.saveAndBroadcast();
        return;
      }

      case 'HOST_TOGGLE_PLAYER_BOT': {
        if (!isHostOrTv) return;
        const target = room.players.find((p) => p.id === msg.targetId);
        if (!target || target.isHost) return;
        if (!target.isBot) {
          target.isBot = true;
          target.wasHuman = true;
          target.connected = true;
          if (room.phase === 'MATCH_TUTORIAL' || room.phase === 'MATCH_RESULT') {
            room.phaseReadyIds = room.phaseReadyIds ?? [];
            if (!room.phaseReadyIds.includes(target.id)) {
              room.phaseReadyIds = [...room.phaseReadyIds, target.id];
            }
            this.reconcilePhaseReady(room);
          }
        } else if (target.wasHuman) {
          target.isBot = false;
          target.wasHuman = false;
          const isOnline = this.ctx.getWebSockets().some((s) => {
            const m = s.deserializeAttachment() as SocketMeta | null;
            return m?.playerId === target.id;
          });
          target.connected = isOnline;
        }
        await this.saveAndBroadcast();
        return;
      }

      case 'HOST_TRANSFER': {
        if (!isHostOrTv) return;
        const target = room.players.find((p) => p.id === msg.targetId && !p.isBot);
        if (!target) return;
        for (const p of room.players) {
          p.isHost = p.id === target.id;
        }
        room.hostId = target.id;
        await this.saveAndBroadcast();
        return;
      }

      case 'HOST_NEXT_STEP': {
        if (!isHostOrTv) return;
        if (msg.expectedPhase && room.phase !== msg.expectedPhase) return;
        if (typeof msg.expectedSeq === 'number' && room.seq !== msg.expectedSeq) return;
        room.paused = false;
        room.pausedAt = null;
        room.pausedByName = null;
        this.advancePhaseOnHostOrTimeout(room, true);
        await this.saveAndBroadcast();
        return;
      }

      case 'HOST_FORCE_TIMEOUT': {
        if (!isHostOrTv) return;
        if (msg.expectedPhase && room.phase !== msg.expectedPhase) return;
        if (typeof msg.expectedSeq === 'number' && room.seq !== msg.expectedSeq) return;
        room.paused = false;
        room.pausedAt = null;
        room.pausedByName = null;
        this.forceFinishCurrentPhase(room);
        await this.saveAndBroadcast();
        return;
      }

      case 'HOST_RESET_LOBBY': {
        if (!isHostOrTv) return;
        this.resetToLobby(room);
        await this.saveAndBroadcast();
        return;
      }

      case 'HOST_REMATCH': {
        if (!isHostOrTv || room.phase !== 'FINAL') return;
        if (room.players.length < 2) return;
        this.resetToLobby(room);
        this.startNewSession(room);
        await this.saveAndBroadcast();
        return;
      }
    }
  }

  async webSocketClose(ws: WebSocket): Promise<void> {
    const room = await this.loadRoom();
    const meta = ws.deserializeAttachment() as SocketMeta | null;
    if (meta?.role === 'SPECTATOR') {
      meta.role = 'PLAYER';
      meta.spectatorName = null;
      ws.serializeAttachment(meta);
      this.broadcastAll();
      return;
    }
    if (meta?.playerId) {
      const stillConnected = this.ctx.getWebSockets().some((other) => {
        if (other === ws) return false;
        const m = other.deserializeAttachment() as SocketMeta | null;
        return m?.playerId === meta.playerId;
      });
      if (!stillConnected) {
        const p = room.players.find((pl) => pl.id === meta.playerId);
        if (p) {
          p.connected = false;
          // Auto-transfer host to next connected human if current host disconnects
          if (p.id === room.hostId) {
            const nextHost = room.players.find(
              (cand) => cand.id !== p.id && !cand.isBot && cand.connected
            );
            if (nextHost) {
              p.isHost = false;
              nextHost.isHost = true;
              room.hostId = nextHost.id;
            }
          }
          await this.saveAndBroadcast();
        }
      }
    }
  }

  async alarm(): Promise<void> {
    const room = await this.loadRoom();
    if (room.paused) return;
    const now = Date.now();
    const scale = room.settings.timerScale ?? 1;
    let mutated = false;

    // 1. Run bot decisions during active phases
    if (room.phase === 'TEAM_DRAFT' && room.draft) {
      const capId = room.draft.pickOrder[room.draft.currentPickIndex];
      const cap = room.players.find((p) => p.id === capId);
      if (cap?.isBot && room.draft.availableIds.length > 0) {
        const pick =
          room.draft.availableIds[Math.floor(Math.random() * room.draft.availableIds.length)];
        this.applyDraftPick(room, capId, pick);
        mutated = true;
      }
    } else if (room.phase === 'MATCH_PLAY' && room.activeMatch) {
      const cartridge = getServerGameCartridge(room.activeMatch.gameId);
      for (const pod of room.podRuntimes) {
        if (pod.finished) continue;
        const podPlayers = room.players.filter((p) => pod.playerIds.includes(p.id));
        const podBots = podPlayers.filter((p) => p.isBot);
        if (podBots.length > 0) {
          const beforeBot = new Set<number>();
          if (scale !== 1) collectFutureEndsAt(pod.state, beforeBot);
          const botRes = cartridge.runBots(pod.state, podBots, podPlayers, now);
          const scaledBotAlarm = scaleCartridgeTransition(
            botRes.state,
            botRes.nextAlarmAt,
            now,
            scale,
            beforeBot
          );
          pod.state = botRes.state;
          if (botRes.announcement) room.announcement = botRes.announcement;
          if (botRes.finished && botRes.rankings) {
            pod.finished = true;
            pod.rankings = botRes.rankings;
          } else if (scaledBotAlarm && (!room.timer || scaledBotAlarm !== room.timer.endsAt)) {
            room.timer = {
              startedAt: now,
              endsAt: scaledBotAlarm,
              label: '回合作答中',
            };
          }
          mutated = true;
        }
        const beforeAlarm = new Set<number>();
        if (scale !== 1) collectFutureEndsAt(pod.state, beforeAlarm);
        const alarmRes = cartridge.onAlarm(pod.state, podPlayers, now);
        const scaledAlarm = scaleCartridgeTransition(
          alarmRes.state,
          alarmRes.nextAlarmAt,
          now,
          scale,
          beforeAlarm
        );
        pod.state = alarmRes.state;
        if (alarmRes.announcement) room.announcement = alarmRes.announcement;
        if (alarmRes.finished && alarmRes.rankings) {
          pod.finished = true;
          pod.rankings = alarmRes.rankings;
          mutated = true;
        } else if (scaledAlarm && (!room.timer || scaledAlarm !== room.timer.endsAt)) {
          room.timer = {
            startedAt: now,
            endsAt: scaledAlarm,
            label: '回合作答中',
          };
          mutated = true;
        }
      }
      if (this.checkAllPodsCompleted(room)) {
        mutated = true;
      }
    } else if (room.phase === 'CHANCE_FATE' && room.chanceFate) {
      const cf = room.chanceFate;
      const activeId = cf.turnOrder[cf.currentIndex];
      const activePlayer = room.players.find((p) => p.id === activeId);
      if (activePlayer?.isBot) {
        if (cf.subPhase === 'BET') {
          if (activePlayer.pieces <= 0 || Math.random() < 0.25) {
            this.advanceChanceTurn(room);
          } else {
            cf.currentBetPieces = Math.max(1, Math.min(activePlayer.pieces, Math.ceil(activePlayer.pieces / 2)));
            cf.cards = this.shuffleMultipliers();
            cf.chosenCardIndex = null;
            cf.subPhase = 'REVEAL';
          }
          mutated = true;
        } else if (cf.subPhase === 'REVEAL' && cf.chosenCardIndex === null) {
          this.resolveChanceCard(room, activePlayer, Math.floor(Math.random() * cf.cards.length));
          mutated = true;
        }
      }
    }

    // 2. Check phase timer expiration
    if (room.timer && now >= room.timer.endsAt && room.phase !== 'MATCH_PLAY') {
      this.advancePhaseOnHostOrTimeout(room, false);
      mutated = true;
    }

    if (mutated) {
      await this.saveAndBroadcast();
    } else {
      await this.scheduleNextAlarm();
    }
  }

  // ==================== Core Devil's Plan Flow ====================

  private startNewSession(room: InternalRoomState): void {
    room.day = 1;
    room.contracts = {};
    room.teams = [];
    room.draft = null;
    room.exilePredictions = {};
    room.activeMatch = null;
    room.podRuntimes = [];
    room.lastMatchResult = null;
    room.chanceFate = null;
    room.preJudgmentPieces = {};
    room.judgmentLog = [];
    room.finalRankings = [];
    room.playedGamesHistory = [];

    for (const p of room.players) {
      p.pieces = room.settings.startingPieces;
      p.zone = 'LIVING';
      p.eliminatedDay = null;
      p.teamId = null;
      p.prisonSurvivals = 0;
      p.mainWins = 0;
    }

    if (room.settings.format === 'QUICK_PLAY') {
      const participantIds = room.players.map((p) => p.id);
      const safeQuickGameId = isPlayableGameId(room.settings.quickGameId)
        ? room.settings.quickGameId
        : DEFAULT_PLAYABLE_GAME_ID;
      room.settings.quickGameId = safeQuickGameId;
      const dispatched = dispatchGameByPlayerCount({
        playerIds: participantIds,
        matchKind: 'QUICK_MATCH',
        playedHistory: [],
        candidatePool: [safeQuickGameId],
      });
      this.setupMatch(room, 'QUICK_MATCH', dispatched);
      return;
    }

    room.phase = 'INTRO';
    room.paused = false;
    room.pausedAt = null;
    room.pausedByName = null;
    room.phaseReadyIds = [];
    room.announcement = '各位玩家，歡迎來到魔鬼的計謀。請守護手中的皮斯，在主賽與監獄賽中生存至最終決賽。';
    const introDurationMs = computeNarrationDurationMs(room.announcement, 8500, 14000);
    room.timer = {
      startedAt: Date.now(),
      endsAt: Date.now() + introDurationMs,
      label: '賽程開始',
    };
  }

  private enterContractPhase(room: InternalRoomState): void {
    if (!room.settings.enableContracts) {
      this.enterDayBriefing(room, 1);
      return;
    }
    room.phase = 'CONTRACT';
    room.phaseReadyIds = [];
    room.announcement = '請秘密選擇你的初始契約：暗影庇護，或指定一名對手簽署惡魔詛咒。';
    const scale = room.settings.timerScale ?? 1;
    room.timer = {
      startedAt: Date.now(),
      endsAt: Date.now() + Math.round(35000 * scale),
      label: '秘密契約',
    };

    // Bots immediately sign secret contracts
    for (const p of room.players) {
      if (!p.isBot) continue;
      const others = room.players.filter((o) => o.id !== p.id);
      if (Math.random() < 0.5 || others.length === 0) {
        room.contracts[p.id] = { type: 'SHELTER' };
      } else {
        const target = others[Math.floor(Math.random() * others.length)];
        room.contracts[p.id] = { type: 'CURSE', targetId: target.id };
      }
    }
  }

  private getTargetDays(durationMinutes: RoomSettings['durationMinutes']): number {
    if (durationMinutes === 30) return 3;
    if (durationMinutes === 60) return 4;
    if (durationMinutes === 90) return 5;
    return 6;
  }

  private enterDayBriefing(room: InternalRoomState, day: number): void {
    room.day = day;
    room.teams = [];
    room.phaseReadyIds = [];
    for (const p of room.players) {
      p.teamId = null;
    }

    const mode = room.settings.eliminationMode ?? 'CLASSIC';
    const targetDays = this.getTargetDays(room.settings.durationMinutes);
    const survivors = room.players.filter((p) => p.zone !== 'EXILE');
    if (survivors.length <= 2 || (mode !== 'CLASSIC' && day > targetDays)) {
      this.startEndgameSequence(room);
      return;
    }

    room.phase = 'DAY_BRIEFING';
    room.announcement =
      mode === 'NO_ELIMINATION'
        ? day >= targetDays
          ? `最終日，第 ${day} 天主賽即將開始。目前共 ${survivors.length} 名參賽者就位。`
          : `第 ${day} 天，共 ${targetDays} 天賽程，主賽即將開始。目前共 ${survivors.length} 名參賽者就位。`
        : `第 ${day} 天，主賽即將開始。目前剩餘 ${survivors.length} 名參賽者。`;
    const briefingDurationMs = computeNarrationDurationMs(room.announcement, 8500, 14000);
    room.timer = {
      startedAt: Date.now(),
      endsAt: Date.now() + briefingDurationMs,
      label: `第 ${day} 天主賽`,
    };
  }

  private dispatchMainMatch(room: InternalRoomState): void {
    const survivors = room.players
      .filter((p) => p.zone !== 'EXILE')
      .sort((a, b) => b.pieces - a.pieces || b.mainWins - a.mainWins);
    const survivorIds = survivors.map((p) => p.id);

    const dispatched = dispatchGameByPlayerCount({
      playerIds: survivorIds,
      matchKind: 'MAIN_MATCH',
      playedHistory: room.playedGamesHistory,
    });

    const gameMeta = getGameMeta(dispatched.gameId);

    // Trigger Low-Piece Captain S-Curve Snake Draft when >= 6 survivors and team-capable Main Match
    if (survivors.length >= 6 && gameMeta.supportsTeam && !dispatched.isParallelPods) {
      this.startTeamDraft(room, survivors, dispatched);
      return;
    }

    this.setupMatch(room, 'MAIN_MATCH', dispatched);
  }

  private startTeamDraft(
    room: InternalRoomState,
    survivorsDesc: PlayerProfile[],
    dispatched: ReturnType<typeof dispatchGameByPlayerCount>
  ): void {
    room.pendingMainDispatch = dispatched;
    const n = survivorsDesc.length;
    const teamCount = n < 8 ? 2 : Math.min(8, Math.max(2, Math.floor(n / 4)));
    const ascByPieces = [...survivorsDesc].reverse(); // Lowest Pieces first
    const captains = ascByPieces.slice(0, teamCount);
    const available = ascByPieces.slice(teamCount).map((p) => p.id);

    room.teams = captains.map((cap, idx) => {
      const palette = TEAM_PALETTE[idx % TEAM_PALETTE.length];
      const teamId = `team-${idx + 1}`;
      cap.teamId = teamId;
      return {
        id: teamId,
        name: palette.name,
        color: palette.color,
        captainId: cap.id,
        memberIds: [cap.id],
      };
    });

    // Build S-curve snake pick order
    const pickOrder: string[] = [];
    let round = 0;
    while (pickOrder.length < available.length) {
      const order =
        round % 2 === 0
          ? captains.map((c) => c.id)
          : [...captains].reverse().map((c) => c.id);
      for (const cid of order) {
        if (pickOrder.length < available.length) {
          pickOrder.push(cid);
        }
      }
      round++;
    }

    room.draft = {
      captains: captains.map((c) => c.id),
      pickOrder,
      currentPickIndex: 0,
      availableIds: available,
    };
    room.phase = 'TEAM_DRAFT';
    room.announcement = `現在進行分隊選秀。由目前皮斯最少的 ${teamCount} 名玩家擔任隊長，依序進行 S 型選秀。`;
    const draftScale = room.settings.timerScale ?? 1;
    room.timer = {
      startedAt: Date.now(),
      endsAt: Date.now() + Math.round(15000 * draftScale),
      label: '分隊選秀',
    };
  }

  private applyDraftPick(room: InternalRoomState, captainId: string, targetId: string): void {
    if (!room.draft) return;
    const team = room.teams.find((t) => t.captainId === captainId);
    const pickedPlayer = room.players.find((p) => p.id === targetId);
    if (team && pickedPlayer) {
      team.memberIds.push(targetId);
      pickedPlayer.teamId = team.id;
    }
    room.draft.availableIds = room.draft.availableIds.filter((id) => id !== targetId);
    room.draft.currentPickIndex += 1;

    if (
      room.draft.currentPickIndex >= room.draft.pickOrder.length ||
      room.draft.availableIds.length === 0
    ) {
      room.draft = null;
      const dispatched =
        room.pendingMainDispatch ??
        dispatchGameByPlayerCount({
          playerIds: room.players.filter((p) => p.zone !== 'EXILE').map((p) => p.id),
          matchKind: 'MAIN_MATCH',
          playedHistory: room.playedGamesHistory,
        });
      room.pendingMainDispatch = null;
      this.setupMatch(room, 'MAIN_MATCH', dispatched);
    } else {
      const draftScale = room.settings.timerScale ?? 1;
      room.timer = {
        startedAt: Date.now(),
        endsAt: Date.now() + Math.round(15000 * draftScale),
        label: '分隊選秀',
      };
    }
  }

  private setupMatch(
    room: InternalRoomState,
    kind: MatchKind,
    dispatched: ReturnType<typeof dispatchGameByPlayerCount>
  ): void {
    room.exilePredictions = {};
    if (!room.playedGamesHistory.includes(dispatched.gameId)) {
      room.playedGamesHistory.push(dispatched.gameId);
    }
    const meta = getGameMeta(dispatched.gameId);
    const kindTitle =
      kind === 'MAIN_MATCH'
        ? `第 ${room.day} 天主賽`
        : kind === 'PRISON_MATCH'
        ? `第 ${room.day} 天監獄賽`
        : kind === 'FINAL_MATCH'
        ? '最終決賽'
        : '單局對戰';

    room.activeMatch = {
      day: room.day,
      kind,
      gameId: dispatched.gameId,
      participantIds: dispatched.pods.flatMap((p) => p.playerIds),
      isParallelPods: dispatched.isParallelPods,
      pods: dispatched.pods,
      dispatchReason: dispatched.dispatchReason,
    };
    room.podRuntimes = [];
    room.phase = 'MATCH_TUTORIAL';
    room.announcement = dispatched.isParallelPods
      ? `${kindTitle}的遊戲為「${meta.titleZh}」，將分為 ${dispatched.pods.length} 桌同步進行。請確認規則後按下準備完成。`
      : `${kindTitle}的遊戲為「${meta.titleZh}」。請確認規則後按下準備完成。`;
    const eligibleIds = this.getEligibleReadyIds(room);
    room.phaseReadyIds = eligibleIds.filter((id) =>
      Boolean(room.players.find((p) => p.id === id)?.isBot)
    );
    const hasHumanParticipants = eligibleIds.some((id) => {
      const pl = room.players.find((p) => p.id === id);
      return Boolean(pl && !pl.isBot);
    });
    room.timer = hasHumanParticipants
      ? null
      : {
          startedAt: Date.now(),
          endsAt: Date.now() + 5000,
          label: `即將開賽：${meta.titleZh}`,
        };
  }

  private beginMatchPlay(room: InternalRoomState): void {
    if (!room.activeMatch) return;
    room.phaseReadyIds = [];
    const cartridge = getServerGameCartridge(room.activeMatch.gameId);
    const now = Date.now();
    const scale = room.settings.timerScale ?? 1;
    let earliestAlarm: number | null = null;
    let firstAnnouncement: string | null = null;

    room.podRuntimes = room.activeMatch.pods.map((pod) => {
      const podPlayers = room.players.filter((p) => pod.playerIds.includes(p.id));
      const initRes = cartridge.init({
        players: podPlayers,
        day: room.day,
        now,
      });
      if (!firstAnnouncement && initRes.announcement) {
        firstAnnouncement = initRes.announcement;
      }
      const scaledAlarm = scaleCartridgeTransition(
        initRes.state,
        initRes.nextAlarmAt,
        now,
        scale,
        new Set<number>()
      );
      if (scaledAlarm && (!earliestAlarm || scaledAlarm < earliestAlarm)) {
        earliestAlarm = scaledAlarm;
      }
      return {
        podId: pod.podId,
        label: pod.label,
        playerIds: pod.playerIds,
        state: initRes.state,
        finished: initRes.finished,
        rankings: initRes.rankings ?? [],
      };
    });

    room.phase = 'MATCH_PLAY';
    if (firstAnnouncement) {
      room.announcement = firstAnnouncement;
    }
    room.timer = earliestAlarm
      ? {
          startedAt: now,
          endsAt: earliestAlarm,
          label: getGameMeta(room.activeMatch.gameId).titleZh,
        }
      : null;
  }

  private checkAllPodsCompleted(room: InternalRoomState): boolean {
    if (room.phase !== 'MATCH_PLAY' || !room.activeMatch || room.podRuntimes.length === 0) {
      return false;
    }
    if (!room.podRuntimes.every((p) => p.finished)) {
      return false;
    }
    this.settleMatchResults(room);
    return true;
  }

  private settleMatchResults(room: InternalRoomState): void {
    if (!room.activeMatch) return;
    const match = room.activeMatch;

    // Merge rankings across 1 or more parallel pods normalized by percentile rank + rawScore
    const combined: Array<{
      playerId: string;
      podRank: number;
      podSize: number;
      rawScore: number;
      note?: string;
    }> = [];

    for (const pod of room.podRuntimes) {
      const size = Math.max(1, pod.playerIds.length);
      for (const r of pod.rankings) {
        combined.push({
          playerId: r.playerId,
          podRank: r.rank,
          podSize: size,
          rawScore: r.rawScore,
          note: pod.playerIds.length < match.participantIds.length ? `${pod.label} #${r.rank}${r.note ? ` · ${r.note}` : ''}` : r.note,
        });
      }
    }

    // If team mode was active during MAIN_MATCH, add small team average synergy
    if (match.kind === 'MAIN_MATCH' && room.teams.length >= 2) {
      const teamTotals = new Map<string, number>();
      for (const t of room.teams) {
        const members = combined.filter((c) => {
          const pl = room.players.find((p) => p.id === c.playerId);
          return pl?.teamId === t.id;
        });
        const avg =
          members.reduce((acc, m) => acc + m.rawScore, 0) / Math.max(1, members.length);
        teamTotals.set(t.id, avg);
      }
      for (const c of combined) {
        const pl = room.players.find((p) => p.id === c.playerId);
        if (pl?.teamId) {
          c.rawScore += Math.round((teamTotals.get(pl.teamId) ?? 0) * 0.25);
        }
      }
    }

    combined.sort(
      (a, b) =>
        a.podRank / a.podSize - b.podRank / b.podSize ||
        b.rawScore - a.rawScore
    );

    const total = combined.length;
    const resultRows: MatchResultSummary['rankings'] = [];

    if (match.kind === 'MAIN_MATCH') {
      // Top half goes to LIVING QUARTERS (+Pieces); bottom half goes to PRISON BLOCK (2..8 prisoners)
      const desiredPrisoners =
        total === 3 ? 2 : Math.min(8, Math.max(2, Math.floor(total / 2)));
      const livingCutoff = total - desiredPrisoners;

      combined.forEach((entry, idx) => {
        const rank = idx + 1;
        const p = room.players.find((pl) => pl.id === entry.playerId);
        if (!p) return;
        const isLiving = idx < livingCutoff;
        let pieceDelta = 0;
        if (isLiving) {
          if (rank === 1) {
            pieceDelta = 3;
            p.mainWins += 1;
          } else if (rank === 2 && livingCutoff >= 2) {
            pieceDelta = 2;
          } else {
            pieceDelta = 1;
          }
        }

        p.pieces += pieceDelta;
        p.zone = isLiving ? 'LIVING' : 'PRISON';

        resultRows.push({
          playerId: p.id,
          rank,
          rawScore: entry.rawScore,
          pieceDelta,
          outcome: isLiving ? 'LIVING_PROMOTED' : 'SENT_TO_PRISON',
          note: entry.note,
        });
      });

      room.announcement = `主賽結束。前 ${livingCutoff} 名返回生活棟並獲得皮斯；後 ${desiredPrisoners} 名將前往監獄棟。`;
    } else if (match.kind === 'PRISON_MATCH') {
      const mode = room.settings.eliminationMode ?? 'CLASSIC';
      const currentSurvivors = room.players.filter((p) => p.zone !== 'EXILE').length;
      const targetDays = this.getTargetDays(room.settings.durationMinutes);
      const remainingDays = Math.max(1, targetDays - room.day + 1);
      const elimCount =
        currentSurvivors <= 6
          ? 1
          : Math.max(
              1,
              Math.min(
                total - 1,
                Math.ceil((currentSurvivors - 2) / (remainingDays + 0.5))
              )
            );
      const reviveCutoff = total - elimCount;

      if (mode === 'NO_ELIMINATION') {
        const winCutoff = Math.max(1, Math.ceil(total / 2));
        combined.forEach((entry, idx) => {
          const rank = idx + 1;
          const p = room.players.find((pl) => pl.id === entry.playerId);
          if (!p) return;
          const isWinnerHalf = idx < winCutoff;
          const pieceDelta = rank === 1 ? 1 : 0;
          p.pieces += pieceDelta;
          p.zone = 'LIVING';
          if (isWinnerHalf) {
            p.prisonSurvivals += 1;
          }
          resultRows.push({
            playerId: p.id,
            rank,
            rawScore: entry.rawScore,
            pieceDelta,
            outcome: isWinnerHalf ? 'PRISON_REVIVED' : 'PRISON_ZERO',
            note:
              rank === 1
                ? '監獄賽第 1 名，獲得 1 個皮斯'
                : isWinnerHalf
                ? '返回生活棟（+0 皮斯）'
                : '本場 +0 皮斯（不淘汰）',
          });
        });

        room.announcement = '監獄賽結果發表。第 1 名獲得 1 個皮斯，落敗者本場 +0 皮斯，全員繼續下一天賽程。';
      } else if (mode === 'ZERO_PIECE_ELIM') {
        let zeroElimCount = 0;
        let deductCount = 0;
        combined.forEach((entry, idx) => {
          const rank = idx + 1;
          const p = room.players.find((pl) => pl.id === entry.playerId);
          if (!p) return;
          const survivedWithoutLoss = idx < reviveCutoff;
          if (survivedWithoutLoss) {
            const pieceDelta = rank === 1 ? 1 : 0;
            p.pieces += pieceDelta;
            p.zone = 'LIVING';
            p.prisonSurvivals += 1;
            resultRows.push({
              playerId: p.id,
              rank,
              rawScore: entry.rawScore,
              pieceDelta,
              outcome: 'PRISON_REVIVED',
              note: rank === 1 ? '監獄賽第 1 名，返回生活棟（+1 皮斯）' : '安全返回生活棟',
            });
          } else {
            const prev = p.pieces;
            p.pieces = Math.max(0, p.pieces - 1);
            const pieceDelta = p.pieces - prev;
            if (p.pieces <= 0) {
              p.zone = 'EXILE';
              p.eliminatedDay = room.day;
              zeroElimCount += 1;
              resultRows.push({
                playerId: p.id,
                rank,
                rawScore: entry.rawScore,
                pieceDelta,
                outcome: 'ELIMINATED',
                note: `皮斯歸零，第 ${room.day} 天淘汰`,
              });
            } else {
              p.zone = 'LIVING';
              p.prisonSurvivals += 1;
              deductCount += 1;
              resultRows.push({
                playerId: p.id,
                rank,
                rawScore: entry.rawScore,
                pieceDelta,
                outcome: 'PRISON_DEDUCT',
                note: `扣除 1 個皮斯，剩餘 ${p.pieces} 個皮斯繼續參賽`,
              });
            }
          }
        });

        room.announcement =
          zeroElimCount > 0
            ? `監獄賽結果發表。${deductCount} 名玩家扣除 1 個皮斯，${zeroElimCount} 名玩家因皮斯歸零遭到淘汰。`
            : `監獄賽結果發表。${deductCount} 名玩家扣除 1 個皮斯，無人皮斯歸零，全員繼續參賽。`;
      } else {
        combined.forEach((entry, idx) => {
          const rank = idx + 1;
          const p = room.players.find((pl) => pl.id === entry.playerId);
          if (!p) return;
          const survived = idx < reviveCutoff;
          if (survived) {
            const pieceDelta = rank === 1 ? 1 : 0;
            p.pieces += pieceDelta;
            p.zone = 'LIVING';
            p.prisonSurvivals += 1;
            resultRows.push({
              playerId: p.id,
              rank,
              rawScore: entry.rawScore,
              pieceDelta,
              outcome: 'PRISON_REVIVED',
              note: rank === 1 ? '監獄賽第 1 名，返回生活棟（+1 皮斯）' : '存活，返回生活棟',
            });
          } else {
            const prev = p.pieces;
            p.pieces = 0;
            p.zone = 'EXILE';
            p.eliminatedDay = room.day;
            resultRows.push({
              playerId: p.id,
              rank,
              rawScore: entry.rawScore,
              pieceDelta: -prev,
              outcome: 'ELIMINATED',
              note: `第 ${room.day} 天淘汰`,
            });
          }
        });

        room.announcement = `監獄賽結果發表。${reviveCutoff} 名玩家存活返回生活棟，${elimCount} 名玩家遭到淘汰。`;
      }
    } else if (match.kind === 'FINAL_MATCH') {
      combined.forEach((entry, idx) => {
        const rank = idx + 1;
        const p = room.players.find((pl) => pl.id === entry.playerId);
        if (!p) return;
        const isChamp = rank === 1;
        const pieceDelta = isChamp ? 3 : 0;
        p.pieces += pieceDelta;
        resultRows.push({
          playerId: p.id,
          rank,
          rawScore: entry.rawScore,
          pieceDelta,
          outcome: isChamp ? 'CHAMPION' : 'RUNNER_UP',
          note: isChamp ? '最終優勝' : '亞軍',
        });
      });
      room.announcement = '最終決賽結束，最終優勝者已經產生。';
    } else {
      // QUICK_MATCH
      combined.forEach((entry, idx) => {
        const rank = idx + 1;
        const p = room.players.find((pl) => pl.id === entry.playerId);
        if (!p) return;
        const pieceDelta = rank === 1 ? 3 : rank === 2 ? 2 : rank === 3 && total >= 4 ? 1 : 0;
        p.pieces += pieceDelta;
        resultRows.push({
          playerId: p.id,
          rank,
          rawScore: entry.rawScore,
          pieceDelta,
          outcome: rank === 1 ? 'CHAMPION' : 'PLAYED',
          note: entry.note,
        });
      });
      room.announcement = '本局對戰結束，已公布名次與皮斯獎勵。';
    }

    // Check Exile Spectator Predictions (recorded without extra score currency)
    const topWinnerId = resultRows[0]?.playerId;
    const hits: string[] = [];
    if (topWinnerId) {
      for (const [exileId, predictedId] of Object.entries(room.exilePredictions)) {
        if (predictedId === topWinnerId) {
          const spectator = room.players.find((p) => p.id === exileId);
          if (spectator) {
            hits.push(spectator.name);
          }
        }
      }
    }

    room.lastMatchResult = {
      day: room.day,
      kind: match.kind,
      gameId: match.gameId,
      rankings: resultRows,
      exilePredictionsHit: hits,
    };
    room.phase = 'MATCH_RESULT';
    const resultEligibleIds = this.getEligibleReadyIds(room);
    room.phaseReadyIds = resultEligibleIds.filter((id) =>
      Boolean(room.players.find((p) => p.id === id)?.isBot)
    );
    const resultDurationMs = computeNarrationDurationMs(room.announcement ?? '', 18000, 22000);
    room.timer = {
      startedAt: Date.now(),
      endsAt: Date.now() + resultDurationMs,
      label: '賽果發表',
    };
  }

  private enterPrisonIntro(room: InternalRoomState): void {
    const prisoners = room.players.filter((p) => p.zone === 'PRISON');
    if (prisoners.length < 2) {
      this.enterDayBriefing(room, room.day + 1);
      return;
    }
    const mode = room.settings.eliminationMode ?? 'CLASSIC';
    room.phase = 'PRISON_INTRO';
    room.phaseReadyIds = [];
    const penaltyDesc =
      mode === 'NO_ELIMINATION'
        ? '第 1 名獲得 1 個皮斯，落敗者本場 +0 皮斯且不淘汰。'
        : mode === 'ZERO_PIECE_ELIM'
        ? '落敗者將扣除 1 個皮斯，皮斯歸零者將遭到淘汰。'
        : '敗者將遭到淘汰。';
    room.announcement = `監獄賽即將開始。${prisoners.map((p) => p.name).join('、')} 請準備入座，${penaltyDesc}`;
    const prisonDurationMs = computeNarrationDurationMs(room.announcement, 8500, 14000);
    room.timer = {
      startedAt: Date.now(),
      endsAt: Date.now() + prisonDurationMs,
      label: '監獄賽準備',
    };
  }

  private dispatchPrisonMatch(room: InternalRoomState): void {
    const prisoners = room.players.filter((p) => p.zone === 'PRISON');
    if (prisoners.length < 2) {
      this.enterDayBriefing(room, room.day + 1);
      return;
    }
    const dispatched = dispatchGameByPlayerCount({
      playerIds: prisoners.map((p) => p.id),
      matchKind: 'PRISON_MATCH',
      playedHistory: room.playedGamesHistory,
    });
    this.setupMatch(room, 'PRISON_MATCH', dispatched);
  }

  private startEndgameSequence(room: InternalRoomState): void {
    if (room.settings.enableChanceFate && !room.chanceFate) {
      const turnOrder = [...room.players]
        .filter((p) => p.zone !== 'EXILE' && p.pieces > 0)
        .sort((a, b) => a.pieces - b.pieces)
        .map((p) => p.id);

      if (turnOrder.length > 0) {
        room.chanceFate = {
          turnOrder,
          currentIndex: 0,
          subPhase: 'BET',
          currentBetPieces: 1,
          cards: this.shuffleMultipliers(),
          chosenCardIndex: null,
        };
        room.phase = 'CHANCE_FATE';
        room.announcement = '進入決賽前，進行機會與命運回合。由皮斯最少的玩家起依序決定押注皮斯數並抽取倍率卡。';
        room.timer = {
          startedAt: Date.now(),
          endsAt: Date.now() + 14000,
          label: '機會與命運',
        };
        return;
      }
    }

    this.enterJudgmentOrFinalMatch(room);
  }

  private shuffleMultipliers(): number[] {
    const arr = [2, 2, 1.5, 1, 0.5, 0];
    for (let i = arr.length - 1; i > 0; i--) {
      const j = Math.floor(Math.random() * (i + 1));
      [arr[i], arr[j]] = [arr[j], arr[i]];
    }
    return arr;
  }

  private resolveChanceCard(
    room: InternalRoomState,
    actor: PlayerProfile,
    cardIdx: number
  ): void {
    if (!room.chanceFate) return;
    const cf = room.chanceFate;
    cf.chosenCardIndex = cardIdx;
    const mult = cf.cards[cardIdx] ?? 1;
    const betPieces = Math.min(actor.pieces, Math.max(0, cf.currentBetPieces));
    const won = Math.round(betPieces * mult);
    const pieceDelta = won - betPieces;
    actor.pieces = Math.max(0, actor.pieces + pieceDelta);
    cf.lastOutcome = {
      playerId: actor.id,
      betPieces,
      multiplier: mult,
      pieceDelta,
    };
    this.advanceChanceTurn(room);
  }

  private advanceChanceTurn(room: InternalRoomState): void {
    if (!room.chanceFate) return;
    room.chanceFate.currentIndex += 1;
    if (room.chanceFate.currentIndex >= room.chanceFate.turnOrder.length) {
      this.enterJudgmentOrFinalMatch(room);
      return;
    }
    room.chanceFate.subPhase = 'BET';
    room.chanceFate.currentBetPieces = 1;
    room.chanceFate.chosenCardIndex = null;
    room.timer = {
      startedAt: Date.now(),
      endsAt: Date.now() + 14000,
      label: '機會與命運',
    };
  }

  private enterJudgmentOrFinalMatch(room: InternalRoomState): void {
    if (room.settings.enableContracts && room.judgmentLog.length === 0) {
      this.resolveSecretContracts(room);
      room.phase = 'JUDGMENT';
      room.announcement = '現在公開開局簽署的秘密契約，並以皮斯進行結算。';
      room.timer = {
        startedAt: Date.now(),
        endsAt: Date.now() + 8500,
        label: '秘密契約結算',
      };
      return;
    }
    this.dispatchFinalMatch(room);
  }

  private resolveSecretContracts(room: InternalRoomState): void {
    const activePlayers = room.players.filter((p) => p.zone !== 'EXILE');
    const evalPool = activePlayers.length > 0 ? activePlayers : room.players;
    const n = evalPool.length;
    const sortedDesc = [...evalPool].sort((a, b) => b.pieces - a.pieces);
    for (const p of room.players) {
      room.preJudgmentPieces[p.id] = p.pieces;
    }
    const k = Math.max(1, Math.round(n * 0.25));
    const topThreshold = sortedDesc[Math.min(n - 1, k - 1)]?.pieces ?? 0;
    const bottomThreshold = sortedDesc[Math.max(0, n - k)]?.pieces ?? 0;

    const deltas: Record<string, number> = {};
    const log: JudgmentEntry[] = [];

    for (const p of room.players) {
      const contract = room.contracts[p.id] ?? { type: 'SHELTER' };
      const pre = room.preJudgmentPieces[p.id];
      if (p.zone === 'EXILE') {
        log.push({
          playerId: p.id,
          contract,
          triggered: false,
          pieceDelta: 0,
          reason: '已於先前賽程淘汰，契約失效。',
        });
        continue;
      }
      if (contract.type === 'SHELTER') {
        if (pre <= bottomThreshold) {
          const gain = 2;
          deltas[p.id] = (deltas[p.id] ?? 0) + gain;
          log.push({
            playerId: p.id,
            contract,
            triggered: true,
            pieceDelta: gain,
            reason: `落於皮斯後段門檻，觸發暗影庇護，獲得 ${gain} 個皮斯。`,
          });
        } else {
          log.push({
            playerId: p.id,
            contract,
            triggered: false,
            pieceDelta: 0,
            reason: '持有皮斯高於庇護門檻，未觸發。',
          });
        }
      } else if (contract.type === 'CURSE' && contract.targetId) {
        const target = room.players.find((t) => t.id === contract.targetId);
        const targetPre = target ? room.preJudgmentPieces[target.id] : 0;
        if (target && target.zone !== 'EXILE' && targetPre >= topThreshold && targetPre > 0) {
          const maxLoss = Math.max(1, Math.floor(targetPre / 2));
          const currentLoss = Math.abs(Math.min(0, deltas[target.id] ?? 0));
          const actualHit = Math.max(0, Math.min(2, maxLoss - currentLoss));
          deltas[target.id] = (deltas[target.id] ?? 0) - actualHit;
          log.push({
            playerId: p.id,
            contract,
            triggered: actualHit > 0,
            targetId: target.id,
            pieceDelta: -actualHit,
            reason:
              actualHit > 0
                ? `目標 ${target.name} 位居皮斯前段，扣除 ${actualHit} 個皮斯。`
                : `${target.name} 已達扣除上限。`,
          });
        } else {
          log.push({
            playerId: p.id,
            contract,
            triggered: false,
            targetId: contract.targetId,
            pieceDelta: 0,
            reason: `目標 ${target?.name ?? ''} 未進入前段門檻或已淘汰，未觸發。`,
          });
        }
      }
    }

    for (const p of room.players) {
      if (p.zone === 'EXILE') continue;
      p.pieces = Math.max(0, p.pieces + (deltas[p.id] ?? 0));
    }
    room.judgmentLog = log;
  }

  private dispatchFinalMatch(room: InternalRoomState): void {
    const survivors = room.players
      .filter((p) => p.zone !== 'EXILE')
      .sort((a, b) => b.pieces - a.pieces || b.mainWins - a.mainWins);
    const finalists =
      survivors.length >= 2
        ? survivors.slice(0, 2)
        : [...room.players].sort((a, b) => b.pieces - a.pieces || b.mainWins - a.mainWins).slice(0, 2);

    const dispatched = dispatchGameByPlayerCount({
      playerIds: finalists.map((p) => p.id),
      matchKind: 'FINAL_MATCH',
      playedHistory: room.playedGamesHistory,
    });
    this.setupMatch(room, 'FINAL_MATCH', dispatched);
  }

  private buildFinalRankings(room: InternalRoomState): void {
    const champRow = room.lastMatchResult?.rankings.find((r) => r.outcome === 'CHAMPION');
    const runnerRow = room.lastMatchResult?.rankings.find((r) => r.outcome === 'RUNNER_UP');

    const sorted = [...room.players].sort((a, b) => {
      if (champRow?.playerId === a.id) return -1;
      if (champRow?.playerId === b.id) return 1;
      if (runnerRow?.playerId === a.id) return -1;
      if (runnerRow?.playerId === b.id) return 1;
      const aAlive = a.zone !== 'EXILE' ? 1 : 0;
      const bAlive = b.zone !== 'EXILE' ? 1 : 0;
      if (aAlive !== bAlive) return bAlive - aAlive;
      if ((a.eliminatedDay ?? 99) !== (b.eliminatedDay ?? 99)) {
        return (b.eliminatedDay ?? 99) - (a.eliminatedDay ?? 99);
      }
      return b.pieces - a.pieces || b.mainWins - a.mainWins || b.prisonSurvivals - a.prisonSurvivals;
    });

    room.finalRankings = sorted.map((p, idx) => {
      const rank = idx + 1;
      const pre = room.preJudgmentPieces[p.id] ?? p.pieces;
      const contractPieceDelta = room.judgmentLog
        .filter((j) => (j.contract.type === 'SHELTER' && j.playerId === p.id) || j.targetId === p.id)
        .reduce((acc, j) => acc + j.pieceDelta, 0);

      let titleBadge: ProjectedRoomView['finalRankings'][number]['titleBadge'] = 'STRATEGIST';
      let titleLabel = '參賽者';
      if (rank === 1) {
        titleBadge = 'CHAMPION';
        titleLabel = '最終優勝';
      } else if (p.prisonSurvivals >= 2) {
        titleBadge = 'PRISON_KING';
        titleLabel = '監獄存活者';
      } else if (contractPieceDelta <= -2) {
        titleBadge = 'CURSED';
        titleLabel = '契約受罰者';
      } else if (contractPieceDelta >= 2) {
        titleBadge = 'SHELTER';
        titleLabel = '暗影庇護';
      } else if (p.mainWins >= 1 || p.pieces >= 4) {
        titleBadge = 'GAMBLER';
        titleLabel = '主賽優勝者';
      }

      return {
        rank,
        playerId: p.id,
        pieces: p.pieces,
        preJudgmentPieces: pre,
        contractPieceDelta,
        titleBadge,
        titleLabel,
      };
    });

    room.phase = 'FINAL';
    room.timer = null;
  }

  private advancePhaseOnHostOrTimeout(room: InternalRoomState, manualSkip: boolean): void {
    switch (room.phase) {
      case 'INTRO':
        this.enterContractPhase(room);
        break;
      case 'CONTRACT':
        for (const p of room.players) {
          if (!room.contracts[p.id]) {
            room.contracts[p.id] = { type: 'SHELTER' };
          }
        }
        this.enterDayBriefing(room, 1);
        break;
      case 'DAY_BRIEFING':
        this.dispatchMainMatch(room);
        break;
      case 'TEAM_DRAFT':
        if (room.draft && room.draft.availableIds.length > 0) {
          const capId = room.draft.pickOrder[room.draft.currentPickIndex];
          const pick = room.draft.availableIds[0];
          this.applyDraftPick(room, capId, pick);
        }
        break;
      case 'MATCH_TUTORIAL':
        this.beginMatchPlay(room);
        break;
      case 'MATCH_PLAY':
        if (manualSkip) {
          this.forceFinishCurrentPhase(room);
        }
        break;
      case 'MATCH_RESULT': {
        const finishedKind = room.lastMatchResult?.kind;
        if (finishedKind === 'QUICK_MATCH' || finishedKind === 'FINAL_MATCH') {
          this.buildFinalRankings(room);
        } else if (finishedKind === 'MAIN_MATCH') {
          this.enterPrisonIntro(room);
        } else if (finishedKind === 'PRISON_MATCH') {
          this.enterDayBriefing(room, room.day + 1);
        }
        break;
      }
      case 'PRISON_INTRO':
        this.dispatchPrisonMatch(room);
        break;
      case 'CHANCE_FATE':
        if (room.chanceFate) {
          const activeId = room.chanceFate.turnOrder[room.chanceFate.currentIndex];
          const actor = room.players.find((p) => p.id === activeId);
          if (room.chanceFate.subPhase === 'REVEAL' && actor && room.chanceFate.chosenCardIndex === null) {
            this.resolveChanceCard(room, actor, 0);
          } else {
            this.advanceChanceTurn(room);
          }
        }
        break;
      case 'JUDGMENT':
        this.dispatchFinalMatch(room);
        break;
    }
  }

  private forceFinishCurrentPhase(room: InternalRoomState): void {
    if (room.phase === 'MATCH_PLAY' && room.activeMatch) {
      const cartridge = getServerGameCartridge(room.activeMatch.gameId);
      const now = Date.now();
      for (const pod of room.podRuntimes) {
        if (pod.finished) continue;
        const podPlayers = room.players.filter((p) => pod.playerIds.includes(p.id));
        const res = cartridge.forceFinish(pod.state, podPlayers, now);
        pod.state = res.state;
        pod.finished = true;
        pod.rankings =
          res.rankings ??
          podPlayers.map((p, idx) => ({ playerId: p.id, rank: idx + 1, rawScore: 0 }));
      }
      this.settleMatchResults(room);
      return;
    }
    this.advancePhaseOnHostOrTimeout(room, true);
  }

  private resetToLobby(room: InternalRoomState): void {
    room.phase = 'LOBBY';
    room.day = 1;
    room.timer = null;
    room.paused = false;
    room.pausedAt = null;
    room.pausedByName = null;
    room.activeMatch = null;
    room.podRuntimes = [];
    room.lastMatchResult = null;
    room.chanceFate = null;
    room.judgmentLog = [];
    room.finalRankings = [];
    room.teams = [];
    room.draft = null;
    room.contracts = {};
    room.phaseReadyIds = [];
    room.announcement = '已返回派對大廳，可調整設定或直接開啟下一場賽局。';
    for (const p of room.players) {
      p.pieces = room.settings.startingPieces;
      p.zone = 'LIVING';
      p.eliminatedDay = null;
      p.teamId = null;
    }
  }

  // ==================== Per-Client State Projection (Zero Leakage) ====================

  private projectForSocket(room: InternalRoomState, meta: SocketMeta): ProjectedRoomView {
    const selfId = meta.playerId;
    let gamePublicView: unknown = null;
    let gamePrivateView: unknown = null;
    let myPodId: string | null = null;
    let allPodsPublicView: Array<{ podId: string; label: string; view: unknown }> | undefined;

    if (room.activeMatch && room.podRuntimes.length > 0) {
      const cartridge = getServerGameCartridge(room.activeMatch.gameId);
      const myPod =
        (selfId ? room.podRuntimes.find((pr) => pr.playerIds.includes(selfId)) : null) ??
        room.podRuntimes[0];
      myPodId = myPod.podId;
      gamePublicView = cartridge.projectPublic(myPod.state);
      if (selfId && myPod.playerIds.includes(selfId)) {
        gamePrivateView = cartridge.projectPrivate(myPod.state, selfId);
      }
      if (room.podRuntimes.length > 1) {
        allPodsPublicView = room.podRuntimes.map((pr) => ({
          podId: pr.podId,
          label: pr.label,
          view: cartridge.projectPublic(pr.state),
        }));
      }
    }

    const safeChanceFate: ChanceFateState | null = room.chanceFate
      ? {
          ...room.chanceFate,
          // Mask unrevealed multiplier card positions during blind pick!
          cards:
            room.chanceFate.subPhase === 'REVEAL' && room.chanceFate.chosenCardIndex === null
              ? room.chanceFate.cards.map(() => -1)
              : room.chanceFate.cards,
        }
      : null;

    let spectatorCount = 0;
    for (const sock of this.ctx.getWebSockets()) {
      const m = sock.deserializeAttachment() as SocketMeta | null;
      if (m?.role === 'SPECTATOR') {
        spectatorCount += 1;
      }
    }

    return {
      roomCode: room.roomCode,
      seq: room.seq,
      serverNow: room.paused && room.pausedAt ? room.pausedAt : Date.now(),
      phase: room.phase,
      day: room.day,
      settings: room.settings,
      hostId: room.hostId,
      selfId,
      clientRole: meta.role,
      spectatorCount,
      spectatorName: meta.role === 'SPECTATOR' ? (meta.spectatorName ?? '觀戰觀眾') : null,
      players: room.players,
      teams: room.teams,
      draft: room.draft,
      timer: room.timer,
      contractSignedIds: Object.keys(room.contracts),
      myContract: selfId ? room.contracts[selfId] ?? null : null,
      exilePredictions: room.exilePredictions,
      activeMatch: room.activeMatch,
      gamePublicView,
      gamePrivateView,
      myPodId,
      allPodsPublicView,
      lastMatchResult: room.lastMatchResult,
      chanceFate: safeChanceFate,
      judgmentLog: room.phase === 'JUDGMENT' || room.phase === 'FINAL' ? room.judgmentLog : [],
      finalRankings: room.finalRankings,
      playedGamesHistory: room.playedGamesHistory,
      recentEmotes: room.recentEmotes,
      phaseReadyIds: room.phaseReadyIds ?? [],
      paused: Boolean(room.paused),
      pausedAt: room.pausedAt ?? null,
      pausedByName: room.pausedByName ?? null,
      announcement: room.announcement,
    };
  }

  private broadcastAll(): void {
    if (!this.room) return;
    for (const ws of this.ctx.getWebSockets()) {
      const meta = (ws.deserializeAttachment() as SocketMeta | null) ?? {
        connId: 'unknown',
        role: 'PLAYER',
        playerId: null,
      };
      this.sendToSocket(ws, {
        type: 'STATE_SYNC',
        state: this.projectForSocket(this.room, meta),
      });
    }
  }

  private sendToSocket(ws: WebSocket, msg: ServerToClientMessage): void {
    try {
      ws.send(JSON.stringify(msg));
    } catch {
      // Ignore closed socket errors
    }
  }
}
