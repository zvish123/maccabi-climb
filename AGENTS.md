<!-- LOVABLE:BEGIN -->
> [!IMPORTANT]
> This project is connected to [Lovable](https://lovable.dev). Avoid rewriting
> published git history — force pushing, or rebasing/amending/squashing commits
> that are already pushed — as it rewrites history on Lovable's side and the
> user will likely lose their project history.
>
> Commits you push to the connected branch sync back to Lovable and show up in
> the editor, so keep the branch in a working state.

## What Lovable manages

Rules outside this block are the project's own. Change the pieces below in
Lovable, not by hand. With the [Lovable MCP](https://mcp.lovable.dev)
connected, `send_message` asks Lovable to do it; otherwise ask the user to
use the editor.

- **Database.** Do not add or edit `supabase/migrations/` or `drizzle/`.
  Ask Lovable to change the schema.
- **Generated files.** Do not edit a file whose header says it is automatically
  generated.
- **AI gateway.** Keep model calls on Lovable's gateway, and keep
  `LOVABLE_API_KEY` out of browser code.
- **Connectors.** Lovable provides native connectors. `list_connectors` shows
  which are enabled; `get_connector_setup_url` only returns the dashboard link. When a
  connector is enabled, calls go through the connector gateway and need
  `LOVABLE_API_KEY`. When Lovable does not provide one, users can bring their
  own key and store it in Secrets.
- **Secrets.** Lovable manages them. Do not put secret values in the repo.
<!-- LOVABLE:END -->

## Project rules

- Scoring and ranking live only in `src/lib/scoring.server.ts` and are called from `*.server.ts`; the browser never computes points, counted routes or places. Why: the owner requires server-side scoring.
- Competitors and the operator are Supabase Auth users. Competitor credentials are derived on the server from the national ID with `COMPETITOR_AUTH_SECRET`; public sign-up stays disabled. Why: ID-only login without letting anyone bypass the attempt limit.
- Full national IDs live only in `competitor_identities` (service role only); every DTO sent to a browser carries `id_last4` at most. Why: privacy rule.
- Competitor and operator result writes go straight from the browser through RLS (`src/lib/results-client.ts`); competitor rows are changed only through the `srv_*` SQL functions called by server code. Why: open/close enforcement and the change log are in the database and cannot be skipped.
- `audit_log` is written only by the `audit_row` trigger; no code inserts, updates or deletes it. Why: the log must be tamper-proof.
- Login limits are ad-hoc counters in `login_attempts` (no platform rate limiter exists); the owner accepted this trade-off.
- Operator pages are under `/admin/*` (gated), operator sign-in pages under `/operator/*` (public). Operator permissions in RLS go through `is_operator()`, which is false until the initial password is replaced.
- AI text goes through `@lovable.dev/ai-gateway` in `*.server.ts`, only on an operator's click, and only rephrases facts the server already computed. Why: every call is billed, and scores must never come from a model.
