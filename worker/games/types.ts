import type { PlayableGameId, PlayerProfile } from '../../shared/types.ts';

export interface GameRankEntry {
  playerId: string;
  rank: number; // 1 = best
  rawScore: number;
  note?: string;
}

export interface GameInitContext {
  players: PlayerProfile[];
  day: number;
  now: number;
}

export interface GameStepResult<TState> {
  state: TState;
  finished: boolean;
  nextAlarmAt: number | null;
  rankings?: GameRankEntry[];
  announcement?: string;
}

export interface ServerGameCartridge<TState = unknown> {
  id: PlayableGameId;
  init(ctx: GameInitContext): GameStepResult<TState>;
  onAction(
    state: TState,
    playerId: string,
    action: Record<string, unknown>,
    players: PlayerProfile[],
    now: number
  ): GameStepResult<TState>;
  onAlarm(
    state: TState,
    players: PlayerProfile[],
    now: number
  ): GameStepResult<TState>;
  runBots(
    state: TState,
    bots: PlayerProfile[],
    allPlayers: PlayerProfile[],
    now: number
  ): GameStepResult<TState>;
  projectPublic(state: TState): unknown;
  projectPrivate(state: TState, playerId: string): unknown;
  forceFinish(state: TState, players: PlayerProfile[], now: number): GameStepResult<TState>;
}
