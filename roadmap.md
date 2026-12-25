# Roadmap

- [x] 1. Database, permissions, change-log trigger, 28 routes, Hebrew RTL shell
- [x] 2. Server-side scoring + unit tests
- [x] 3. Competitor registration / ID login / logout / attempt limit
- [x] 4. Result entry (confirm, edit, delete, retry, open/closed blocking)
- [x] 5. "My results" screen
- [x] 6. Operator login, forced password change, lockout, password reset
- [x] 7. Operator results table with category filter + live updates
- [x] 8. Management: competitors, results, open/close, change log
- [x] 9. Export to Excel / CSV (download)
- [x] 10. End-to-end check on phone and desktop
- [ ] Later (waits on owner buying a domain): email results with Excel attachment
- [ ] Later (owner go-ahead): publish at maccabi-climb.lovable.app
- [x] Test data wiped (results, competitors, change log, login attempts), new 28-route table loaded, route-by-route tie-break, Zone→Top attempts rule
- [ ] Not checked on screen: the Zone→Top message in the competitor form (a check would write to the cleaned change log); the database rule itself was exercised
- [ ] Not checked: the emailed password-reset link (needs the operator's real mailbox)
- [x] Automatic competitor sign-in retries with "מתחברים…" and a clear final failure (from the load-test finding)
- [x] Competitor-only grade table: one row per grade with Top and Zone points
- [ ] Recommendation: have competitors register before the day to avoid a simultaneous sign-in burst

- [x] Category-specific opening: Masters stage and non-Masters stage, individual selection, database gate, 6 rule tests and mocked operator screen checks (no live competition writes)
- [x] Operator dashboard: separate summary per stage (participants, places 1–3, on-demand AI text)
- [ ] Not checked: the stage summary with real results from the operator's own account (no results exist yet)
