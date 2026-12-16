export function pieceColor(breaker, side) {
  if (breaker == null) return null
  return breaker % 2 === side ? 'white' : 'black'
}

export function nextBreaker({ boards, count }) {
  const last = boards.at(-1)
  if (!last || last.totals.some((n) => n >= 29)) return null
  return (last.breaker + 1) % count
}

export function newCard() {
  const now = new Date()
  const local = new Date(now - now.getTimezoneOffset() * 60000).toISOString()
  return {
    id: crypto.randomUUID(),
    date: local.slice(0, 10),
    time: local.slice(11, 16),
    event: '',
    round: '1',
    count: 2,
    names: ['', '', '', ''],
    boards: [],
  }
}

export function calculateBoard(count, totals, { breaker, queen, side, men }) {
  if (Math.max(...totals) >= 29) throw Error('Game already finished')
  if (
    ![2, 4].includes(count) ||
    !Number.isInteger(breaker) ||
    breaker < 0 ||
    breaker >= count ||
    ![0, 1].includes(queen) ||
    ![0, 1].includes(side) ||
    !Number.isInteger(men) ||
    men < 1 ||
    men > 9
  )
    throw Error('Invalid board')
  const bonus = totals[queen] >= 24 ? 0 : 5
  return {
    breaker,
    queen,
    bonus,
    side,
    men,
    totals: totals.map(
      (n, i) => n + (queen === i ? bonus : 0) + (side === i ? men : 0),
    ),
  }
}

export function record(card, entry) {
  const totals = card.boards.at(-1)?.totals ?? [0, 0]
  const board = calculateBoard(card.count, totals, entry)
  if (card.boards.length && board.breaker !== nextBreaker(card))
    throw Error('The break must follow clockwise seat order')
  return { ...card, boards: [...card.boards, board] }
}
