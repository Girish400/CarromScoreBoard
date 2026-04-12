import { useState, useEffect, useCallback } from 'react';
import { useLocalStorage } from './hooks/useLocalStorage';
import { safeInt } from './utils/safeScore';
import { sounds } from './utils/sound';
import TeamCard from './components/TeamCard';
import ConfirmModal from './components/ConfirmModal';
import UndoToast from './components/UndoToast';
import DateTimeBar from './components/DateTimeBar';
import EditableTitle from './components/EditableTitle';
import GameHistory from './components/GameHistory';
import './index.css';

const MIN_TEAMS = 1;

function makeTeam(id, name) {
  return { id, name, score: 0 };
}

const DEFAULT_TEAMS = [makeTeam(1, 'Team 1'), makeTeam(2, 'Team 2')];

// ─── Ranking helpers ────────────────────────────────────────────────────────

const ORDINALS = ['1st', '2nd', '3rd', '4th', '5th', '6th', '7th', '8th'];

function rankTeams(teams) {
  const sorted = [...teams].sort((a, b) => safeInt(b.score) - safeInt(a.score));
  let rank = 0;
  return sorted.map((team, idx) => {
    if (idx === 0 || safeInt(sorted[idx].score) < safeInt(sorted[idx - 1].score)) {
      rank = idx;
    }
    return { ...team, rank, ordinal: ORDINALS[rank] ?? `${rank + 1}th` };
  });
}

function buildLeadMessage(ranked) {
  if (ranked.length === 0) return null;
  const top = ranked[0];
  const allZero = ranked.every((t) => safeInt(t.score) === 0);
  if (allZero) return null;
  const tied = ranked.filter((t) => safeInt(t.score) === safeInt(top.score));
  if (tied.length > 1) {
    return { text: `🤝 ${tied.map((t) => t.name).join(' & ')} are tied for the lead!`, color: 'text-blue-600' };
  }
  return { text: `🏆 ${top.name} is leading with ${safeInt(top.score)} points!`, color: 'text-emerald-600' };
}

// ─── App ────────────────────────────────────────────────────────────────────

