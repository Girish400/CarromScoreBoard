import { firebaseConfig } from './firebaseConfig'

let connection
let pending = Promise.resolve()
async function connect(config) {
  const [
    { initializeApp },
    { getAuth, signInAnonymously },
    { getFirestore, doc, setDoc },
  ] = await Promise.all([
    import('firebase/app'),
    import('firebase/auth'),
    import('firebase/firestore/lite'),
  ])
  const app = initializeApp(config, 'carrom')
  const auth = getAuth(app)
  await auth.authStateReady()
  const user = auth.currentUser || (await signInAnonymously(auth)).user
  const db = getFirestore(app)
  return (card) =>
    setDoc(doc(db, 'carromUsers', user.uid, 'cards', card.id), card)
}

export function backup(card, status) {
  const config = import.meta.env.VITE_FIREBASE_CONFIG
  status('Backing up…')
  pending = pending
    .then(async () => {
      connection ??= connect(config ? JSON.parse(config) : firebaseConfig)
      const write = await connection
      await write(card)
      status('Saved to Firebase')
    })
    .catch((error) => {
      connection = undefined
      status(error.code?.startsWith('auth/')
        ? 'Saved on device · Firebase sign-in unavailable'
        : 'Saved on device · Firestore backup failed')
    })
}
