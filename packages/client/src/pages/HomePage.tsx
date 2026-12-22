/**
 * HomePage - Startseite zum Erstellen/Beitreten von Spielen
 */

import { useState, useEffect, type FormEvent } from 'react';
import { useNavigate, useSearchParams } from 'react-router-dom';
import { useGameStore } from '../store/gameStore';
import GameArt from '../art/GameArt';
import Mascot from '../art/Mascot';
import { CheckIcon } from '../art/Icons';
import { Loading } from '../ui';
import { AVAILABLE_GAMES, type GameType } from '@playtogether/shared';

export default function HomePage() {
  const navigate = useNavigate();
  const {
    isConnected,
    isRestoring,
    playerName,
    setPlayerName,
    room,
    createRoom,
    joinRoom,
  } = useGameStore();

  const [searchParams, setSearchParams] = useSearchParams();
  const joinParam = searchParams.get('join');

  const [mode, setMode] = useState<'menu' | 'create' | 'join'>(joinParam ? 'join' : 'menu');
  const [selectedGame, setSelectedGame] = useState<GameType>('quiz_champ');
  const [joinCode, setJoinCode] = useState(joinParam?.toUpperCase() ?? '');
  const [localName, setLocalName] = useState(playerName);

  // Clean join parameter from URL after reading
  useEffect(() => {
    if (joinParam) {
      searchParams.delete('join');
      setSearchParams(searchParams, { replace: true });
    }
  }, []);

  // Navigation wenn Raum erstellt/beigetreten
  useEffect(() => {
    if (room) {
      navigate(`/lobby/${room.code}`);
    }
  }, [room, navigate]);

  const name = localName.trim();

  const handleCreateRoom = () => {
    setPlayerName(name);
    createRoom(selectedGame);
  };

  const handleJoinRoom = (event: FormEvent) => {
    event.preventDefault();
    setPlayerName(name);
    joinRoom(joinCode.trim());
  };

  if (!isConnected || isRestoring) {
    return <Loading>{isRestoring ? 'Wir holen dich zurück in den Raum…' : 'Verbinde mit dem Server…'}</Loading>;
  }

  const nameField = (
    <div>
      <label className="field-label" htmlFor="player-name">
        Dein Name
      </label>
      <input
        id="player-name"
        className="field"
        value={localName}
        onChange={(e) => setLocalName(e.target.value)}
        placeholder="So sehen dich die anderen"
        maxLength={20}
        autoComplete="nickname"
      />
    </div>
  );

  return (
    <div className="screen">
      <main className="column">
        {mode === 'menu' && (
          <>
            <div className="cover">
              <h1>Zockadoo</h1>
              <p>Kleine Spiele für eure Runde. Jeder spielt am eigenen Handy, am selben Tisch oder von überall.</p>
              <div className="cover-cast">
                <GameArt type="quiz_champ" size={76} />
                <Mascot size={130} />
                <GameArt type="rock_paper_scissors" size={80} />
              </div>
            </div>

            <section className="panel">
              {nameField}
              <button className="btn btn-main" onClick={() => setMode('create')} disabled={!name}>
                Raum erstellen
              </button>
              <button className="btn" onClick={() => setMode('join')} disabled={!name}>
                Raum beitreten
              </button>
            </section>

            <div className="row row-between">
              <button className="link" onClick={() => navigate('/friends')}>
                Freunde
              </button>
              <a className="link" href="/datenschutz">
                Datenschutz
              </a>
              <span>Version {__APP_VERSION__}</span>
            </div>
          </>
        )}

        {mode === 'create' && (
          <>
            <h1>Womit fangt ihr an?</h1>
            <p>Danach stimmt ihr nach jeder Runde gemeinsam ab.</p>
            <div className="games">
              {AVAILABLE_GAMES.map((game) => (
                <button
                  key={game.type}
                  className="game-card"
                  data-game={game.type}
                  aria-pressed={selectedGame === game.type}
                  onClick={() => setSelectedGame(game.type)}
                >
                  <GameArt type={game.type} />
                  <strong>{game.name}</strong>
                  <small>
                    {game.minPlayers} bis {game.maxPlayers} Spieler
                  </small>
                  {selectedGame === game.type && <CheckIcon size={30} className="mark" />}
                </button>
              ))}
            </div>
            <button className="btn btn-main" onClick={handleCreateRoom}>
              Raum erstellen
            </button>
            <button className="btn" onClick={() => setMode('menu')}>
              Zurück
            </button>
          </>
        )}

        {mode === 'join' && (
          <>
            <h1>Raum beitreten</h1>
            <form className="panel" onSubmit={handleJoinRoom}>
              {nameField}
              <div>
                <label className="field-label" htmlFor="room-code">
                  Code vom Host
                </label>
                <input
                  id="room-code"
                  className="field field-code"
                  value={joinCode}
                  onChange={(e) => setJoinCode(e.target.value.toUpperCase())}
                  maxLength={4}
                  autoComplete="off"
                  autoFocus
                />
              </div>
              <button className="btn btn-main" disabled={joinCode.length < 4 || !name}>
                Raum beitreten
              </button>
            </form>
            <button className="btn" onClick={() => setMode('menu')}>
              Zurück
            </button>
          </>
        )}
      </main>
    </div>
  );
}
