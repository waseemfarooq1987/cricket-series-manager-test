# Cricket Tournament Manager — Safe Upgrade Branch

## Branch and live-data safety

- This is the isolated test branch: `backup-before-tournament-upgrade-2026-12-26`.
- The live GitHub Pages app on `main` is unchanged. This branch is not a separate installed PWA or a guaranteed mobile preview.
- The deployed Apps Script URL and the user's live Google Sheet have NOT been changed by this branch.
- Do not merge this branch, publish a new Pages deployment, replace the existing Apps Script deployment, or test writes against the only copy of the live Sheet until the test checklist below passes.
- The app's browser storage is local to the device/browser profile. Download a JSON full backup before clearing app/browser data or reinstalling.

## Current upgrade functionality

- Tournament name, format, default overs and match-wise configurable overs.
- Team and player roster management, including optional player role and jersey details.
- Manual/custom fixtures, league fixture generation and first-round knockout fixture generation.
- Multiple local tournaments with separate squads, fixtures, settings and ball-by-ball records; archive/reactivate controls.
- Complete delivery entry for legal ball, wide, no-ball, bye and leg-bye; batter runs, extras and dismissal details.
- Free-hit handling, strike rotation, innings completion, chase result and bowler over/quota checks.
- Batting and bowling scorecards, player leaderboards, tournament points table and NRR.
- Local JSON backup and restore for this phone.
- Tournament-wise Google Sheets backup/restore code (requires a separately upgraded Apps Script deployment; see below).

## Scoring and data limitations

- Automated tests cover the shared scoring helpers, but are not a substitute for real browser/mobile scoring tests or review against the tournament's adopted playing conditions.
- Historical delivery-by-delivery data was not available for older matches and has not been fabricated.
- Existing older delivery records are handled with compatibility fallbacks where possible; validate old scorecards on a backup copy before relying on them.
- Offline data remains on the scoring device until a successful backup sync. Cloud restore is a manual action; there is no multi-device live merge or conflict resolution.
- NRR and player statistics depend on the recorded deliveries and completed match results being accurate.

## Tournament-wise Google Sheets archive — architecture

The upgraded app uses:
- `GET ?action=capabilities` to confirm the server supports archive version 1 before sending any archive data.
- `POST action=syncTournaments` to send the locally stored tournament archive.
- `GET ?action=listTournaments` to list cloud archives.
- `GET ?action=getTournament&id=...` to restore one archive.

The new Apps Script code writes archive-owned tabs:
- `Tournament Archive` — index of tournaments.
- `Archive_<id>_Meta`, `Archive_<id>_State`, `Archive_<id>_Roster`, `Archive_<id>_Fixtures`, `Archive_<id>_Deliveries` — per-tournament data.

The full tournament snapshot is chunked into 45,000-character cells in the State tab. The archive sync action does not write to legacy tabs such as `AppData`, `Tournament`, `Teams`, `Players`, `Fixtures` or `Deliveries`. It does rewrite the archive-owned tabs and the archive index on each sync.

The capability handshake is a fail-safe: if the currently deployed Apps Script does not return `tournamentArchiveVersion: 1`, the app stops before sending the archive payload. A repository update does not update or deploy the live Apps Script endpoint.

## Required safe activation and test procedure

Do this only when ready to test the cloud archive. Do not skip the copied Sheet step.

1. In Google Drive, make a **copy** of the existing `Cricket Series Manager Data` spreadsheet. Keep the original untouched.
2. Open the copied spreadsheet and use **Extensions → Apps Script**. If the copied spreadsheet does not contain the expected bound project, create a separate Apps Script project and set its spreadsheet target explicitly before testing; do not point it at the original Sheet.
3. In the Apps Script editor, replace the test project's code with the branch's `Code.gs`. Save it.
4. Deploy it as a **new test web app deployment**. Set access only as required for the test account. Copy its test `/exec` URL.
5. In the test app/branch, save that test URL in Sync settings. First use the app's archive-list action. Confirm it reports an archive-capable deployment and an empty archive list.
6. Create a clearly named dummy tournament with dummy teams/players and a few test deliveries. Run **Backup all tournaments to Sheets**.
7. In the copied Sheet, confirm the Tournament Archive index and all five archive tabs exist. Check that delivery count and fixture/roster rows match the dummy tournament.
8. Use **Load archive list from Sheets**, then restore the dummy tournament to a clean browser profile or after taking a local JSON backup. Confirm teams, players, fixtures, settings and deliveries match.
9. Repeat with a second dummy tournament; confirm restoring one does not remove the other local tournament.
10. Only after all checks pass should a separate decision be made about production migration. Preserve a downloadable spreadsheet copy and a local JSON backup first.

If any test fails, stop. Do not point the test app at the original Sheet and do not replace the existing production deployment.

## Validation status

- GitHub Actions checks JavaScript syntax, Apps Script syntax and the shared scoring-rule unit tests.
- A successful Actions run does **not** mean the app has passed browser/mobile end-to-end testing, nor does it mean the Google Sheets archive API has been deployed or tested against a spreadsheet.
