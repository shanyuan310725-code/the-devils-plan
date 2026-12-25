import React, { useEffect, useState } from 'react';
import { motion } from 'framer-motion';
import {
  BookOpen,
  Bot,
  Camera,
  Check,
  Copy,
  Crown,
  Dices,
  Eye,
  EyeOff,
  Monitor,
  Settings2,
  Smartphone,
  UserMinus,
} from 'lucide-react';
import QRCode from 'qrcode';
import { AVATAR_EMOJIS, PLAYABLE_GAMES } from '../../shared/catalog.ts';
import type {
  ClientToServerMessage,
  EliminationMode,
  PlayableGameId,
  ProjectedRoomView,
} from '../../shared/types.ts';
import { soundEngine } from '../audio/soundEngine.ts';
import { AvatarBubble, DpModal, GameLucideIcon, PieceGem } from './DpUiKit.tsx';
import { RulesManualModal } from './RulesManualModal.tsx';

interface JoinGateProps {
  roomCode: string;
  roomPhase: ProjectedRoomView['phase'];
  onJoin: (name: string, avatar: string) => void;
  onJoinSpectator: (name: string) => void;
}

export const PlayerJoinGate: React.FC<JoinGateProps> = ({
  roomCode,
  roomPhase,
  onJoin,
  onJoinSpectator,
}) => {
  const [name, setName] = useState(() => `玩家${Math.floor(1000 + Math.random() * 9000)}`);
  const [avatarIdx, setAvatarIdx] = useState(() =>
    Math.floor(Math.random() * AVATAR_EMOJIS.length)
  );
  const [customPhoto, setCustomPhoto] = useState<string | null>(null);
  const isOngoing = roomPhase !== 'LOBBY';

  const handlePhotoUpload = (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;
    const reader = new FileReader();
    reader.onload = () => {
      const img = new Image();
      img.onload = () => {
        const canvas = document.createElement('canvas');
        canvas.width = 96;
        canvas.height = 96;
        const ctx = canvas.getContext('2d');
        if (ctx) {
          const minSide = Math.min(img.width, img.height);
          const sx = (img.width - minSide) / 2;
          const sy = (img.height - minSide) / 2;
          ctx.drawImage(img, sx, sy, minSide, minSide, 0, 0, 96, 96);
          setCustomPhoto(canvas.toDataURL('image/jpeg', 0.75));
        }
      };
      img.src = String(reader.result);
    };
    reader.readAsDataURL(file);
  };

  const currentAvatar = customPhoto ?? AVATAR_EMOJIS[avatarIdx];

  return (
    <div
      className="dp-mobile-room-shell"
      style={{ justifyContent: 'center', minHeight: '100dvh', padding: '24px 16px' }}
    >
      <motion.form
        initial={{ opacity: 0, y: 12 }}
        animate={{ opacity: 1, y: 0 }}
        onSubmit={(e) => {
          e.preventDefault();
          if (isOngoing) {
            onJoinSpectator(name.trim() || '觀戰觀眾');
          } else {
            onJoin(name.trim() || '神秘參賽者', currentAvatar);
          }
        }}
        className="dp-stone-card"
        style={{
          width: '100%',
          maxWidth: 420,
          margin: '0 auto',
          padding: '28px 24px',
          display: 'flex',
          flexDirection: 'column',
          alignItems: 'center',
          gap: 16,
          boxShadow: '0 24px 64px rgba(0, 0, 0, 0.55)',
        }}
      >
        <div
          className="room-code"
          style={{
            fontSize: '0.78rem',
            color: 'var(--gold-300)',
            letterSpacing: '0.18em',
          }}
        >
          ROOM · {roomCode}
        </div>
        <h1
          className="font-display"
          style={{ margin: 0, fontSize: '1.6rem', fontWeight: 700, color: 'var(--text-primary)' }}
        >
          {isOngoing ? '賽局進行中 · 觀戰席' : '進入魔鬼房間'}
        </h1>

        {isOngoing && (
          <p
            style={{
              margin: '-6px 0 0',
              fontSize: '0.82rem',
              color: 'var(--text-secondary)',
              textAlign: 'center',
              lineHeight: 1.5,
            }}
          >
            本場賽局已開打，你可以立即以觀戰席身分同步觀賽、發送加油表情，待回到大廳後一鍵加入下一局。
          </p>
        )}

        <AvatarBubble avatar={currentAvatar} name={name} size={90} highlightGold />

        {!isOngoing && (
          <div style={{ display: 'flex', gap: 8, flexWrap: 'wrap', justifyContent: 'center' }}>
            <button
              type="button"
              className="btn-dp-secondary"
              style={{ minHeight: 36, padding: '6px 14px', fontSize: '0.8rem' }}
              onClick={() => {
                soundEngine.play('click');
                setCustomPhoto(null);
                setAvatarIdx((i) => (i + 1) % AVATAR_EMOJIS.length);
              }}
            >
              <Dices size={15} />
              <span>換徽章</span>
            </button>
            <label
              className="btn-dp-secondary"
              style={{ minHeight: 36, padding: '6px 14px', fontSize: '0.8rem', cursor: 'pointer' }}
            >
              <Camera size={15} />
              <span>自拍頭貼</span>
              <input
                type="file"
                accept="image/*"
                onChange={handlePhotoUpload}
                style={{ display: 'none' }}
              />
            </label>
          </div>
        )}

        <div style={{ width: '100%' }}>
          <label
            htmlFor="input-nickname"
            style={{
              display: 'block',
              fontSize: '0.76rem',
              color: 'var(--text-secondary)',
              marginBottom: 6,
            }}
          >
            {isOngoing ? '觀戰暱稱（最多 10 字）' : '參賽暱稱（最多 10 字）'}
          </label>
          <input
            id="input-nickname"
            type="text"
            maxLength={10}
            value={name}
            onChange={(e) => setName(e.target.value)}
            style={{
              width: '100%',
              padding: '12px 14px',
              borderRadius: 12,
              background: '#0e0e16',
              border: '1px solid var(--border-stone)',
              color: 'var(--text-primary)',
              fontSize: '1.02rem',
              fontWeight: 700,
              textAlign: 'center',
              outline: 'none',
            }}
          />
        </div>

        {isOngoing ? (
          <button id="btn-join-spectator" type="submit" className="btn-dp-gold" style={{ width: '100%' }}>
            <Eye size={16} />
            <span>以觀戰身分加入</span>
          </button>
        ) : (
          <>
            <button id="btn-join-game" type="submit" className="btn-dp-primary" style={{ width: '100%' }}>
              加入賽局
            </button>
            <button
              id="btn-join-spectator"
              type="button"
              className="btn-dp-secondary"
              style={{ width: '100%', minHeight: 40, fontSize: '0.84rem' }}
              onClick={() => onJoinSpectator(name.trim() || '觀戰觀眾')}
            >
              <Eye size={15} />
              <span>僅以觀戰席加入</span>
            </button>
          </>
        )}
      </motion.form>
    </div>
  );
};

