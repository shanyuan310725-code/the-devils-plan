import React, { useEffect, useState } from 'react';
import { AnimatePresence, motion } from 'framer-motion';
import {
  Bot,
  Eye,
  FastForward,
  Monitor,
  Palette,
  RotateCcw,
  SlidersHorizontal,
  Smile,
  Volume2,
  VolumeX,
  X,
  Zap,
} from 'lucide-react';
import { EMOTE_CATALOG } from '../../shared/catalog.ts';
import type { ClientToServerMessage, EmoteEvent, ProjectedRoomView } from '../../shared/types.ts';
import { soundEngine } from '../audio/soundEngine.ts';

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
  const open = controlledOpen ?? internalOpen;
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
      if (e.key.toLowerCase() === 'h') {
        if (onOpenChange) {
          onOpenChange(!open);
        } else {
          setInternalOpen((v) => !v);
        }
      } else if (isHostControl && e.key.toLowerCase() === 'n' && room.phase !== 'LOBBY') {
        send({ type: 'HOST_NEXT_STEP' });
      }
    };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, [isHostControl, room.phase, send, open, onOpenChange]);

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
                width: 'min(340px, 88vw)',
                height: '100%',
                borderRadius: 16,
                padding: 20,
                display: 'flex',
                flexDirection: 'column',
                gap: 16,
                overflowY: 'auto',
              }}
            >
              <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center' }}>
                <div>
                  <div style={{ fontSize: '0.68rem', color: 'var(--text-muted)', letterSpacing: '0.12em' }}>
                    CONTROL PANEL
                  </div>
                  <strong className="font-display" style={{ fontSize: '1.02rem', color: 'var(--text-primary)' }}>
                    {isHostControl ? '主持人控場與偏好' : '即時表情與偏好'}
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

              <div style={{ display: 'flex', flexDirection: 'column', gap: 8 }}>
                <div style={{ fontSize: '0.74rem', color: 'var(--text-secondary)' }}>音訊與色弱輔助</div>
                <button
                  type="button"
                  className="btn-dp-secondary"
                  style={{ justifyContent: 'flex-start', padding: '10px 14px', fontSize: '0.84rem' }}
                  onClick={onToggleMute}
                >
                  {muted ? <VolumeX size={15} /> : <Volume2 size={15} />}
                  <span>{muted ? '音效與播報：已靜音' : '音效與播報：開啟'}</span>
                </button>
                <button
                  type="button"
                  className="btn-dp-secondary"
                  style={{ justifyContent: 'flex-start', padding: '10px 14px', fontSize: '0.84rem' }}
                  onClick={onToggleColorblind}
                >
                  <Palette size={15} />
                  <span>{colorblind ? '紅綠色弱友善模式：開' : '紅綠色弱友善模式：關'}</span>
                </button>
                <button
                  type="button"
                  className="btn-dp-secondary"
                  style={{ justifyContent: 'flex-start', padding: '10px 14px', fontSize: '0.84rem' }}
                  onClick={onToggleHideEmotes}
                >
                  <Eye size={15} />
                  <span>{hideEmotes ? '隱藏他人表情：開' : '顯示他人表情：開'}</span>
                </button>
              </div>

              {isHostControl && (
                <div
                  style={{
                    marginTop: 4,
                    paddingTop: 14,
                    borderTop: '1px solid var(--border-stone)',
                    display: 'flex',
                    flexDirection: 'column',
                    gap: 8,
                  }}
                >
                  <div style={{ fontSize: '0.74rem', color: 'var(--gold-300)', fontWeight: 700 }}>
                    控場操作（H 開關 · N 下一步）
                  </div>
                  {room.phase !== 'LOBBY' && (
                    <>
                      <button
                        type="button"
                        className="btn-dp-primary"
                        style={{ minHeight: 42, fontSize: '0.86rem' }}
                        onClick={() => {
                          send({ type: 'HOST_NEXT_STEP' });
                          setOpen(false);
                        }}
                      >
                        <FastForward size={15} />
                        <span>推進至下一階段</span>
                      </button>
                      <button
                        type="button"
                        className="btn-dp-secondary"
                        style={{ justifyContent: 'flex-start', padding: '10px 14px', fontSize: '0.84rem' }}
                        onClick={() => {
                          send({ type: 'HOST_FORCE_TIMEOUT' });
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
                      style={{ justifyContent: 'flex-start', padding: '10px 14px', fontSize: '0.84rem' }}
                      onClick={() => send({ type: 'ADD_BOT' })}
                    >
                      <Bot size={15} />
                      <span>新增機器人玩家</span>
                    </button>
                  )}
                  <a
                    href={`/tv/${room.roomCode}`}
                    target="_blank"
                    rel="noreferrer"
                    className="btn-dp-secondary"
                    style={{
                      textDecoration: 'none',
                      justifyContent: 'flex-start',
                      padding: '10px 14px',
                      fontSize: '0.84rem',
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
                        padding: '10px 14px',
                        fontSize: '0.84rem',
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
