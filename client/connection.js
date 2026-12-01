import { useCallback, useEffect, useRef, useState } from 'react';

const STORAGE_KEY = 'monkey-gravity-av2-room';

function getWebSocketUrl() {
  const configuredBackend = new URLSearchParams(window.location.search).get('backend');
  const url = new URL(configuredBackend || window.location.href, window.location.href);
  if (url.protocol === 'http:') url.protocol = 'ws:';
  else if (url.protocol === 'https:') url.protocol = 'wss:';
  else if (url.protocol !== 'ws:' && url.protocol !== 'wss:') {
    throw new Error('A URL do backend deve usar HTTP, HTTPS, WS ou WSS.');
  }
  url.pathname = '/ws';
  url.search = '';
  url.hash = '';
  return url;
}

function readSession() {
  try { return JSON.parse(sessionStorage.getItem(STORAGE_KEY)); }
  catch { return null; }
}

function saveSession(session) {
  try {
    if (session) sessionStorage.setItem(STORAGE_KEY, JSON.stringify(session));
    else sessionStorage.removeItem(STORAGE_KEY);
  } catch {
    // A sessão em memória ainda permite reconectar sem recarregar a página.
  }
}

export function useConnection() {
  const [session, setSession] = useState(readSession);
  const [connection, setConnection] = useState('connecting');
  const [room, setRoom] = useState(null);
  const [error, setError] = useState('');
  const [joining, setJoining] = useState(false);
  const saved = useRef(session);
  const socket = useRef(null);
  const latest = useRef(null);
  const pendingEntry = useRef(false);

  function updateSession(value) {
    saved.current = value;
    setSession(value);
    saveSession(value);
  }

  useEffect(() => {
    let stopped = false;
    let reconnect;
    let retryResume;

    function connect() {
      setConnection('connecting');
      let url;
      try {
        url = getWebSocketUrl();
      } catch (connectionError) {
        setConnection('offline');
        setError(connectionError.message);
        return;
      }
      const ws = new WebSocket(url);
      socket.current = ws;

      function resume() {
        if (saved.current && ws.readyState === WebSocket.OPEN) {
          ws.send(JSON.stringify({ ...saved.current, type: 'resume' }));
        }
      }

      ws.onopen = () => {
        setConnection('online');
        resume();
      };
      ws.onmessage = ({ data }) => {
        const message = JSON.parse(data);
        if (message.type === 'joined') {
          if (!saved.current && !pendingEntry.current) return;
          pendingEntry.current = false;
          setError('');
          setJoining(false);
          updateSession({ code: message.code, id: message.id, token: message.token });
        } else if (message.type === 'state' && message.code === saved.current?.code) {
          latest.current = message;
          setRoom(message);
        } else if (message.type === 'error') {
          pendingEntry.current = false;
          setJoining(false);
          if (message.code === 'busy' && saved.current) {
            retryResume = setTimeout(resume, 750);
            return;
          }
          setError(message.message);
          if (message.code === 'missing' || message.code === 'expired') {
            latest.current = null;
            setRoom(null);
            updateSession(null);
          }
        }
      };
      ws.onclose = () => {
        if (stopped) return;
        clearTimeout(retryResume);
        latest.current = null;
        pendingEntry.current = false;
        setJoining(false);
        setConnection('offline');
        reconnect = setTimeout(connect, 1000);
      };
    }

    connect();
    return () => {
      stopped = true;
      clearTimeout(reconnect);
      clearTimeout(retryResume);
      socket.current?.close();
    };
  }, []);

  function send(message) {
    if (socket.current?.readyState !== WebSocket.OPEN) return false;
    socket.current.send(JSON.stringify(message));
    return true;
  }

  function enter(type, name, code) {
    setError('');
    pendingEntry.current = send({ type, name, code });
    setJoining(pendingEntry.current);
  }

  function leave() {
    send({ type: 'leave' });
    pendingEntry.current = false;
    setJoining(false);
    latest.current = null;
    setRoom(null);
    setError('');
    updateSession(null);
  }

  const command = useCallback((type, options) => {
    if (latest.current?.ready) send({ ...options, type, revision: latest.current.revision });
  }, []);

  return { session, connection, room, error, joining, enter, leave, command };
}



