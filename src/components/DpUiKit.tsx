import React from 'react';
import { AnimatePresence, motion } from 'framer-motion';
import {
  Blend,
  Blocks,
  Box,
  CheckCircle2,
  CircleDot,
  Coins,
  Crosshair,
  Crown,
  Dices,
  Flag,
  GitBranch,
  Grid3x3,
  HelpCircle,
  KeyRound,
  Layers,
  LayoutGrid,
  Lock,
  PiggyBank,
  Scale,
  Spade,
  Sparkles,
  Target,
  Triangle,
  Waypoints,
  Weight,
  X,
} from 'lucide-react';
import type { CatalogGameId, PlayerProfile } from '../../shared/types.ts';

export const GameLucideIcon: React.FC<{ gameId: CatalogGameId; size?: number }> = ({
  gameId,
  size = 21,
}) => {
  const props = { size, strokeWidth: 1.85 };
  switch (gameId) {
    case 'rectangle_count':
      return <LayoutGrid {...props} />;
    case 'russian_roulette':
      return <Crosshair {...props} />;
    case 'memory_poker':
      return <Spade {...props} />;
    case 'heavy_13':
      return <Weight {...props} />;
    case 'cube_count':
      return <Box {...props} />;
    case 'remove_one':
      return <Layers {...props} />;
    case 'equation_pyramid':
      return <Triangle {...props} />;
    case 'golden_appraiser':
      return <Coins {...props} />;
    case 'ultimate_quiz':
      return <HelpCircle {...props} />;
    case 'wall_go':
      return <Grid3x3 {...props} />;
    case 'traffic_light':
      return <CircleDot {...props} />;
    case 'secret_code':
      return <KeyRound {...props} />;
    case 'fence_loop':
      return <Waypoints {...props} />;
    case 'world_flags':
      return <Flag {...props} />;
    case 'equation_hilo':
      return <Scale {...props} />;
    case 'hit_stay':
      return <Dices {...props} />;
    case 'piggy_bank':
      return <PiggyBank {...props} />;
    case 'hidden_word':
      return <Sparkles {...props} />;
    case 'equation_tower':
      return <Blocks {...props} />;
    case 'gradation':
      return <Blend {...props} />;
    case 'point_gomoku':
      return <Target {...props} />;
    case 'card_janggi':
      return <Crown {...props} />;
    case 'color_link':
      return <GitBranch {...props} />;
    case 'symmetry_puzzle':
      return <Blend {...props} />;
  }
};

export const PieceGem: React.FC<{ count: number; large?: boolean }> = ({ count, large }) => (
  <span
    className="piece-chip"
    style={
      large
        ? { padding: '4px 11px', fontSize: '0.88rem', gap: 6 }
        : undefined
    }
  >
    <svg width={large ? 14 : 11} height={large ? 14 : 11} viewBox="0 0 16 16" fill="none">
      <polygon points="8,1 15,8 8,15 1,8" fill="#ebd089" stroke="#8e6b23" strokeWidth="1.2" />
      <polygon points="8,1 15,8 8,8" fill="#fbf1d4" opacity="0.65" />
      <polygon points="8,8 15,8 8,15" fill="#b2872e" opacity="0.7" />
    </svg>
    <span>{count}</span>
  </span>
);

