async function digest(value) {
  const bytes = await crypto.subtle.digest(
    'SHA-256',
    new TextEncoder().encode(value),
  )
  return Array.from(new Uint8Array(bytes), (b) =>
    b.toString(16).padStart(2, '0'),
  ).join('')
}

export function phoneIndex(phone) {
  const compact = phone.replace(/[\s().-]+/g, '')
  return digest('carrom:phone:' + (compact || phone))
}

export async function deviceIdentity(key) {
  if (!/^[a-f0-9]{64}$/.test(key)) throw Error('Player data unavailable.')
  return {
    alias:
      (await digest('carrom:account:' + key)).slice(0, 48) +
      '@player.carrom.invalid',
    credential: await digest('carrom:access:' + key),
  }
}

async function profiles() {
  return new Promise((resolve, reject) => {
    const request = indexedDB.open('carrom-players', 1)
    request.onupgradeneeded = () => request.result.createObjectStore('players')
    request.onsuccess = () => resolve(request.result)
    request.onerror = () => reject(request.error)
  })
}

export async function findPlayer(phone) {
  const index = await phoneIndex(phone)
  const db = await profiles()
  try {
    const saved = await new Promise((resolve, reject) => {
      const request = db
        .transaction('players')
        .objectStore('players')
        .get(index)
      request.onsuccess = () => resolve(request.result)
      request.onerror = () => reject(request.error)
    })
    return {
      index,
      key:
        saved?.key ?? (await digest(crypto.randomUUID() + crypto.randomUUID())),
      exists: !!saved,
    }
  } finally {
    db.close()
  }
}

export async function rememberPlayer(index, name, key) {
  const db = await profiles()
  try {
    await new Promise((resolve, reject) => {
      const tx = db.transaction('players', 'readwrite')
      tx.objectStore('players').add({ name, key }, index)
      tx.oncomplete = resolve
      tx.onabort = () => reject(tx.error)
    })
  } finally {
    db.close()
  }
}
