import React, { useEffect, useState } from 'react';
import { AnimatePresence, motion } from 'framer-motion';
import {
  Bot,
  Crown,
  Eye,
  FastForward,
  Mic,
  MicOff,
  Monitor,
  Music,
  Palette,
  Pause,
  Play,
  RotateCcw,
  SlidersHorizontal,
  Smile,
  UserCheck,
  Volume2,
  VolumeX,
  X,
  Zap,
} from 'lucide-react';
import { EMOTE_CATALOG } from '../../shared/catalog.ts';
import type { ClientToServerMessage, EmoteEvent, ProjectedRoomView } from '../../shared/types.ts';
import { type AudioPrefs, soundEngine } from '../audio/soundEngine.ts';

interface HostDrawerProps {
  room: ProjectedRoomView;
  isHostControl: boolean;
  colorblind: boolean;
  onToggleColorblind: () => void;
  muted: boolean;
  onToggleMute: () => void;
  hideEmotes: boolean;
  onToggleHideEmotes: () => void;
  send: (msg: ClientToServerMessage) => void;
  open?: boolean;
  onOpenChange?: (open: boolean) => void;
  hideFloatingOnMobile?: boolean;
}

export const HostControlDrawer: React.FC<HostDrawerProps> = ({
  room,
  isHostControl,
  colorblind,
  onToggleColorblind,
  muted,
  onToggleMute,
  hideEmotes,
  onToggleHideEmotes,
  send,
  open: controlledOpen,
  onOpenChange,
  hideFloatingOnMobile = false,
}) => {
  const [internalOpen, setInternalOpen] = useState(false);
  const [audioPrefs, setAudioPrefs] = useState<AudioPrefs>(() => soundEngine.getPrefs());
  const open = controlledOpen ?? internalOpen;

  useEffect(() => soundEngine.subscribe(setAudioPrefs), []);

  const setOpen = (next: boolean | ((prev: boolean) => boolean)) => {
    const resolved = typeof next === 'function' ? next(open) : next;
    if (onOpenChange) {
      onOpenChange(resolved);
    } else {
      setInternalOpen(resolved);
    }
  };

  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      if (e.target instanceof HTMLInputElement || e.target instanceof HTMLTextAreaElement) return;
      const k = e.key.toLowerCase();
      if (k === 'h') {
        if (onOpenChange) {
          onOpenChange(!open);
        } else {
          setInternalOpen((v) => !v);
        }
      } else if (isHostControl && k === 'p' && room.phase !== 'LOBBY' && room.phase !== 'FINAL') {
        send({ type: 'HOST_TOGGLE_PAUSE', paused: !room.paused });
      } else if (isHostControl && k === 'n' && room.phase !== 'LOBBY') {
        send({ type: 'HOST_NEXT_STEP', expectedPhase: room.phase });
      }
    };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, [isHostControl, room.phase, room.paused, send, open, onOpenChange]);

  const manageablePlayers = room.players.filter((p) => !p.isHost && (!p.isBot || p.wasHuman));
  const canPausePhase = room.phase !== 'LOBBY' && room.phase !== 'FINAL';

  return (
    <>
      <button
        id="btn-toggle-control-drawer"
        type="button"
        onClick={() => {
          soundEngine.play('click');
          setOpen((v) => !v);
        }}
        className={`dp-float-pill ${hideFloatingOnMobile ? 'dp-hide-mobile' : ''}`}
        style={{
          position: 'fixed',
          right: 14,
          bottom: 'max(14px, env(safe-area-inset-bottom))',
          zIndex: 70,
          padding: '8px 14px',
          color: 'var(--text-primary)',
          fontWeight: 600,
          fontSize: '0.78rem',
          cursor: 'pointer',
          display: 'flex',
          alignItems: 'center',
          gap: 7,
        }}
      >
        {isHostControl ? (
          <SlidersHorizontal size={14} color="var(--gold-300)" />
        ) : (
          <Smile size={14} color="var(--gold-300)" />
        )}
        <span>{isHostControl ? '控場／表情' : '表情／設定'}</span>
      </button>

      <AnimatePresence>
        {open && (
          <motion.div
            initial={{ opacity: 0 }}
            animate={{ opacity: 1 }}
            exit={{ opacity: 0 }}
            onClick={() => setOpen(false)}
            style={{
              position: 'fixed',
              inset: 0,
              background: 'rgba(5, 5, 10, 0.68)',
              backdropFilter: 'blur(6px)',
              WebkitBackdropFilter: 'blur(6px)',
              zIndex: 85,
              display: 'flex',
              justifyContent: 'flex-end',
              padding: '12px 12px 12px 0',
            }}
          >
            <motion.aside
              initial={{ x: '100%' }}
              animate={{ x: 0 }}
              exit={{ x: '100%' }}
              transition={{ type: 'spring', stiffness: 380, damping: 34 }}
              onClick={(e) => e.stopPropagation()}
              className="dp-glass-drawer"
              style={{
                width: 'min(350px, 90vw)',
                height: '100%',
                borderRadius: 16,
                padding: 18,
                display: 'flex',
                flexDirection: 'column',
                gap: 14,
                overflowY: 'auto',
              }}
            >
              <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center' }}>
                <div>
                  <div style={{ fontSize: '0.68rem', color: 'var(--text-muted)', letterSpacing: '0.12em' }}>
                    CONTROL PANEL
                  </div>
                  <strong className="font-display" style={{ fontSize: '1.02rem', color: 'var(--text-primary)' }}>
                    {isHostControl ? '主持人控場與音訊' : '即時表情與音訊'}
                  </strong>
                </div>
                <button
                  type="button"
                  className="btn-dp-secondary"
                  aria-label="關閉控場抽屜"
                  style={{ minHeight: 32, width: 32, padding: 0, borderRadius: 9 }}
                  onClick={() => setOpen(false)}
                >
                  <X size={15} />
                </button>
              </div>

              <div>
                <div style={{ fontSize: '0.74rem', color: 'var(--text-secondary)', marginBottom: 8 }}>
                  快捷表情互動
                </div>
                <div style={{ display: 'grid', gridTemplateColumns: 'repeat(5, 1fr)', gap: 6 }}>
                  {EMOTE_CATALOG.map((em) => (
                    <button
                      key={em.id}
                      type="button"
                      title={em.label}
                      aria-label={em.label}
                      className="btn-dp-secondary"
                      style={{ minHeight: 40, padding: 4, fontSize: '1.15rem', borderRadius: 10 }}
                      onClick={() => {
                        soundEngine.play('click');
                        send({ type: 'SEND_EMOTE', emote: em.id });
                      }}
                    >
                      {em.emoji}
                    </button>
                  ))}
                </div>
              </div>

              {/* 3-Channel Independent Audio Mixer (BGM / SFX / TTS) */}
              <div className="dp-audio-mixer">
                <div className="dp-mixer-head">
                  <span style={{ fontSize: '0.74rem', color: 'var(--text-secondary)', fontWeight: 700 }}>
                    獨立音訊控盤
                  </span>
                  <button
                    type="button"
                    className="dp-mixer-mute-pill"
                    data-muted={muted ? 'true' : undefined}
                    onClick={onToggleMute}
                  >
                    {muted ? <VolumeX size={13} /> : <Volume2 size={13} />}
                    <span>{muted ? '已全靜音' : '全部靜音'}</span>
                  </button>
                </div>

                {/* Channel 1: BGM */}
                <div className="dp-mixer-row" data-off={muted || !audioPrefs.bgmEnabled ? 'true' : undefined}>
                  <button
                    type="button"
                    className="dp-mixer-ch-btn"
                    aria-label="切換背景配樂"
                    onClick={() => soundEngine.updatePrefs({ bgmEnabled: !audioPrefs.bgmEnabled })}
                  >
                    <Music size={14} />
                    <span>配樂</span>
                  </button>
                  <input
                    type="range"
                    className="dp-mixer-slider"
                    min={0}
                    max={100}
                    step={5}
                    aria-label="背景配樂音量"
                    disabled={muted || !audioPrefs.bgmEnabled}
                    value={Math.round(audioPrefs.bgmVolume * 100)}
                    onChange={(e) =>
                      soundEngine.updatePrefs({ bgmVolume: Number(e.target.value) / 100 })
                    }
                  />
                  <span className="dp-mixer-pct font-mono tabular">
                    {muted || !audioPrefs.bgmEnabled ? '關' : `${Math.round(audioPrefs.bgmVolume * 100)}%`}
                  </span>
                </div>

                {/* Channel 2: SFX */}
                <div className="dp-mixer-row" data-off={muted || !audioPrefs.sfxEnabled ? 'true' : undefined}>
                  <button
                    type="button"
                    className="dp-mixer-ch-btn"
                    aria-label="切換互動音效"
                    onClick={() => {
                      const next = !audioPrefs.sfxEnabled;
                      soundEngine.updatePrefs({ sfxEnabled: next });
                      if (next) soundEngine.play('click');
                    }}
                  >
                    {audioPrefs.sfxEnabled ? <Volume2 size={14} /> : <VolumeX size={14} />}
                    <span>音效</span>
                  </button>
                  <input
                    type="range"
                    className="dp-mixer-slider"
                    min={0}
                    max={100}
                    step={5}
                    aria-label="互動音效音量"
                    disabled={muted || !audioPrefs.sfxEnabled}
                    value={Math.round(audioPrefs.sfxVolume * 100)}
                    onChange={(e) =>
                      soundEngine.updatePrefs({ sfxVolume: Number(e.target.value) / 100 })
                    }
                  />
                  <span className="dp-mixer-pct font-mono tabular">
                    {muted || !audioPrefs.sfxEnabled ? '關' : `${Math.round(audioPrefs.sfxVolume * 100)}%`}
                  </span>
                </div>

                {/* Channel 3: TTS */}
                <div className="dp-mixer-row" data-off={muted || !audioPrefs.ttsEnabled ? 'true' : undefined}>
                  <button
                    type="button"
                    className="dp-mixer-ch-btn"
                    aria-label="切換語音播報"
                    onClick={() => soundEngine.updatePrefs({ ttsEnabled: !audioPrefs.ttsEnabled })}
                  >
                    {audioPrefs.ttsEnabled ? <Mic size={14} /> : <MicOff size={14} />}
                    <span>播報</span>
                  </button>
                  <input
                    type="range"
                    className="dp-mixer-slider"
                    min={0}
                    max={100}
                    step={5}
                    aria-label="語音播報音量"
                    disabled={muted || !audioPrefs.ttsEnabled}
                    value={Math.round(audioPrefs.ttsVolume * 100)}
                    onChange={(e) =>
                      soundEngine.updatePrefs({ ttsVolume: Number(e.target.value) / 100 })
                    }
                  />
                  <span className="dp-mixer-pct font-mono tabular">
                    {muted || !audioPrefs.ttsEnabled ? '關' : `${Math.round(audioPrefs.ttsVolume * 100)}%`}
                  </span>
                </div>
              </div>

              <div style={{ display: 'flex', flexDirection: 'column', gap: 7 }}>
                <button
                  id="btn-toggle-colorblind"
                  type="button"
                  aria-pressed={colorblind}
                  className="btn-dp-secondary"
                  style={{
                    justifyContent: 'space-between',
                    padding: '9px 13px',
                    fontSize: '0.82rem',
                    borderColor: colorblind ? 'rgba(56, 189, 248, 0.65)' : undefined,
                    background: colorblind ? 'rgba(56, 189, 248, 0.14)' : undefined,
                  }}
                  onClick={() => {
                    soundEngine.play('click');
                    onToggleColorblind();
                  }}
                >
                  <span style={{ display: 'inline-flex', alignItems: 'center', gap: 8 }}>
                    <Palette size={15} color={colorblind ? '#38bdf8' : undefined} />
                    <span>紅綠色弱友善模式</span>
                  </span>
                  <span
                    style={{
                      fontSize: '0.72rem',
                      fontWeight: 700,
                      padding: '2px 8px',
                      borderRadius: 999,
                      background: colorblind ? 'rgba(56, 189, 248, 0.25)' : 'rgba(255, 255, 255, 0.08)',
                      color: colorblind ? '#7dd3fc' : 'var(--text-muted)',
                    }}
                  >
                    {colorblind ? '已開啟' : '關閉'}
                  </span>
                </button>
                <button
                  type="button"
                  className="btn-dp-secondary"
                  style={{ justifyContent: 'flex-start', padding: '9px 13px', fontSize: '0.82rem' }}
                  onClick={onToggleHideEmotes}
                >
                  <Eye size={15} />
                  <span>{hideEmotes ? '隱藏他人表情：開' : '顯示他人表情：開'}</span>
                </button>
              </div>

              {isHostControl && (
                <div
                  style={{
                    marginTop: 2,
                    paddingTop: 12,
                    borderTop: '1px solid var(--border-stone)',
                    display: 'flex',
                    flexDirection: 'column',
                    gap: 8,
                  }}
                >
                  <div style={{ fontSize: '0.74rem', color: 'var(--gold-300)', fontWeight: 700 }}>
                    控場操作（H 開關 · P 暫停 · N 下一步）
                  </div>
                  {canPausePhase && (
                    <button
                      type="button"
                      className={room.paused ? 'btn-dp-gold' : 'btn-dp-secondary'}
                      style={{ minHeight: 42, fontSize: '0.86rem', justifyContent: 'center' }}
                      onClick={() => {
                        soundEngine.play('lock');
                        send({ type: 'HOST_TOGGLE_PAUSE', paused: !room.paused });
                        setOpen(false);
                      }}
                    >
                      {room.paused ? <Play size={15} /> : <Pause size={15} />}
                      <span>{room.paused ? '繼續賽局（解除暫停）' : '暫停賽局（凍結倒數）'}</span>
                    </button>
                  )}
                  {room.phase !== 'LOBBY' && (
                    <>
                      <button
                        type="button"
                        className="btn-dp-primary"
                        style={{ minHeight: 42, fontSize: '0.86rem' }}
                        onClick={() => {
                          send({ type: 'HOST_NEXT_STEP', expectedPhase: room.phase });
                          setOpen(false);
                        }}
                      >
                        <FastForward size={15} />
                        <span>推進至下一階段</span>
                      </button>
                      <button
                        type="button"
                        className="btn-dp-secondary"
                        style={{ justifyContent: 'flex-start', padding: '9px 13px', fontSize: '0.82rem' }}
                        onClick={() => {
                          send({ type: 'HOST_FORCE_TIMEOUT', expectedPhase: room.phase });
                          setOpen(false);
                        }}
                      >
                        <Zap size={15} />
                        <span>強制結束倒數並結算</span>
                      </button>
                    </>
                  )}
                  {room.phase === 'LOBBY' && (
                    <button
                      type="button"
                      className="btn-dp-secondary"
                      style={{ justifyContent: 'flex-start', padding: '9px 13px', fontSize: '0.82rem' }}
                      onClick={() => send({ type: 'ADD_BOT' })}
                    >
                      <Bot size={15} />
                      <span>新增機器人玩家</span>
                    </button>
                  )}

                  {/* Mid-game Player Management: AI Takeover & Host Transfer */}
                  {manageablePlayers.length > 0 && (
                    <div className="dp-host-roster-box">
                      <div style={{ fontSize: '0.72rem', color: 'var(--text-secondary)', fontWeight: 700 }}>
                        真人成員託管與房主移交
                      </div>
                      <div className="dp-host-roster-list">
                        {manageablePlayers.map((pl) => (
                          <div key={pl.id} className="dp-host-roster-row">
                            <div className="dp-host-roster-who">
                              <span
                                className="dp-host-roster-dot"
                                data-state={pl.isBot ? 'bot' : pl.connected ? 'on' : 'off'}
                                aria-hidden="true"
                              />
                              <span className="dp-host-roster-name">{pl.name}</span>
                              <span className="dp-host-roster-tag">
                                {pl.isBot ? 'AI 託管' : pl.connected ? '在線' : '離線'}
                              </span>
                            </div>
                            <div className="dp-host-roster-acts">
                              <button
                                type="button"
                                className="dp-mini-op-btn"
                                data-active={pl.isBot ? 'true' : undefined}
                                title={pl.isBot ? '恢復真人控制' : '由 AI 暫時代打'}
                                onClick={() => {
                                  soundEngine.play('click');
                                  send({ type: 'HOST_TOGGLE_PLAYER_BOT', targetId: pl.id });
                                }}
                              >
                                {pl.isBot ? <UserCheck size={12} /> : <Bot size={12} />}
                                <span>{pl.isBot ? '恢復真人' : 'AI 接管'}</span>
                              </button>
                              {!pl.isBot && pl.connected && (
                                <button
                                  type="button"
                                  className="dp-mini-op-btn"
                                  title="移交房主權限"
                                  aria-label={`移交房主給 ${pl.name}`}
                                  onClick={() => {
                                    soundEngine.play('lock');
                                    send({ type: 'HOST_TRANSFER', targetId: pl.id });
                                  }}
                                >
                                  <Crown size={12} />
                                </button>
                              )}
                            </div>
                          </div>
                        ))}
                      </div>
                    </div>
                  )}

                  <a
                    href={`/tv/${room.roomCode}`}
                    target="_blank"
                    rel="noreferrer"
                    className="btn-dp-secondary"
                    style={{
                      textDecoration: 'none',
                      justifyContent: 'flex-start',
                      padding: '9px 13px',
                      fontSize: '0.82rem',
                    }}
                  >
                    <Monitor size={15} />
                    <span>開啟大螢幕舞台 (/tv/{room.roomCode})</span>
                  </a>
                  {room.phase !== 'LOBBY' && (
                    <button
                      type="button"
                      className="btn-dp-secondary"
                      style={{
                        justifyContent: 'flex-start',
                        padding: '9px 13px',
                        fontSize: '0.82rem',
                        color: 'var(--accent-crimson)',
                        borderColor: 'rgba(225, 29, 72, 0.35)',
                      }}
                      onClick={() => {
                        send({ type: 'HOST_RESET_LOBBY' });
                        setOpen(false);
                      }}
                    >
                      <RotateCcw size={15} />
                      <span>結束本局返回大廳</span>
                    </button>
                  )}
                </div>
              )}
            </motion.aside>
          </motion.div>
        )}
      </AnimatePresence>
    </>
  );
};

