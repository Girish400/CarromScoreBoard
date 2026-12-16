import { useEffect, useRef, useState } from 'react'
import {
  Plus,
  History,
  Undo2,
  X,
  BookOpen,
  Trophy,
  Pencil,
  Check,
  Crown,
  Users,
  Swords,
  Save,
  RotateCw,
  Volume2,
  VolumeX,
} from 'lucide-react'
import { sounds } from './utils/sound'
import { newCard, nextBreaker, record } from './score'
import { backup } from './backup'

const key = 'carrom.cards.v1'
const sides = [0, 1]
const player = (card, i) => card.names[i].trim() || 'Player ' + (i + 1)
const members = (card, i) => (card.count === 2 ? [i] : [i, i + 2])
const label = (card, i) =>
  members(card, i)
    .map((j) => player(card, j))
    .join(' & ')
const totals = (card) => card.boards.at(-1)?.totals ?? [0, 0]

function Dialog({ title, close, children }) {
  const ref = useRef(null)
  useEffect(() => {
    const el = ref.current
    el.showModal()
    return () => el.close()
  }, [])
  return (
    <dialog ref={ref} onCancel={close} aria-label={title}>
      <header>
        <h2>{title}</h2>
        <button aria-label="Close" onClick={close}>
          <X />
        </button>
      </header>
      {children}
    </dialog>
  )
}

