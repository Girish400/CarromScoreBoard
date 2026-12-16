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

## Firebase accounts and recovery

Enter your name and mobile number on the welcome screen. Use the same browser
and number to return. No SMS or password is needed. The browser uses IndexedDB
to remember profiles by a hash of the number. Anyone using that browser with
the number can open the profile. Firebase stores the games under a private
player account using a device-generated credential held on this browser.
Clearing browser storage or using another device loses that association.
Use **Email sign-in** for existing email accounts and cross-device access.

Select **Include this browser’s local games in my
account** to copy existing local games into the account. The original device
copies remain available when signed out. Only import personal games on a
shared device.

Wait for **Saved to Firebase**. Tap it and choose **Verify all scorecards**
to read the private documents back from Firestore and compare the active card,
history order, player details, board entries and totals. Check the counts
before clearing site data. A pending or failed save is not a confirmed backup.
For email accounts on another phone or a cleared browser, use **Sign in & restore** with the
same email and password. Reset password is available on the sign-in screen.

Signed-in changes use the default Firestore database in scoreboard-1677c.
The parent document carromUsers/{uid} holds the active-first order and
revision. Each game lives at carromUsers/{uid}/cards/{cardId}. The published
rules in firestore.rules restrict these paths to the matching password user.
Storage for unsent edits is separated by account. Refresh before switching
between devices. If concurrent edits conflict, refreshing preserves distinct
versions as separate scorecards. The app does not offer real-time multiplayer.

The public web configuration is in src/firebaseConfig.js. To use another
project set VITE_FIREBASE_CONFIG as JSON in .env.local and rebuild. Enable
Email/Password authentication and review firestore.rules alongside any
existing database policies before deploying.