export const CrackedStoneCipherBanner: React.FC = () => (
  <div style={{ width: '100%', maxWidth: 460, margin: '8px auto 12px' }}>
    <svg
      viewBox="0 0 460 96"
      style={{ width: '100%', height: 'auto', display: 'block', filter: 'drop-shadow(0 10px 24px rgba(0,0,0,0.6))' }}
    >
      <defs>
        <linearGradient id="slabLeft" x1="0" y1="0" x2="1" y2="1">
          <stop offset="0%" stopColor="#2c2938" />
          <stop offset="55%" stopColor="#211e2b" />
          <stop offset="100%" stopColor="#181520" />
        </linearGradient>
        <linearGradient id="slabRight" x1="0" y1="0" x2="1" y2="1">
          <stop offset="0%" stopColor="#272433" />
          <stop offset="100%" stopColor="#17141f" />
        </linearGradient>
      </defs>

      {/* Left Stone Half */}
      <polygon
        points="16,14 270,12 260,30 274,48 258,66 271,84 18,83 13,48"
        fill="url(#slabLeft)"
        stroke="rgba(218,176,82,0.18)"
        strokeWidth="1"
      />
      {/* Right Stone Half (Separated by Jagged Rift) */}
      <polygon
        points="281,13 444,15 447,50 442,83 282,84 269,66 285,48 271,30"
        fill="url(#slabRight)"
        stroke="rgba(218,176,82,0.16)"
        strokeWidth="1"
      />

      {/* Faint Engraved Cipher Glyphs on Stone */}
      <g stroke="rgba(235, 208, 137, 0.22)" strokeWidth="1.4" fill="none">
        {/* Hourglass Glyph */}
        <polygon points="56,31 76,31 66,48 76,65 56,65 66,48" />
        <line x1="53" y1="28" x2="79" y2="28" />
        <line x1="53" y1="68" x2="79" y2="68" />

        {/* Octahedron Piece Glyph */}
        <polygon points="138,28 156,48 138,68 120,48" />
        <line x1="138" y1="28" x2="138" y2="68" />
        <line x1="120" y1="48" x2="156" y2="48" />

        {/* Pyramid Cipher Glyph */}
        <polygon points="210,30 228,65 192,65" />
        <circle cx="210" cy="52" r="5" />

        {/* Right Slab Geometric Cipher */}
        <circle cx="338" cy="48" r="17" strokeDasharray="3 3" />
        <polygon points="338,35 350,55 326,55" />
        <rect x="386" y="34" width="26" height="26" transform="rotate(45 399 47)" />
      </g>

      {/* Stone Dust Speckles around Rift */}
      <g fill="rgba(235,208,137,0.34)">
        <circle cx="264" cy="20" r="1.2" />
        <circle cx="279" cy="39" r="1.5" />
        <circle cx="262" cy="57" r="1.1" />
        <circle cx="276" cy="76" r="1.4" />
        <circle cx="250" cy="86" r="1" />
        <circle cx="292" cy="87" r="1.2" />
      </g>
    </svg>
  </div>
);

export const CircularTimerRing: React.FC<{
  remainingSec: number | null;
  totalSec?: number;
  size?: number;
}> = ({ remainingSec, totalSec = 30, size = 44 }) => {
  if (remainingSec === null) return null;
  const stroke = 3.4;
  const r = (size - stroke * 2) / 2;
  const circ = 2 * Math.PI * r;
  const ratio = Math.max(0, Math.min(1, remainingSec / Math.max(1, totalSec)));
  const offset = circ * (1 - ratio);
  const urgent = remainingSec <= 5;

  return (
    <div
      style={{
        position: 'relative',
        width: size,
        height: size,
        display: 'inline-flex',
        alignItems: 'center',
        justifyContent: 'center',
        flexShrink: 0,
      }}
    >
      <svg width={size} height={size} style={{ transform: 'rotate(-90deg)' }}>
        <circle
          cx={size / 2}
          cy={size / 2}
          r={r}
          fill="rgba(12,9,20,0.75)"
          stroke="rgba(255,255,255,0.1)"
          strokeWidth={stroke}
        />
        <circle
          cx={size / 2}
          cy={size / 2}
          r={r}
          fill="none"
          stroke={urgent ? 'var(--accent-crimson)' : 'var(--gold-300)'}
          strokeWidth={stroke}
          strokeLinecap="round"
          strokeDasharray={circ}
          strokeDashoffset={offset}
          style={{ transition: 'stroke-dashoffset 0.25s linear, stroke 0.2s ease' }}
        />
      </svg>
      <span
        className="font-mono tabular"
        style={{
          position: 'absolute',
          fontSize: size >= 54 ? '1rem' : '0.76rem',
          fontWeight: 800,
          color: urgent ? 'var(--accent-crimson)' : 'var(--gold-100)',
        }}
      >
        {remainingSec}
      </span>
    </div>
  );
};

export const AvatarBubble: React.FC<{
  avatar: string;
  name: string;
  size?: number;
  highlightGold?: boolean;
  ready?: boolean;
}> = ({ avatar, name, size = 34, highlightGold, ready }) => (
  <div style={{ position: 'relative', width: size, height: size, flexShrink: 0 }}>
    <div
      style={{
        width: size,
        height: size,
        borderRadius: '50%',
        overflow: 'hidden',
        background: 'linear-gradient(145deg, #27203d, #151024)',
        border: highlightGold
          ? '2px solid var(--gold-300)'
          : '1.5px solid rgba(202, 190, 236, 0.25)',
        boxShadow: highlightGold ? '0 0 12px rgba(235, 208, 137, 0.45)' : undefined,
        display: 'flex',
        alignItems: 'center',
        justifyContent: 'center',
        fontSize: size * 0.52,
      }}
    >
      {avatar.startsWith('data:image') ? (
        <img
          src={avatar}
          alt={name}
          style={{ width: '100%', height: '100%', objectFit: 'cover' }}
        />
      ) : (
        avatar
      )}
    </div>
    {ready && (
      <span
        style={{
          position: 'absolute',
          right: -3,
          bottom: -3,
          width: 15,
          height: 15,
          borderRadius: '50%',
          background: '#0b0813',
          color: 'var(--accent-emerald)',
          display: 'flex',
          alignItems: 'center',
          justifyContent: 'center',
        }}
      >
        <CheckCircle2 size={14} />
      </span>
    )}
  </div>
);

