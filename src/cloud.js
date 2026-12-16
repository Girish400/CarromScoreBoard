import { initializeApp } from 'firebase/app'
import {
  getAuth,
  initializeAuth,
  inMemoryPersistence,
  createUserWithEmailAndPassword,
  signInWithEmailAndPassword,
  signOut,
  sendPasswordResetEmail,
  onAuthStateChanged,
  updateProfile,
} from 'firebase/auth'
import {
  getFirestore,
  doc,
  collection,
  getDoc,
  getDocs,
  runTransaction,
} from 'firebase/firestore/lite'
import { firebaseConfig } from './firebaseConfig'
import { replay } from './storage'
import { newCard } from './score'
import { deviceIdentity, findPlayer, rememberPlayer } from './playerProfile'

const config = import.meta.env.VITE_FIREBASE_CONFIG
const app = initializeApp(
  config ? JSON.parse(config) : firebaseConfig,
  'carrom',
)
const auth = getAuth(app)

const remembered = 'carrom.account.v1'
// The phone selects a profile on this device. A random device key, never
// the phone or name, authenticates that profile to Firebase.
const playerApp = initializeApp(
  config ? JSON.parse(config) : firebaseConfig,
  'carrom-player',
)
const playerAuth = initializeAuth(playerApp, {
  persistence: inMemoryPersistence,
})
export async function startPlayer(name, phone) {
  const { index, key, exists } = await findPlayer(phone)
  const { alias, credential } = await deviceIdentity(key)
  const login = exists
    ? signInWithEmailAndPassword
    : createUserWithEmailAndPassword
  const { user } = await login(playerAuth, alias, credential)
  if (!exists) await rememberPlayer(index, name.trim(), key)
  if (user.displayName !== name.trim())
    await updateProfile(user, { displayName: name.trim() })
  localStorage.removeItem(remembered)
  return user
}
export async function authenticate(mode, email, password) {
  await auth.authStateReady()
  if (mode === 'reset') return sendPasswordResetEmail(auth, email)
  if (mode === 'create')
    await createUserWithEmailAndPassword(auth, email, password)
  if (mode === 'login') await signInWithEmailAndPassword(auth, email, password)
  if (!auth.currentUser || auth.currentUser.isAnonymous)
    throw Error('Sign in again to load your scores.')
  return auth.currentUser
}
export async function logout() {
  await Promise.all([signOut(auth), signOut(playerAuth)])
  localStorage.removeItem(remembered)
}

function fingerprint(card) {
  return JSON.stringify([
    card.id,
    card.count,
    card.names,
    card.event,
    card.date,
    card.time,
    card.round,
    card.boards.map((b) => [
      b.breaker,
      b.side,
      b.queen,
      b.men,
      b.bonus,
      b.totals,
    ]),
  ])
}
function meaningful(card) {
  return (
    card.boards.length ||
    card.started ||
    card.names.some((n) => n.trim()) ||
    card.event ||
    card.round !== '1'
  )
}
const conflict =
  'Scores changed on another device. Reload to merge both copies.'

