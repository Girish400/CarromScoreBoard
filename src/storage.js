import { newCard, calculateBoard } from './score'

const key = 'carrom.cards.v1'
const mirror = key + '.recovery'

// Only board inputs are authoritative. Old releases allowed manual breaker
// changes, so replay historical scores without changing their recorded seats.
export function replay(saved) {
  if (
    !saved ||
    ![2, 4].includes(saved.count) ||
    !['id', 'date', 'time', 'event', 'round'].every(
      (k) => typeof saved[k] === 'string',
    ) ||
    !saved.id ||
    saved.id.includes('/') ||
    !Array.isArray(saved.names) ||
    saved.names.length !== 4 ||
    !saved.names.every((n) => typeof n === 'string') ||
    !Array.isArray(saved.boards)
  )
    throw Error('Invalid scorecard')
  const boards = []
  for (const entry of saved.boards) {
    boards.push(
      calculateBoard(saved.count, boards.at(-1)?.totals ?? [0, 0], entry),
    )
  }
  return { ...saved, boards }
}

function decode(raw) {
  const data = JSON.parse(raw)
  if (!Array.isArray(data) || !data.length) throw Error('Missing cards')
  return data.map(replay)
}

export function loadCards() {
  try {
    const raw = localStorage.getItem(key)
    if (raw === null && !localStorage.getItem(mirror))
      return { cards: [newCard()], raw }
    try {
      return { cards: decode(raw), raw }
    } catch {
      const copy = localStorage.getItem(mirror)
      try {
        return {
          cards: decode(copy),
          raw,
          notice:
            'Recovered scores from the local backup. Check the last board.',
        }
      } catch {
        return {
          cards: [newCard()],
          raw,
          blocked: true,
          notice:
            'Saved scores could not be read. Original data preserved. New scores are temporary.',
        }
      }
    }
  } catch {
    return {
      cards: [newCard()],
      blocked: true,
      notice: 'Browser storage unavailable. Scores will be lost on reload.',
    }
  }
}

export function persist(session, cards) {
  if (session.blocked) return session.notice
  const json = JSON.stringify(cards)
  try {
    if (localStorage.getItem(key) !== session.raw)
      return 'Another tab changed the scorecard. Your edits are not saved. Reload to see the latest scores.'
    localStorage.setItem(key, json)
    session.raw = json
  } catch {
    return 'Scores not saved. Check available browser storage before closing this page.'
  }
  try {
    localStorage.setItem(mirror, json)
  } catch {
    return 'Scores saved locally, but the recovery copy could not be updated.'
  }
  return ''
}

export function soundPreference(enabled) {
  try {
    if (enabled !== undefined)
      localStorage.setItem('carrom.sound', enabled ? 'on' : 'off')
    return localStorage.getItem('carrom.sound') !== 'off'
  } catch {
    return true
  }
}
