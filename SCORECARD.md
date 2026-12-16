# Carrom Scorecard

Run `npm ci` and `npm run dev`. Open the printed URL under /CarromScoreBoard/.
Use `npm test` with Chrome installed, `npm run lint` and `npm run build`.
The tests use a demo Firebase configuration and intercept all external HTTPS requests.

Choose singles or doubles before recording the first board. Enter names directly
on the score panels. In doubles, players 1 and 3 face players 2 and 4.
Choose Add board to enter the breaker, Queen and remaining carrom men.
Use Undo to correct the last board. New game keeps scored games in History.

## Maintaining scores

Choose the first breaker. Subsequent breaks rotate clockwise and the breaking
side uses white. Both sides can score on a board. The Queen earns five points
if its side started below 24, including when the same board takes it past 24.
The first side to reach 29 or more wins. Undo reopens a finished game.

The browser stores each board and a recovery copy of the scorecards. On reload
the app recalculates totals from the saved board entries. If a second tab has
changed the data, the stale tab warns instead of replacing the newer scores.
Use one scoring tab at a time. Clearing site data removes both local copies.
When storage is blocked or full, check the warning before closing the tab.

## Regression coverage

Run `npm test -- --fully-parallel --workers=4` with Chrome installed.

| Coverage | Singles | Doubles |
| --- | ---: | ---: |
| Score transitions checked against an independent calculation | 60,552 | 121,104 |
| Seeded full games | 20,000 | 40,000 |
| Boards played in those games | 108,870 | 217,832 |
| Opening combinations saved and undone in Chrome | 72 | 144 |

The transition matrix covers each pair of totals from 0 to 28, including
synthetic states, every legal breaker, both Queen recipients, both clearing
sides and 1–9 remaining pieces. Full games start at zero from each seat.
Browser tests include a 17-board 29–28 result, reloads, history, rematches,
undo, locked turns, colors, duplicate names and storage failures. Firebase
responses are simulated. These checks do not certify live cloud persistence.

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
