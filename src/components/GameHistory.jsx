const MEDALS = ['🥇', '🥈', '🥉'];
const ORDINALS = ['1st', '2nd', '3rd', '4th', '5th', '6th', '7th', '8th'];

function ordinal(n) {
  return ORDINALS[n] ?? `${n + 1}th`;
}

export default function GameHistory({ history, onClear }) {
  if (history.length === 0) return null;

  return (
    <section className="mt-10 animate-fade-in" aria-label="Game history">
      <div className="flex items-center justify-between mb-4">
        <h2 className="text-2xl font-black text-slate-700 tracking-tight">
          Game History
        </h2>
        <button
          onClick={onClear}
          aria-label="Clear all history"
          className="text-sm text-slate-400 hover:text-red-500 transition-colors font-medium"
        >
          Clear history
        </button>
      </div>

      <div className="flex flex-col gap-4">
        {history.map((game) => (
          <div
            key={game.id}
            className="bg-white rounded-2xl shadow p-5 animate-card-enter"
          >
            {/* Header row */}
            <div className="flex items-start justify-between mb-3">
              <div>
                <p className="font-extrabold text-slate-800 text-lg leading-tight">
                  {game.gameName}
                </p>
                <p className="text-xs text-slate-400 mt-0.5">{game.date}</p>
              </div>
              <span className="text-xs font-bold bg-slate-100 text-slate-600 rounded-full px-3 py-1">
                {game.winner === 'Tie' ? '🤝 Tie' : `Winner: ${game.winner}`}
              </span>
            </div>

            {/* Teams ranked */}
            <div className="flex flex-col gap-1.5">
              {game.rankedTeams.map((team, idx) => (
                <div
                  key={team.name + idx}
                  className={`flex items-center justify-between rounded-xl px-4 py-2 text-sm font-semibold
                    ${idx === 0 ? 'bg-amber-50 text-amber-800' : 'bg-slate-50 text-slate-700'}`}
                >
                  <span>
                    {MEDALS[idx] ?? '🏅'} {ordinal(team.rank)} — {team.name}
                  </span>
                  <span className="tabular-nums font-black text-base">{team.score}</span>
                </div>
              ))}
            </div>
          </div>
        ))}
      </div>
    </section>
  );
}
