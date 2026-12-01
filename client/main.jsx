import React, { useEffect, useRef, useState } from 'react';
import { createRoot } from 'react-dom/client';
import logo from '../assets/logo.png';
import { W, H, levelData } from '../js/engine.js';
import { assetsReady, monkey, render } from '../js/render.js';
import { useConnection } from './connection.js';
import { controlLabels, useControls } from './controls.js';
import './style.css';

const colors = ['Azul', 'Vermelho'];
const statusLabels = {
  select: 'Seleção de fase',
  playing: 'Simulação ativa',
  paused: 'Missão pausada',
  failed: 'Reiniciando tentativa',
  complete: 'Fase concluída',
};
const networkLabels = {
  online: 'Servidor conectado',
  connecting: 'Conectando ao servidor…',
  offline: 'Conexão perdida. Reconectando…',
};
const keyLabels = ['E', 'ENTER'];

function NetworkStatus({ connection }) {
  return <p className="network" data-online={connection === 'online'} role="status">
    {networkLabels[connection]}
  </p>;
}

function Scene({ game }) {
  const canvas = useRef(null);
  const [loaded, setLoaded] = useState(false);

  useEffect(() => {
    void assetsReady.then(() => setLoaded(true));
  }, []);

  useEffect(() => {
    const context = canvas.current.getContext('2d');
    const motion = window.matchMedia('(prefers-reduced-motion: reduce)');
    function draw() {
      if (!context) return;
      if (game) {
        render(context, { ...game, keyLabels }, performance.now() / 1000, motion.matches);
        return;
      }
      context.clearRect(0, 0, 320, 155);
      context.save();
      context.scale(1.75, 1.75);
      monkey(context, { id: 0, x: 26, y: 33, g: 1, facing: 1, grounded: true }, true);
      monkey(context, { id: 1, x: 104, y: 9, g: -1, facing: -1, grounded: true }, true);
      context.restore();
    }
    draw();
  }, [game, loaded]);

  return game
    ? <canvas ref={canvas} className="scene" width={W} height={H} tabIndex={0}
        aria-label="Estação orbital e posição dos astronautas" />
    : <canvas ref={canvas} className="crew-art" width={320} height={155} aria-hidden="true" />;
}

function Lobby({ connection, error, joining, enter }) {
  const [name, setName] = useState('');
  const [code, setCode] = useState('');
  const [mode, setMode] = useState('join');

  function submit(event) {
    event.preventDefault();
    if (name.trim()) enter(mode, name.trim(), code.trim().toUpperCase());
  }

  return <main className="lobby shell">
    <section className="intro" aria-labelledby="intro-title">
      <img className="logo" src={logo} alt="Monkey Gravity" />
      <h1 id="intro-title">Duas gravidades.<br />Uma equipe.</h1>
      <p>Cooperem em cinco setores para restaurar a estação orbital e abrir as duas saídas.</p>
      <Scene />
    </section>
    <section className="panel room-form">
      <NetworkStatus connection={connection} />
      <h2>Jogar em rede</h2>
      <div className="switcher" role="group" aria-label="Acesso à sala">
        <button type="button" aria-pressed={mode === 'join'} onClick={() => setMode('join')}>Entrar</button>
        <button type="button" aria-pressed={mode === 'create'} onClick={() => setMode('create')}>Criar sala</button>
      </div>
      <form onSubmit={submit}>
        <label>Nome do astronauta
          <input value={name} onChange={(event) => setName(event.target.value)} required
            maxLength={20} autoComplete="nickname" />
        </label>
        {mode === 'join' ? <label>Código da sala
          <input className="code-input" value={code} onChange={(event) => setCode(event.target.value.toUpperCase())}
            required maxLength={6} pattern="[A-HJ-NP-Z2-9]{6}" autoCapitalize="characters"
            autoComplete="off" spellCheck={false} placeholder="Ex. 7K2M9A" />
        </label> : <p>Compartilhe o código da sala com quem vai jogar com você.</p>}
        {error && <p className="error" role="alert">{error}</p>}
        <button className="primary" disabled={connection !== 'online' || joining || !name.trim()}>
          {joining ? 'Conectando…' : mode === 'join' ? 'Entrar na sala' : 'Criar sala'}
        </button>
      </form>
    </section>
  </main>;
}

function RoomHeader({ session, connection, leave }) {
  return <header className="room-header">
    <img src={logo} alt="Monkey Gravity" />
    <div className="room-code">Sala <strong>{session.code}</strong></div>
    <NetworkStatus connection={connection} />
    <button onClick={leave}>Sair da sala</button>
  </header>;
}

