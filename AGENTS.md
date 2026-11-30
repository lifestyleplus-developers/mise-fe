## Running the app

Package manager is pnpm (see `.npmrc` and `packageManager` in `package.json`).

```bash
pnpm install       # install dependencies
pnpm start         # start the dev server (then choose a platform, or scan the QR code in Expo Go)
pnpm android       # start and open on Android
pnpm ios           # start and open on iOS
pnpm web           # start and open in a browser
pnpm lint          # expo lint
pnpm format        # prettier --write .
```

## Architecture

**Don't scaffold ahead of a real need.** Several items below have a tool chosen but nothing built yet — build them alongside the first screen that actually needs them (Login is the natural first candidate: it touches server state, the retry queue, mocking, constants, and env config all at once), not speculatively ahead of one.

- **Routing:** Expo Router. File-based routes in `app/` — routes only, no other code lives there. _(Done.)_
- **Folder structure:** Feature-based. `app/` for routes; `features/<name>/` for feature-specific components, hooks and API calls; `shared/` for cross-cutting code (API client, constants, stores, i18n). _(Done — `features/` and `shared/` exist, empty until something needs them.)_
- **Server state:** TanStack Query. _(Wired — `shared/api/query-client.tsx` holds the client and the async-storage persister; `shared/api/client.ts` is the transport seam, currently over the fixture mock in `shared/api/mock-db.ts`.)_ Leave `networkMode` on its default (`'online'`) — that already gives offline-safe pause/resume behavior for both queries and mutations, no custom retry loop needed. Register `setMutationDefaults` at the point the mutation is defined (see `features/auth/use-login.ts`). Login runs `networkMode: 'always'` — it must fire now or fail now, never pause and replay credentials. The `auth` query subtree is excluded from persistence in `query-client.tsx`, except `['auth','me']`, which holds no secret and lets a restart (even offline) reopen Home with the stored session (`features/auth/use-resume-session.ts`); the retry queue (paused mutations) is for field writes such as checklist answers, never credentials. The persister stores mutations as well as queries: every paused one, and one that failed in transit and is safe to resend (`shouldPersistWrite` in `query-client.tsx`). The app relies on this to send them after a restart. Until sent, they sit in AsyncStorage unencrypted, so every mutation that carries a password (login, creating a user, resetting a password) stays on `networkMode: 'always'`: it is never paused, so it is never stored.
- **Persisted local state:** Zustand + AsyncStorage. _(In use — the theme store, `shared/stores/theme-store.ts`.)_ Create a further store only when something concrete needs persisting (e.g. a session), not speculatively.
- **Retry queue:** Not a separate system — it's TanStack Query's own `MutationCache` / `networkMode` / `resumePausedMutations` / `persistQueryClient`, configured on the same client as "Server state" above. A persisted/paused mutation can't carry its original function reference across an app restart (functions don't serialize), so register `queryClient.setMutationDefaults(mutationKey, { mutationFn })` for each mutation at the point it's defined.
- **API types:** No codegen yet — Lamax's OpenAPI schema doesn't exist until their backend (`mise-be`) is live. Hand-write types against the API Contract's JSON examples until then. Candidates for later, none chosen: `openapi-typescript` + `openapi-fetch` (lightweight), Orval (generates TanStack Query hooks directly), `swagger-typescript-api`.
- **Mocking the backend:** JSON fixtures in-repo matching the API Contract's exact shapes — not MSW. MSW's own docs call React Native support "potentially incomplete," and issues #2592 (fails to intercept in the RN runtime at all) and #2367 (`TransformStream` missing) are open and unresolved on the RN runtime itself, unrelated to Expo's `fetch`. The API layer reads from fixtures now and swaps internally once real endpoints exist — hooks and screens never change. Fixtures need simulated latency/errors (so loading/error states actually get exercised) and mutations that affect subsequent reads within a session.
- **Lint / format:** `expo lint` + Prettier (`singleQuote: true`). _(Done — see `eslint.config.js`, `.prettierrc.json`, `.prettierignore`.)_
- **Shared constants:** Role codes, error codes, and answer types belong in `shared/constants/`, typed — not copy-pasted string literals across screens. Create this the moment the first screen needs one of these, not before.
- **i18n:** _(Wired — `shared/i18n/`.)_ Interface strings never appear as literals in screens; they go in `locales/en.ts` (the typed source of truth) and are read via `useT()`/`t()`. HI/ML/KN are partials that fall back to English — Lifestyle supplies the wording (Language Assist §5). Authored content is never translated (Model §15).
- **Environment config:** The platform's address is `EXPO_PUBLIC_API_BASE_URL` (ending in `/api/v1`), read in `shared/api/http.ts`. Locally it comes from `.env` (gitignored). For EAS builds it is set in each profile's `env` in `eas.json`, because cloud builds never see `.env`; a build without it silently runs on the mock. It is public, so never put a secret in an `EXPO_PUBLIC_` variable. See `DEPLOYMENT.md`.
- **Testing:** Deferred, not forgotten. Not set up yet. Jest + React Native Testing Library are the likely candidates when it's time.

## Product decisions

Spec conflicts the project owners have settled. Build to these; do not reopen them in code.

- **Comment on failure is always required (settles Known Inconsistency #12).** A Yes/No answered **No**, and a reading outside its bounds, cannot be saved without a comment — Model §6 and FE Spec §3.3. Photograph tasks take no comment. The platform derives `requires_comment_on_fail` from the answer type (true for Yes/No and reading, false for photograph) and refuses it as a field to write, so the app never sends it. In the app: there is no per-task "ask for a comment" switch in the task editor (the sheet states the rule instead), and the run screen opens the comment sheet on every failing Yes/No or reading. The mock derives the flag the same way.
