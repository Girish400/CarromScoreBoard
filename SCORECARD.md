# Carrom Scorecard

Run `npm ci` and `npm run dev`. Open the printed URL under /CarromScoreBoard/.
Use `npm test` with Chrome installed, `npm run lint` and `npm run build`.
The tests use a demo Firebase configuration and intercept all external HTTPS requests.

Choose singles or doubles before recording the first board. Enter names directly
on the score panels. In doubles, players 1 and 3 face players 2 and 4.
Choose Add board to enter the breaker, Queen and remaining carrom men.
Use Undo to correct the last board. New game keeps scored games in History.

## Firestore backup

The current card and history are saved in this browser. The optional backup
uses the default Firestore database in scoreboard-1677c. It is a one-way backup.
It does not transfer history between browsers or import legacy scoreboard totals.

The supplied public web settings are in src/firebaseConfig.js. To override
them, set VITE_FIREBASE_CONFIG in .env.local and rebuild.

```dotenv
VITE_FIREBASE_CONFIG='{"projectId":"scoreboard-1677c","authDomain":"scoreboard-1677c.firebaseapp.com","apiKey":"YOUR_WEB_API_KEY","appId":"YOUR_WEB_APP_ID"}'
```

Use Firebase Authentication with anonymous sign-in enabled. The app writes
each started scorecard to carromUsers/{uid}/cards/{cardId}. Review the project's
existing rules before merging this example inside the database documents block.
Keep unrelated rules intact.

```
match /carromUsers/{uid}/cards/{cardId} {
  allow read, create, update: if request.auth != null && request.auth.uid == uid;
}
```

The footer reports a cloud save only after Firestore acknowledges the write.
If a backup fails, the local copy remains available and the next edit retries it.