function Crew({ room, id }) {
  const { members, game } = room;
  const points = game.score.total.map((total, i) => total + game.score.temp[i]);
  return <div className="crew" aria-label="Jogadores e placar">
    {members.map((member, i) => <section className="crew-slot panel" data-color={i} key={i}>
      <div>
        <h2>{colors[i]}{id === i && ' · Você'}</h2>
        <strong className="player-name">{member?.name ?? 'Vaga disponível'}</strong>
        <small>{member ? (member.connected ? 'Conectado' : 'Desconectado') : 'Aguardando jogador'}</small>
      </div>
      <div className="player-points">
        <strong>{points[i]}</strong> pts
        {game.fase && <small>Gravidade {game.players[i].g < 0 ? '↑' : '↓'}</small>}
      </div>
    </section>)}
    <section className="team panel">
      <h2>Equipe</h2>
      <strong>{points[0] + points[1]}</strong> pts
      {game.score.temp.some(Boolean) && <small>Inclui pontos da tentativa</small>}
    </section>
  </div>;
}

function SectorSelect({ room, command }) {
  return <section className="panel sectors">
    <h2>Setores da estação</h2>
    {!room.ready && <p>Compartilhe o código <strong>{room.code}</strong> para reunir os dois jogadores.</p>}
    <div className="sector-list">
      {levelData.map((sector, index) => <button key={sector.name}
        disabled={!room.ready || index > room.unlocked || room.status === 'failed'}
        aria-current={room.game.fase?.index === index ? 'step' : undefined}
        onClick={() => command('start', { index })}>
        <span>{index + 1}. {sector.name}</span>
        {index > room.unlocked && <small>Bloqueado</small>}
      </button>)}
    </div>
  </section>;
}

function Match({ room, id, connection, command }) {
  const { game, ready, status } = room;
  const phase = game.fase;
  const available = connection === 'online' && ready;
  const active = available && status === 'playing';
  useControls(id, room.revision, active, available, command);
  const progress = Math.min(100, Math.floor((phase?.exitTime ?? 0) * 200));
  const last = phase?.index === levelData.length - 1;
  const occupied = phase?.exitOccupied.filter(Boolean).length ?? 0;

  return <>
    <Crew room={room} id={id} />
    {(!available || phase) && <div className="mission-status" role="status">
      {!available ? 'Aguardando os dois jogadores' : statusLabels[status]}
    </div>}
    {phase && <>
      <section className="flight" aria-labelledby="phase">
        <header className="phase-header">
          <h1 id="phase">Fase {phase.index + 1} · {phase.name}</h1>
          <div className="actions">
            <button disabled={!available || !['playing', 'paused'].includes(status)}
              onClick={() => command('pause')}>{status === 'paused' ? 'Retomar' : 'Pausar'}</button>
            <button disabled={!available || !['playing', 'paused'].includes(status)}
              onClick={() => command('restart')}>Reiniciar tentativa</button>
          </div>
        </header>
        <div className="viewport">
          <Scene game={game} />
          {status === 'failed' && <div className="flight-notice" role="alert">
            Contato elétrico. A equipe volta ao início da fase.
          </div>}
        </div>
        <section className="mission-details">
          <div>
            <h2>Objetivo</h2>
            <p>{phase.hint}</p>
          </div>
          <div className="exit-status">
            <h2>Saídas {occupied}/2</h2>
            <progress value={progress} max={100} aria-label="Progresso de sincronização das saídas" />
          </div>
          <div>
            <h2>Seus controles · {colors[id]}</h2>
            <p><kbd>{controlLabels[id]}</kbd></p>
            <small>Mover · Pular · Interagir<br />Esc pausa · R reinicia</small>
          </div>
        </section>
      </section>
      {status === 'complete' && <section className="panel result">
        <div>
          <h2>{last ? 'Missão concluída' : 'Fase concluída'}</h2>
          <p>{last ? 'A equipe restaurou o núcleo e voltou em segurança.' : 'As duas saídas foram sincronizadas.'}</p>
        </div>
        <button className="primary" disabled={!available} onClick={() => command(last ? 'newMission' : 'next')}>
          {last ? 'Jogar novamente' : 'Próxima fase'}
        </button>
      </section>}
    </>}
    <SectorSelect room={room} command={command} />
  </>;
}

function App() {
  const link = useConnection();
  if (!link.session) return <Lobby {...link} />;
  return <main className="shell mission">
    <RoomHeader {...link} />
    {link.room ? <Match room={link.room} id={link.session.id} connection={link.connection}
      command={link.command} /> : <p role="status">Recuperando a sala {link.session.code}…</p>}
  </main>;
}

createRoot(document.getElementById('root')).render(<App />);