export default function App() {
  const [gameName, setGameName]     = useLocalStorage('scoreboard-gamename', 'Score Board');
  const [teams, setTeams]           = useLocalStorage('scoreboard-teams', DEFAULT_TEAMS);
  const [counter, setCounter]       = useLocalStorage('scoreboard-counter', DEFAULT_TEAMS.length);
  const [history, setHistory]       = useLocalStorage('scoreboard-history', []);

  const [focusedId, setFocusedId]   = useState(null);
  const [modal, setModal]           = useState(null);
  const [undoStack, setUndoStack]   = useState([]);

  const ranked    = rankTeams(teams);
  const leadMsg   = buildLeadMessage(ranked);

  // Map id → rank for card rendering
  const rankById  = Object.fromEntries(ranked.map((t) => [t.id, t]));

  // ─── Helpers ──────────────────────────────────────────────────────────────
  const openModal  = (message, onConfirm) => setModal({ message, onConfirm });
  const closeModal = () => setModal(null);

  // ─── Score ────────────────────────────────────────────────────────────────
  const changeScore = useCallback((id, delta) => {
    setTeams((prev) =>
      prev.map((t) => t.id === id ? { ...t, score: safeInt(t.score) + delta } : t)
    );
  }, [setTeams]);

  // ─── Name ─────────────────────────────────────────────────────────────────
  const changeName = useCallback((id, name) => {
    setTeams((prev) => prev.map((t) => (t.id === id ? { ...t, name } : t)));
  }, [setTeams]);

  // ─── Add team ─────────────────────────────────────────────────────────────
  const addTeam = () => {
    const next = counter + 1;
    setCounter(next);
    setTeams((prev) => [...prev, makeTeam(next, `Team ${next}`)]);
    sounds.add();
  };

  // ─── Remove team ──────────────────────────────────────────────────────────
  const removeTeam = useCallback((id) => {
    if (teams.length <= MIN_TEAMS) return;
    const idx = teams.findIndex((t) => t.id === id);
    const deleted = teams[idx];
    setTeams((prev) => prev.filter((t) => t.id !== id));
    sounds.remove();
    setUndoStack([{ team: deleted, index: idx }]);
    if (focusedId === id) setFocusedId(null);
  }, [teams, focusedId, setTeams]);

  // ─── Undo delete ──────────────────────────────────────────────────────────
  const undoDelete = () => {
    const [top, ...rest] = undoStack;
    if (!top) return;
    setTeams((prev) => {
      const next = [...prev];
      next.splice(top.index, 0, top.team);
      return next;
    });
    setUndoStack(rest);
  };
  const dismissUndo = useCallback(() => setUndoStack([]), []);

  // ─── Reset scores ─────────────────────────────────────────────────────────
  const resetAll = () => {
    openModal('Reset all scores to zero?', () => {
      setTeams((prev) => prev.map((t) => ({ ...t, score: 0 })));
      sounds.reset();
      closeModal();
    });
  };

  // ─── End Game ─────────────────────────────────────────────────────────────
  const endGame = () => {
    const allZero = teams.every((t) => safeInt(t.score) === 0);
    const msg = allZero
      ? 'All scores are zero — end this game anyway?'
      : `End "${gameName}" and save to history?`;

    openModal(msg, () => {
      const rankedSnapshot = rankTeams(teams);
      const topScore = safeInt(rankedSnapshot[0]?.score);
      const winners  = rankedSnapshot.filter((t) => safeInt(t.score) === topScore);
      const winner   = allZero ? 'Tie' : winners.length > 1 ? 'Tie' : winners[0].name;

      const entry = {
        id: Date.now(),
        gameName: gameName.trim() || 'Score Board',
        date: new Date().toLocaleString(),
        winner,
        rankedTeams: rankedSnapshot.map((t) => ({
          name: t.name,
          score: safeInt(t.score),
          rank: t.rank,
          ordinal: t.ordinal,
        })),
      };

      setHistory((prev) => [entry, ...prev]);

      // Reset board for a new game
      const freshTeams = teams.map((t) => ({ ...t, score: 0 }));
      setTeams(freshTeams);
      setFocusedId(null);
      sounds.reset();
      closeModal();
    });
  };

  // ─── Clear history ────────────────────────────────────────────────────────
  const clearHistory = () => {
    openModal('Clear all game history?', () => {
      setHistory([]);
      closeModal();
    });
  };

  // ─── Keyboard shortcuts ───────────────────────────────────────────────────
  useEffect(() => {
    const handler = (e) => {
      if (e.target.tagName === 'INPUT') return;
      if (modal) return;
      switch (e.key) {
        case '+': case '=':
          if (focusedId !== null) { changeScore(focusedId, 1); sounds.plus(); e.preventDefault(); }
          break;
        case '-': case '_':
          if (focusedId !== null) { changeScore(focusedId, -1); sounds.minus(); e.preventDefault(); }
          break;
        case 'Tab':
          if (teams.length > 0) {
            e.preventDefault();
            setFocusedId((prev) => {
              const ids = teams.map((t) => t.id);
              if (prev === null) return e.shiftKey ? ids[ids.length - 1] : ids[0];
              const idx = ids.indexOf(prev);
              return e.shiftKey
                ? ids[(idx - 1 + ids.length) % ids.length]
                : ids[(idx + 1) % ids.length];
            });
          }
          break;
        case 'Escape':
          setFocusedId(null);
          break;
        default: break;
      }
    };
    window.addEventListener('keydown', handler);
    return () => window.removeEventListener('keydown', handler);
  }, [focusedId, modal, teams, changeScore]);

  // ─── Render ───────────────────────────────────────────────────────────────
  return (
    <div className="min-h-screen bg-slate-50 py-8 px-4">
      <div className="max-w-4xl mx-auto">

        {/* Header */}
        <header className="text-center mb-2">
          <div className="flex justify-center mb-1">
            <EditableTitle value={gameName} onChange={setGameName} />
          </div>
          <DateTimeBar />
        </header>

        {/* Keyboard hint */}
        <div className="text-center text-xs mb-5 h-5" aria-live="polite">
          {focusedId !== null ? (
            <span className="text-blue-500 font-medium animate-fade-in">
              Press{' '}
              <kbd className="bg-blue-100 rounded px-1 font-mono">+</kbd>
              {' / '}
              <kbd className="bg-blue-100 rounded px-1 font-mono">−</kbd>
              {' to score · '}
              <kbd className="bg-blue-100 rounded px-1 font-mono">Tab</kbd>
              {' to switch · '}
              <kbd className="bg-blue-100 rounded px-1 font-mono">Esc</kbd>
              {' to deselect'}
            </span>
          ) : (
            <span className="text-slate-400">Click a card to enable keyboard shortcuts</span>
          )}
        </div>

        {/* Teams grid */}
        <main>
          <div className="grid gap-6 sm:grid-cols-2" aria-label="Teams">
            {teams.map((team) => (
              <TeamCard
                key={team.id}
                team={team}
                focused={focusedId === team.id}
                onFocus={() => setFocusedId(team.id)}
                isLast={teams.length <= MIN_TEAMS}
                onScoreChange={changeScore}
                onRemove={removeTeam}
                onNameChange={changeName}
                rankInfo={rankById[team.id]}
              />
            ))}
          </div>

          {/* Live lead message */}
          {leadMsg && (
            <p className={`text-center mt-5 text-base font-bold animate-fade-in ${leadMsg.color}`}
               aria-live="polite">
              {leadMsg.text}
            </p>
          )}
        </main>

        {/* Action bar */}
        <div className="flex gap-3 justify-center flex-wrap mt-8">
          <button
            onClick={addTeam}
            aria-label="Add a new team"
            className="px-7 py-4 rounded-full bg-blue-500 text-white font-bold text-base
                       shadow-md hover:bg-blue-600 hover:-translate-y-0.5 active:scale-95
                       transition-all duration-150"
          >
            + Add Team
          </button>
          <button
            onClick={resetAll}
            aria-label="Reset all scores"
            className="px-7 py-4 rounded-full bg-slate-600 text-white font-bold text-base
                       shadow-md hover:bg-slate-700 hover:-translate-y-0.5 active:scale-95
                       transition-all duration-150"
          >
            Reset Scores
          </button>
          <button
            onClick={endGame}
            aria-label="End current game and save to history"
            className="px-7 py-4 rounded-full bg-red-500 text-white font-bold text-base
                       shadow-md hover:bg-red-600 hover:-translate-y-0.5 active:scale-95
                       transition-all duration-150"
          >
            🏁 End Game
          </button>
        </div>

        {/* Game history */}
        <GameHistory history={history} onClear={clearHistory} />
      </div>

      {/* Confirm modal */}
      {modal && (
        <ConfirmModal
          message={modal.message}
          onConfirm={modal.onConfirm}
          onCancel={closeModal}
        />
      )}

      {/* Undo toast */}
      {undoStack.length > 0 && (
        <UndoToast
          deletedTeam={undoStack[0].team}
          onUndo={undoDelete}
          onDismiss={dismissUndo}
        />
      )}
    </div>
  );
}
