/**
 * FriendsPage - Freundesliste und Anfragen
 */

import { useState, useEffect, useCallback } from 'react';
import { useNavigate } from 'react-router-dom';
import { CrossIcon } from '../art/Icons';
import { Loading, Panel } from '../ui';

const SERVER_URL = import.meta.env.VITE_SERVER_URL || 'http://localhost:3001';

interface Friend {
  userId: string;
  username: string;
  displayName: string | null;
  since: string;
}

interface FriendRequest {
  id: string;
  fromUserId: string;
  fromUsername: string;
  fromDisplayName: string | null;
  sentAt: string;
}

function getToken(): string | null {
  const cookies = document.cookie.split(';');
  for (const cookie of cookies) {
    const [key, value] = cookie.trim().split('=');
    if (key === 'token') return value;
  }
  return localStorage.getItem('token');
}

export default function FriendsPage() {
  const navigate = useNavigate();
  const [friends, setFriends] = useState<Friend[]>([]);
  const [requests, setRequests] = useState<FriendRequest[]>([]);
  const [username, setUsername] = useState('');
  const [error, setError] = useState<string | null>(null);
  const [success, setSuccess] = useState<string | null>(null);
  const [loading, setLoading] = useState(true);

  const token = getToken();

  const fetchData = useCallback(async () => {
    if (!token) {
      setLoading(false);
      return;
    }

    try {
      const [friendsRes, requestsRes] = await Promise.all([
        fetch(`${SERVER_URL}/api/friends`, {
          headers: { Authorization: `Bearer ${token}` },
        }),
        fetch(`${SERVER_URL}/api/friends/requests`, {
          headers: { Authorization: `Bearer ${token}` },
        }),
      ]);

      if (friendsRes.ok) {
        setFriends(await friendsRes.json());
      }
      if (requestsRes.ok) {
        setRequests(await requestsRes.json());
      }
    } catch {
      setError('Fehler beim Laden');
    } finally {
      setLoading(false);
    }
  }, [token]);

  useEffect(() => {
    fetchData();
  }, [fetchData]);

  useEffect(() => {
    if (error || success) {
      const timer = setTimeout(() => {
        setError(null);
        setSuccess(null);
      }, 3000);
      return () => clearTimeout(timer);
    }
  }, [error, success]);

  const handleSendRequest = async () => {
    if (!username.trim() || !token) return;

    try {
      const res = await fetch(`${SERVER_URL}/api/friends/request`, {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
          Authorization: `Bearer ${token}`,
        },
        body: JSON.stringify({ username: username.trim() }),
      });

      const data = await res.json();
      if (res.ok) {
        setSuccess('Anfrage gesendet!');
        setUsername('');
      } else {
        setError(data.error || 'Fehler beim Senden');
      }
    } catch {
      setError('Netzwerkfehler');
    }
  };

  const handleAccept = async (friendId: string) => {
    if (!token) return;
    try {
      const res = await fetch(`${SERVER_URL}/api/friends/accept/${friendId}`, {
        method: 'PUT',
        headers: { Authorization: `Bearer ${token}` },
      });
      if (res.ok) {
        setSuccess('Anfrage angenommen!');
        fetchData();
      }
    } catch {
      setError('Fehler');
    }
  };

  const handleDecline = async (friendId: string) => {
    if (!token) return;
    try {
      const res = await fetch(`${SERVER_URL}/api/friends/decline/${friendId}`, {
        method: 'DELETE',
        headers: { Authorization: `Bearer ${token}` },
      });
      if (res.ok) {
        fetchData();
      }
    } catch {
      setError('Fehler');
    }
  };

  const handleRemove = async (friendId: string) => {
    if (!token) return;
    try {
      const res = await fetch(`${SERVER_URL}/api/friends/${friendId}`, {
        method: 'DELETE',
        headers: { Authorization: `Bearer ${token}` },
      });
      if (res.ok) {
        setSuccess('Freund entfernt');
        fetchData();
      }
    } catch {
      setError('Fehler');
    }
  };

  if (loading) {
    return <Loading>Wir laden deine Freunde…</Loading>;
  }

  const nameOf = (username: string, displayName: string | null) => displayName || username;

  return (
    <div className="screen">
      <header className="topbar">
        <h1 className="grow">Freunde</h1>
        <button className="icon-btn" onClick={() => navigate('/')} aria-label="Zur Startseite">
          <CrossIcon />
        </button>
      </header>

      <main className="column">
        {!token ? (
          <Panel title="Du bist nicht angemeldet">
            <p>Freunde kannst du nur mit einem Konto verwalten. Zum Spielen brauchst du keins.</p>
            <button className="btn btn-main" onClick={() => navigate('/')}>
              Zur Startseite
            </button>
          </Panel>
        ) : (
          <>
            <p role="status">
              <strong>{error || success}</strong>
            </p>

            <Panel title="Freund hinzufügen">
              <form
                className="guess-form"
                onSubmit={(e) => {
                  e.preventDefault();
                  handleSendRequest();
                }}
              >
                <input
                  className="field grow"
                  value={username}
                  onChange={(e) => setUsername(e.target.value)}
                  placeholder="Benutzername"
                  aria-label="Benutzername"
                />
                <button className="btn btn-main btn-fit" disabled={!username.trim()}>
                  Anfragen
                </button>
              </form>
            </Panel>

            {requests.length > 0 && (
              <Panel title="Offene Anfragen">
                <ul className="ranking">
                  {requests.map((req) => (
                    <li key={req.id} className="row-wrap">
                      <span className="grow">{nameOf(req.fromUsername, req.fromDisplayName)}</span>
                      <button className="btn btn-main btn-fit" onClick={() => handleAccept(req.fromUserId)}>
                        Annehmen
                      </button>
                      <button className="btn btn-fit" onClick={() => handleDecline(req.fromUserId)}>
                        Ablehnen
                      </button>
                    </li>
                  ))}
                </ul>
              </Panel>
            )}

            <Panel title="Deine Freunde">
              {friends.length === 0 ? (
                <p>Noch niemand hier. Schick oben eine Anfrage an einen Benutzernamen.</p>
              ) : (
                <ul className="ranking">
                  {friends.map((friend) => (
                    <li key={friend.userId}>
                      <span className="grow">{nameOf(friend.username, friend.displayName)}</span>
                      <button className="link" onClick={() => handleRemove(friend.userId)}>
                        Entfernen
                      </button>
                    </li>
                  ))}
                </ul>
              )}
            </Panel>
          </>
        )}
      </main>
    </div>
  );
}
