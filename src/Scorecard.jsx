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
  LockKeyhole,
  Users,
  Swords,
  Save,
  RotateCw,
  Volume2,
  VolumeX,
} from 'lucide-react'
import { sounds } from './utils/sound'
import { newCard, nextBreaker, pieceColor, record } from './score'
import { AccountPanel, AccountBar } from './Account'
import { message } from './cloudMessage'

import { loadCards, persist, soundPreference } from './storage'
const sides = [0, 1]
const seatName = (card, i) => card.names[i].trim() || 'Player ' + (i + 1)
function player(card, i) {
  const name = seatName(card, i)
  for (let j = 0; j < card.count; j++) {
    if (i !== j && seatName(card, j).toLowerCase() === name.toLowerCase())
      return name + ' (' + (i + 1) + ')'
  }
  return name
}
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

function Piece({ color }) {
  return (
    <span
      className={'piece ' + color}
      role="img"
      aria-label={color === 'queen' ? 'Red Queen' : color + ' pieces'}
    />
  )
}

function Entry({ card, save, audible }) {
  const locked = card.boards.length > 0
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
        {items.map((item, i) => {
          const color =
            field === 'breaker'
              ? (pieceColor(entry.breaker, i % 2) ?? 'white')
              : pieceColor(entry.breaker, i)
          return (
            <button
              key={i}
              aria-label={item}
              aria-description={color ? color + ' pieces' : undefined}
              aria-pressed={entry[field] === i}
              onClick={() => choose(field, i)}
            >
              {color && <Piece color={color} />}
              <span>{item}</span>
            </button>
          )
        })}
      </div>
    )
  }
  return (
    <>
      <h3>Break by</h3>
      {locked ? (
        <div className="lockedBreak" role="group" aria-label="Break by">
          <Piece color="white" />
          <b>{player(card, entry.breaker)}</b>
          <LockKeyhole aria-label="Locked" />
        </div>
      ) : (
        options(
          'breaker',
          Array.from({ length: card.count }, (_, i) => player(card, i)),
        )
      )}
      {entry.breaker != null && (
        <div className="assignments">
          {sides.map((i) => {
            const color = pieceColor(entry.breaker, i)
            return (
              <div key={i}>
                <Piece color={color} />
                <span>{color}</span>
                <b>{label(card, i)}</b>
              </div>
            )
          })}
        </div>
      )}
      <h3>
        <Piece color="queen" /> Who covered the Queen?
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
  const [account, enter] = useState(null)
  const [loading, setLoading] = useState(() => {
    try {
      return !!localStorage.getItem('carrom.account.v1')
    } catch {
      return false
    }
  })
  const [problem, setProblem] = useState('')
  useEffect(() => {
    if (!loading) return
    let active = true
    async function resume() {
      try {
        const api = await import('./cloud')
        const user = await api.authenticate('resume')
        if (user.uid !== localStorage.getItem('carrom.account.v1'))
          throw Error('Sign in again to continue.')
        const connected = await api.openAccount(user)
        if (active) enter(connected)
      } catch (error) {
        if (active) setProblem(message(error))
      } finally {
        if (active) setLoading(false)
      }
    }
    resume()
    return () => {
      active = false
    }
  }, [loading])
  useEffect(() => account?.watch(() => enter(null)), [account])
  if (loading)
    return (
      <p className="wrap win" role="status">
        Restoring scores from Firebase…
      </p>
    )
  return (
    <Game
      key={account?.uid || 'guest'}
      account={account}
      enter={(value) => {
        setProblem('')
        enter(value)
      }}
      problem={problem}
    />
  )
}