interface LobbyViewProps {
  room: ProjectedRoomView;
  isTv: boolean;
  isHostControl: boolean;
  send: (msg: ClientToServerMessage) => void;
}

export const LobbyView: React.FC<LobbyViewProps> = ({
  room,
  isTv,
  isHostControl,
  send,
}) => {
  const [qrSvg, setQrSvg] = useState('');
  const [maskCode, setMaskCode] = useState(false);
  const [copied, setCopied] = useState(false);
  const [settingsOpen, setSettingsOpen] = useState(false);
  const [rulePickerOpen, setRulePickerOpen] = useState(false);
  const [ruleManualGameId, setRuleManualGameId] = useState<PlayableGameId | null>(null);

  const joinUrl =
    typeof window !== 'undefined'
      ? `${window.location.origin}/r/${room.roomCode}`
      : `/r/${room.roomCode}`;

  useEffect(() => {
    void QRCode.toString(joinUrl, {
      type: 'svg',
      margin: 1,
      color: { dark: '#0b0b10', light: '#ffffff' },
    }).then(setQrSvg);
  }, [joinUrl]);

  const copyInvite = () => {
    void navigator.clipboard?.writeText(joinUrl);
    soundEngine.play('click');
    setCopied(true);
    setTimeout(() => setCopied(false), 1800);
  };

  const quickGameTitle =
    PLAYABLE_GAMES.find((g) => g.id === room.settings.quickGameId)?.titleZh ?? '';

  const openLobbyRules = () => {
    soundEngine.play('click');
    if (room.settings.format === 'QUICK_PLAY') {
      const target = PLAYABLE_GAMES.find((g) => g.id === room.settings.quickGameId)?.id ?? PLAYABLE_GAMES[0].id;
      setRuleManualGameId(target);
    } else {
      setRulePickerOpen(true);
    }
  };

  const renderRoomBody = () => (
    <div style={{ display: 'flex', flexDirection: 'column', gap: 16 }}>
      {/* Minimalist Obsidian Room Header */}
      <div
        className="dp-stone-card"
        style={{
          padding: '18px 20px',
          display: 'flex',
          alignItems: 'center',
          justifyContent: 'space-between',
          flexWrap: 'wrap',
          gap: 14,
          background:
            'linear-gradient(160deg, rgba(25, 25, 36, 0.94) 0%, rgba(16, 16, 24, 0.96) 100%)',
        }}
      >
        <div style={{ minWidth: 0 }}>
          <div style={{ fontSize: '0.72rem', color: 'var(--text-muted)', letterSpacing: '0.08em' }}>
            ROOM CODE · {room.settings.displayMode === 'TV_AND_MOBILE' ? '大螢幕主持模式' : '純手機桌遊模式'}
          </div>
          <div
            className="room-code"
            style={{
              fontSize: 'clamp(1.6rem, 5vw, 2.05rem)',
              color: 'var(--text-primary)',
              marginTop: 3,
              lineHeight: 1.1,
            }}
          >
            {maskCode ? '••••' : room.roomCode}
          </div>
          <div style={{ display: 'flex', flexWrap: 'wrap', gap: 6, marginTop: 9 }}>
            <span className="zone-pill living">
              {room.settings.format === 'SURVIVAL_CAMPAIGN'
                ? `${
                    room.settings.eliminationMode === 'NO_ELIMINATION'
                      ? '全員完賽制'
                      : room.settings.eliminationMode === 'ZERO_PIECE_ELIM'
                      ? '皮斯歸零淘汰'
                      : '標準淘汰制'
                  } · ${room.settings.durationMinutes} 分鐘`
                : `單關直開 · ${quickGameTitle}`}
            </span>
            <span className="piece-chip">起始皮斯 ×{room.settings.startingPieces}</span>
          </div>
        </div>

        <div style={{ display: 'flex', gap: 7, flexWrap: 'wrap' }}>
          <button
            type="button"
            className="btn-dp-secondary"
            style={{ minHeight: 36, padding: '6px 12px', fontSize: '0.78rem' }}
            onClick={() => setMaskCode((m) => !m)}
          >
            {maskCode ? <Eye size={14} /> : <EyeOff size={14} />}
            <span>{maskCode ? '顯示' : '隱藏'}</span>
          </button>
          <button
            type="button"
            className="btn-dp-secondary"
            style={{ minHeight: 36, padding: '6px 12px', fontSize: '0.78rem' }}
            onClick={copyInvite}
          >
            {copied ? <Check size={14} /> : <Copy size={14} />}
            <span>{copied ? '已複製' : '邀請連結'}</span>
          </button>
          {isHostControl && (
            <button
              type="button"
              className="btn-dp-secondary"
              style={{ minHeight: 36, padding: '6px 12px', fontSize: '0.78rem' }}
              onClick={() => setSettingsOpen(true)}
            >
              <Settings2 size={14} />
              <span>房間設定</span>
            </button>
          )}
        </div>
      </div>

      {/* Structured Seat Grid */}
      <div className="dp-stone-card" style={{ padding: '18px 18px' }}>
        <div
          style={{
            display: 'flex',
            justifyContent: 'space-between',
            alignItems: 'center',
            flexWrap: 'wrap',
            marginBottom: 14,
            gap: 10,
          }}
        >
          <div>
            <div className="font-display" style={{ fontWeight: 700, fontSize: '1.02rem' }}>
              參賽者席次（{room.players.length} / 40）
            </div>
            <div style={{ fontSize: '0.75rem', color: 'var(--text-secondary)', marginTop: 3 }}>
              {room.players.length >= 6
                ? '已達 6 人門檻：團隊主賽將啟動低皮斯隊長 S 型選秀。'
                : '2～40 人皆可開局，系統依剩餘人數自動派發最適合遊戲。'}
            </div>
          </div>

          {isHostControl && (
            <button
              id="btn-add-bot"
              type="button"
              className="btn-dp-secondary"
              style={{ minHeight: 36, padding: '6px 13px', fontSize: '0.8rem' }}
              onClick={() => {
                soundEngine.play('join');
                send({ type: 'ADD_BOT' });
              }}
            >
              <Bot size={15} />
              <span>新增機器人</span>
            </button>
          )}
        </div>

        <div
          style={{
            display: 'grid',
            gridTemplateColumns: 'repeat(auto-fill, minmax(min(100%, 195px), 1fr))',
            gap: 8,
          }}
        >
          {room.players.map((p, idx) => {
            const isMe = p.id === room.selfId;
            return (
              <motion.div
                layout
                initial={{ opacity: 0, scale: 0.97 }}
                animate={{ opacity: 1, scale: 1 }}
                key={p.id}
                style={{
                  display: 'flex',
                  alignItems: 'center',
                  justifyContent: 'space-between',
                  gap: 8,
                  padding: '9px 11px',
                  borderRadius: 11,
                  background: isMe
                    ? 'rgba(139, 92, 246, 0.14)'
                    : 'rgba(255, 255, 255, 0.03)',
                  border: isMe
                    ? '1px solid rgba(139, 92, 246, 0.4)'
                    : '1px solid rgba(255, 255, 255, 0.06)',
                }}
              >
                <div style={{ display: 'flex', alignItems: 'center', gap: 9, minWidth: 0 }}>
                  <span className="font-mono" style={{ fontSize: '0.7rem', color: 'var(--text-muted)' }}>
                    #{idx + 1}
                  </span>
                  <AvatarBubble avatar={p.avatar} name={p.name} size={32} highlightGold={p.isHost} />
                  <div style={{ minWidth: 0 }}>
                    <div
                      style={{
                        fontWeight: 700,
                        fontSize: '0.86rem',
                        overflow: 'hidden',
                        textOverflow: 'ellipsis',
                        whiteSpace: 'nowrap',
                      }}
                    >
                      {p.name}
                    </div>
                    <div style={{ display: 'flex', gap: 5, alignItems: 'center', marginTop: 2 }}>
                      {p.isHost && (
                        <span style={{ fontSize: '0.67rem', color: 'var(--gold-300)', fontWeight: 700 }}>
                          房主
                        </span>
                      )}
                      {isMe && (
                        <span style={{ fontSize: '0.67rem', color: '#c4b5fd', fontWeight: 700 }}>
                          我
                        </span>
                      )}
                      {p.isBot && (
                        <span style={{ fontSize: '0.67rem', color: 'var(--text-muted)' }}>BOT</span>
                      )}
                    </div>
                  </div>
                </div>

                <div style={{ display: 'flex', alignItems: 'center', gap: 5, flexShrink: 0 }}>
                  <PieceGem count={p.pieces} />
                  {isHostControl && !isMe && (
                    <button
                      type="button"
                      title="移除此玩家"
                      aria-label={`移除 ${p.name}`}
                      onClick={() => send({ type: 'REMOVE_PLAYER', targetId: p.id })}
                      style={{
                        background: 'transparent',
                        border: 'none',
                        color: 'var(--text-muted)',
                        cursor: 'pointer',
                        padding: 4,
                        display: 'inline-flex',
                      }}
                    >
                      <UserMinus size={14} />
                    </button>
                  )}
                </div>
              </motion.div>
            );
          })}

          {room.players.length < 4 &&
            Array.from({ length: Math.max(0, 4 - room.players.length) }).map((_, i) => (
              <div
                key={`empty-${i}`}
                style={{
                  padding: '12px',
                  borderRadius: 11,
                  border: '1px dashed rgba(255, 255, 255, 0.1)',
                  color: 'var(--text-muted)',
                  fontSize: '0.78rem',
                  display: 'flex',
                  alignItems: 'center',
                  justifyContent: 'center',
                }}
              >
                等待入座…
              </div>
            ))}
        </div>
      </div>

      {/* Primary Start CTA */}
      {isHostControl ? (
        (() => {
          const quickMeta =
            room.settings.format === 'QUICK_PLAY'
              ? PLAYABLE_GAMES.find((g) => g.id === room.settings.quickGameId)
              : null;
          const minRequired = quickMeta ? Math.max(2, quickMeta.minPlayers) : 2;
          const notEnough = room.players.length < minRequired;
          return (
            <button
              id="btn-start-match"
              type="button"
              className="btn-dp-primary"
              disabled={notEnough}
              onClick={() => {
                soundEngine.play('fanfare');
                send({ type: 'START_GAME' });
              }}
              style={{ width: '100%', minHeight: 52, fontSize: '0.96rem', padding: '10px 14px' }}
            >
              <Crown size={18} style={{ flexShrink: 0 }} />
              <span>
                {notEnough
                  ? quickMeta
                    ? `需 ${minRequired} 人開局（目前 ${room.players.length} 人）`
                    : '至少需 2 名參賽者（可新增機器人）'
                  : `開始賽局（${room.players.length} 人）`}
              </span>
            </button>
          );
        })()
      ) : (
        <div
          className="dp-stone-card"
          style={{
            padding: 15,
            textAlign: 'center',
            color: 'var(--text-secondary)',
            fontSize: '0.86rem',
          }}
        >
          已入座，等待房主開始賽局。
        </div>
      )}

      {/* Lobby Utility Row matching devilsplan.jaehan.blog mobile lobby (邀請 + 遊戲規則) */}
      <div className="dp-lobby-sub-actions">
        <button
          type="button"
          className="btn-dp-secondary"
          style={{ minHeight: 44, fontSize: '0.86rem' }}
          onClick={copyInvite}
        >
          {copied ? <Check size={15} /> : <Copy size={15} />}
          <span>{copied ? '已複製連結' : '邀請'}</span>
        </button>
        <button
          type="button"
          className="btn-dp-secondary"
          style={{ minHeight: 44, fontSize: '0.86rem' }}
          onClick={openLobbyRules}
        >
          <BookOpen size={15} />
          <span>遊戲規則</span>
        </button>
      </div>

      {/* Room Settings Modal */}
      <DpModal
        open={settingsOpen}
        onClose={() => setSettingsOpen(false)}
        subtitle="ROOM CONFIGURATION"
        title="房間與賽制設定"
      >
        <div>
          <div style={{ fontSize: '0.76rem', color: 'var(--text-secondary)', fontWeight: 700, marginBottom: 6 }}>
            顯示模式
          </div>
          <div className="segmented-bar" style={{ gridTemplateColumns: '1fr 1fr' }}>
            <button
              type="button"
              className={`segment-btn ${room.settings.displayMode === 'ALL_MOBILE' ? 'active' : ''}`}
              onClick={() =>
                send({ type: 'UPDATE_SETTINGS', settings: { displayMode: 'ALL_MOBILE' } })
              }
            >
              <Smartphone size={14} style={{ verticalAlign: 'middle', marginRight: 4 }} />
              純手機桌遊
            </button>
            <button
              type="button"
              className={`segment-btn ${room.settings.displayMode === 'TV_AND_MOBILE' ? 'active' : ''}`}
              onClick={() =>
                send({ type: 'UPDATE_SETTINGS', settings: { displayMode: 'TV_AND_MOBILE' } })
              }
            >
              <Monitor size={14} style={{ verticalAlign: 'middle', marginRight: 4 }} />
              大螢幕＋手機
            </button>
          </div>
        </div>

        <div>
          <div style={{ fontSize: '0.76rem', color: 'var(--text-secondary)', fontWeight: 700, marginBottom: 6 }}>
            賽制模式
          </div>
          <div className="segmented-bar" style={{ gridTemplateColumns: '1fr 1fr' }}>
            <button
              type="button"
              className={`segment-btn ${room.settings.format === 'SURVIVAL_CAMPAIGN' ? 'active' : ''}`}
              onClick={() =>
                send({ type: 'UPDATE_SETTINGS', settings: { format: 'SURVIVAL_CAMPAIGN' } })
              }
            >
              主賽＋監獄淘汰賽
            </button>
            <button
              type="button"
              className={`segment-btn ${room.settings.format === 'QUICK_PLAY' ? 'active' : ''}`}
              onClick={() =>
                send({ type: 'UPDATE_SETTINGS', settings: { format: 'QUICK_PLAY' } })
              }
            >
              單款遊戲直開
            </button>
          </div>
        </div>

        {room.settings.format === 'SURVIVAL_CAMPAIGN' ? (
          <>
            <div>
              <div style={{ fontSize: '0.76rem', color: 'var(--text-secondary)', fontWeight: 700, marginBottom: 6 }}>
                淘汰規則
              </div>
              <div className="segmented-bar" style={{ gridTemplateColumns: 'repeat(3, 1fr)' }}>
                {(
                  [
                    { id: 'NO_ELIMINATION', label: '全員完賽 (+0)' },
                    { id: 'ZERO_PIECE_ELIM', label: '歸零淘汰 (-1)' },
                    { id: 'CLASSIC', label: '標準淘汰' },
                  ] as Array<{ id: EliminationMode; label: string }>
                ).map((opt) => (
                  <button
                    key={opt.id}
                    type="button"
                    className={`segment-btn ${
                      (room.settings.eliminationMode ?? 'CLASSIC') === opt.id ? 'active' : ''
                    }`}
                    onClick={() =>
                      send({ type: 'UPDATE_SETTINGS', settings: { eliminationMode: opt.id } })
                    }
                  >
                    {opt.label}
                  </button>
                ))}
              </div>
              <div style={{ fontSize: '0.73rem', color: 'var(--text-muted)', marginTop: 6, lineHeight: 1.5 }}>
                {(room.settings.eliminationMode ?? 'CLASSIC') === 'NO_ELIMINATION'
                  ? '打滿固定天數；監獄賽落敗者本場 +0 皮斯不淘汰，最終由皮斯前 2 名進行決賽。'
                  : (room.settings.eliminationMode ?? 'CLASSIC') === 'ZERO_PIECE_ELIM'
                  ? '監獄賽落敗者扣除 1 個皮斯，僅在皮斯歸零時淘汰。'
                  : '監獄賽落敗者皮斯歸零並直接淘汰。'}
              </div>
            </div>

            <div>
              <div style={{ fontSize: '0.76rem', color: 'var(--text-secondary)', fontWeight: 700, marginBottom: 6 }}>
                起始皮斯數量
              </div>
              <div className="segmented-bar" style={{ gridTemplateColumns: 'repeat(4, 1fr)' }}>
                {[1, 2, 3, 4].map((cnt) => (
                  <button
                    key={cnt}
                    type="button"
                    className={`segment-btn ${room.settings.startingPieces === cnt ? 'active' : ''}`}
                    onClick={() =>
                      send({ type: 'UPDATE_SETTINGS', settings: { startingPieces: cnt } })
                    }
                  >
                    {cnt} 皮斯
                  </button>
                ))}
              </div>
            </div>

            <div>
              <div style={{ fontSize: '0.76rem', color: 'var(--text-secondary)', fontWeight: 700, marginBottom: 6 }}>
                預計遊戲時長（天數上限）
              </div>
              <div className="segmented-bar" style={{ gridTemplateColumns: 'repeat(4, 1fr)' }}>
                {([30, 60, 90, 120] as const).map((mins) => (
                  <button
                    key={mins}
                    type="button"
                    className={`segment-btn ${room.settings.durationMinutes === mins ? 'active' : ''}`}
                    onClick={() =>
                      send({ type: 'UPDATE_SETTINGS', settings: { durationMinutes: mins } })
                    }
                  >
                    {mins}分
                  </button>
                ))}
              </div>
            </div>

            <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: 8 }}>
              <button
                type="button"
                className={`segment-btn ${room.settings.enableContracts ? 'active' : ''}`}
                style={{ border: '1px solid var(--border-stone)' }}
                onClick={() =>
                  send({
                    type: 'UPDATE_SETTINGS',
                    settings: { enableContracts: !room.settings.enableContracts },
                  })
                }
              >
                {room.settings.enableContracts ? '✓ 秘密契約：開' : '秘密契約：關'}
              </button>
              <button
                type="button"
                className={`segment-btn ${room.settings.enableChanceFate ? 'active' : ''}`}
                style={{ border: '1px solid var(--border-stone)' }}
                onClick={() =>
                  send({
                    type: 'UPDATE_SETTINGS',
                    settings: { enableChanceFate: !room.settings.enableChanceFate },
                  })
                }
              >
                {room.settings.enableChanceFate ? '✓ 機會命運：開' : '機會命運：關'}
              </button>
            </div>
          </>
        ) : (
          <div>
            <div style={{ fontSize: '0.76rem', color: 'var(--text-secondary)', fontWeight: 700, marginBottom: 6 }}>
              選擇對戰遊戲
            </div>
            <select
              value={room.settings.quickGameId}
              onChange={(e) =>
                send({
                  type: 'UPDATE_SETTINGS',
                  settings: { quickGameId: e.target.value as PlayableGameId },
                })
              }
              style={{
                width: '100%',
                padding: '10px 12px',
                borderRadius: 11,
                background: '#0e0e16',
                color: 'var(--text-primary)',
                border: '1px solid var(--border-stone)',
                fontWeight: 600,
              }}
            >
              {PLAYABLE_GAMES.map((g) => (
                <option key={g.id} value={g.id}>
                  {g.titleZh}（{g.minPlayers === g.maxPlayers ? `${g.minPlayers} 人` : `${g.minPlayers}–${g.maxPlayers} 人`}）
                </option>
              ))}
            </select>
          </div>
        )}

        <div>
          <div style={{ fontSize: '0.76rem', color: 'var(--text-secondary)', fontWeight: 700, marginBottom: 6 }}>
            思考時間倍率
          </div>
          <div className="segmented-bar" style={{ gridTemplateColumns: 'repeat(3, 1fr)' }}>
            {(
              [
                { val: 0.75, label: '極速 0.75×' },
                { val: 1, label: '標準 1.0×' },
                { val: 1.5, label: '寬鬆 1.5×' },
              ] as Array<{ val: 0.75 | 1 | 1.5; label: string }>
            ).map((opt) => (
              <button
                key={opt.val}
                type="button"
                className={`segment-btn ${(room.settings.timerScale ?? 1) === opt.val ? 'active' : ''}`}
                onClick={() =>
                  send({ type: 'UPDATE_SETTINGS', settings: { timerScale: opt.val } })
                }
              >
                {opt.label}
              </button>
            ))}
          </div>
          <div style={{ fontSize: '0.73rem', color: 'var(--text-muted)', marginTop: 5, lineHeight: 1.45 }}>
            套用於各遊戲的回合思考倒數（擲骰、抽籤與揭曉動畫維持原速）。
          </div>
        </div>

        <button type="button" className="btn-dp-primary" onClick={() => setSettingsOpen(false)}>
          完成設定
        </button>
      </DpModal>

      {/* Survival Official 12-Game Rules Picker Modal */}
      <DpModal
        open={rulePickerOpen}
        onClose={() => setRulePickerOpen(false)}
        subtitle="OFFICIAL RULEBOOKS"
        title={`正式遊戲規則手冊（${PLAYABLE_GAMES.length} 款）`}
      >
        <div className="dp-lobby-rule-grid">
          {PLAYABLE_GAMES.map((g) => (
            <button
              key={g.id}
              type="button"
              className="dp-lobby-rule-item"
              onClick={() => {
                soundEngine.play('click');
                setRulePickerOpen(false);
                setRuleManualGameId(g.id);
              }}
            >
              <span className="dp-icon-tile" style={{ width: 32, height: 32, borderRadius: 8 }}>
                <GameLucideIcon gameId={g.id} size={16} />
              </span>
              <span className="dp-lobby-rule-meta">
                <strong>{g.titleZh}</strong>
                <span>
                  {g.minPlayers === g.maxPlayers
                    ? `${g.minPlayers} 人`
                    : `${g.minPlayers}–${g.maxPlayers} 人`}
                </span>
              </span>
            </button>
          ))}
        </div>
      </DpModal>

      <RulesManualModal
        gameId={ruleManualGameId}
        onClose={() => setRuleManualGameId(null)}
      />
    </div>
  );

  if (isTv) {
    return (
      <div className="dp-tv-lobby-grid">
        <aside
          className="dp-stone-card"
          style={{
            padding: 24,
            display: 'flex',
            flexDirection: 'column',
            alignItems: 'center',
            textAlign: 'center',
            gap: 14,
          }}
        >
          <div style={{ fontSize: '0.74rem', color: 'var(--text-muted)', letterSpacing: '0.14em' }}>
            SCAN TO JOIN · 手機掃碼入座
          </div>
          {qrSvg && (
            <div
              style={{
                width: 216,
                height: 216,
                padding: 12,
                borderRadius: 14,
                background: '#ffffff',
                boxShadow: '0 14px 36px rgba(0,0,0,0.45)',
              }}
              dangerouslySetInnerHTML={{ __html: qrSvg }}
            />
          )}
          <div className="room-code" style={{ fontSize: '2.2rem', color: 'var(--text-primary)' }}>
            {maskCode ? '••••' : room.roomCode}
          </div>
          <div style={{ fontSize: '0.76rem', color: 'var(--text-muted)', wordBreak: 'break-all' }}>
            {joinUrl}
          </div>
        </aside>
        <section>{renderRoomBody()}</section>
      </div>
    );
  }

  return renderRoomBody();
};
