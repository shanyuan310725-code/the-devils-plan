import React, { useEffect, useState } from 'react';
import { BookOpen, Eye, Gamepad2, Tv } from 'lucide-react';
import { getGameMeta } from '../../../shared/catalog.ts';
import type { ClientToServerMessage, ProjectedRoomView } from '../../../shared/types.ts';
import { GameLucideIcon, PlayerSeatStrip } from '../DpUiKit.tsx';
import { RulesManualModal } from '../RulesManualModal.tsx';
import {
  EquationPyramidBoard,
  RemoveOneBoard,
} from './BrainMassGames.tsx';
import { CubeCountBoard } from './CubeCountBoard.tsx';
import { MemoryPokerBoard } from './MemoryPokerBoard.tsx';
import { RectangleCountBoard } from './RectangleCountBoard.tsx';
import { GoldenAppraiserBoard, UltimateQuizBoard } from './PartyShowGames.tsx';
import { TrafficLightBoard } from './TrafficLightBoard.tsx';
import { HeavyThirteenBoard } from './HeavyThirteenBoard.tsx';
import { RussianRouletteBoard } from './RussianRouletteBoard.tsx';
import { WallGoBoard } from './WallGoBoard.tsx';
import {
  HiddenWordBoard,
  PiggyBankBoard,
  WorldFlagsBoard,
} from './SiteGamesA.tsx';
import { FenceLoopBoard } from './FenceLoopBoard.tsx';
import { EquationHiLoBoard } from './EquationHiLoBoard.tsx';
import { SecretCodeBoard } from './SecretCodeBoard.tsx';
import {
  CardJanggiBoard,
  ColorLinkBoard,
  EquationTowerBoard,
  GradationBoard,
} from './SiteGamesB.tsx';
import { PointGomokuBoard } from './PointGomokuBoard.tsx';
import { HitStayBoard } from './HitStayBoard.tsx';
import { SymmetryPuzzleBoard } from './SymmetryPuzzleBoard.tsx';

export function extractMatchReadyAndTurn(room: ProjectedRoomView): {
  readyIds: string[];
  activeTurnId: string | null;
} {
  const pub = (room.gamePublicView ?? {}) as Record<string, unknown>;
  const readySet = new Set<string>();
  for (const key of [
    'solvedIds',
    'submittedIds',
    'submittedTwoIds',
    'submittedKeepIds',
    'setupReadyIds',
    'guessReadyIds',
    'submittedEqIds',
    'pickedWordIds',
    'guessedIds',
    'bidSubmittedIds',
    'revealedPickIds',
    'placedIds',
    'orderSubmittedIds',
    'declaredIds',
  ]) {
    const arr = pub[key];
    if (Array.isArray(arr)) {
      for (const id of arr) {
        if (typeof id === 'string') readySet.add(id);
      }
    }
  }

  let activeTurnId: string | null = null;
  if (typeof pub.activePlayerId === 'string') {
    activeTurnId = pub.activePlayerId;
  } else if (typeof pub.presenterId === 'string') {
    activeTurnId = pub.presenterId;
  } else if (typeof pub.chooserId === 'string' && pub.subPhase === 'SELECT') {
    activeTurnId = pub.chooserId;
  } else if (
    pub.activePlacer &&
    typeof (pub.activePlacer as { playerId?: string }).playerId === 'string'
  ) {
    activeTurnId = (pub.activePlacer as { playerId: string }).playerId;
  } else if (
    Array.isArray(pub.seatIds) &&
    typeof pub.currentSeatIndex === 'number' &&
    typeof pub.seatIds[pub.currentSeatIndex] === 'string'
  ) {
    activeTurnId = pub.seatIds[pub.currentSeatIndex] as string;
  }

  return { readyIds: Array.from(readySet), activeTurnId };
}

interface MatchBoardRouterProps {
  room: ProjectedRoomView;
  isTv: boolean;
  send: (msg: ClientToServerMessage) => void;
}