/**
 * Horizontal Compact Player Seat Status Bar (Always visible above mobile game boards!)
 */
export const PlayerSeatStrip: React.FC<{
  players: PlayerProfile[];
  participantIds?: string[];
  readyIds?: string[];
  activeTurnId?: string | null;
  selfId?: string | null;
}> = ({ players, participantIds, readyIds = [], activeTurnId, selfId }) => {
  const list = participantIds
    ? players.filter((p) => participantIds.includes(p.id))
    : players;

  return (
    <div className="player-seat-strip" aria-label="場上玩家狀態列">
      {list.map((p) => {
        const isTurn = activeTurnId === p.id;
        const isReady = readyIds.includes(p.id);
        const isMe = selfId === p.id;
        return (
          <motion.div
            layout
            key={p.id}
            style={{
              display: 'inline-flex',
              alignItems: 'center',
              gap: 8,
              padding: '5px 10px 5px 6px',
              borderRadius: 999,
              background: isTurn
                ? 'rgba(207, 165, 74, 0.2)'
                : isMe
                ? 'rgba(56, 189, 248, 0.12)'
                : 'rgba(24, 19, 38, 0.88)',
              border: isTurn
                ? '1.5px solid var(--gold-300)'
                : isMe
                ? '1px solid rgba(56, 189, 248, 0.42)'
                : '1px solid var(--border-stone)',
              flexShrink: 0,
              opacity: p.connected ? 1 : 0.45,
            }}
          >
            <AvatarBubble
              avatar={p.avatar}
              name={p.name}
              size={28}
              highlightGold={isTurn}
              ready={isReady}
            />
            <span style={{ fontSize: '0.78rem', fontWeight: 800, whiteSpace: 'nowrap' }}>
              {p.name}
            </span>
            <PieceGem count={p.pieces} />
          </motion.div>
        );
      })}
    </div>
  );
};

/**
 * Rich Vertical Standings Sidebar for Desktop Wide Mode & Big-Screen TV Host Stage
 */
export const PlayerStandingsSidebar: React.FC<{
  players: PlayerProfile[];
  readyIds?: string[];
  activeTurnId?: string | null;
  selfId?: string | null;
  day: number;
  announcement?: string | null;
  hideHeader?: boolean;
}> = ({ players, readyIds = [], activeTurnId, selfId, day, announcement, hideHeader = false }) => {
  const sorted = [...players].sort((a, b) => {
    const zoneOrder = { LIVING: 0, PRISON: 1, EXILE: 2 };
    if (zoneOrder[a.zone] !== zoneOrder[b.zone]) {
      return zoneOrder[a.zone] - zoneOrder[b.zone];
    }
    return b.pieces - a.pieces || b.mainWins - a.mainWins;
  });

  return (
    <aside
      style={{ display: 'flex', flexDirection: 'column', gap: 12 }}
    >
      {!hideHeader && (
        <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center' }}>
          <span className="font-display" style={{ fontSize: '0.88rem', fontWeight: 700, color: 'var(--text-primary)' }}>
            DAY {day} · 參賽者席次
          </span>
          <span style={{ fontSize: '0.74rem', color: 'var(--text-secondary)' }}>
            存活 {players.filter((p) => p.zone !== 'EXILE').length} / {players.length}
          </span>
        </div>
      )}

      {announcement && (
        <div
          style={{
            padding: '9px 12px',
            borderRadius: 10,
            background: 'rgba(139, 92, 246, 0.1)',
            border: '1px solid rgba(139, 92, 246, 0.24)',
            fontSize: '0.78rem',
            color: 'var(--text-primary)',
            lineHeight: 1.55,
          }}
        >
          {announcement}
        </div>
      )}

      <div style={{ display: 'flex', flexDirection: 'column', gap: 7, maxHeight: '68dvh', overflowY: 'auto' }}>
        {sorted.map((p, idx) => {
          const isTurn = activeTurnId === p.id;
          const isReady = readyIds.includes(p.id);
          const isMe = selfId === p.id;
          return (
            <motion.div
              layout
              transition={{ type: 'spring', stiffness: 360, damping: 30 }}
              key={p.id}
              style={{
                display: 'flex',
                alignItems: 'center',
                justifyContent: 'space-between',
                gap: 8,
                padding: '8px 10px',
                borderRadius: 11,
                background: isTurn
                  ? 'rgba(214, 180, 106, 0.14)'
                  : isMe
                  ? 'rgba(139, 92, 246, 0.14)'
                  : 'rgba(255, 255, 255, 0.03)',
                border: isTurn
                  ? '1px solid rgba(214, 180, 106, 0.45)'
                  : isMe
                  ? '1px solid rgba(139, 92, 246, 0.35)'
                  : '1px solid rgba(255, 255, 255, 0.06)',
                opacity: p.zone === 'EXILE' ? 0.48 : 1,
              }}
            >
              <div style={{ display: 'flex', alignItems: 'center', gap: 8, minWidth: 0 }}>
                <span
                  className="font-mono"
                  style={{ fontSize: '0.74rem', color: 'var(--text-muted)', width: 18 }}
                >
                  {idx + 1}
                </span>
                <AvatarBubble
                  avatar={p.avatar}
                  name={p.name}
                  size={30}
                  highlightGold={isTurn}
                  ready={isReady}
                />
                <div style={{ minWidth: 0 }}>
                  <div
                    style={{
                      fontSize: '0.84rem',
                      fontWeight: 800,
                      overflow: 'hidden',
                      textOverflow: 'ellipsis',
                      whiteSpace: 'nowrap',
                    }}
                  >
                    {p.name}
                  </div>
                  <div style={{ display: 'flex', alignItems: 'center', gap: 5, marginTop: 2 }}>
                    <span
                      className={`zone-pill ${
                        p.zone === 'LIVING' ? 'living' : p.zone === 'PRISON' ? 'prison' : 'exile'
                      }`}
                    >
                      {p.zone === 'LIVING' ? '生活棟' : p.zone === 'PRISON' ? '監獄棟' : '淘汰'}
                    </span>
                  </div>
                </div>
              </div>
              <PieceGem count={p.pieces} />
            </motion.div>
          );
        })}
      </div>
    </aside>
  );
};