export const FloatingEmoteLayer: React.FC<{ emotes: EmoteEvent[]; hidden: boolean }> = ({
  emotes,
  hidden,
}) => {
  if (hidden || emotes.length === 0) return null;
  const recent = emotes.slice(-4);
  return (
    <div
      style={{
        position: 'fixed',
        top: 72,
        right: 14,
        zIndex: 65,
        display: 'flex',
        flexDirection: 'column',
        gap: 6,
        pointerEvents: 'none',
      }}
    >
      <AnimatePresence>
        {recent.map((ev) => {
          const meta = EMOTE_CATALOG.find((e) => e.id === ev.emote);
          return (
            <motion.div
              key={ev.id}
              initial={{ opacity: 0, y: 12, scale: 0.92 }}
              animate={{ opacity: 1, y: 0, scale: 1 }}
              exit={{ opacity: 0, y: -12 }}
              className="dp-float-pill"
              style={{
                padding: '5px 12px',
                fontSize: '0.78rem',
                display: 'flex',
                alignItems: 'center',
                gap: 6,
              }}
            >
              <span style={{ fontSize: '1.04rem' }}>{meta?.emoji ?? '✨'}</span>
              <span style={{ fontWeight: 600 }}>{ev.playerName}</span>
            </motion.div>
          );
        })}
      </AnimatePresence>
    </div>
  );
};
