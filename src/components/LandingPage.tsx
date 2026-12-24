import React, { useState } from 'react';
import { motion } from 'framer-motion';
import {
  BookOpen,
  ChevronRight,
  KeyRound,
  LayoutGrid,
  Monitor,
  Smartphone,
  Swords,
} from 'lucide-react';
import {
  DEFAULT_PLAYABLE_GAME_ID,
  PLAYABLE_GAMES,
  type GameCatalogEntry,
} from '../../shared/catalog.ts';
import type {
  DisplayMode,
  EliminationMode,
  PlayableGameId,
  SessionFormat,
} from '../../shared/types.ts';
import { soundEngine } from '../audio/soundEngine.ts';
import {
  CrackedStoneCipherBanner,
  DpModal,
  GameLucideIcon,
} from './DpUiKit.tsx';
import { RulesManualModal } from './RulesManualModal.tsx';

interface LandingPageProps {
  onNavigate: (path: string) => void;
}

type LibraryFilter = 'ALL' | 'MAIN_MATCH' | 'PRISON_MATCH' | 'FINAL_MATCH';

export const LandingPage: React.FC<LandingPageProps> = ({ onNavigate }) => {
  const [createModalOpen, setCreateModalOpen] = useState(false);
  const [joinModalOpen, setJoinModalOpen] = useState(false);
  const [libraryOpen, setLibraryOpen] = useState(false);
  const [libraryFilter, setLibraryFilter] = useState<LibraryFilter>('ALL');
  const [ruleManualGameId, setRuleManualGameId] = useState<GameCatalogEntry['id'] | null>(null);

  const [displayMode, setDisplayMode] = useState<DisplayMode>('ALL_MOBILE');
  const [format, setFormat] = useState<SessionFormat>('SURVIVAL_CAMPAIGN');
  const [eliminationMode, setEliminationMode] = useState<EliminationMode>('NO_ELIMINATION');
  const [quickGameId, setQuickGameId] = useState<PlayableGameId>(DEFAULT_PLAYABLE_GAME_ID);
  const [roomInput, setRoomInput] = useState('');
  const [creating, setCreating] = useState(false);

  const createRoom = async (opts: {
    mode: DisplayMode;
    sessionFormat: SessionFormat;
    elimMode?: EliminationMode;
    gameId?: PlayableGameId;
  }) => {
    if (creating) return;
    setCreating(true);
    soundEngine.play('join');
    try {
      const res = await fetch('/api/rooms', {
        method: 'POST',
        headers: { 'content-type': 'application/json' },
        body: JSON.stringify({
          displayMode: opts.mode,
          format: opts.sessionFormat,
          eliminationMode: opts.elimMode ?? eliminationMode,
          quickGameId: opts.gameId ?? quickGameId,
        }),
      });
      const data = (await res.json()) as { roomCode: string };
      onNavigate(opts.mode === 'TV_AND_MOBILE' ? `/tv/${data.roomCode}` : `/r/${data.roomCode}`);
    } catch {
      setCreating(false);
    }
  };

  const filteredCatalog =
    libraryFilter === 'ALL'
      ? PLAYABLE_GAMES
      : PLAYABLE_GAMES.filter((g) => g.matchKinds.includes(libraryFilter));

  return (
    <div style={{ minHeight: '100dvh', display: 'flex', flexDirection: 'column' }}>
      {/* Minimal Top Bar */}
      <nav className="dp-top-nav">
        <div className="font-serif-gold" style={{ fontSize: '0.84rem', fontWeight: 700 }}>
          THE DEVIL&apos;S PLAN
        </div>
        <button
          id="btn-nav-library"
          type="button"
          className="btn-dp-stone"
          style={{ minHeight: 34, padding: '5px 12px', fontSize: '0.78rem', borderRadius: 999 }}
          onClick={() => {
            soundEngine.play('click');
            setLibraryOpen(true);
          }}
        >
          <LayoutGrid size={14} />
          <span>遊戲庫（{PLAYABLE_GAMES.length}）</span>
        </button>
      </nav>

      {/* Uncluttered Full-Viewport Theatre Hero (devils-eve focus + devilsplan.jaehan.blog serif craft) */}
      <main className="dp-hero-stage">
        <motion.div
          initial={{ opacity: 0, y: 12 }}
          animate={{ opacity: 1, y: 0 }}
          transition={{ duration: 0.45 }}
          style={{ width: '100%', display: 'flex', flexDirection: 'column', alignItems: 'center' }}
        >
          <div
            style={{
              fontSize: '0.74rem',
              letterSpacing: '0.28em',
              color: 'var(--text-muted)',
              fontWeight: 600,
              marginBottom: 14,
            }}
          >
            2 – 40 PLAYERS · SURVIVAL GAME
          </div>

          <h1
            className="font-display"
            style={{
              margin: 0,
              fontSize: 'clamp(2.2rem, 6.8vw, 3.35rem)',
              fontWeight: 700,
              lineHeight: 1.14,
              color: 'var(--text-primary)',
              letterSpacing: '0.08em',
            }}
          >
            魔鬼的計謀
          </h1>

          <div
            className="font-serif-gold"
            style={{
              marginTop: 8,
              fontSize: '0.82rem',
              fontWeight: 600,
              letterSpacing: '0.26em',
              opacity: 0.9,
            }}
          >
            THE DEVIL&apos;S PLAN
          </div>

          <div className="dp-ornament-divider" style={{ margin: '18px auto 14px' }}>
            <span style={{ fontSize: '0.68rem' }}>◆</span>
          </div>

          <p
            style={{
              margin: '0 0 22px',
              fontSize: '0.9rem',
              color: 'var(--text-secondary)',
              lineHeight: 1.65,
              maxWidth: 380,
            }}
          >
            主賽與監獄賽依人數自動派發，以皮斯定勝負。支援大螢幕主持與純手機同樂。
          </p>

          <div style={{ width: '100%', maxWidth: 380, marginBottom: 28 }}>
            <CrackedStoneCipherBanner />
          </div>

          {/* Primary / Secondary High-Contrast Pill CTAs */}
          <div
            style={{
              width: '100%',
              maxWidth: 340,
              display: 'flex',
              flexDirection: 'column',
              gap: 12,
            }}
          >
            <button
              id="btn-hero-create-room"
              type="button"
              className="btn-dp-primary"
              style={{ width: '100%' }}
              onClick={() => {
                soundEngine.play('click');
                setCreateModalOpen(true);
              }}
            >
              <Swords size={18} />
              <span>建立房間</span>
            </button>

            <button
              id="btn-nav-join-code"
              type="button"
              className="btn-dp-secondary"
              style={{ width: '100%' }}
              onClick={() => {
                soundEngine.play('click');
                setJoinModalOpen(true);
              }}
            >
              <KeyRound size={17} />
              <span>輸入房間碼加入</span>
            </button>
          </div>

          {/* Collapsed Single-Button Entry to the Official Game Library & Rules */}
          <button
            id="btn-open-game-library"
            type="button"
            onClick={() => {
              soundEngine.play('click');
              setLibraryOpen(true);
            }}
            style={{
              marginTop: 28,
              display: 'inline-flex',
              alignItems: 'center',
              gap: 8,
              padding: '9px 16px',
              borderRadius: 999,
              border: '1px solid var(--border-stone)',
              background: 'rgba(23, 23, 32, 0.6)',
              color: 'var(--text-secondary)',
              fontSize: '0.82rem',
              fontWeight: 600,
              cursor: 'pointer',
              transition: 'color 0.15s ease, border-color 0.15s ease',
            }}
          >
            <BookOpen size={14} />
            <span>瀏覽遊戲庫與規則手冊（{PLAYABLE_GAMES.length} 款）</span>
            <ChevronRight size={14} />
          </button>
        </motion.div>
      </main>

      {/* Modal 1: Collapsible Game Library (devilsplan.jaehan.blog clean single-column list) */}
      <DpModal
        open={libraryOpen}
        onClose={() => setLibraryOpen(false)}
        subtitle="GAME LIBRARY"
        title={`遊戲庫（${PLAYABLE_GAMES.length} 款）`}
      >
        <div className="segmented-bar" style={{ gridTemplateColumns: 'repeat(4, 1fr)' }}>
          {(
            [
              { id: 'ALL', label: `全部 (${PLAYABLE_GAMES.length})` },
              { id: 'MAIN_MATCH', label: '主賽' },
              { id: 'PRISON_MATCH', label: '監獄賽' },
              { id: 'FINAL_MATCH', label: '決賽' },
            ] as Array<{ id: LibraryFilter; label: string }>
          ).map((tab) => (
            <button
              key={tab.id}
              type="button"
              className={`segment-btn ${libraryFilter === tab.id ? 'active' : ''}`}
              style={{ padding: '6px 4px', fontSize: '0.78rem' }}
              onClick={() => setLibraryFilter(tab.id)}
            >
              {tab.label}
            </button>
          ))}
        </div>

        <div
          style={{
            display: 'flex',
            flexDirection: 'column',
            gap: 8,
            maxHeight: '56dvh',
            overflowY: 'auto',
            paddingRight: 2,
          }}
        >
          {filteredCatalog.map((g) => (
            <div
              key={g.id}
              className="dp-stone-card"
              style={{
                padding: '10px 12px',
                display: 'flex',
                alignItems: 'center',
                justifyContent: 'space-between',
                gap: 10,
              }}
            >
              <div style={{ display: 'flex', alignItems: 'center', gap: 11, minWidth: 0 }}>
                <span className="dp-icon-tile" style={{ width: 38, height: 38 }}>
                  <GameLucideIcon gameId={g.id} size={18} />
                </span>
                <div style={{ minWidth: 0 }}>
                  <div
                    className="font-display"
                    style={{
                      fontSize: '0.96rem',
                      fontWeight: 700,
                      color: 'var(--text-primary)',
                      whiteSpace: 'nowrap',
                      overflow: 'hidden',
                      textOverflow: 'ellipsis',
                    }}
                  >
                    {g.titleZh}
                  </div>
                  <div style={{ fontSize: '0.74rem', color: 'var(--text-secondary)', marginTop: 2 }}>
                    {g.minPlayers === g.maxPlayers
                      ? `${g.minPlayers} 人`
                      : `${g.minPlayers}–${g.maxPlayers} 人`}{' '}
                    · {g.category}
                  </div>
                </div>
              </div>

              <div style={{ display: 'flex', alignItems: 'center', gap: 6, flexShrink: 0 }}>
                <button
                  type="button"
                  className="btn-dp-stone"
                  style={{ minHeight: 32, padding: '4px 10px', fontSize: '0.76rem' }}
                  onClick={() => {
                    soundEngine.play('click');
                    setRuleManualGameId(g.id);
                  }}
                >
                  規則
                </button>
                <button
                  type="button"
                  className="btn-dp-gold"
                  disabled={creating}
                  style={{ minHeight: 32, padding: '4px 10px', fontSize: '0.76rem' }}
                  onClick={() =>
                    createRoom({
                      mode: 'ALL_MOBILE',
                      sessionFormat: 'QUICK_PLAY',
                      gameId: g.id,
                    })
                  }
                >
                  直開
                </button>
              </div>
            </div>
          ))}
        </div>
      </DpModal>

      {/* Modal 2: Create Room */}
      <DpModal
        open={createModalOpen}
        onClose={() => setCreateModalOpen(false)}
        subtitle="CREATE ROOM"
        title="建立賽局房間"
      >
        <div>
          <div style={{ fontSize: '0.78rem', fontWeight: 700, color: 'var(--text-secondary)', marginBottom: 7 }}>
            1. 螢幕模式
          </div>
          <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: 8 }}>
            <button
              type="button"
              onClick={() => setDisplayMode('ALL_MOBILE')}
              className={displayMode === 'ALL_MOBILE' ? 'dp-gold-featured-card' : 'dp-stone-card'}
              style={{
                padding: 12,
                textAlign: 'left',
                color: 'inherit',
                cursor: 'pointer',
                display: 'flex',
                flexDirection: 'column',
                gap: 6,
                borderColor: displayMode === 'ALL_MOBILE' ? 'var(--primary-border)' : undefined,
              }}
            >
              <Smartphone size={18} color="var(--gold-300)" />
              <div style={{ fontWeight: 700, fontSize: '0.88rem' }}>純手機同樂</div>
              <div style={{ fontSize: '0.73rem', color: 'var(--text-secondary)', lineHeight: 1.45 }}>
                無需大螢幕，每位玩家於手機顯示完整盤面。
              </div>
            </button>

            <button
              type="button"
              onClick={() => setDisplayMode('TV_AND_MOBILE')}
              className={displayMode === 'TV_AND_MOBILE' ? 'dp-gold-featured-card' : 'dp-stone-card'}
              style={{
                padding: 12,
                textAlign: 'left',
                color: 'inherit',
                cursor: 'pointer',
                display: 'flex',
                flexDirection: 'column',
                gap: 6,
                borderColor: displayMode === 'TV_AND_MOBILE' ? 'var(--primary-border)' : undefined,
              }}
            >
              <Monitor size={18} color="var(--gold-300)" />
              <div style={{ fontWeight: 700, fontSize: '0.88rem' }}>大螢幕電視主持</div>
              <div style={{ fontSize: '0.73rem', color: 'var(--text-secondary)', lineHeight: 1.45 }}>
                大螢幕顯示主舞台與 QR Code，手機操作。
              </div>
            </button>
          </div>
        </div>

        <div>
          <div style={{ fontSize: '0.78rem', fontWeight: 700, color: 'var(--text-secondary)', marginBottom: 7 }}>
            2. 賽制流程
          </div>
          <div className="segmented-bar" style={{ gridTemplateColumns: '1fr 1fr' }}>
            <button
              type="button"
              className={`segment-btn ${format === 'SURVIVAL_CAMPAIGN' ? 'active' : ''}`}
              onClick={() => setFormat('SURVIVAL_CAMPAIGN')}
            >
              主賽＋監獄賽
            </button>
            <button
              type="button"
              className={`segment-btn ${format === 'QUICK_PLAY' ? 'active' : ''}`}
              onClick={() => setFormat('QUICK_PLAY')}
            >
              單款遊戲直開
            </button>
          </div>
        </div>

        {format === 'SURVIVAL_CAMPAIGN' && (
          <div>
            <div style={{ fontSize: '0.78rem', fontWeight: 700, color: 'var(--text-secondary)', marginBottom: 7 }}>
              3. 淘汰規則
            </div>
            <div className="segmented-bar" style={{ gridTemplateColumns: 'repeat(3, 1fr)' }}>
              <button
                type="button"
                className={`segment-btn ${eliminationMode === 'NO_ELIMINATION' ? 'active' : ''}`}
                onClick={() => setEliminationMode('NO_ELIMINATION')}
              >
                全員完賽 (+0)
              </button>
              <button
                type="button"
                className={`segment-btn ${eliminationMode === 'ZERO_PIECE_ELIM' ? 'active' : ''}`}
                onClick={() => setEliminationMode('ZERO_PIECE_ELIM')}
              >
                歸零淘汰 (-1)
              </button>
              <button
                type="button"
                className={`segment-btn ${eliminationMode === 'CLASSIC' ? 'active' : ''}`}
                onClick={() => setEliminationMode('CLASSIC')}
              >
                標準淘汰
              </button>
            </div>
            <div style={{ fontSize: '0.73rem', color: 'var(--text-secondary)', marginTop: 6, lineHeight: 1.45 }}>
              {eliminationMode === 'NO_ELIMINATION'
                ? '全員進行固定天數賽程；監獄賽落敗者本場 +0 皮斯不淘汰，最後由皮斯前 2 名進入決賽。'
                : eliminationMode === 'ZERO_PIECE_ELIM'
                ? '監獄賽落敗者扣除 1 個皮斯，僅在皮斯歸零時遭到淘汰。'
                : '監獄賽落敗者皮斯歸零並淘汰，直到剩餘最後 2 名玩家進入決賽。'}
            </div>
          </div>
        )}

        {format === 'QUICK_PLAY' && (
          <div>
            <label
              htmlFor="quick-game-select"
              style={{ display: 'block', fontSize: '0.78rem', color: 'var(--text-secondary)', marginBottom: 6 }}
            >
              選擇對戰遊戲
            </label>
            <select
              id="quick-game-select"
              value={quickGameId}
              onChange={(e) => setQuickGameId(e.target.value as PlayableGameId)}
              style={{
                width: '100%',
                padding: '10px 12px',
                borderRadius: 8,
                background: 'var(--bg-abyss)',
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

        <button
          id="btn-confirm-create-room"
          type="button"
          className="btn-dp-gold"
          disabled={creating}
          onClick={() =>
            createRoom({
              mode: displayMode,
              sessionFormat: format,
              elimMode: eliminationMode,
              gameId: quickGameId,
            })
          }
          style={{ width: '100%', minHeight: 46 }}
        >
          <span>{creating ? '正在建立房間…' : '建立房間'}</span>
        </button>
      </DpModal>

      {/* Modal 3: Join Room by 4-Char Code */}
      <DpModal
        open={joinModalOpen}
        onClose={() => setJoinModalOpen(false)}
        subtitle="JOIN ROOM"
        title="輸入房間代碼加入"
      >
        <form
          onSubmit={(e) => {
            e.preventDefault();
            const cleaned = roomInput.trim().toUpperCase().replace(/[^A-Z0-9]/g, '');
            if (cleaned.length === 4) {
              onNavigate(`/r/${cleaned}`);
            }
          }}
          style={{ display: 'flex', flexDirection: 'column', gap: 12 }}
        >
          <input
            id="input-room-code"
            type="text"
            maxLength={4}
            autoFocus
            placeholder="例如：9QYM"
            value={roomInput}
            onChange={(e) => setRoomInput(e.target.value.toUpperCase())}
            className="room-code"
            style={{
              width: '100%',
              padding: '15px 14px',
              borderRadius: 10,
              border: '1px solid var(--border-stone)',
              background: 'var(--bg-abyss)',
              color: 'var(--text-primary)',
              fontSize: '1.55rem',
              textAlign: 'center',
              outline: 'none',
            }}
          />
          <button
            id="btn-submit-room-code"
            type="submit"
            className="btn-dp-gold"
            disabled={roomInput.trim().length < 4}
            style={{ width: '100%', minHeight: 46 }}
          >
            <span>加入房間</span>
          </button>
        </form>
      </DpModal>

      {/* Authentic devilsplan.jaehan.blog Paginated RULES Manual */}
      <RulesManualModal
        gameId={ruleManualGameId}
        onClose={() => setRuleManualGameId(null)}
      />
    </div>
  );
};
