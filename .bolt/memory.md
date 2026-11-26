# Project memory

## Product intent & audience

- Virtual try-on studio application (Next.js) with live try-on functionality
- Includes an owner dashboard with authenticated access
- Owner account email: `sheikhmoiz7889@gmail.com`

## Brand personality & voice

- Not yet inferred from available context

## Visual design & UX direction

- Not yet inferred from available context

## Decisions, constraints & rationale

- Supabase is already integrated and schema is applied; do not re-setup, provision, or reconnect Supabase
- SQL migration files on disk are reference copies; the database already has the correct schema — do not manually replay them
- `.gitignore` was corrected for Next.js (`.next/`, `*.tsbuildinfo`, `.env.local`) — it previously only had Vite entries
- Decart API key placeholder `[APNI_DECART_KEY]` in `.env.local` must be replaced with a real key before live try-on works
- Owner account requires a real password set through Supabase Auth dashboard
- Project uses TypeScript; typecheck passes
- Test suite has 9 tests, all passing

## Open questions & assumptions

- Decart API specifics (request/response format, error handling) not yet documented
- Full product scope and feature set beyond owner dashboard and try-on not yet captured
- No `.bolt/prompt` exists yet; no explicit brand, voice, or design directives have been provided