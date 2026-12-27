import React, { useEffect, useState } from 'react';
import { Eye, Home, Pause, Play, RefreshCw, SlidersHorizontal, Users, WifiOff, X } from 'lucide-react';
import { AVATAR_EMOJIS, getGameMeta } from '../shared/catalog.ts';
import { type BgmMood, soundEngine } from './audio/soundEngine.ts';
import {
  AvatarBubble,
  CircularTimerRing,
  PieceGem,
  PlayerStandingsSidebar,
} from './components/DpUiKit.tsx';
import { FinalRankingAndWrapped } from './components/FinalWrappedModal.tsx';
import {
  FloatingEmoteLayer,
  HostControlDrawer,
} from './components/HostControlDrawer.tsx';
import { LandingPage } from './components/LandingPage.tsx';
import { LobbyView, PlayerJoinGate } from './components/LobbyView.tsx';
import { SurvivalStages } from './components/SurvivalStages.tsx';
import {
  extractMatchReadyAndTurn,
  MatchBoardRouter,
} from './components/games/MatchBoardRouter.tsx';
import { useRoomSocket } from './hooks/useRoomSocket.ts';
import { useColorblind } from './utils/colorVision.ts';

function parseRoute(pathname: string):
  | { view: 'LANDING' }
  | { view: 'TV'; roomCode: string }
  | { view: 'PLAYER'; roomCode: string } {
  const tvMatch = pathname.match(/^\/tv\/([A-Za-z0-9]{4})/i);
  if (tvMatch) {
    return { view: 'TV', roomCode: tvMatch[1].toUpperCase() };
  }
  const playMatch = pathname.match(/^\/(?:r|play)\/([A-Za-z0-9]{4})/i);
  if (playMatch) {
    return { view: 'PLAYER', roomCode: playMatch[1].toUpperCase() };
  }
  return { view: 'LANDING' };
}

interface RoomSessionShellProps {
  roomCode: string;
  mode: 'PLAYER' | 'TV';
  onNavigate: (path: string) => void;
}

