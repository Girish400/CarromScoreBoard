export function message(error) {
  return (
    {
      'auth/invalid-credential':
        'Check the email and password or reset your password.',
      'auth/email-already-in-use':
        'This email already has an account. Sign in instead.',
      'auth/weak-password': 'Use at least six characters for your password.',
      'auth/too-many-requests': 'Too many attempts. Try again later.',
      'auth/network-request-failed': 'Check your connection and try again.',
      'permission-denied': 'Firestore denied access. Sign in again.',
    }[error.code] ||
    (error.code ? 'Firebase unavailable. Try again.' : error.message)
  )
}