function Game({ account, enter, problem }) {
  const [initial] = useState(() => account || loadCards())
  const session = useRef({ ...initial })

  const [cards, setCards] = useState(initial.cards)
  const [warning, setWarning] = useState('')
  const [modal, open] = useState(() =>
    !account && !initial.blocked ? 'Welcome to Carrom' : '',
  )
  const [audible, setAudible] = useState(soundPreference)
  const [celebration, setCelebration] = useState(null)
  const [status, setStatus] = useState('')
  const [card, ...history] = cards
  const { boards, count } = card
  const score = totals(card)
  const winner = score.findIndex((n) => n >= 29)
  const length = boards.length
  const close = () => {
    open('')
  }
  const change = (patch) => setCards([{ ...card, ...patch }, ...history])
  const mode = count === 2 ? 'Player' : 'Team'
  const upcoming = nextBreaker(card)
  const displayBreaker = upcoming ?? boards.at(-1)?.breaker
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
    let active = true
    let timer
    const notify = (text, warning = '') =>
      queueMicrotask(() => {
        if (active) {
          setStatus(text)
          setWarning(warning)
        }
      })
    if (account) {
      try {
        const raw = account.stage(cards)
        notify('Saving to Firebase…')
        const sync = async () => {
          try {
            await account.save(cards, raw)
            notify('Saved to Firebase')
          } catch (error) {
            notify(
              'Sync pending',
              message(error) +
                ' Changes are queued on this device. Refresh to retry before clearing browser data.',
            )
          }
        }
        timer = setTimeout(sync, 250)
      } catch (error) {
        notify(
          'Not saved',
          message(error) + ' Your latest edits are not backed up.',
        )
      }
    } else {
      const error = persist(session.current, cards)
      notify(error ? 'Check storage warning' : 'Saved on device', error)
    }
    return () => {
      active = false
      clearTimeout(timer)
    }
  }, [cards, account])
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
              <Piece color="white" />
              <Piece color="queen" />
              <Piece color="black" />
            </span>
            Carrom Scorecard
          </h1>
          <button
            aria-label={audible ? 'Mute sounds' : 'Enable sounds'}
            title={audible ? 'Mute sounds' : 'Enable sounds'}
            onClick={() => {
              setAudible(!audible)
              if (!audible) sounds.tap()
              soundPreference(!audible)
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
        <AccountBar
          account={account}
          status={status}
          open={() => open('Firebase account')}
        />
        {problem && (
          <p className="win" role="alert">
            {problem} Showing local games only.
          </p>
        )}
        {(warning || initial.notice) && (
          <p role="alert" className="win">
            {warning || initial.notice}
          </p>
        )}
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
              <div
                key={score[i]}
                className={
                  'coin' +
                  (celebration === boards.at(-1) &&
                  score[i] > (boards.at(-2)?.totals[i] ?? 0)
                    ? ' bounce'
                    : '')
                }
              >
                {displayBreaker == null ? (
                  <>
                    <Piece color="white" />
                    <Piece color="black" />
                  </>
                ) : (
                  <>
                    <Piece color={pieceColor(displayBreaker, i)} />
                    <small>{pieceColor(displayBreaker, i)}</small>
                  </>
                )}
              </div>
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
              <Piece color="white" />
              <b>{player(card, upcoming)} breaks next</b>
              <span className="boardNo">Board {length + 1}</span>
            </div>
          )}
          <table>
            <thead>
              <tr>
                <th rowSpan="2">#</th>
                <th rowSpan="2">Break by</th>
                {sides.map((i) => (
                  <th key={i} className={'t' + i} colSpan="3">
                    {label(card, i)}
                  </th>
                ))}
              </tr>
              <tr>
                {sides.map((i) =>
                  ['Queen', '# C/M', 'Grand total'].map((v, k) => (
                    <th key={i + v}>
                      {k === 0 && <Piece color="queen" />}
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
                      <td>
                        {b && (
                          <div className="breaker">
                            <Piece color="white" />
                            {player(card, b.breaker)}
                          </div>
                        )}
                      </td>
                      {sides.map((i) => [
                        <td key={'q' + i}>
                          {b && (
                            <>
                              {b.queen === i && <Piece color="queen" />}
                              {b.queen === i ? b.bonus : 0}
                            </>
                          )}
                        </td>,
                        <td key={'m' + i}>
                          {b && (b.side === i ? b.men : 0)}
                        </td>,
                        <td key={'t' + i}>
                          {b && (
                            <>
                              <Piece color={pieceColor(b.breaker, i)} />
                              {b.totals[i]}
                            </>
                          )}
                        </td>,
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
              {account ? 'Account games' : status}
            </span>
          </footer>
        </section>
      </main>
      {modal && (
        <Dialog title={modal} close={close}>
          {['Firebase account', 'Welcome to Carrom'].includes(modal) && (
            <AccountPanel
              guest={close}
              account={account}
              cards={cards}
              status={status}
              enter={enter}
              leave={() => enter(null)}
            />
          )}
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
                opposite. The breaking side plays white and the other side plays
                black. After the first board the breaker is locked. Undo back to
                the first board to correct the starting player.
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
