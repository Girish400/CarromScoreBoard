import { useState } from 'react'
import { Cloud, CloudCheck } from 'lucide-react'
import { message } from './cloudMessage'

export function AccountPanel({ account, cards, status, enter, leave, guest }) {
  const [mobile, setMobile] = useState(!account)
  const [name, setName] = useState('')
  const [phone, setPhone] = useState('')

  const [create, setCreate] = useState(false)
  const [include, setInclude] = useState(false)
  const [email, setEmail] = useState('')
  const [password, setPassword] = useState('')
  const [note, setNote] = useState('')
  const [busy, setBusy] = useState(false)
  async function submit(mode) {
    setBusy(true)
    setNote('')
    try {
      if (mode === 'verify') {
        setNote(await account.verify(cards))
        return
      }
      const api = await import('./cloud')
      if (mode === 'logout') {
        await api.logout()
        leave()
        return
      }
      const user = mobile
        ? await api.startPlayer(name, phone)
        : await api.authenticate(mode, email.trim(), password)
      if (mode === 'reset')
        setNote('Check your email for a password reset link.')
      else enter(await api.openAccount(user, include ? cards : []))
    } catch (error) {
      setNote(message(error))
    } finally {
      setBusy(false)
    }
  }
  if (account)
    return (
      <section className="account">
        <p>{account.name || account.email}</p>
        <b>{status}</b>
        <button
          className="primary full"
          disabled={busy || status !== 'Saved to Firebase'}
          onClick={() => submit('verify')}
        >
          {busy ? 'Please wait…' : 'Verify all scorecards'}
        </button>
        {note && <p role="status">{note}</p>}
        <p>
          {account.name
            ? 'Use this browser and the same number to return to your games.'
            : 'Use your email account to restore your games on another device.'}
        </p>
        <button
          className="full"
          disabled={busy}
          onClick={() => location.reload()}
        >
          Refresh from Firebase
        </button>
        <button
          className="full"
          disabled={busy}
          onClick={() => submit('logout')}
        >
          {account.name ? 'Switch player' : 'Sign out'}
        </button>
      </section>
    )
  return (
    <form
      className="account"
      onSubmit={(e) => {
        e.preventDefault()
        submit(create ? 'create' : 'login')
      }}
    >
      {mobile ? (
        <>
          <label>
            Your name
            <input
              type="text"
              autoComplete="name"
              maxLength={24}
              value={name}
              required
              onChange={(e) => setName(e.target.value)}
            />
          </label>
          <label>
            Mobile number
            <input
              type="tel"
              autoComplete="tel"
              value={phone}
              required
              onChange={(e) => setPhone(e.target.value)}
            />
          </label>
          <p className="hint">
            Use the same number on this browser to resume your games. Clearing
            site data removes access.
          </p>
        </>
      ) : (
        <>
          <p>
            Sign in to save and restore your current scorecard and game history
            across devices.
          </p>
          <label>
            Email
            <input
              type="email"
              autoComplete="email"
              value={email}
              required
              onChange={(e) => setEmail(e.target.value)}
            />
          </label>
          <label>
            Password
            <input
              type="password"
              autoComplete={create ? 'new-password' : 'current-password'}
              required
              minLength={6}
              value={password}
              onChange={(e) => setPassword(e.target.value)}
            />
          </label>
        </>
      )}
      {cards.some(
        (c) => c.boards.length || c.names.some((n) => n.trim()) || c.event,
      ) && (
        <label className="include">
          <input
            type="checkbox"
            checked={include}
            onChange={(e) => setInclude(e.target.checked)}
          />
          Include this browser’s local games in my account
        </label>
      )}
      {!include && cards.some((c) => c.boards.length > 0) && (
        <p role="note">
          Your {cards.filter((c) => c.boards.length > 0).length} local games
          with scores will stay on this device unless you select the box above.
        </p>
      )}
      {include && (
        <p>Local originals will stay on this browser after sign-out.</p>
      )}
      {note && <p role="alert">{note}</p>}
      <button
        disabled={busy || (mobile && (!name.trim() || !phone.trim()))}
        className="primary full"
      >
        {busy
          ? 'Connecting…'
          : mobile
            ? 'Continue'
            : create
              ? 'Create account'
              : 'Sign in & restore'}
      </button>
      {!mobile && (
        <button
          disabled={busy}
          type="button"
          className="full"
          onClick={() => {
            setCreate(!create)
            setNote('')
          }}
        >
          {create ? 'I have an account' : 'Create an account'}
        </button>
      )}
      {!mobile && !create && (
        <button
          type="button"
          className="full"
          disabled={busy || !email.trim()}
          onClick={() => submit('reset')}
        >
          Reset password
        </button>
      )}
      {
        <button
          className="full"
          disabled={busy}
          type="button"
          onClick={() => {
            setMobile(!mobile)
            setNote('')
          }}
        >
          {mobile ? 'Email sign-in' : 'Use mobile number'}
        </button>
      }
      <button className="full" type="button" disabled={busy} onClick={guest}>
        Continue as guest
      </button>
    </form>
  )
}

export function AccountBar({ account, status, open }) {
  return (
    <button className="accountBar" onClick={open}>
      {status === 'Saved to Firebase' ? <CloudCheck /> : <Cloud />}
      {account
        ? account.name
          ? account.name + ' · ' + status
          : status
        : 'Sign in to sync'}
    </button>
  )
}
