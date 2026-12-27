import React, { useState } from 'react';
import { motion } from 'framer-motion';
import {
  BookOpen,
  Check,
  CheckCircle2,
  Crown,
  FastForward,
  Flame,
  Gavel,
  Lock,
  Monitor,
  Shield,
  Skull,
  Sparkles,
} from 'lucide-react';
import { getGameMeta } from '../../shared/catalog.ts';
import type { ClientToServerMessage, ProjectedRoomView } from '../../shared/types.ts';
import { soundEngine } from '../audio/soundEngine.ts';
import { AvatarBubble, GameLucideIcon, LockedBadge, PieceGem } from './DpUiKit.tsx';
import { RulesManualModal, RulesManualViewer } from './RulesManualModal.tsx';

interface SurvivalStagesProps {
  room: ProjectedRoomView;
  isTv: boolean;
  isHostControl: boolean;
  send: (msg: ClientToServerMessage) => void;
}

export const SurvivalStages: React.FC<SurvivalStagesProps> = ({
  room,
  isTv,
  isHostControl,
  send,
}) => {
  const [curseTarget, setCurseTarget] = useState<string>('');
  const [betPieces, setBetPieces] = useState<number>(1);
  const [controllerRulesOpen, setControllerRulesOpen] = useState(false);

  const me = room.selfId ? room.players.find((p) => p.id === room.selfId) : null;

  // 1. Cinematic Interludes: INTRO / DAY_BRIEFING / PRISON_INTRO (with Animated Iron Prison Bars!)
  if (
    room.phase === 'INTRO' ||
    room.phase === 'DAY_BRIEFING' ||
    room.phase === 'PRISON_INTRO'
  ) {
    const isPrison = room.phase === 'PRISON_INTRO';
    const survivors = room.players.filter((p) => p.zone !== 'EXILE');
    const prisoners = room.players.filter((p) => p.zone === 'PRISON');

    return (
      <motion.div
        key={room.phase + room.day}
        initial={{ opacity: 0, y: 12 }}
        animate={{ opacity: 1, y: 0 }}
        transition={{ duration: 0.4 }}
        style={{
          position: 'relative',
          overflow: 'hidden',
          padding: isTv ? '72px 32px' : '48px 20px',
          minHeight: isTv ? '64dvh' : '50dvh',
          textAlign: 'center',
          display: 'flex',
          flexDirection: 'column',
          alignItems: 'center',
          justifyContent: 'center',
          gap: 18,
          borderRadius: 20,
          background: isPrison
            ? 'radial-gradient(ellipse 65% 55% at 50% 45%, rgba(239, 68, 68, 0.12) 0%, transparent 72%)'
            : 'radial-gradient(ellipse 65% 55% at 50% 45%, rgba(214, 180, 106, 0.08) 0%, transparent 72%)',
        }}
      >
        {/* Subtle Steel Prison Bars on PRISON_INTRO */}
        {isPrison && (
          <motion.div
            initial={{ y: '-100%' }}
            animate={{ y: 0 }}
            transition={{ type: 'spring', stiffness: 160, damping: 24 }}
            aria-hidden="true"
            style={{
              position: 'absolute',
              inset: 0,
              pointerEvents: 'none',
              display: 'flex',
              justifyContent: 'space-evenly',
              opacity: 0.1,
            }}
          >
            {Array.from({ length: 9 }).map((_, idx) => (
              <div
                key={idx}
                style={{
                  width: 4,
                  height: '100%',
                  background: 'linear-gradient(90deg, #3f3f46, #a1a1aa, #27272a)',
                }}
              />
            ))}
          </motion.div>
        )}

        <div
          className="font-serif-gold"
          style={{
            fontSize: '0.78rem',
            letterSpacing: '0.28em',
            fontWeight: 700,
            color: isPrison ? 'var(--accent-crimson)' : 'var(--gold-300)',
          }}
        >
          {room.phase === 'INTRO'
            ? "THE DEVIL'S PLAN · PROLOGUE"
            : isPrison
            ? `DAY ${room.day} · PRISON MATCH`
            : `DAY ${room.day} · MAIN MATCH`}
        </div>

        <h2
          className="font-display"
          style={{
            margin: 0,
            fontSize: isTv ? 'clamp(2.2rem, 4.5vw, 3.2rem)' : 'clamp(1.75rem, 6vw, 2.3rem)',
            fontWeight: 700,
            position: 'relative',
            letterSpacing: '0.06em',
          }}
        >
          {room.phase === 'INTRO'
            ? '魔鬼的計謀'
            : isPrison
            ? `第 ${room.day} 天：監獄賽`
            : `第 ${room.day} 天：剩餘 ${survivors.length} 名玩家`}
        </h2>

        <div className="dp-ornament-divider" style={{ margin: '2px auto' }}>
          <span style={{ fontSize: '0.68rem' }}>◆</span>
        </div>

        <p
          style={{
            margin: 0,
            maxWidth: 560,
            fontSize: isTv ? '1.1rem' : '0.96rem',
            color: 'var(--text-secondary)',
            lineHeight: 1.75,
            position: 'relative',
          }}
        >
          {room.announcement}
        </p>

        {isPrison && prisoners.length > 0 && (
          <div style={{ display: 'flex', flexWrap: 'wrap', justifyContent: 'center', gap: 10, marginTop: 8 }}>
            {prisoners.map((p, idx) => (
              <motion.div
                key={p.id}
                initial={{ opacity: 0, y: 10 }}
                animate={{ opacity: 1, y: 0 }}
                transition={{ delay: idx * 0.08 }}
                style={{
                  display: 'inline-flex',
                  alignItems: 'center',
                  gap: 8,
                  padding: '6px 12px 6px 8px',
                  borderRadius: 999,
                  background: 'rgba(239, 68, 68, 0.1)',
                  border: '1px solid rgba(239, 68, 68, 0.32)',
                }}
              >
                <AvatarBubble avatar={p.avatar} name={p.name} size={28} />
                <span style={{ fontWeight: 700, fontSize: '0.86rem' }}>{p.name}</span>
                <PieceGem count={p.pieces} />
              </motion.div>
            ))}
          </div>
        )}

        {!isTv && isHostControl && (
          <button
            type="button"
            className="btn-dp-stone"
            style={{ minHeight: 40, padding: '8px 20px', marginTop: 8, fontSize: '0.84rem' }}
            onClick={() => {
              soundEngine.play('click');
              send({ type: 'HOST_NEXT_STEP', expectedPhase: room.phase });
            }}
          >
            <FastForward size={14} />
            <span>略過播報</span>
          </button>
        )}
      </motion.div>
    );
  }

  // 2. SECRET CONTRACT
  if (room.phase === 'CONTRACT') {
    const signedCount = room.contractSignedIds.length;
    const others = room.players.filter((p) => p.id !== room.selfId);

    return (
      <motion.div
        initial={{ opacity: 0, y: 10 }}
        animate={{ opacity: 1, y: 0 }}
        className="dp-gold-featured-card"
        style={{ padding: 22, display: 'flex', flexDirection: 'column', gap: 16 }}
      >
        <div style={{ textAlign: 'center' }}>
          <div className="font-serif-gold" style={{ fontSize: '0.76rem', fontWeight: 800 }}>
            SECRET CONTRACT · 已封印 {signedCount} / {room.players.length} 人
          </div>
          <h2 style={{ margin: '5px 0', fontSize: '1.45rem', fontWeight: 900 }}>簽署秘密契約</h2>
          <p style={{ margin: 0, fontSize: '0.85rem', color: 'var(--text-secondary)' }}>
            你的抉擇全程加密，直到決賽前夕【審判時刻】才當眾揭曉清算。
          </p>
        </div>

        {isTv ? (
          <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: 14 }}>
            <div className="dp-stone-card" style={{ padding: 18, borderColor: 'rgba(56, 189, 248, 0.35)' }}>
              <div style={{ display: 'flex', alignItems: 'center', gap: 8, color: 'var(--accent-cobalt)', fontWeight: 900 }}>
                <Shield size={19} />
                <span>暗影庇護</span>
              </div>
              <p style={{ fontSize: '0.85rem', color: 'var(--text-secondary)', margin: '8px 0 0', lineHeight: 1.55 }}>
                結算時若持有皮斯落於後段門檻，將獲得 2 個皮斯。
              </p>
            </div>
            <div className="dp-stone-card" style={{ padding: 18, borderColor: 'rgba(244, 63, 94, 0.38)' }}>
              <div style={{ display: 'flex', alignItems: 'center', gap: 8, color: 'var(--accent-crimson)', fontWeight: 900 }}>
                <Skull size={19} />
                <span>惡魔詛咒</span>
              </div>
              <p style={{ fontSize: '0.85rem', color: 'var(--text-secondary)', margin: '8px 0 0', lineHeight: 1.55 }}>
                秘密指定一名玩家；結算時若該目標皮斯位居前段，將扣除其 2 個皮斯。
              </p>
            </div>
          </div>
        ) : room.myContract ? (
          <LockedBadge
            text={`契約已確認：${
              room.myContract.type === 'SHELTER'
                ? '暗影庇護'
                : `惡魔詛咒 → ${room.players.find((p) => p.id === room.myContract?.targetId)?.name ?? ''}`
            }（等待其餘玩家）`}
          />
        ) : (
          <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fit, minmax(230px, 1fr))', gap: 12 }}>
            <button
              type="button"
              onClick={() => {
                soundEngine.play('lock');
                send({ type: 'SIGN_CONTRACT', contract: { type: 'SHELTER' } });
              }}
              className="dp-stone-card interactive"
              style={{
                padding: 18,
                textAlign: 'left',
                color: 'inherit',
                borderColor: 'rgba(56, 189, 248, 0.42)',
                display: 'flex',
                flexDirection: 'column',
                justifyContent: 'space-between',
                gap: 12,
              }}
            >
              <div>
                <div style={{ display: 'flex', alignItems: 'center', gap: 8, color: 'var(--accent-cobalt)', fontWeight: 900, fontSize: '1.02rem' }}>
                  <Shield size={20} />
                  <span>暗影庇護</span>
                </div>
                <p style={{ fontSize: '0.82rem', color: 'var(--text-secondary)', margin: '8px 0 0', lineHeight: 1.55 }}>
                  結算時若皮斯位居後段，將獲得 2 個皮斯。
                </p>
              </div>
              <span className="btn-dp-stone" style={{ width: '100%', borderColor: 'rgba(56,189,248,0.4)' }}>
                簽署暗影庇護
              </span>
            </button>

            <div
              className="dp-stone-card"
              style={{
                padding: 18,
                borderColor: 'rgba(244, 63, 94, 0.42)',
                display: 'flex',
                flexDirection: 'column',
                gap: 10,
              }}
            >
              <div style={{ display: 'flex', alignItems: 'center', gap: 8, color: 'var(--accent-crimson)', fontWeight: 900, fontSize: '1.02rem' }}>
                <Skull size={20} />
                <span>惡魔詛咒</span>
              </div>
              <p style={{ fontSize: '0.82rem', color: 'var(--text-secondary)', margin: 0, lineHeight: 1.5 }}>
                指定一名目標；結算時若該目標皮斯位居前段，將扣除其 2 個皮斯。
              </p>
              <select
                value={curseTarget}
                onChange={(e) => setCurseTarget(e.target.value)}
                style={{
                  width: '100%',
                  padding: '10px 12px',
                  borderRadius: 10,
                  background: 'rgba(9, 7, 15, 0.85)',
                  color: 'var(--text-primary)',
                  border: '1px solid var(--border-stone)',
                }}
              >
                <option value="">— 選擇詛咒目標 —</option>
                {others.map((o) => (
                  <option key={o.id} value={o.id}>
                    {o.name}
                  </option>
                ))}
              </select>
              <button
                type="button"
                className="btn-dp-gold"
                disabled={!curseTarget}
                onClick={() => {
                  soundEngine.play('lock');
                  send({
                    type: 'SIGN_CONTRACT',
                    contract: { type: 'CURSE', targetId: curseTarget },
                  });
                }}
              >
                封印詛咒契約
              </button>
            </div>
          </div>
        )}
      </motion.div>
    );
  }

  // 3. SNAKE DRAFT
  if (room.phase === 'TEAM_DRAFT' && room.draft) {
    const activeCapId = room.draft.pickOrder[room.draft.currentPickIndex];
    const activeCap = room.players.find((p) => p.id === activeCapId);
    const isMyPick = room.selfId === activeCapId;

    return (
      <motion.div
        initial={{ opacity: 0, y: 10 }}
        animate={{ opacity: 1, y: 0 }}
        className="dp-gold-featured-card"
        style={{ padding: 22, display: 'flex', flexDirection: 'column', gap: 14 }}
      >
        <div style={{ textAlign: 'center' }}>
          <div className="font-serif-gold" style={{ fontSize: '0.76rem', fontWeight: 800 }}>
            SNAKE DRAFT · 低皮斯隊長 S 型選秀
          </div>
          <h2 style={{ margin: '4px 0', fontSize: '1.38rem' }}>
            輪到隊長 <span style={{ color: 'var(--gold-300)' }}>{activeCap?.name}</span> 挑選盟友
          </h2>
        </div>

        <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fit, minmax(190px, 1fr))', gap: 10 }}>
          {room.teams.map((t) => (
            <div
              key={t.id}
              className="dp-stone-card"
              style={{ padding: 13, borderTop: `3px solid ${t.color}` }}
            >
              <div style={{ fontWeight: 800, color: t.color, fontSize: '0.88rem', marginBottom: 8 }}>
                {t.name}
              </div>
              <div style={{ display: 'flex', flexWrap: 'wrap', gap: 6 }}>
                {t.memberIds.map((mid) => {
                  const mp = room.players.find((p) => p.id === mid);
                  return (
                    <span
                      key={mid}
                      style={{
                        display: 'inline-flex',
                        alignItems: 'center',
                        gap: 5,
                        fontSize: '0.78rem',
                        padding: '3px 9px',
                        borderRadius: 99,
                        background: 'rgba(255,255,255,0.07)',
                      }}
                    >
                      {mp?.name}
                      {mid === t.captainId && <Crown size={12} color="var(--gold-300)" />}
                    </span>
                  );
                })}
              </div>
            </div>
          ))}
        </div>

        <div>
          <div style={{ fontSize: '0.8rem', color: 'var(--text-secondary)', marginBottom: 8 }}>
            {isMyPick ? '請點選一名玩家納入你的陣營：' : '自由球員池：'}
          </div>
          <div style={{ display: 'flex', flexWrap: 'wrap', gap: 8 }}>
            {room.draft.availableIds.map((aid) => {
              const ap = room.players.find((p) => p.id === aid);
              return (
                <button
                  key={aid}
                  type="button"
                  disabled={!isMyPick}
                  className={isMyPick ? 'btn-dp-gold' : 'btn-dp-stone'}
                  onClick={() => {
                    soundEngine.play('join');
                    send({ type: 'DRAFT_PICK', targetId: aid });
                  }}
                >
                  <span>{ap?.name}</span>
                  <PieceGem count={ap?.pieces ?? 0} />
                </button>
              );
            })}
          </div>
        </div>
      </motion.div>
    );
  }

  // 4. MATCH_TUTORIAL (3-View: Single-Screen Mobile Manual / Dual-Screen Standby Controller / TV Theatre)
  if (room.phase === 'MATCH_TUTORIAL' && room.activeMatch) {
    const meta = getGameMeta(room.activeMatch.gameId);
    const isPrison = room.activeMatch.kind === 'PRISON_MATCH';
    const isControllerTutorial = !isTv && room.settings.displayMode === 'TV_AND_MOBILE';
    const isParticipant = me ? room.activeMatch.participantIds.includes(me.id) : false;
    const readySet = new Set(room.phaseReadyIds ?? []);
    const participants = room.activeMatch.participantIds
      .map((pid) => room.players.find((p) => p.id === pid))
      .filter((p): p is NonNullable<typeof p> => Boolean(p));
    const readyCount = participants.filter((p) => readySet.has(p.id)).length;
    const totalCount = participants.length;
    const isSelfReady = Boolean(me && readySet.has(me.id));
    const isLaunching = Boolean(room.timer);

    const handleToggleReady = () => {
      if (!isParticipant || isTv) return;
      soundEngine.play(isSelfReady ? 'click' : 'lock');
      send({ type: 'TOGGLE_PHASE_READY', ready: !isSelfReady });
    };

    const stageLabel =
      room.activeMatch.kind === 'MAIN_MATCH'
        ? `DAY ${room.day} · 主賽`
        : isPrison
        ? `DAY ${room.day} · 監獄賽`
        : room.activeMatch.kind === 'FINAL_MATCH'
        ? 'FINAL · 最終決賽'
        : '單局對戰';

    const exilePredictionCard = me?.zone === 'EXILE' && (
      <div className="dp-stone-card" style={{ padding: 12, width: '100%' }}>
        <div style={{ fontSize: '0.8rem', fontWeight: 700, color: 'var(--gold-300)', marginBottom: 8 }}>
          淘汰者預測：預測本局第 1 名
        </div>
        <div style={{ display: 'flex', flexWrap: 'wrap', gap: 6 }}>
          {room.activeMatch.participantIds.map((pid) => {
            const pl = room.players.find((p) => p.id === pid);
            const picked = room.exilePredictions[me.id] === pid;
            return (
              <button
                key={pid}
                type="button"
                className={picked ? 'btn-dp-gold' : 'btn-dp-stone'}
                style={{ minHeight: 34, padding: '4px 12px', fontSize: '0.8rem' }}
                onClick={() => send({ type: 'EXILE_PREDICT', targetId: pid })}
              >
                {pl?.name}
              </button>
            );
          })}
        </div>
      </div>
    );

    const renderReadyChips = (compact = false) => (
      <div className="dp-ready-chips" data-compact={compact ? 'true' : undefined}>
        {participants.map((p) => {
          const done = readySet.has(p.id);
          return (
            <span
              key={p.id}
              className="dp-ready-chip"
              data-ready={done ? 'true' : 'false'}
              data-self={!isTv && p.id === room.selfId ? 'true' : undefined}
            >
              <span className="dp-ready-chip-icon" aria-hidden="true">
                {done ? <Check size={11} strokeWidth={3} /> : <span className="dp-ready-dot" />}
              </span>
              <span className="dp-ready-chip-name">{p.name}</span>
            </span>
          );
        })}
      </div>
    );

    // View A: Dual-Screen Handheld Controller (/r/:code in TV_AND_MOBILE)
    if (isControllerTutorial) {
      return (
        <motion.div
          key={`${room.activeMatch.gameId}-${room.activeMatch.kind}-ctrl`}
          initial={{ opacity: 0, y: 10 }}
          animate={{ opacity: 1, y: 0 }}
          className="dp-tutorial-controller"
        >
          <div className="dp-stone-card dp-tutorial-ctrl-card">
            <div className="dp-tutorial-ctrl-top">
              <span className={`zone-pill ${isPrison ? 'prison' : 'living'}`}>{stageLabel}</span>
              <span className="dp-tutorial-role-pill">
                {me?.zone === 'EXILE'
                  ? '流放席觀戰'
                  : isParticipant
                  ? '本局參賽者'
                  : '生活棟觀戰'}
              </span>
            </div>

            <div className="dp-tutorial-ctrl-hero">
              <span className="dp-icon-tile gold" style={{ width: 52, height: 52, borderRadius: 12 }}>
                <GameLucideIcon gameId={meta.id} size={24} />
              </span>
              <div style={{ minWidth: 0 }}>
                <h2 className="font-display dp-tutorial-ctrl-title">{meta.titleZh}</h2>
                <div className="dp-tutorial-ctrl-sub">
                  {meta.titleEn} · {meta.category}
                </div>
              </div>
            </div>

            <div className="dp-tutorial-tv-banner">
              <Monitor size={15} />
              <span>大螢幕正播報規則，請確認理解規則後按下準備完成。</span>
            </div>

            {/* Participant Ready Progress */}
            <div className="dp-ready-box" data-launching={isLaunching ? 'true' : undefined}>
              <div className="dp-ready-box-head">
                <span className="dp-ready-box-label">
                  {isLaunching ? '全員就緒 · 即將開賽' : '參賽者準備進度'}
                </span>
                <span className="dp-ready-box-count font-display tabular">
                  {readyCount} / {totalCount}
                </span>
              </div>
              {renderReadyChips()}
            </div>

            {exilePredictionCard}

            <div className="dp-tutorial-ctrl-actions">
              <button
                type="button"
                className="btn-dp-secondary"
                style={{ width: '100%', minHeight: 44 }}
                onClick={() => {
                  soundEngine.play('click');
                  setControllerRulesOpen(true);
                }}
              >
                <BookOpen size={16} />
                <span>查看圖解規則</span>
              </button>

              {isParticipant && (
                <button
                  type="button"
                  className={isSelfReady ? 'btn-dp-ready-done' : 'btn-dp-primary'}
                  style={{ width: '100%', minHeight: 48 }}
                  onClick={handleToggleReady}
                >
                  <CheckCircle2 size={17} />
                  <span>{isSelfReady ? '已準備完成（點擊取消）' : '已了解規則 · 準備完成'}</span>
                </button>
              )}

              {isHostControl && !isLaunching && (
                <button
                  type="button"
                  className="btn-dp-stone"
                  style={{ width: '100%', minHeight: 40, fontSize: '0.82rem' }}
                  onClick={() => {
                    soundEngine.play('lock');
                    send({ type: 'HOST_NEXT_STEP', expectedPhase: room.phase });
                  }}
                >
                  <Flame size={15} />
                  <span>房主直接開賽</span>
                </button>
              )}
            </div>
          </div>

          <RulesManualModal
            gameId={controllerRulesOpen ? room.activeMatch.gameId : null}
            onClose={() => setControllerRulesOpen(false)}
          />
        </motion.div>
      );
    }

    // View B: ALL_MOBILE (Desktop & Mobile — single-screen zero-scroll visual manual + participant ready check)
    if (!isTv) {
      return (
        <motion.div
          key={`${room.activeMatch.gameId}-${room.activeMatch.kind}-mobile`}
          initial={{ opacity: 0, y: 10 }}
          animate={{ opacity: 1, y: 0 }}
          className="dp-tutorial-focused"
        >
          <div className="dp-tutorial-context-bar">
            <span className={`zone-pill ${isPrison ? 'prison' : 'living'}`}>{stageLabel}</span>
            <span className="dp-tutorial-reason">
              {isLaunching ? '全員就緒 · 即將開賽' : `準備完成 ${readyCount} / ${totalCount}`}
            </span>
          </div>

          {exilePredictionCard}

          <RulesManualViewer
            gameId={room.activeMatch.gameId}
            finishLabel={
              isParticipant
                ? isSelfReady
                  ? '已準備完成'
                  : '已了解規則 · 準備完成'
                : '確認'
            }
            onFinish={
              isParticipant && !isSelfReady
                ? () => handleToggleReady()
                : undefined
            }
          />

          <div className="dp-tutorial-ready-footer" data-launching={isLaunching ? 'true' : undefined}>
            {renderReadyChips(true)}
            <div className="dp-tutorial-ready-btns">
              {isParticipant && (
                <button
                  type="button"
                  className={isSelfReady ? 'btn-dp-ready-done' : 'btn-dp-primary'}
                  style={{ flex: 1, minHeight: 44 }}
                  onClick={handleToggleReady}
                >
                  <CheckCircle2 size={16} />
                  <span>{isSelfReady ? '已準備完成' : '準備完成'}</span>
                </button>
              )}
              {isHostControl && !isLaunching && (
                <button
                  type="button"
                  className="btn-dp-stone dp-host-override-btn"
                  onClick={() => {
                    soundEngine.play('lock');
                    send({ type: 'HOST_NEXT_STEP', expectedPhase: room.phase });
                  }}
                >
                  <Flame size={15} />
                  <span>直接開始</span>
                </button>
              )}
            </div>
          </div>
        </motion.div>
      );
    }

    // View C: TV Projector Broadcast (/tv/:code — 1440x900 widescreen theatre briefing, zero manual clicks required)
    return (
      <motion.div
        key={`${room.activeMatch.gameId}-${room.activeMatch.kind}-tv`}
        initial={{ opacity: 0, y: 10 }}
        animate={{ opacity: 1, y: 0 }}
        className="dp-tutorial-split"
        style={{ padding: '16px 12px' }}
      >
        <div style={{ display: 'flex', flexDirection: 'column', gap: 14 }}>
          <div style={{ display: 'flex', alignItems: 'center', gap: 10, flexWrap: 'wrap' }}>
            <span className={`zone-pill ${isPrison ? 'prison' : 'living'}`}>{stageLabel}</span>
            <span style={{ fontSize: '0.82rem', color: 'var(--text-muted)' }}>
              {room.activeMatch.dispatchReason}
            </span>
          </div>

          <div style={{ display: 'flex', alignItems: 'center', gap: 14 }}>
            <span className="dp-icon-tile gold" style={{ width: 54, height: 54, borderRadius: 12 }}>
              <GameLucideIcon gameId={meta.id} size={26} />
            </span>
            <div>
              <h2
                className="font-display"
                style={{
                  margin: 0,
                  fontSize: 'clamp(2rem, 3.6vw, 2.7rem)',
                  fontWeight: 700,
                }}
              >
                {meta.titleZh}
              </h2>
              <div style={{ fontSize: '0.86rem', color: 'var(--text-secondary)', marginTop: 3 }}>
                {meta.titleEn} · {meta.category}
              </div>
            </div>
          </div>

          <div style={{ display: 'flex', flexDirection: 'column', gap: 8, marginTop: 2 }}>
            {meta.rulesBullets.map((line, i) => (
              <div
                key={i}
                style={{
                  display: 'flex',
                  alignItems: 'flex-start',
                  gap: 10,
                  padding: '10px 14px',
                  borderRadius: 10,
                  background: 'rgba(23, 23, 32, 0.84)',
                  border: '1px solid var(--border-stone)',
                  fontSize: '0.9rem',
                  color: 'var(--text-primary)',
                  lineHeight: 1.55,
                }}
              >
                <span
                  className="font-mono"
                  style={{
                    width: 22,
                    height: 22,
                    borderRadius: '50%',
                    background: isPrison ? 'var(--accent-crimson)' : 'var(--primary)',
                    color: '#ffffff',
                    fontSize: '0.74rem',
                    fontWeight: 700,
                    display: 'inline-flex',
                    alignItems: 'center',
                    justifyContent: 'center',
                    flexShrink: 0,
                    marginTop: 1,
                  }}
                >
                  {i + 1}
                </span>
                <span>{line}</span>
              </div>
            ))}
          </div>

          {/* TV Live Participant Ready Board */}
          <div className="dp-tv-ready-board" data-launching={isLaunching ? 'true' : undefined}>
            <div className="dp-tv-ready-head">
              <span className="dp-tv-ready-title">
                {isLaunching ? '全員就緒 · 即將開賽' : '請所有參賽者於手機按下「準備完成」'}
              </span>
              <span className="dp-tv-ready-counter font-display tabular">
                {readyCount} / {totalCount}
              </span>
            </div>
            <div className="dp-tv-ready-grid">
              {participants.map((p) => {
                const done = readySet.has(p.id);
                return (
                  <div
                    key={p.id}
                    className="dp-tv-ready-card"
                    data-ready={done ? 'true' : 'false'}
                  >
                    <AvatarBubble avatar={p.avatar} name={p.name} size={28} highlightGold={done} />
                    <span className="dp-tv-ready-name">{p.name}</span>
                    <span className="dp-tv-ready-status">
                      {done ? (
                        <>
                          <Check size={13} strokeWidth={3} />
                          <span>已準備</span>
                        </>
                      ) : (
                        <span>閱讀中</span>
                      )}
                    </span>
                  </div>
                );
              })}
            </div>
          </div>
        </div>

        <div style={{ display: 'flex', justifyContent: 'center' }}>
          <RulesManualViewer gameId={room.activeMatch.gameId} />
        </div>
      </motion.div>
    );
  }

  // 5. MATCH_RESULT (Animated Standings Shuffle + Living/Prison/Revival Badges + Early Continue)
  if (room.phase === 'MATCH_RESULT' && room.lastMatchResult) {
    const res = room.lastMatchResult;
    const meta = getGameMeta(res.gameId);
    const readySet = new Set(room.phaseReadyIds ?? []);
    const resultIds = res.rankings.map((r) => r.playerId);
    const readyCount = resultIds.filter((id) => readySet.has(id)).length;
    const totalCount = resultIds.length;
    const isResultParticipant = Boolean(me && resultIds.includes(me.id));
    const isResultReady = Boolean(me && readySet.has(me.id));

    return (
      <motion.div
        initial={{ opacity: 0, y: 10 }}
        animate={{ opacity: 1, y: 0 }}
        className="dp-gold-featured-card"
        style={{ padding: 22, display: 'flex', flexDirection: 'column', gap: 15 }}
      >
        <div>
          <div className="font-serif-gold" style={{ fontSize: '0.76rem', fontWeight: 800 }}>
            MATCH RESULT · {meta.titleZh}
          </div>
          <h2 style={{ margin: '5px 0 0', fontSize: '1.3rem', lineHeight: 1.45 }}>
            {room.announcement}
          </h2>
        </div>

        <div style={{ display: 'flex', flexDirection: 'column', gap: 8 }}>
          {res.rankings.map((row, idx) => {
            const pl = room.players.find((p) => p.id === row.playerId);
            const isRevived = row.outcome === 'PRISON_REVIVED';
            const isPrison = row.outcome === 'SENT_TO_PRISON';
            const isElim = row.outcome === 'ELIMINATED';

            return (
              <motion.div
                layout
                key={row.playerId}
                initial={{ opacity: 0, x: -14 }}
                animate={{ opacity: 1, x: 0 }}
                transition={{ delay: idx * 0.055, type: 'spring', stiffness: 320, damping: 26 }}
                className="dp-stone-card"
                style={{
                  padding: '11px 14px',
                  display: 'flex',
                  alignItems: 'center',
                  justifyContent: 'space-between',
                  gap: 10,
                  flexWrap: 'wrap',
                  borderColor:
                    row.rank === 1 || isRevived
                      ? 'var(--gold-border)'
                      : isPrison
                      ? 'rgba(244, 63, 94, 0.35)'
                      : undefined,
                }}
              >
                <div style={{ display: 'flex', alignItems: 'center', gap: 10 }}>
                  <span
                    className="font-mono"
                    style={{
                      width: 26,
                      fontWeight: 900,
                      color: row.rank === 1 ? 'var(--gold-300)' : 'var(--text-muted)',
                    }}
                  >
                    #{row.rank}
                  </span>
                  {pl && <AvatarBubble avatar={pl.avatar} name={pl.name} size={32} highlightGold={row.rank === 1} />}
                  <div>
                    <div style={{ display: 'flex', alignItems: 'center', gap: 7, flexWrap: 'wrap' }}>
                      <span style={{ fontWeight: 800 }}>{pl?.name}</span>
                      {row.outcome === 'LIVING_PROMOTED' && (
                        <span className="zone-pill living">生活棟</span>
                      )}
                      {isPrison && (
                        <span className="zone-pill prison">
                          <Lock size={11} /> 監獄棟
                        </span>
                      )}
                      {isRevived && (
                        <span className="zone-pill living">
                          <Sparkles size={11} /> 返回生活棟
                        </span>
                      )}
                      {row.outcome === 'PRISON_ZERO' && (
                        <span className="zone-pill living">不淘汰（+0）</span>
                      )}
                      {row.outcome === 'PRISON_DEDUCT' && (
                        <span className="zone-pill prison">扣皮斯存活</span>
                      )}
                      {isElim && <span className="zone-pill exile">淘汰</span>}
                      {row.outcome === 'CHAMPION' && (
                        <span className="piece-chip">最終優勝</span>
                      )}
                    </div>
                    {row.note && (
                      <div style={{ fontSize: '0.75rem', color: 'var(--text-secondary)', marginTop: 2 }}>
                        {row.note}
                      </div>
                    )}
                  </div>
                </div>

                <div style={{ display: 'flex', alignItems: 'center', gap: 8 }}>
                  {row.pieceDelta > 0 && (
                    <span className="font-mono tabular" style={{ fontSize: '0.84rem', color: 'var(--gold-300)', fontWeight: 800 }}>
                      +{row.pieceDelta} 皮斯
                    </span>
                  )}
                  {row.pieceDelta < 0 && (
                    <span className="font-mono tabular" style={{ fontSize: '0.84rem', color: 'var(--accent-crimson)', fontWeight: 800 }}>
                      {row.pieceDelta} 皮斯
                    </span>
                  )}
                  {row.pieceDelta > 0 && <PieceGem count={row.pieceDelta} />}
                </div>
              </motion.div>
            );
          })}
        </div>

        {isTv ? (
          <div className="dp-result-tv-foot">
            <span>確認進度 {readyCount} / {totalCount} · 全員確認或倒數結束後自動進入下一階段</span>
          </div>
        ) : (
          <div className="dp-tutorial-ready-btns">
            {isResultParticipant && (
              <button
                type="button"
                className={isResultReady ? 'btn-dp-ready-done' : 'btn-dp-gold'}
                style={{ flex: 1, minHeight: 46 }}
                onClick={() => {
                  soundEngine.play(isResultReady ? 'click' : 'lock');
                  send({ type: 'TOGGLE_PHASE_READY', ready: !isResultReady });
                }}
              >
                <CheckCircle2 size={16} />
                <span>
                  {isResultReady
                    ? `已確認繼續 (${readyCount}/${totalCount})`
                    : `繼續下一階段 (${readyCount}/${totalCount})`}
                </span>
              </button>
            )}
            {isHostControl && (
              <button
                type="button"
                className="btn-dp-stone dp-host-override-btn"
                onClick={() => {
                  soundEngine.play('click');
                  send({ type: 'HOST_NEXT_STEP', expectedPhase: room.phase });
                }}
              >
                <FastForward size={15} />
                <span>立即前進</span>
              </button>
            )}
          </div>
        )}
      </motion.div>
    );
  }

  // 6. CHANCE & FATE (Pieces-only betting)
  if (room.phase === 'CHANCE_FATE' && room.chanceFate) {
    const cf = room.chanceFate;
    const activeId = cf.turnOrder[cf.currentIndex];
    const activePlayer = room.players.find((p) => p.id === activeId);
    const isMyTurn = room.selfId === activeId;
    const isBottomHalf = cf.currentIndex < Math.ceil(cf.turnOrder.length / 2);
    const totalPieces = activePlayer?.pieces ?? 0;
    const maxBet = Math.max(1, isBottomHalf ? totalPieces : Math.floor(totalPieces / 2));
    const effectiveBet = Math.max(1, Math.min(betPieces, maxBet));

    return (
      <motion.div
        initial={{ opacity: 0, y: 10 }}
        animate={{ opacity: 1, y: 0 }}
        className="dp-gold-featured-card"
        style={{ padding: 22, display: 'flex', flexDirection: 'column', gap: 15 }}
      >
        <div style={{ textAlign: 'center' }}>
          <div className="font-serif-gold" style={{ fontSize: '0.76rem', fontWeight: 800 }}>
            CHANCE &amp; FATE · 機會與命運
          </div>
          <h2 style={{ margin: '4px 0', fontSize: '1.4rem' }}>
            輪到 <span style={{ color: 'var(--gold-300)' }}>{activePlayer?.name}</span>（持有 {totalPieces} 個皮斯）
          </h2>
          <div style={{ fontSize: '0.8rem', color: 'var(--text-secondary)' }}>
            牌組內含：[ ×2 , ×2 , ×1.5 , ×1 , ×0.5 , ×0 ]
          </div>
        </div>

        {cf.lastOutcome && (
          <div className="dp-stone-card" style={{ padding: 10, textAlign: 'center', fontSize: '0.82rem' }}>
            前一位結果：{room.players.find((p) => p.id === cf.lastOutcome?.playerId)?.name}{' '}
            {cf.lastOutcome.betPieces === 0
              ? '選擇不押注'
              : `押注 ${cf.lastOutcome.betPieces} 個皮斯，抽中 ×${cf.lastOutcome.multiplier}（${
                  cf.lastOutcome.pieceDelta >= 0 ? `+${cf.lastOutcome.pieceDelta}` : cf.lastOutcome.pieceDelta
                } 皮斯）`}
          </div>
        )}

        {cf.subPhase === 'BET' ? (
          isMyTurn ? (
            <div className="dp-stone-card" style={{ padding: 16, display: 'flex', flexDirection: 'column', gap: 12 }}>
              <div style={{ display: 'flex', justifyContent: 'space-between', fontWeight: 800 }}>
                <span>押注皮斯（上限 {maxBet} 個）</span>
                <span style={{ color: 'var(--gold-300)' }}>
                  押注 {effectiveBet} 個皮斯
                </span>
              </div>
              <input
                type="range"
                min={1}
                max={maxBet}
                step={1}
                value={effectiveBet}
                onChange={(e) => setBetPieces(Number(e.target.value))}
                style={{ accentColor: '#cfa54a' }}
              />
              <div style={{ display: 'grid', gridTemplateColumns: '1fr 2fr', gap: 8 }}>
                <button
                  type="button"
                  className="btn-dp-stone"
                  onClick={() => send({ type: 'CHANCE_BET', betPieces: 0, skip: true })}
                >
                  不押注
                </button>
                <button
                  type="button"
                  className="btn-dp-gold"
                  onClick={() => {
                    soundEngine.play('flip');
                    send({ type: 'CHANCE_BET', betPieces: effectiveBet });
                  }}
                >
                  確認押注
                </button>
              </div>
            </div>
          ) : (
            <div style={{ textAlign: 'center', padding: 14, color: 'var(--text-secondary)' }}>
              等待 {activePlayer?.name} 決定押注皮斯數…
            </div>
          )
        ) : (
          <div style={{ display: 'grid', gridTemplateColumns: 'repeat(3, 1fr)', gap: 10 }}>
            {cf.cards.map((val, idx) => {
              const revealed = val >= 0;
              return (
                <motion.button
                  key={idx}
                  type="button"
                  whileHover={isMyTurn && !revealed ? { y: -4, scale: 1.02 } : undefined}
                  animate={{ rotateY: revealed ? 180 : 0 }}
                  transition={{ duration: 0.4 }}
                  disabled={!isMyTurn || cf.chosenCardIndex !== null}
                  onClick={() => {
                    soundEngine.play('flip');
                    send({ type: 'CHANCE_PICK_CARD', cardIndex: idx });
                  }}
                  className={revealed ? 'poker-card-face' : 'poker-card-back'}
                  style={{
                    height: 102,
                    cursor: isMyTurn ? 'pointer' : 'default',
                    alignItems: 'center',
                    justifyContent: 'center',
                  }}
                >
                  {revealed ? (
                    <span
                      className="font-mono"
                      style={{
                        transform: 'rotateY(180deg)',
                        fontSize: '1.35rem',
                        fontWeight: 900,
                        color: val >= 1.5 ? '#b45309' : '#be123c',
                      }}
                    >
                      ×{val}
                    </span>
                  ) : (
                    <span className="font-serif-gold" style={{ fontSize: '0.78rem', fontWeight: 800 }}>
                      ◆ FATE ◆
                    </span>
                  )}
                </motion.button>
              );
            })}
          </div>
        )}
      </motion.div>
    );
  }

  // 7. JUDGMENT
  if (room.phase === 'JUDGMENT') {
    return (
      <motion.div
        initial={{ opacity: 0, y: 10 }}
        animate={{ opacity: 1, y: 0 }}
        className="dp-gold-featured-card"
        style={{ padding: 22, display: 'flex', flexDirection: 'column', gap: 14 }}
      >
        <div style={{ textAlign: 'center' }}>
          <div className="font-serif-gold" style={{ fontSize: '0.76rem', color: 'var(--accent-crimson)', fontWeight: 800 }}>
            JUDGMENT · 秘密契約結算
          </div>
          <h2 style={{ margin: '4px 0', fontSize: '1.45rem', display: 'flex', alignItems: 'center', justifyContent: 'center', gap: 8 }}>
            <Gavel size={22} color="var(--gold-300)" />
            <span>秘密契約皮斯結算</span>
          </h2>
        </div>

        <div style={{ display: 'flex', flexDirection: 'column', gap: 8 }}>
          {room.judgmentLog.map((j, idx) => {
            const actor = room.players.find((p) => p.id === j.playerId);
            return (
              <motion.div
                key={idx}
                initial={{ opacity: 0, x: -10 }}
                animate={{ opacity: 1, x: 0 }}
                transition={{ delay: idx * 0.08 }}
                className="dp-stone-card"
                style={{
                  padding: '11px 14px',
                  display: 'flex',
                  justifyContent: 'space-between',
                  alignItems: 'center',
                  gap: 8,
                }}
              >
                <div style={{ fontSize: '0.86rem' }}>
                  <strong>{actor?.name}</strong>{' '}
                  <span style={{ color: 'var(--text-secondary)' }}>
                    （{j.contract.type === 'SHELTER' ? '暗影庇護' : '惡魔詛咒'}）— {j.reason}
                  </span>
                </div>
                <span
                  className="font-mono"
                  style={{
                    fontWeight: 900,
                    color:
                      j.pieceDelta > 0
                        ? 'var(--accent-emerald)'
                        : j.pieceDelta < 0
                        ? 'var(--accent-crimson)'
                        : 'var(--text-muted)',
                  }}
                >
                  {j.pieceDelta > 0 ? `+${j.pieceDelta}` : j.pieceDelta} 皮斯
                </span>
              </motion.div>
            );
          })}
        </div>

        {isHostControl && (
          <button
            type="button"
            className="btn-dp-gold"
            onClick={() => send({ type: 'HOST_NEXT_STEP', expectedPhase: room.phase })}
          >
            進入最終決賽
          </button>
        )}
      </motion.div>
    );
  }

  return null;
};
