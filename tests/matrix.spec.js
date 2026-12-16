import { test } from '@playwright/test'
import assert from 'node:assert/strict'
import { newCard, nextBreaker, pieceColor, record } from '../src/score.js'

// Compute a board directly from the two player columns, independently of record().
function expected([a, b], queen, side, men) {
  const left = (side === 0 ? men : 0) + (queen === 0 && a <= 23 ? 5 : 0)
  const right = (side === 1 ? men : 0) + (queen === 1 && b <= 23 ? 5 : 0)
  return [a + left, b + right]
}

for (const count of [2, 4]) {
  test(count + ' players: all score pairs and board inputs', () => {
    let checked = 0
    const base = { ...newCard(), count }
    for (let breaker = 0; breaker < count; breaker++) {
      for (let a = 0; a < 29; a++)
        for (let b = 0; b < 29; b++) {
          const prior = Object.freeze([a, b])
          const card = {
            ...base,
            boards: Object.freeze([
              {
                breaker: breaker === 0 ? count - 1 : breaker - 1,
                totals: prior,
              },
            ]),
          }
          for (const queen of [0, 1])
            for (const side of [0, 1])
              for (let men = 1; men <= 9; men++) {
                const after = record(card, { breaker, queen, side, men })
                const board = after.boards[1]
                const scores = expected(prior, queen, side, men)
                assert.deepEqual(board.totals, scores)
                assert.equal(board.bonus, scores[0] + scores[1] - a - b - men)
                const done = scores[0] > 28 || scores[1] > 28
                assert.equal(
                  nextBreaker(after),
                  done ? null : (breaker + 1) % count,
                )
                assert.equal(
                  pieceColor(breaker, 0),
                  breaker === 0 || breaker === 2 ? 'white' : 'black',
                )
                assert.notEqual(pieceColor(breaker, 1), pieceColor(breaker, 0))
                checked++
              }
        }
    }
    assert.equal(checked, 29 * 29 * count * 36)
    console.log(count, 'players:', checked, 'board transitions')
  })

  test(
    count + ' players: seeded games from every starting seat to final lock',
    () => {
      let seed = 18971
      const random = (n) => {
        seed = (Math.imul(seed, 1664525) + 1013904223) >>> 0
        return Math.floor((seed / 4294967296) * n)
      }
      let boards = 0
      for (let start = 0; start < count; start++)
        for (let game = 0; game < 10000; game++) {
          let card = { ...newCard(), count }
          let scores = [0, 0]
          let turn = start
          while (scores.every((n) => n < 29)) {
            const queen = random(2),
              side = random(2),
              men = 1 + random(9)
            const entry = { breaker: turn, queen, side, men }
            const before = card
            card = record(before, entry)
            scores = expected(scores, queen, side, men)
            assert.deepEqual(card.boards.at(-1).totals, scores)
            assert.equal(card.boards.length, before.boards.length + 1)
            if (game % 100 === 0) {
              const undo = { ...card, boards: card.boards.slice(0, -1) }
              assert.deepEqual(undo, before)
              assert.deepEqual(record(undo, entry), card)
            }
            turn = (turn + 1) % count
            boards++
          }
          assert.equal(nextBreaker(card), null)
          assert.throws(
            () => record(card, { breaker: turn, queen: 1, side: 1, men: 1 }),
            /finished/,
          )
        }
      console.log(
        count,
        'players:',
        count * 10000,
        'complete games,',
        boards,
        'boards',
      )
    },
  )
}