export async function openAccount(user, guest = []) {
  const mobile = user.auth === playerAuth
  const currentAuth = mobile ? playerAuth : auth
  const db = getFirestore(mobile ? playerApp : app)
  const uid = user.uid
  const root = doc(db, 'carromUsers', uid)
  const list = collection(root, 'cards')
  const cache = 'carrom.pending.' + uid
  const pendingRaw = localStorage.getItem(cache)
  const pending = pendingRaw ? JSON.parse(pendingRaw) : null
  const before = await getDoc(root)
  const snapshot = await getDocs(list)
  const after = await getDoc(root)
  let revision = after.data()?.revision ?? null
  if ((before.data()?.revision ?? null) !== revision) throw Error(conflict)
  const order = after.data()?.order ?? []
  const remote = new Map()
  for (const d of snapshot.docs) {
    const card = replay(d.data())
    if (card.id !== d.id) throw Error('Card ID mismatch. No changes made.')
    remote.set(card.id, card)
  }
  if (order.some((id) => !remote.has(id)))
    throw Error('Incomplete Firebase history. No changes made.')
  let cards = order.map((id) => remote.get(id))
  const known = new Set(order)
  cards.push(
    ...[...remote.values()].filter(
      (card) => !known.has(card.id) && card.boards.length,
    ),
  )
  let notice = ''
  // Recover interrupted writes without silently overwriting work from another phone.
  function merge(incoming, sameVersion) {
    const imported = []
    for (const card of incoming) {
      const other = cards.find((c) => c.id === card.id)
      if (!other) imported.push(card)
      else if (sameVersion) {
        cards = cards.filter((c) => c.id !== card.id)
        imported.push(card)
      } else if (fingerprint(other) !== fingerprint(card)) {
        imported.push({
          ...card,
          id: crypto.randomUUID(),
          event: (card.event + ' (device copy)').trim(),
        })
        notice =
          'Two versions of a game were found. Both are in History or on the current card.'
      }
    }
    cards = [...imported, ...cards]
  }
  if (pending) merge(pending.cards.map(replay), pending.revision === revision)
  merge(guest.filter(meaningful), false)
  const name = mobile ? user.displayName : ''
  if (!cards.length) {
    const card = newCard()
    card.names[0] = name
    cards = [card]
  }
  if (currentAuth.currentUser?.uid !== uid)
    throw Error('Account changed. Sign in again.')
  if (!mobile) localStorage.setItem(remembered, uid)

  let saved = remote
  let sequence = Promise.resolve()
  let lastRaw = pendingRaw
  function stage(next) {
    if (localStorage.getItem(cache) !== lastRaw) throw Error(conflict)
    const raw = JSON.stringify({ revision, cards: next })
    localStorage.setItem(cache, raw)
    lastRaw = raw
    return raw
  }
  function save(next, raw) {
    const write = async () => {
      if (currentAuth.currentUser?.uid !== uid) throw Error('Sign in again.')
      const changed = next.filter(
        (c) =>
          !saved.has(c.id) || fingerprint(c) !== fingerprint(saved.get(c.id)),
      )
      const ids = next.map((c) => c.id)
      if (changed.length || JSON.stringify(ids) !== JSON.stringify(order)) {
        const version = crypto.randomUUID()
        await runTransaction(db, async (tx) => {
          const latest = await tx.get(root)
          if ((latest.data()?.revision ?? null) !== revision)
            throw Error(conflict)
          for (const card of changed) tx.set(doc(list, card.id), card)
          tx.set(root, { revision: version, order: ids })
        })
        revision = version
        order.splice(0, order.length, ...ids)
        saved = new Map(next.map((c) => [c.id, c]))
      }
      if (localStorage.getItem(cache) === raw && lastRaw === raw) {
        localStorage.removeItem(cache)
        lastRaw = null
      }
    }
    const task = sequence.then(write)
    sequence = task.catch(() => {})
    return task
  }
  async function verify(current) {
    const snapshot = await getDocs(list)
    const latest = (await getDoc(root)).data()
    if (
      latest?.revision !== revision ||
      JSON.stringify(latest?.order) !== JSON.stringify(current.map((c) => c.id))
    )
      throw Error(conflict)
    const copies = new Map(snapshot.docs.map((d) => [d.id, d.data()]))
    for (const card of current) {
      if (
        !copies.has(card.id) ||
        fingerprint(copies.get(card.id)) !== fingerprint(card)
      )
        throw Error(
          'A scorecard did not match. Keep this browser data and retry.',
        )
    }
    const boards = current.reduce((sum, card) => sum + card.boards.length, 0)
    return (
      'Verified in Firebase · ' +
      current.length +
      ' scorecards · ' +
      boards +
      ' boards'
    )
  }
  return {
    uid,
    name,
    email: user.email,
    cards,
    notice,
    stage,
    save,
    verify,
    watch: (callback) =>
      onAuthStateChanged(currentAuth, (u) => {
        if (u?.uid !== uid) callback()
      }),
  }
}
