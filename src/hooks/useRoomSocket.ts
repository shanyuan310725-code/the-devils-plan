import { useCallback, useEffect, useRef, useState } from 'react';
import type {
  ClientToServerMessage,
  EmoteEvent,
  ProjectedRoomView,
  ServerToClientMessage,
} from '../../shared/types.ts';
import { soundEngine } from '../audio/soundEngine.ts';

export interface StoredPlayerSession {
  playerId: string;
  name: string;
  avatar: string;
}

export function loadStoredSession(roomCode: string): StoredPlayerSession | null {
  try {
    const raw = localStorage.getItem(`tdp-session:${roomCode.toUpperCase()}`);
    if (!raw) return null;
    return JSON.parse(raw) as StoredPlayerSession;
  } catch {
    return null;
  }
}

export function saveStoredSession(roomCode: string, session: StoredPlayerSession): void {
  try {
    localStorage.setItem(`tdp-session:${roomCode.toUpperCase()}`, JSON.stringify(session));
  } catch {
    // Ignore storage quota errors
  }
}

export function useRoomSocket(roomCode: string, mode: 'PLAYER' | 'TV') {
  const [roomState, setRoomState] = useState<ProjectedRoomView | null>(null);
  const [connected, setConnected] = useState(false);
  const [errorMsg, setErrorMsg] = useState<string | null>(null);
  const [standbyReason, setStandbyReason] = useState<string | null>(null);
  const [serverOffsetMs, setServerOffsetMs] = useState(0);
  const [liveEmotes, setLiveEmotes] = useState<EmoteEvent[]>([]);

  const wsRef = useRef<WebSocket | null>(null);
  const lastAnnouncementRef = useRef<string | null>(null);
  const lastPhaseRef = useRef<ProjectedRoomView['phase'] | null>(null);
  const reconnectTimerRef = useRef<number | null>(null);
  const standbyRef = useRef(false);

  const send = useCallback((msg: ClientToServerMessage) => {
    const ws = wsRef.current;
    if (ws && ws.readyState === WebSocket.OPEN) {
      ws.send(JSON.stringify(msg));
    }
  }, []);

  const connect = useCallback(() => {
    if (!roomCode) return;
    standbyRef.current = false;
    setStandbyReason(null);

    const proto = window.location.protocol === 'https:' ? 'wss:' : 'ws:';
    const wsUrl = `${proto}//${window.location.host}/api/room/${roomCode.toUpperCase()}/ws`;
    const ws = new WebSocket(wsUrl);
    wsRef.current = ws;

    ws.onopen = () => {
      setConnected(true);
      setErrorMsg(null);
      ws.send(JSON.stringify({ type: 'PING', clientTs: Date.now() }));

      if (mode === 'TV') {
        ws.send(JSON.stringify({ type: 'JOIN_TV' }));
      } else {
        const stored = loadStoredSession(roomCode);
        if (stored) {
          ws.send(
            JSON.stringify({
              type: 'JOIN_PLAYER',
              playerId: stored.playerId,
              name: stored.name,
              avatar: stored.avatar,
            })
          );
        }
      }
    };

    ws.onmessage = (ev) => {
      let msg: ServerToClientMessage;
      try {
        msg = JSON.parse(String(ev.data)) as ServerToClientMessage;
      } catch {
        return;
      }

      if (msg.type === 'PONG') {
        const rtt = Date.now() - msg.clientTs;
        const estimatedServerNow = msg.serverTs + rtt / 2;
        setServerOffsetMs(estimatedServerNow - Date.now());
        return;
      }

      if (msg.type === 'ERROR') {
        setErrorMsg(msg.message);
        soundEngine.play('error');
        return;
      }

      if (msg.type === 'STANDBY_LOCKED') {
        standbyRef.current = true;
        setStandbyReason(msg.reason);
        ws.close();
        return;
      }

      if (msg.type === 'EMOTE_BROADCAST') {
        setLiveEmotes((prev) => [...prev.slice(-8), msg.event]);
        return;
      }

      if (msg.type === 'STATE_SYNC') {
        setRoomState(msg.state);
        if (msg.state.selfId) {
          const me = msg.state.players.find((p) => p.id === msg.state.selfId);
          if (me) {
            saveStoredSession(roomCode, {
              playerId: me.id,
              name: me.name,
              avatar: me.avatar,
            });
          }
        }
        const prevPhase = lastPhaseRef.current;
        if (prevPhase !== msg.state.phase) {
          lastPhaseRef.current = msg.state.phase;
          if (msg.state.phase === 'MATCH_PLAY' || msg.state.phase === 'LOBBY') {
            soundEngine.stopSpeaking();
          }
        }
        // Speak new announcements on TV or in All-Mobile mode (never re-speak after entering active gameplay)
        if (
          msg.state.phase !== 'MATCH_PLAY' &&
          msg.state.announcement &&
          msg.state.announcement !== lastAnnouncementRef.current
        ) {
          lastAnnouncementRef.current = msg.state.announcement;
          if (
            mode === 'TV' ||
            (msg.state.settings.displayMode === 'ALL_MOBILE' &&
              msg.state.selfId === msg.state.hostId)
          ) {
            soundEngine.announce(msg.state.announcement);
          }
        }
      }
    };

    ws.onclose = () => {
      setConnected(false);
      if (!standbyRef.current) {
        reconnectTimerRef.current = window.setTimeout(() => {
          connect();
        }, 1800);
      }
    };
  }, [roomCode, mode]);

  useEffect(() => {
    connect();
    return () => {
      if (reconnectTimerRef.current) {
        clearTimeout(reconnectTimerRef.current);
      }
      standbyRef.current = true;
      wsRef.current?.close();
    };
  }, [connect]);

  const joinAsPlayer = useCallback(
    (name: string, avatar: string) => {
      const stored = loadStoredSession(roomCode);
      const pid = stored?.playerId ?? crypto.randomUUID();
      saveStoredSession(roomCode, { playerId: pid, name, avatar });
      soundEngine.play('join');
      void soundEngine.requestWakeLock();
      send({
        type: 'JOIN_PLAYER',
        playerId: pid,
        name,
        avatar,
      });
    },
    [roomCode, send]
  );

  return {
    roomState,
    connected,
    errorMsg,
    standbyReason,
    serverOffsetMs,
    liveEmotes,
    send,
    joinAsPlayer,
    takeoverSession: connect,
  };
}