export const DpModal: React.FC<{
  open: boolean;
  onClose: () => void;
  title: string;
  subtitle?: string;
  children: React.ReactNode;
}> = ({ open, onClose, title, subtitle, children }) => (
  <AnimatePresence>
    {open && (
      <motion.div
        initial={{ opacity: 0 }}
        animate={{ opacity: 1 }}
        exit={{ opacity: 0 }}
        transition={{ duration: 0.16 }}
        onClick={onClose}
        style={{
          position: 'fixed',
          inset: 0,
          background: 'rgba(5, 5, 10, 0.78)',
          backdropFilter: 'blur(10px)',
          WebkitBackdropFilter: 'blur(10px)',
          zIndex: 90,
          display: 'flex',
          alignItems: 'center',
          justifyContent: 'center',
          padding: 14,
        }}
      >
        <motion.div
          initial={{ opacity: 0, scale: 0.96, y: 10 }}
          animate={{ opacity: 1, scale: 1, y: 0 }}
          exit={{ opacity: 0, scale: 0.96, y: 8 }}
          transition={{ type: 'spring', stiffness: 420, damping: 32 }}
          onClick={(e) => e.stopPropagation()}
          className="dp-glass-drawer"
          style={{
            width: '100%',
            maxWidth: 460,
            maxHeight: '88dvh',
            overflowY: 'auto',
            padding: '22px 20px',
            display: 'flex',
            flexDirection: 'column',
            gap: 14,
          }}
        >
          <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'start', gap: 12 }}>
            <div>
              {subtitle && (
                <div style={{ fontSize: '0.7rem', color: 'var(--text-muted)', fontWeight: 700, letterSpacing: '0.12em' }}>
                  {subtitle}
                </div>
              )}
              <h3 className="font-display" style={{ margin: '3px 0 0', fontSize: '1.28rem', fontWeight: 700 }}>
                {title}
              </h3>
            </div>
            <button
              type="button"
              className="btn-dp-secondary"
              style={{ minHeight: 34, width: 34, padding: 0, borderRadius: 10, flexShrink: 0 }}
              onClick={onClose}
              aria-label="關閉視窗"
            >
              <X size={16} />
            </button>
          </div>
          {children}
        </motion.div>
      </motion.div>
    )}
  </AnimatePresence>
);

export const LockedBadge: React.FC<{ text: string }> = ({ text }) => (
  <div
    className="dp-stone-card"
    style={{
      padding: '13px 16px',
      display: 'flex',
      alignItems: 'center',
      justifyContent: 'center',
      gap: 8,
      color: 'var(--gold-300)',
      fontWeight: 800,
      fontSize: '0.9rem',
    }}
  >
    <Lock size={16} />
    <span>{text}</span>
  </div>
);