export const MatchBoardRouter: React.FC<MatchBoardRouterProps> = ({ room, isTv, send }) => {
  const [showRules, setShowRules] = useState(false);
  const [tvPodIdx, setTvPodIdx] = useState(0);

  // In TV_AND_MOBILE mode, phone players get a dedicated Handheld Controller view by default, with 1-tap board preview toggle!
  const isSecondScreenControllerMode =
    !isTv && room.settings.displayMode === 'TV_AND_MOBILE';
  const [controllerCompact, setControllerCompact] = useState(isSecondScreenControllerMode);

  useEffect(() => {
    setControllerCompact(!isTv && room.settings.displayMode === 'TV_AND_MOBILE');
  }, [isTv, room.settings.displayMode, room.activeMatch?.gameId]);

  if (!room.activeMatch) return null;
  const match = room.activeMatch;
  const meta = getGameMeta(match.gameId);

  const isSpectator = !isTv && room.clientRole === 'SPECTATOR';
  const canSwitchPods = isTv || isSpectator;

  const canAct =
    !isTv &&
    !isSpectator &&
    Boolean(room.selfId) &&
    match.participantIds.includes(room.selfId ?? '');

  const activePodId =
    canSwitchPods && room.allPodsPublicView && room.allPodsPublicView[tvPodIdx]
      ? room.allPodsPublicView[tvPodIdx].podId
      : room.myPodId ?? match.pods[0]?.podId;

  const activePodPlayerIds =
    match.pods.find((pod) => pod.podId === activePodId)?.playerIds ??
    match.participantIds;

  const activePodPlayers = room.players.filter((p) =>
    activePodPlayerIds.includes(p.id)
  );

  const effectiveRoom: ProjectedRoomView = {
    ...room,
    players: activePodPlayers,
    ...(canSwitchPods && room.allPodsPublicView && room.allPodsPublicView[tvPodIdx]
      ? { gamePublicView: room.allPodsPublicView[tvPodIdx].view }
      : {}),
  };

  const { readyIds, activeTurnId } = extractMatchReadyAndTurn(effectiveRoom);

  const onAction = (action: Record<string, unknown>) => {
    send({ type: 'GAME_ACTION', action });
  };

  const renderGame = () => {
    const props = {
      room: effectiveRoom,
      isTv,
      canAct,
      controllerOnly: controllerCompact && canAct,
      onAction,
    };
    switch (match.gameId) {
      case 'cube_count':
        return <CubeCountBoard {...props} />;
      case 'memory_poker':
        return <MemoryPokerBoard {...props} />;
      case 'remove_one':
        return <RemoveOneBoard {...props} />;
      case 'equation_pyramid':
        return <EquationPyramidBoard {...props} />;
      case 'rectangle_count':
        return <RectangleCountBoard {...props} />;
      case 'golden_appraiser':
        return <GoldenAppraiserBoard {...props} />;
      case 'ultimate_quiz':
        return <UltimateQuizBoard {...props} />;
      case 'heavy_13':
        return <HeavyThirteenBoard {...props} />;
      case 'russian_roulette':
        return <RussianRouletteBoard {...props} />;
      case 'wall_go':
        return <WallGoBoard {...props} />;
      case 'traffic_light':
        return <TrafficLightBoard {...props} />;
      case 'secret_code':
        return <SecretCodeBoard {...props} />;
      case 'fence_loop':
        return <FenceLoopBoard {...props} />;
      case 'piggy_bank':
        return <PiggyBankBoard {...props} />;
      case 'equation_hilo':
        return <EquationHiLoBoard {...props} />;
      case 'hidden_word':
        return <HiddenWordBoard {...props} />;
      case 'world_flags':
        return <WorldFlagsBoard {...props} />;
      case 'equation_tower':
        return <EquationTowerBoard {...props} />;
      case 'point_gomoku':
        return <PointGomokuBoard {...props} />;
      case 'hit_stay':
        return <HitStayBoard {...props} />;
      case 'gradation':
        return <GradationBoard {...props} />;
      case 'card_janggi':
        return <CardJanggiBoard {...props} />;
      case 'color_link':
        return <ColorLinkBoard {...props} />;
      case 'symmetry_puzzle':
        return <SymmetryPuzzleBoard {...props} />;
    }
  };

  return (
    <div style={{ display: 'flex', flexDirection: 'column', gap: 10 }}>
      {/* Slim Borderless Match Strip (devilsplan.jaehan.blog clean focus) */}
      <div
        style={{
          padding: '4px 4px 2px',
          display: 'flex',
          alignItems: 'center',
          justifyContent: 'space-between',
          gap: 10,
          flexWrap: 'wrap',
        }}
      >
        <div style={{ display: 'flex', alignItems: 'center', gap: 10 }}>
          <span className="dp-icon-tile" style={{ width: 34, height: 34, borderRadius: 8 }}>
            <GameLucideIcon gameId={match.gameId} size={17} />
          </span>
          <div style={{ display: 'flex', alignItems: 'center', gap: 8, flexWrap: 'wrap' }}>
            <span className={`zone-pill ${match.kind === 'PRISON_MATCH' ? 'prison' : 'living'}`}>
              {match.kind === 'MAIN_MATCH'
                ? `第 ${match.day} 天主賽`
                : match.kind === 'PRISON_MATCH'
                ? `第 ${match.day} 天監獄賽`
                : match.kind === 'FINAL_MATCH'
                ? '最終決賽'
                : '單局對戰'}
            </span>
            <h2
              className="font-display"
              style={{ margin: 0, fontSize: '1.15rem', fontWeight: 700, color: 'var(--text-primary)' }}
            >
              {meta.titleZh}
            </h2>
          </div>
        </div>

        <div style={{ display: 'flex', alignItems: 'center', gap: 6 }}>
          {isSecondScreenControllerMode && canAct && (
            <button
              type="button"
              className="btn-dp-stone"
              style={{ minHeight: 32, padding: '4px 10px', fontSize: '0.75rem' }}
              onClick={() => setControllerCompact((v) => !v)}
            >
              {controllerCompact ? <Eye size={14} /> : <Gamepad2 size={14} />}
              <span>{controllerCompact ? '顯示盤面' : '精簡操作'}</span>
            </button>
          )}
          {!isTv && (
            <button
              type="button"
              aria-label="遊戲規則"
              className="btn-dp-stone dp-match-rules-btn"
              onClick={() => setShowRules(true)}
            >
              <BookOpen size={15} />
              <span className="dp-match-rules-label">遊戲規則</span>
            </button>
          )}
        </div>
      </div>

      {/* Compact Live Player Seat Strip (hidden for 1:1 boards with native player status/seat display) */}
      {match.gameId !== 'secret_code' &&
        match.gameId !== 'russian_roulette' &&
        match.gameId !== 'heavy_13' &&
        match.gameId !== 'wall_go' &&
        match.gameId !== 'hit_stay' &&
        match.gameId !== 'equation_hilo' &&
        match.gameId !== 'memory_poker' &&
        match.gameId !== 'traffic_light' &&
        match.gameId !== 'cube_count' &&
        match.gameId !== 'fence_loop' &&
        match.gameId !== 'rectangle_count' &&
        match.gameId !== 'point_gomoku' && (
        <PlayerSeatStrip
          players={effectiveRoom.players}
          participantIds={activePodPlayerIds}
          readyIds={readyIds}
          activeTurnId={activeTurnId}
          selfId={effectiveRoom.selfId}
        />
      )}

      {/* Second-Screen Controller Mode Hint */}
      {controllerCompact && canAct && (
        <div
          className="dp-gold-featured-card"
          style={{
            padding: '9px 13px',
            fontSize: '0.78rem',
            color: 'var(--gold-100)',
            display: 'flex',
            alignItems: 'center',
            justifyContent: 'space-between',
            gap: 8,
          }}
        >
          <span style={{ display: 'inline-flex', alignItems: 'center', gap: 6 }}>
            <Tv size={15} color="var(--gold-300)" />
            <span>請觀看大螢幕主畫面，並於下方介面操作。</span>
          </span>
        </div>
      )}

      {/* Spectator Banner for Late-Join Spectators / Living Quarters / Exile */}
      {!isTv && (isSpectator || (room.selfId && !canAct)) && (
        <div
          className="dp-stone-card"
          style={{
            padding: '8px 13px',
            fontSize: '0.8rem',
            color: 'var(--gold-300)',
            textAlign: 'center',
            borderColor: 'var(--gold-border)',
          }}
        >
          {isSpectator
            ? `觀戰席（${room.spectatorName || '觀戰觀眾'}）· 可點擊右下角或右上角「表情／設定」為場上玩家加油。`
            : room.players.find((p) => p.id === room.selfId)?.zone === 'LIVING'
            ? '你目前已返回生活棟，現正觀戰監獄賽。'
            : '觀戰中。'}
        </div>
      )}

      {canSwitchPods && room.allPodsPublicView && room.allPodsPublicView.length > 1 && (
        <div style={{ display: 'flex', gap: 6, flexWrap: 'wrap' }}>
          {room.allPodsPublicView.map((pod, idx) => (
            <button
              key={pod.podId}
              type="button"
              className={tvPodIdx === idx ? 'btn-dp-gold' : 'btn-dp-stone'}
              style={{ minHeight: 34, padding: '4px 12px', fontSize: '0.8rem' }}
              onClick={() => setTvPodIdx(idx)}
            >
              轉播 {pod.label}
            </button>
          ))}
        </div>
      )}

      {renderGame()}

      {!isTv && (
        <RulesManualModal
          gameId={showRules ? match.gameId : null}
          onClose={() => setShowRules(false)}
        />
      )}
    </div>
  );
};
