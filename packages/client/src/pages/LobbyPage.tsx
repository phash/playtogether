/**
 * LobbyPage - Warteraum vor Spielbeginn
 */

import { useEffect, useState } from 'react';
import { useNavigate, useParams } from 'react-router-dom';
import { useGameStore } from '../store/gameStore';
import Countdown from '../components/Countdown';
import GameArt from '../art/GameArt';
import { CheckIcon, CrossIcon, CrownIcon } from '../art/Icons';
import { Avatar, Loading, Panel } from '../ui';
import { getGameInfo } from '@playtogether/shared';

export default function LobbyPage() {
  const navigate = useNavigate();
  const { code } = useParams<{ code: string }>();
  const { room, isRestoring, playerId, countdown, leaveRoom, startGame, setReady } = useGameStore();
  const [shareHint, setShareHint] = useState('');

  // Redirect wenn kein Raum
  useEffect(() => {
    if (!room && !isRestoring) {
      navigate('/');
    }
  }, [room, isRestoring, navigate]);

  // Redirect zu Spiel wenn es losgeht
  useEffect(() => {
    if (room?.status === 'playing' || room?.status === 'results' || room?.status === 'voting' || room?.status === 'finished') {
      navigate(`/game/${code}`);
    }
  }, [room?.status, code, navigate]);

  if (!room) {
    return <Loading>Wir holen dich zurück in den Raum…</Loading>;
  }

  const gameInfo = getGameInfo(room.gameType);
  const isHost = room.hostId === playerId;
  const canStart = room.players.length >= room.minPlayers;

  const handleLeave = () => {
    leaveRoom();
    navigate('/');
  };

  const handleShare = async () => {
    const url = `${window.location.origin}/?join=${room.code}`;
    try {
      if (navigator.share) {
        await navigator.share({
          title: 'PlayTogether',
          text: `Spiel mit mir ${gameInfo?.name}! Code: ${room.code}`,
          url,
        });
      } else {
        await navigator.clipboard.writeText(url);
        setShareHint('Link kopiert. Schick ihn deinen Mitspielern.');
      }
    } catch (error) {
      // Abgebrochen ist kein Fehler; ohne HTTPS gibt es keine Zwischenablage
      if ((error as Error).name !== 'AbortError') {
        setShareHint(`Kopieren geht hier nicht. Gib den Code ${room.code} weiter.`);
      }
    }
  };

  if (countdown !== null) {
    return <Countdown />;
  }

  const missing = room.minPlayers - room.players.length;
  const me = room.players.find((p) => p.id === playerId);
  const hostName = room.players.find((p) => p.isHost)?.name;

  return (
    <div className="screen" data-game={room.gameType}>
      <header className="topbar">
        <h1 className="grow">Warteraum</h1>
        <button className="icon-btn" onClick={handleLeave} aria-label="Raum verlassen">
          <CrossIcon />
        </button>
      </header>

      <main className="column">
        <div className="row">
          <GameArt type={room.gameType} size={110} />
          <div className="grow">
            <h2 className="big">{gameInfo?.name}</h2>
            <p>{gameInfo?.description}</p>
          </div>
        </div>

        <Panel>
          <p className="center">Mit diesem Code kommen die anderen dazu:</p>
          <p className="room-code">{room.code}</p>
          <button className="btn" onClick={handleShare}>
            Einladung teilen
          </button>
          <p role="status" className="center">
            {shareHint}
          </p>
        </Panel>

        <Panel title={`${room.players.length} von höchstens ${room.maxPlayers} dabei`}>
          <ul className="ranking">
            {room.players.map((player) => (
              <li key={player.id}>
                <Avatar player={player} />
                <span className="grow">
                  {player.name}
                  {player.id === playerId && ' (du)'}
                </span>
                {!player.isConnected ? (
                  <span className="muted">Verbindung weg</span>
                ) : player.isHost ? (
                  <>
                    <CrownIcon />
                    <span>Host</span>
                  </>
                ) : player.isReady ? (
                  <>
                    <CheckIcon />
                    <span>bereit</span>
                  </>
                ) : (
                  <span className="muted">noch nicht bereit</span>
                )}
              </li>
            ))}
          </ul>
        </Panel>

        {isHost ? (
          <button className="btn btn-main" onClick={startGame} disabled={!canStart}>
            {canStart ? 'Spiel starten' : `Es ${missing === 1 ? 'fehlt' : 'fehlen'} noch ${missing} Spieler`}
          </button>
        ) : (
          <>
            <button className={me?.isReady ? 'btn' : 'btn btn-main'} onClick={() => setReady(!me?.isReady)}>
              {me?.isReady ? 'Doch noch nicht bereit' : 'Ich bin bereit'}
            </button>
            <p className="center">{hostName} startet das Spiel.</p>
          </>
        )}
      </main>
    </div>
  );
}
