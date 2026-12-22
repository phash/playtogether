/**
 * GamePage - Aktives Spiel
 */

import { useEffect, type ComponentType, type ReactNode } from 'react';
import { useNavigate, useParams } from 'react-router-dom';
import { useGameStore } from '../store/gameStore';
import { getGameInfo, type AnyGameState, type GameType } from '@playtogether/shared';
import AnagrammeGame from '../games/AnagrammeGame';
import QuizChampGame from '../games/QuizChampGame';
import EntwederOderGame from '../games/EntwederOderGame';
import GluecksradGame from '../games/GluecksradGame';
import TicTacToeGame from '../games/TicTacToeGame';
import RockPaperScissorsGame from '../games/RockPaperScissorsGame';
import HangmanGame from '../games/HangmanGame';
import ReactionTestGame from '../games/ReactionTestGame';
import WordGuessGame from '../games/WordGuessGame';
import EmojiDrawGame from '../games/EmojiDrawGame';
import Countdown from '../components/Countdown';
import ResultsScreen from '../components/ResultsScreen';
import VoteScreen from '../components/VoteScreen';
import SessionEndScreen from '../components/SessionEndScreen';
import PlayerStrip from '../components/PlayerStrip';
import GameArt from '../art/GameArt';
import { CrossIcon } from '../art/Icons';
import { Loading } from '../ui';

const GAMES: Record<GameType, ComponentType> = {
  anagramme: AnagrammeGame,
  quiz_champ: QuizChampGame,
  entweder_oder: EntwederOderGame,
  gluecksrad: GluecksradGame,
  tic_tac_toe: TicTacToeGame,
  rock_paper_scissors: RockPaperScissorsGame,
  hangman: HangmanGame,
  reaction_test: ReactionTestGame,
  word_guess: WordGuessGame,
  emoji_draw: EmojiDrawGame,
};

export default function GamePage() {
  const navigate = useNavigate();
  const { code } = useParams<{ code: string }>();
  const {
    room,
    isRestoring,
    countdown,
    gameState,
    leaveRoom,
    gameResultsData,
    voteData,
    voteResultData,
    sessionEndedData,
  } = useGameStore();

  // Redirect wenn kein Raum
  useEffect(() => {
    if (isRestoring) return;
    if (!room) {
      navigate('/');
    } else if (room.status === 'waiting') {
      navigate(`/lobby/${code}`);
    }
  }, [room, isRestoring, navigate, code]);

  if (!room) {
    return <Loading>Wir holen dich zurück ins Spiel…</Loading>;
  }

  if (countdown !== null) {
    return <Countdown />;
  }

  const handleLeave = () => {
    leaveRoom();
    navigate('/');
  };

  const frame = (title: string, content: ReactNode, footer?: ReactNode) => (
    <div className="screen" data-game={room.gameType}>
      <header className="topbar">
        <GameArt type={room.gameType} size={38} />
        <h1 className="grow">{title}</h1>
        {gameState && <span>{getRoundLabel(gameState as AnyGameState)}</span>}
        <button className="icon-btn" onClick={handleLeave} aria-label="Raum verlassen">
          <CrossIcon />
        </button>
      </header>
      {content}
      {footer}
    </div>
  );

  if (sessionEndedData) return frame('PlayTogether', <SessionEndScreen />);
  if (gameResultsData) return frame('Ergebnis', <ResultsScreen />);
  if (voteData || voteResultData) return frame('Abstimmung', <VoteScreen />);

  const gameName = getGameInfo(room.gameType)?.name ?? '';
  // Nach dem letzten Zug folgt sofort das Ergebnis
  if (!gameState || gameState.phase === 'end') {
    return <Loading game={room.gameType}>{gameName} geht gleich los…</Loading>;
  }

  const Game = GAMES[gameState.type];
  return frame(gameName, <main className="column"><Game /></main>, <PlayerStrip />);
}

function getRoundLabel(state: AnyGameState): string {
  if (state.type === 'tic_tac_toe' || state.type === 'rock_paper_scissors') {
    return state.bracket && state.bracket.length > 1 ? `Turnierrunde ${state.tournamentRound}` : 'Duell';
  }
  return `Runde ${state.currentRound} von ${state.totalRounds}`;
}