const RoomSessionShell: React.FC<RoomSessionShellProps> = ({
  roomCode,
  mode,
  onNavigate,
}) => {
  const {
    roomState,
    connected,
    reconnectAttempt,
    rttMs,
    errorMsg,
    standbyReason,
    serverOffsetMs,
    liveEmotes,
    send,
    joinAsPlayer,
    joinAsSpectator,
    takeoverSession,
    reconnectNow,
  } = useRoomSocket(roomCode, mode);

  const [colorblind, , toggleColorblind] = useColorblind();
  const [muted, setMuted] = useState(() => soundEngine.muted);
  const [hideEmotes, setHideEmotes] = useState(false);
  const [standingsOpen, setStandingsOpen] = useState(false);
  const [controlDrawerOpen, setControlDrawerOpen] = useState(false);
  const [remainingSec, setRemainingSec] = useState<number | null>(null);
  const [totalSec, setTotalSec] = useState<number>(30);

  useEffect(() => {
    if (roomState?.timer) {
      const span = Math.max(5, Math.round((roomState.timer.endsAt - roomState.timer.startedAt) / 1000));
      setTotalSec(span);
    }
  }, [roomState?.timer?.startedAt, roomState?.timer?.endsAt]);

  useEffect(() => {
    const t = window.setInterval(() => {
      if (!roomState?.timer) {
        setRemainingSec(null);
        return;
      }
      const serverNow =
        roomState.paused && roomState.pausedAt
          ? roomState.pausedAt
          : Date.now() + serverOffsetMs;
      const sec = Math.max(0, Math.ceil((roomState.timer.endsAt - serverNow) / 1000));
      setRemainingSec((prev) => {
        if (roomState.phase === 'MATCH_TUTORIAL' && !roomState.paused && sec !== prev) {
          if (sec >= 1 && sec <= 3) {
            soundEngine.play('countdown_beat');
          } else if (sec === 0 && prev === 1) {
            soundEngine.play('countdown_go');
          }
        }
        return sec;
      });
    }, 120);
    return () => clearInterval(t);
  }, [roomState?.timer, roomState?.phase, roomState?.paused, roomState?.pausedAt, serverOffsetMs]);

  // Dynamic Procedural BGM Mood Synchronizer (TV plays BGM in dual-screen mode; host/players in ALL_MOBILE)
  useEffect(() => {
    if (!roomState) {
      soundEngine.setBgmMood('off');
      return;
    }
    const isPhoneControllerInTvMode =
      mode === 'PLAYER' && roomState.settings.displayMode === 'TV_AND_MOBILE';
    let nextMood: BgmMood = 'lobby';
    if (roomState.paused || roomState.phase === 'FINAL' || isPhoneControllerInTvMode) {
      nextMood = 'off';
    } else if (roomState.phase === 'MATCH_PLAY') {
      nextMood = 'match';
    } else {
      nextMood = 'lobby';
    }
    soundEngine.setBgmMood(nextMood);
  }, [mode, roomState]);

  useEffect(() => () => soundEngine.setBgmMood('off'), []);

  if (standbyReason) {
    return (
      <div className="dp-mobile-room-shell" style={{ justifyContent: 'center', textAlign: 'center' }}>
        <div className="dp-stone-card" style={{ padding: 28, display: 'flex', flexDirection: 'column', gap: 14 }}>
          <div style={{ fontSize: '0.72rem', color: 'var(--text-muted)', letterSpacing: '0.14em' }}>
            ANOTHER SESSION · STANDBY
          </div>
          <h2 className="font-display" style={{ margin: 0 }}>連線已於其他分頁接管</h2>
          <p style={{ margin: 0, fontSize: '0.88rem', color: 'var(--text-secondary)' }}>
            {standbyReason}
          </p>
          <button type="button" className="btn-dp-primary" onClick={takeoverSession}>
            在此分頁繼續遊玩
          </button>
        </div>
      </div>
    );
  }

  if (!roomState) {
    return (
      <div className="dp-mobile-room-shell" style={{ justifyContent: 'center', textAlign: 'center' }}>
        <div className="dp-stone-card" style={{ padding: 26 }}>
          正在連線至魔鬼房間 <strong className="room-code">{roomCode}</strong>…
        </div>
      </div>
    );
  }

  const isSpectator = mode === 'PLAYER' && roomState.clientRole === 'SPECTATOR';

  if (mode === 'PLAYER' && !roomState.selfId && !isSpectator) {
    return (
      <>
        {errorMsg && (
          <div
            style={{
              maxWidth: 460,
              margin: '12px auto 0',
              padding: '10px 14px',
              borderRadius: 12,
              background: 'rgba(244,63,94,0.18)',
              border: '1px solid var(--accent-crimson)',
              textAlign: 'center',
              fontSize: '0.86rem',
            }}
          >
            {errorMsg}{' '}
            <button
              type="button"
              onClick={() => onNavigate('/')}
              style={{
                marginLeft: 8,
                background: 'transparent',
                border: 'none',
                color: 'var(--gold-300)',
                textDecoration: 'underline',
                cursor: 'pointer',
              }}
            >
              返回首頁
            </button>
          </div>
        )}
        <PlayerJoinGate
          roomCode={roomCode}
          roomPhase={roomState.phase}
          onJoin={joinAsPlayer}
          onJoinSpectator={joinAsSpectator}
        />
      </>
    );
  }

  const isTv = mode === 'TV';
  const me = roomState.selfId
    ? roomState.players.find((p) => p.id === roomState.selfId)
    : null;
  const isHostControl = isTv || Boolean(me?.isHost) || (Boolean(roomState.selfId) && roomState.selfId === roomState.hostId);
  const { readyIds, activeTurnId } = extractMatchReadyAndTurn(roomState);

  const renderPrimaryStage = () => (
    <>
      {roomState.phase === 'LOBBY' && (
        <LobbyView
          room={roomState}
          isTv={isTv}
          isHostControl={isHostControl}
          send={send}
        />
      )}

      {(roomState.phase === 'INTRO' ||
        roomState.phase === 'CONTRACT' ||
        roomState.phase === 'DAY_BRIEFING' ||
        roomState.phase === 'TEAM_DRAFT' ||
        roomState.phase === 'MATCH_TUTORIAL' ||
        roomState.phase === 'MATCH_RESULT' ||
        roomState.phase === 'PRISON_INTRO' ||
        roomState.phase === 'CHANCE_FATE' ||
        roomState.phase === 'JUDGMENT') && (
        <SurvivalStages
          room={roomState}
          isTv={isTv}
          isHostControl={isHostControl}
          send={send}
        />
      )}

      {roomState.phase === 'MATCH_PLAY' && (
        <MatchBoardRouter room={roomState} isTv={isTv} send={send} />
      )}

      {roomState.phase === 'FINAL' && (
        <FinalRankingAndWrapped
          room={roomState}
          isHostControl={isHostControl}
          send={send}
        />
      )}
    </>
  );

  const aliveCount = roomState.players.filter((p) => p.zone !== 'EXILE').length;

  const renderStandingsDrawer = () =>
    standingsOpen && roomState.phase !== 'LOBBY' ? (
      <div
        role="dialog"
        aria-label="參賽者席次榜"
        onClick={() => setStandingsOpen(false)}
        style={{
          position: 'fixed',
          inset: 0,
          zIndex: 90,
          background: 'rgba(5, 5, 10, 0.56)',
          backdropFilter: 'blur(4px)',
          WebkitBackdropFilter: 'blur(4px)',
          display: 'flex',
          justifyContent: 'flex-end',
          padding: 12,
        }}
      >
        <div
          className="dp-glass-drawer"
          onClick={(e) => e.stopPropagation()}
          style={{
            width: '100%',
            maxWidth: 340,
            maxHeight: 'calc(100dvh - 24px)',
            overflowY: 'auto',
            padding: 16,
            display: 'flex',
            flexDirection: 'column',
            gap: 12,
            alignSelf: 'flex-start',
          }}
        >
          <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', gap: 8 }}>
            <div>
              <span className="font-display" style={{ fontSize: '0.94rem', fontWeight: 700, color: 'var(--text-primary)' }}>
                DAY {roomState.day} · 參賽者席次
              </span>
              <span style={{ fontSize: '0.73rem', color: 'var(--text-muted)', marginLeft: 8 }}>
                存活 {aliveCount}/{roomState.players.length}
              </span>
            </div>
            <button
              type="button"
              aria-label="關閉席次榜"
              onClick={() => setStandingsOpen(false)}
              className="btn-dp-secondary"
              style={{
                width: 30,
                height: 30,
                minHeight: 30,
                padding: 0,
                borderRadius: 8,
              }}
            >
              <X size={15} />
            </button>
          </div>
          <PlayerStandingsSidebar
            players={roomState.players}
            readyIds={readyIds}
            activeTurnId={activeTurnId}
            selfId={isTv ? null : roomState.selfId}
            day={roomState.day}
            announcement={roomState.announcement}
            hideHeader
          />
        </div>
      </div>
    ) : null;

  const renderPauseOverlay = () =>
    roomState.paused ? (
      <div className="dp-pause-backdrop" role="dialog" aria-modal="true" aria-label="賽局已暫停">
        <div className="dp-pause-card">
          <div className="dp-pause-icon" aria-hidden="true">
            <Pause size={26} />
          </div>
          <div className="font-serif-gold" style={{ fontSize: '0.74rem', letterSpacing: '0.2em', fontWeight: 700 }}>
            GAME PAUSED
          </div>
          <h2 className="font-display" style={{ margin: 0, fontSize: isTv ? '2rem' : '1.45rem' }}>
            賽局已暫停
          </h2>
          <p style={{ margin: 0, fontSize: isTv ? '0.98rem' : '0.84rem', color: 'var(--text-secondary)', lineHeight: 1.55 }}>
            由 {roomState.pausedByName ?? '主持人'} 暫停 · 所有倒數與盤面操作已凍結
          </p>
          {!isTv && isHostControl ? (
            <button
              type="button"
              className="btn-dp-gold"
              style={{ width: '100%', minHeight: 46, marginTop: 4 }}
              onClick={() => {
                soundEngine.play('lock');
                send({ type: 'HOST_TOGGLE_PAUSE', paused: false });
              }}
            >
              <Play size={16} />
              <span>繼續賽局</span>
            </button>
          ) : !isTv ? (
            <div style={{ fontSize: '0.8rem', color: 'var(--text-muted)', marginTop: 4 }}>
              等待房主恢復賽局…
            </div>
          ) : null}
        </div>
      </div>
    ) : null;

  const renderReconnectBanner = () =>
    !connected ? (
      <div className="dp-reconnect-bar" role="status" aria-live="polite">
        <span style={{ display: 'inline-flex', alignItems: 'center', gap: 7 }}>
          <WifiOff size={14} color="#fca5a5" />
          <span>
            連線中斷，正在自動重連{reconnectAttempt > 0 ? `（第 ${reconnectAttempt} 次）` : ''}…
          </span>
        </span>
        <button
          type="button"
          className="dp-reconnect-btn"
          onClick={reconnectNow}
        >
          <RefreshCw size={12} />
          <span>立即重連</span>
        </button>
      </div>
    ) : null;

  // ==================== LAYOUT A: Big-Screen TV Theatre (/tv/:code) ====================
  const isLaunchCountdown = Boolean(
    roomState.phase === 'MATCH_TUTORIAL' &&
      roomState.timer &&
      !roomState.paused &&
      remainingSec !== null &&
      remainingSec >= 1 &&
      remainingSec <= 3
  );
  const showHeaderTimer = Boolean(
    roomState.timer && roomState.phase !== 'MATCH_PLAY' && roomState.phase !== 'MATCH_TUTORIAL'
  );

  const renderLaunchCountdownOverlay = () => {
    if (!isLaunchCountdown || remainingSec === null) return null;
    return (
      <div className="dp-launch-countdown" role="status" aria-live="assertive">
        <div className="dp-launch-countdown-card">
          <div className="dp-launch-countdown-eyebrow font-serif-gold">
            {roomState.activeMatch ? getGameMeta(roomState.activeMatch.gameId).titleZh : 'MATCH START'}
          </div>
          <div key={remainingSec} className="dp-launch-countdown-num font-display tabular">
            {remainingSec}
          </div>
          <div className="dp-launch-countdown-sub">全員就緒 · 即將開賽</div>
        </div>
      </div>
    );
  };

  if (isTv) {
    return (
      <div className="dp-tv-broadcast-shell">
        {renderReconnectBanner()}
        <FloatingEmoteLayer emotes={liveEmotes} hidden={hideEmotes} />
        {renderStandingsDrawer()}
        {renderPauseOverlay()}
        {renderLaunchCountdownOverlay()}

        <header style={{ display: 'flex', justifyContent: 'center', alignItems: 'center', gap: 12, flexWrap: 'wrap' }}>
          <div className="dp-float-pill">
            <button
              type="button"
              aria-label="回首頁"
              onClick={() => onNavigate('/')}
              style={{
                background: 'transparent',
                border: 'none',
                color: 'var(--gold-300)',
                cursor: 'pointer',
                display: 'inline-flex',
                alignItems: 'center',
                gap: 6,
                padding: 0,
              }}
            >
              <Home size={15} />
              <span className="font-serif-gold" style={{ fontSize: '0.78rem' }}>
                THE DEVIL&apos;S PLAN
              </span>
            </button>
            <span style={{ color: 'var(--border-stone)' }}>·</span>
            <span className="room-code" style={{ fontSize: '0.94rem', color: 'var(--text-primary)' }}>
              {roomState.roomCode}
            </span>
            <span style={{ color: 'var(--border-stone)' }}>·</span>
            <span style={{ fontSize: '0.82rem', color: 'var(--text-secondary)' }}>
              第 {roomState.day} 天
            </span>
            {roomState.spectatorCount > 0 && (
              <>
                <span style={{ color: 'var(--border-stone)' }}>·</span>
                <span
                  style={{
                    display: 'inline-flex',
                    alignItems: 'center',
                    gap: 4,
                    fontSize: '0.8rem',
                    color: '#c4b5fd',
                    fontWeight: 600,
                  }}
                >
                  <Eye size={13} />
                  <span>觀戰 {roomState.spectatorCount}</span>
                </span>
              </>
            )}
            {roomState.phase !== 'LOBBY' && (
              <>
                <span style={{ color: 'var(--border-stone)' }}>·</span>
                <button
                  type="button"
                  onClick={() => setStandingsOpen(true)}
                  style={{
                    background: 'transparent',
                    border: 'none',
                    color: 'var(--text-primary)',
                    cursor: 'pointer',
                    display: 'inline-flex',
                    alignItems: 'center',
                    gap: 5,
                    fontSize: '0.82rem',
                    fontWeight: 600,
                    padding: 0,
                  }}
                >
                  <Users size={14} color="var(--gold-300)" />
                  <span>
                    席次 {aliveCount}/{roomState.players.length}
                  </span>
                </button>
              </>
            )}
            {showHeaderTimer && roomState.timer && (
              <>
                <span style={{ color: 'var(--border-stone)' }}>·</span>
                <span style={{ fontSize: '0.8rem', color: 'var(--gold-300)', fontWeight: 600 }}>
                  {roomState.paused ? '已暫停' : roomState.timer.label}
                </span>
                <CircularTimerRing remainingSec={remainingSec} totalSec={totalSec} size={36} />
              </>
            )}
          </div>
        </header>

        {roomState.announcement && roomState.phase !== 'LOBBY' && roomState.phase !== 'INTRO' && roomState.phase !== 'DAY_BRIEFING' && roomState.phase !== 'PRISON_INTRO' && (
          <div
            style={{
              textAlign: 'center',
              fontSize: '0.86rem',
              color: 'var(--text-secondary)',
              maxWidth: 760,
              margin: '-6px auto 0',
            }}
          >
            {roomState.announcement}
          </div>
        )}

        <main className="dp-tv-stage-grid" style={{ minWidth: 0 }}>
          {renderPrimaryStage()}
        </main>

        <HostControlDrawer
          room={roomState}
          isHostControl={isHostControl}
          colorblind={colorblind}
          onToggleColorblind={toggleColorblind}
          muted={muted}
          onToggleMute={() => {
            const next = !muted;
            setMuted(next);
            soundEngine.setMuted(next);
          }}
          hideEmotes={hideEmotes}
          onToggleHideEmotes={() => setHideEmotes((v) => !v)}
          send={send}
        />
      </div>
    );
  }

  // ==================== LAYOUT B: Focused Tabletop Arena (/r/:code) ====================
  const allowWideStage =
    (roomState.settings.displayMode === 'ALL_MOBILE' || isSpectator) &&
    roomState.phase !== 'LOBBY';
  const compactMobileArena = roomState.phase === 'MATCH_PLAY';

  return (
    <div
      className={`dp-mobile-room-shell ${allowWideStage ? 'wide-capable' : ''}`}
      data-compact-arena={compactMobileArena ? 'true' : undefined}
    >
      {renderReconnectBanner()}
      <FloatingEmoteLayer emotes={liveEmotes} hidden={hideEmotes} />
      {renderStandingsDrawer()}
      {renderPauseOverlay()}
      {renderLaunchCountdownOverlay()}

      <header
        className="dp-mobile-room-header"
        style={{
          display: 'flex',
          alignItems: 'center',
          justifyContent: 'space-between',
          gap: 10,
          position: 'sticky',
          top: 8,
          zIndex: 50,
        }}
      >
        <div
          className="dp-float-pill"
          style={{
            width: '100%',
            justifyContent: 'space-between',
            padding: '6px 12px',
          }}
        >
          <div style={{ display: 'flex', alignItems: 'center', gap: 9, minWidth: 0 }}>
            <button
              type="button"
              onClick={() => onNavigate('/')}
              aria-label="回首頁"
              style={{
                background: 'transparent',
                border: 'none',
                color: 'var(--text-secondary)',
                cursor: 'pointer',
                padding: 2,
                display: 'inline-flex',
              }}
            >
              <Home size={16} />
            </button>

            {me ? (
              <AvatarBubble avatar={me.avatar} name={me.name} size={28} highlightGold />
            ) : isSpectator ? (
              <span
                style={{
                  width: 28,
                  height: 28,
                  borderRadius: 999,
                  background: 'rgba(139, 92, 246, 0.22)',
                  border: '1px solid rgba(167, 139, 250, 0.5)',
                  display: 'inline-flex',
                  alignItems: 'center',
                  justifyContent: 'center',
                  color: '#c4b5fd',
                  flexShrink: 0,
                }}
              >
                <Eye size={14} />
              </span>
            ) : null}

            <div style={{ minWidth: 0 }}>
              <div style={{ display: 'flex', alignItems: 'center', gap: 6 }}>
                <span
                  style={{
                    fontWeight: 700,
                    fontSize: '0.84rem',
                    overflow: 'hidden',
                    textOverflow: 'ellipsis',
                    whiteSpace: 'nowrap',
                  }}
                >
                  {me?.name ?? roomState.spectatorName ?? '觀戰觀眾'}
                </span>
                {me && <PieceGem count={me.pieces} />}
                {isSpectator && (
                  <span
                    style={{
                      fontSize: '0.66rem',
                      fontWeight: 700,
                      padding: '1px 6px',
                      borderRadius: 999,
                      background: 'rgba(139, 92, 246, 0.24)',
                      color: '#ddd6fe',
                      border: '1px solid rgba(167, 139, 250, 0.45)',
                      whiteSpace: 'nowrap',
                      flexShrink: 0,
                    }}
                  >
                    觀戰席
                  </span>
                )}
              </div>
              <div style={{ fontSize: '0.68rem', color: 'var(--text-muted)', display: 'flex', gap: 6 }}>
                <span className="room-code">{roomState.roomCode}</span>
                {!connected ? (
                  <span style={{ color: 'var(--accent-crimson)' }}>· 重連中</span>
                ) : rttMs !== null ? (
                  <span className="font-mono tabular" style={{ opacity: 0.7 }}>
                    · {rttMs}ms
                  </span>
                ) : null}
              </div>
            </div>
          </div>

          <div style={{ display: 'flex', alignItems: 'center', gap: 6, flexShrink: 0 }}>
            {isSpectator && roomState.phase === 'LOBBY' && (
              <button
                id="btn-spectator-join-play"
                type="button"
                className="btn-dp-gold"
                style={{ minHeight: 32, padding: '4px 10px', fontSize: '0.74rem', borderRadius: 999 }}
                onClick={() =>
                  joinAsPlayer(
                    roomState.spectatorName || `玩家${Math.floor(1000 + Math.random() * 9000)}`,
                    AVATAR_EMOJIS[roomState.players.length % AVATAR_EMOJIS.length]
                  )
                }
              >
                加入參賽
              </button>
            )}
            {roomState.spectatorCount > 0 && (
              <span
                title="目前觀戰人數"
                style={{
                  display: 'inline-flex',
                  alignItems: 'center',
                  gap: 4,
                  padding: '4px 8px',
                  borderRadius: 999,
                  background: 'rgba(139, 92, 246, 0.16)',
                  border: '1px solid rgba(167, 139, 250, 0.32)',
                  color: '#ddd6fe',
                  fontSize: '0.72rem',
                  fontWeight: 700,
                }}
              >
                <Eye size={12} />
                <span className="tabular">{roomState.spectatorCount}</span>
              </span>
            )}
            {roomState.phase !== 'LOBBY' && (
              <button
                type="button"
                aria-label="參賽者席次"
                onClick={() => setStandingsOpen(true)}
                className="btn-dp-stone"
                style={{ minHeight: 32, padding: '4px 9px', fontSize: '0.74rem', borderRadius: 999 }}
              >
                <Users size={13} />
                <span>
                  {aliveCount}/{roomState.players.length}
                </span>
              </button>
            )}
            <button
              type="button"
              aria-label={isHostControl ? '控場與表情' : '表情與設定'}
              onClick={() => {
                soundEngine.play('click');
                setControlDrawerOpen(true);
              }}
              className="btn-dp-stone"
              style={{
                minHeight: 32,
                width: 32,
                padding: 0,
                borderRadius: 999,
                color: 'var(--gold-300)',
              }}
            >
              <SlidersHorizontal size={14} />
            </button>
            {showHeaderTimer && (
              <CircularTimerRing remainingSec={remainingSec} totalSec={totalSec} size={34} />
            )}
          </div>
        </div>
      </header>

      {roomState.announcement && roomState.phase === 'MATCH_PLAY' && (
        <div
          className="dp-match-announce"
          style={{
            textAlign: 'center',
            fontSize: '0.78rem',
            color: 'var(--text-secondary)',
            padding: '0 8px',
          }}
        >
          {roomState.announcement}
        </div>
      )}

      <div className={`dp-mobile-arena-grid ${allowWideStage ? 'wide-capable' : ''}`}>
        <main style={{ minWidth: 0 }}>{renderPrimaryStage()}</main>
      </div>

      <HostControlDrawer
        room={roomState}
        isHostControl={isHostControl}
        colorblind={colorblind}
        onToggleColorblind={toggleColorblind}
        muted={muted}
        onToggleMute={() => {
          const next = !muted;
          setMuted(next);
          soundEngine.setMuted(next);
        }}
        hideEmotes={hideEmotes}
        onToggleHideEmotes={() => setHideEmotes((v) => !v)}
        send={send}
        open={controlDrawerOpen}
        onOpenChange={setControlDrawerOpen}
        hideFloatingOnMobile
      />
    </div>
  );
};

export function App() {
  const [pathname, setPathname] = useState(() => window.location.pathname);

  useEffect(() => {
    const onPop = () => setPathname(window.location.pathname);
    window.addEventListener('popstate', onPop);
    return () => window.removeEventListener('popstate', onPop);
  }, []);

  const navigate = (nextPath: string) => {
    if (nextPath !== window.location.pathname) {
      window.history.pushState({}, '', nextPath);
      setPathname(nextPath);
      window.scrollTo({ top: 0, behavior: 'smooth' });
    }
  };

  const route = parseRoute(pathname);

  if (route.view === 'TV') {
    return (
      <RoomSessionShell
        key={`tv-${route.roomCode}`}
        roomCode={route.roomCode}
        mode="TV"
        onNavigate={navigate}
      />
    );
  }

  if (route.view === 'PLAYER') {
    return (
      <RoomSessionShell
        key={`player-${route.roomCode}`}
        roomCode={route.roomCode}
        mode="PLAYER"
        onNavigate={navigate}
      />
    );
  }

  return <LandingPage onNavigate={navigate} />;
}

export default App;
