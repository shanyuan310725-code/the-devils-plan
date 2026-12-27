export type DisplayMode = 'TV_AND_MOBILE' | 'ALL_MOBILE';

export type SessionFormat = 'SURVIVAL_CAMPAIGN' | 'QUICK_PLAY';

export type EliminationMode = 'CLASSIC' | 'NO_ELIMINATION' | 'ZERO_PIECE_ELIM';

export type RoomPhase =
  | 'LOBBY'
  | 'INTRO'
  | 'CONTRACT'
  | 'DAY_BRIEFING'
  | 'TEAM_DRAFT'
  | 'MATCH_TUTORIAL'
  | 'MATCH_PLAY'
  | 'MATCH_RESULT'
  | 'PRISON_INTRO'
  | 'CHANCE_FATE'
  | 'JUDGMENT'
  | 'FINAL';

export type MatchKind = 'MAIN_MATCH' | 'PRISON_MATCH' | 'FINAL_MATCH' | 'QUICK_MATCH';

export type PlayerZone = 'LIVING' | 'PRISON' | 'EXILE';

export type PlayableGameId =
  // devilsplan.jaehan.blog 19 款（依原站首頁順序）
  | 'rectangle_count'
  | 'russian_roulette'
  | 'memory_poker'
  | 'heavy_13'
  | 'cube_count'
  | 'wall_go'
  | 'traffic_light'
  | 'secret_code'
  | 'fence_loop'
  | 'piggy_bank'
  | 'equation_hilo'
  | 'hidden_word'
  | 'world_flags'
  | 'equation_tower'
  | 'point_gomoku'
  | 'hit_stay'
  | 'gradation'
  | 'card_janggi'
  | 'color_link'
  | 'symmetry_puzzle'
  // Devil's Eve 保留項目
  | 'remove_one'
  | 'equation_pyramid'
  | 'golden_appraiser'
  | 'ultimate_quiz';

export type CatalogGameId = PlayableGameId;

export type EmoteId =
  | 'laugh'
  | 'joy'
  | 'wink'
  | 'curious'
  | 'celebrate'
  | 'sleepy'
  | 'cheeky'
  | 'blank'
  | 'shock'
  | 'think';

export interface RoomSettings {
  displayMode: DisplayMode;
  format: SessionFormat;
  eliminationMode: EliminationMode;
  durationMinutes: 30 | 60 | 90 | 120;
  timerScale?: 0.75 | 1 | 1.5;
  startingPieces: number;
  rewardLabel: string; // e.g., '最終優勝者'
  quickGameId: PlayableGameId;
  enableContracts: boolean;
  enableChanceFate: boolean;
  maxLockedSlots: number; // 2..40
}

export interface PlayerProfile {
  id: string;
  name: string;
  avatar: string; // emoji or compressed dataURL
  isBot: boolean;
  wasHuman?: boolean;
  isHost: boolean;
  connected: boolean;
  joinedAt: number;
  pieces: number;
  zone: PlayerZone;
  eliminatedDay: number | null;
  teamId: string | null;
  prisonSurvivals: number;
  mainWins: number;
}

export interface SecretContract {
  type: 'SHELTER' | 'CURSE';
  targetId?: string;
}

export interface TeamInfo {
  id: string;
  name: string;
  color: string;
  captainId: string;
  memberIds: string[];
}

export interface DraftState {
  captains: string[];
  pickOrder: string[];
  currentPickIndex: number;
  availableIds: string[];
}

export interface PodAssignment {
  podId: string;
  label: string;
  playerIds: string[];
}

export interface ActiveMatchInfo {
  day: number;
  kind: MatchKind;
  gameId: PlayableGameId;
  participantIds: string[];
  isParallelPods: boolean;
  pods: PodAssignment[];
  dispatchReason: string;
  roundSummary?: string;
}

export interface MatchResultSummary {
  day: number;
  kind: MatchKind;
  gameId: PlayableGameId;
  rankings: Array<{
    playerId: string;
    rank: number;
    rawScore: number;
    pieceDelta: number;
    outcome:
      | 'LIVING_PROMOTED'
      | 'SENT_TO_PRISON'
      | 'PRISON_REVIVED'
      | 'PRISON_ZERO'
      | 'PRISON_DEDUCT'
      | 'ELIMINATED'
      | 'CHAMPION'
      | 'RUNNER_UP'
      | 'PLAYED';
    note?: string;
  }>;
  exilePredictionsHit: string[];
}