function Entry({ card, save, audible }) {
  const [entry, set] = useState(() => {
    const breaker = nextBreaker(card)
    return breaker === null ? {} : { breaker }
  })
  const choose = (field, n) => {
    if (audible) sounds.tap()
    set({ ...entry, [field]: n })
  }
  function options(field, items) {
    return (
      <div
        className="choices"
        role="group"
        aria-label={
          { breaker: 'Break by', queen: 'Queen', side: 'Board winner' }[field]
        }
      >
        {items.map((item, i) => (
          <button
            key={i}
            aria-pressed={entry[field] === i}
            onClick={() => choose(field, i)}
          >
            {item}
          </button>
        ))}
      </div>
    )
  }
  return (
    <>
      <h3>Break by</h3>
      {options(
        'breaker',
        Array.from({ length: card.count }, (_, i) => player(card, i)),
      )}
      <h3>
        <Crown /> Who covered the Queen?
      </h3>
      {options(
        'queen',
        sides.map(
          (i) => label(card, i) + ' (+' + (totals(card)[i] >= 24 ? 0 : 5) + ')',
        ),
      )}
      <h3>Who cleared their carrom men first?</h3>
      {options(
        'side',
        sides.map((i) => label(card, i)),
      )}
      <h3>Opponent’s carrom men left (# C/M)</h3>
      <div className="numbers">
        {Array.from({ length: 9 }, (_, i) => (
          <button
            key={i}
            aria-pressed={entry.men === i + 1}
            onClick={() => choose('men', i + 1)}
          >
            {i + 1}
          </button>
        ))}
      </div>
      <button
        className="primary full"
        disabled={Object.keys(entry).length !== 4}
        onClick={() => save(record(card, entry))}
      >
        <Check /> Save board
      </button>
    </>
  )
}

export default function Scorecard() {
  const [cards, setCards] = useState(
    () => JSON.parse(localStorage.getItem(key)) || [newCard()],
  )
  const [modal, open] = useState('')
  const [audible, setAudible] = useState(
    () => localStorage.getItem('carrom.sound') !== 'off',
  )
  const [celebration, setCelebration] = useState(null)
  const [status, setStatus] = useState('')
  const [card, ...history] = cards
  const { boards, count } = card
  const score = totals(card)
  const winner = score.findIndex((n) => n >= 29)
  const length = boards.length
  const close = () => open('')
  const change = (patch) => setCards([{ ...card, ...patch }, ...history])
  const mode = count === 2 ? 'Player' : 'Team'
  const upcoming = nextBreaker(card)
  const nameFields = useRef([])
  const order = sides.flatMap((i) => members(card, i))
  function advanceName(e, j) {
    if (e.key !== 'Enter' || e.nativeEvent.isComposing) return
    e.preventDefault()
    const next = order[order.indexOf(j) + 1]
    if (next === undefined) e.currentTarget.blur()
    else nameFields.current[next]?.focus()
  }
  useEffect(() => {
    try {
      localStorage.setItem(key, JSON.stringify(cards))
    } catch {
      queueMicrotask(() => setStatus('Device storage unavailable'))
      return
    }
    let active = true
    const current = cards[0]
    queueMicrotask(() => {
      if (active) setStatus('Saved on device')
    })
    const sync = () =>
      backup(current, (s) => {
        if (active) setStatus(s)
      })
    const timer =
      current.boards.length || current.started ? setTimeout(sync, 350) : null
    return () => {
      active = false
      clearTimeout(timer)
    }
  }, [cards])
  function field(name, type = 'text') {
    return (
      <label>
        {name}
        <input
          type={type}
          maxLength={60}
          placeholder={name === 'event' ? 'Event / Tournament' : 'Round'}
          value={card[name]}
          onChange={(e) => change({ [name]: e.target.value })}
        />
      </label>
    )
  }
  return (
    <>
      <nav>
        <div className="wrap">
          <h1>
            <span className="logo">
              <i />
              <i />
              <i />
            </span>
            Carrom Scorecard
          </h1>
          <button
            aria-label={audible ? 'Mute sounds' : 'Enable sounds'}
            title={audible ? 'Mute sounds' : 'Enable sounds'}
            onClick={() => {
              setAudible(!audible)
              if (!audible) sounds.tap()
              localStorage.setItem('carrom.sound', audible ? 'off' : 'on')
            }}
          >
            {audible ? <Volume2 /> : <VolumeX />}
          </button>
          <button aria-label="History" onClick={() => open('Game history')}>
            <History /> History
          </button>
          <button
            aria-label="New game"
            className="new"
            onClick={() => open('New game')}
          >
            <Plus /> New game
          </button>
        </div>
      </nav>
      <main className="wrap">
        <section className="settings">
          <div className="switch">
            {[2, 4].map((n) => (
              <button
                key={n}
                aria-pressed={count === n}
                disabled={!!length && count !== n}
                onClick={() => change({ count: n })}
              >
                {n === 2 ? <Swords /> : <Users />}
                {n} players
              </button>
            ))}
          </div>
          {field('event')}
          {field('round')}
          {field('date', 'date')}
          {field('time', 'time')}
        </section>
        {count === 4 && !length && (
          <p className="seatGuide">
            <RotateCw />
            Number seats clockwise from 1 to 4. Partners sit opposite.
          </p>
        )}
        <div className="versus">
          {sides.map((i) => (
            <section key={i} className={'team t' + i}>
              <div className="identity">
                <small>
                  {mode} {i + 1}
                  {count === 4 && ' · Opposite seats'}
                </small>
                {members(card, i).map((j) => (
                  <label key={j}>
                    {count === 4 && (
                      <b className="seat" aria-hidden="true">
                        {j + 1}
                      </b>
                    )}
                    <input
                      maxLength={24}
                      aria-label={'Player ' + (j + 1)}
                      ref={(el) => {
                        nameFields.current[j] = el
                      }}
                      placeholder="Enter name"
                      autoCapitalize="words"
                      enterKeyHint={j === order.at(-1) ? 'done' : 'next'}
                      onFocus={(e) => e.target.select()}
                      onKeyDown={(e) => advanceName(e, j)}
                      value={card.names[j]}
                      onChange={(e) =>
                        change({
                          names: card.names.map((v, k) =>
                            k === j ? e.target.value : v,
                          ),
                        })
                      }
                    />
                    <Pencil />
                  </label>
                ))}
                <span>
                  {winner === i
                    ? 'Winner'
                    : score[i] >= 24
                      ? 'Queen worth 0'
                      : 'Queen worth 5'}
                </span>
              </div>
              <div className="points">
                <strong key={score[i]}>{score[i]}</strong> / 29
              </div>
              <i
                key={score[i]}
                className={
                  'coin' +
                  (celebration === boards.at(-1) &&
                  score[i] > (boards.at(-2)?.totals[i] ?? 0)
                    ? ' bounce'
                    : '')
                }
              />
              {celebration &&
                celebration === boards.at(-1) &&
                score[i] > (boards.at(-2)?.totals[i] ?? 0) && (
                  <span
                    aria-hidden="true"
                    key={'gain' + length}
                    className="gain"
                  >
                    +{score[i] - (boards.at(-2)?.totals[i] ?? 0)}
                  </span>
                )}
              <div className="track">
                <div
                  style={{ width: Math.min(100, (score[i] * 100) / 29) + '%' }}
                />
              </div>
            </section>
          ))}
        </div>
        {winner >= 0 && (
          <section role="status" className="win">
            <Trophy />
            {label(card, winner)} wins with {score[winner]} points!
          </section>
        )}
        <section className="sheet">
          <header>
            <h2>Scorecard</h2>
            <span className="badge">
              {winner >= 0 ? 'Final' : 'Board ' + (length + 1)}
            </span>
            <button disabled={!length} onClick={() => open('Undo last board')}>
              <Undo2 /> Undo
            </button>
            <button
              className="primary"
              onClick={() =>
                open(winner >= 0 ? 'New game' : 'Record board ' + (length + 1))
              }
            >
              <Plus />
              {winner >= 0 ? 'New game' : 'Add board'}
            </button>
          </header>
          {upcoming !== null && (
            <div role="status" className="upcoming">
              <RotateCw key={length} />
              <b>{player(card, upcoming)} breaks next</b>
              <span>Board {length + 1}</span>
            </div>
          )}
          <table>
            <thead>
              <tr>
                <th rowSpan="2">#</th>
                <th rowSpan="2">Break by</th>
                {sides.map((i) => (
                  <th key={i} className={'t' + i} colSpan="3">
                    <i />
                    {label(card, i)}
                  </th>
                ))}
              </tr>
              <tr>
                {sides.map((i) =>
                  ['Queen', '# C/M', 'Grand total'].map((v, k) => (
                    <th key={i + v}>
                      {k === 0 && <i className="red" />}
                      {v}
                    </th>
                  )),
                )}
              </tr>
            </thead>
            <tbody>
              {Array.from(
                { length: Math.max(8, length + (winner < 0 ? 1 : 0)) },
                (_, n) => {
                  const b = boards[n]
                  return (
                    <tr key={n} className={b ? 'filled' : ''}>
                      <td>{n + 1}</td>
                      <td>{b && player(card, b.breaker)}</td>
                      {sides.map((i) => [
                        <td key={'q' + i}>
                          {b && (
                            <>
                              {b.queen === i && (
                                <i title="Queen covered" className="red" />
                              )}
                              {b.queen === i ? b.bonus : 0}
                            </>
                          )}
                        </td>,
                        <td key={'m' + i}>
                          {b && (b.side === i ? b.men : 0)}
                        </td>,
                        <td key={'t' + i}>{b?.totals[i]}</td>,
                      ])}
                    </tr>
                  )
                },
              )}
            </tbody>
          </table>
          <footer>
            <button onClick={() => open('Scoring rules')}>
              <BookOpen /> Scoring rules
            </button>
            <span>
              <Save />
              {status}
            </span>
          </footer>
        </section>
      </main>
      {modal && (
        <Dialog title={modal} close={close}>
          {modal.startsWith('Record') && (
            <Entry
              card={card}
              audible={audible}
              save={(next) => {
                if (audible) sounds.board(totals(next).some((n) => n >= 29))
                setCelebration(next.boards.at(-1))
                change({ ...next, started: true })
                close()
              }}
            />
          )}
          {modal === 'Undo last board' && (
            <>
              <p>Remove board {length} and restore the previous totals?</p>
              <button
                className="primary full"
                onClick={() => {
                  if (audible) sounds.minus()
                  setCelebration(null)
                  change({ boards: boards.slice(0, -1) })
                  close()
                }}
              >
                Undo board
              </button>
            </>
          )}
          {modal === 'New game' && (
            <>
              <p>
                Start a blank scorecard? Games with recorded boards stay in
                History.
              </p>
              <button
                className="primary full"
                onClick={() => {
                  setCards([newCard(), ...(length ? cards : history)])
                  close()
                }}
              >
                Start new game
              </button>
              {card.names.some((n) => n.trim()) && (
                <button
                  className="full"
                  onClick={() => {
                    setCards([
                      { ...newCard(), count, names: card.names },
                      ...(length ? cards : history),
                    ])
                    close()
                  }}
                >
                  Keep players and start again
                </button>
              )}
            </>
          )}
          {modal === 'Game history' && (
            <>
              <p>
                Select a previous game to resume it. Your current card will be
                saved.
              </p>
              {!history.length && <p>No previous games yet.</p>}
              {history.map((c) => (
                <button
                  className="saved"
                  key={c.id}
                  onClick={() => {
                    setCards([c, ...cards.filter((x) => x !== c)])
                    close()
                  }}
                >
                  {c.date} {c.time} · {c.event} · Round {c.round}
                  <br />
                  {label(c, 0)} vs {label(c, 1)} · {totals(c).join(' – ')}
                </button>
              ))}
            </>
          )}
          {modal === 'Scoring rules' && (
            <>
              <p>
                Choose the first breaker. Singles alternate. In doubles, the
                break moves clockwise through seats 1, 2, 3 and 4. Partners sit
                opposite. If you change the selected breaker, the next turn
                follows that player.
              </p>
              <p>
                Cover the Queen before clearing the final coin. The red marker
                shows who covered it. Award 5 points, or 0 if that side started
                the board with at least 24.
              </p>
              <p>
                The side that clears first earns one point per opposing carrom
                man left (# C/M). The other side receives zero for carrom men.
              </p>
              <p>
                Grand totals accumulate across boards. The first side to reach
                29 or more wins immediately.
              </p>
            </>
          )}
        </Dialog>
      )}
    </>
  )
}