export interface ChanceFateState {
  turnOrder: string[];
  currentIndex: number;
  subPhase: 'BET' | 'REVEAL';
  currentBetPieces: number;
  cards: number[]; // [2, 2, 1.5, 1, 0.5, 0]
  chosenCardIndex: number | null;
  lastOutcome?: {
    playerId: string;
    betPieces: number;
    multiplier: number;
    pieceDelta: number;
  };
}

export interface JudgmentEntry {
  playerId: string;
  contract: SecretContract;
  triggered: boolean;
  targetId?: string;
  pieceDelta: number;
  reason: string;
}

export interface EmoteEvent {
  id: string;
  playerId: string;
  playerName: string;
  emote: EmoteId;
  ts: number;
}

export interface ProjectedRoomView {
  roomCode: string;
  seq: number;
  serverNow: number;
  phase: RoomPhase;
  day: number;
  settings: RoomSettings;
  hostId: string | null;
  selfId: string | null;
  clientRole: 'PLAYER' | 'TV' | 'SPECTATOR';
  spectatorCount: number;
  spectatorName?: string | null;
  players: PlayerProfile[];
  teams: TeamInfo[];
  draft: DraftState | null;
  timer: {
    startedAt: number;
    endsAt: number;
    label: string;
  } | null;
  contractSignedIds: string[];
  myContract: SecretContract | null;
  exilePredictions: Record<string, string>; // exilePlayerId -> predictedWinnerId
  activeMatch: ActiveMatchInfo | null;
  gamePublicView: unknown;
  gamePrivateView: unknown;
  myPodId: string | null;
  allPodsPublicView?: Array<{ podId: string; label: string; view: unknown }>;
  lastMatchResult: MatchResultSummary | null;
  chanceFate: ChanceFateState | null;
  judgmentLog: JudgmentEntry[];
  finalRankings: Array<{
    rank: number;
    playerId: string;
    pieces: number;
    preJudgmentPieces: number;
    contractPieceDelta: number;
    titleBadge: 'CHAMPION' | 'PRISON_KING' | 'CURSED' | 'SHELTER' | 'GAMBLER' | 'STRATEGIST';
    titleLabel: string;
  }>;
  playedGamesHistory: PlayableGameId[];
  recentEmotes: EmoteEvent[];
  phaseReadyIds: string[];
  paused: boolean;
  pausedAt: number | null;
  pausedByName: string | null;
  announcement: string | null;
}

export type ClientToServerMessage = (
  | { type: 'JOIN_PLAYER'; playerId?: string; name: string; avatar: string }
  | { type: 'JOIN_SPECTATOR'; name: string }
  | { type: 'JOIN_TV' }
  | { type: 'UPDATE_SETTINGS'; settings: Partial<RoomSettings> }
  | { type: 'ADD_BOT' }
  | { type: 'REMOVE_PLAYER'; targetId: string }
  | { type: 'START_GAME' }
  | { type: 'SIGN_CONTRACT'; contract: SecretContract }
  | { type: 'DRAFT_PICK'; targetId: string }
  | { type: 'EXILE_PREDICT'; targetId: string }
  | { type: 'TOGGLE_PHASE_READY'; ready?: boolean }
  | { type: 'GAME_ACTION'; action: unknown }
  | { type: 'CHANCE_BET'; betPieces: number; skip?: boolean }
  | { type: 'CHANCE_PICK_CARD'; cardIndex: number }
  | { type: 'HOST_TOGGLE_PAUSE'; paused?: boolean }
  | { type: 'HOST_TOGGLE_PLAYER_BOT'; targetId: string }
  | { type: 'HOST_TRANSFER'; targetId: string }
  | { type: 'HOST_NEXT_STEP'; expectedPhase?: RoomPhase; expectedSeq?: number }
  | { type: 'HOST_FORCE_TIMEOUT'; expectedPhase?: RoomPhase; expectedSeq?: number }
  | { type: 'HOST_RESET_LOBBY' }
  | { type: 'HOST_REMATCH' }
  | { type: 'SEND_EMOTE'; emote: EmoteId }
  | { type: 'PING'; clientTs: number }
) & { reqId?: string };

export type ServerToClientMessage =
  | { type: 'STATE_SYNC'; state: ProjectedRoomView }
  | { type: 'EMOTE_BROADCAST'; event: EmoteEvent }
  | { type: 'STANDBY_LOCKED'; reason: string }
  | { type: 'ERROR'; message: string }
  | { type: 'PONG'; clientTs: number; serverTs: number };
