# StoreShot MVP

Internal Next.js + Convex web app for creating app screenshot sets from a 5-slide storyboard with localization and RTL-aware rendering.

## What this MVP does

- Create projects
- Auto-create 5 slides per project
- Upload raw screenshot per slide (Convex file storage)
- Reorder slides (timeline/storyboard)
- Edit base caption + per-locale caption overrides
- Add locales (including RTL locales like `ar`, `he`)
- Pick frame preset per slide (`iPhone 15 Pro`, `Pixel 8`, `None`)
- Preview target sizes
- Generate export zip and persist generated output metadata + files in Convex
- Internal password gate (MVP only)

## Tech stack

- Next.js 15 (App Router, TypeScript)
- Convex (DB + file storage + functions)
- JSZip for client-side ZIP generation

## Data model (Convex)

- `projects`: top-level metadata
- `slides`: exactly the storyboard steps with frame + uploaded image reference
- `locales`: locale definitions with `rtl` boolean
- `slideCaptions`: locale-specific text overrides per slide
- `exports`: generated output records with target size metadata and storage ids

## Environment variables

Create `.env.local` from `.env.example`.

- `NEXT_PUBLIC_CONVEX_URL`: Convex deployment URL
- `INTERNAL_APP_PASSWORD`: password used by `/login`
- `AUTH_COOKIE_SECRET`: secret for signing auth cookie

## Local setup

1. Install deps:

```bash
npm install
```

2. Start Convex (first time this will prompt to create/link a project):

```bash
npx convex dev
```

3. In another shell, run Next.js:

```bash
npm run dev:web
```

Or run both together:

```bash
npm run dev
```

4. Open `http://localhost:3000`, authenticate with `INTERNAL_APP_PASSWORD`.

## Checks

```bash
npm run lint
npm run typecheck
npm run build
```

## Deploy-ish notes

- Deploy Convex first (`npx convex deploy`) and set `NEXT_PUBLIC_CONVEX_URL` to production deployment URL.
- Deploy Next.js app to your host (Vercel, etc.) with the same env vars.
- Ensure secure cookies by running under HTTPS (`NODE_ENV=production`).

## Auth caveat (important)

Current auth is intentionally minimal for internal MVP:

- Password-based login against env var
- Signed HttpOnly cookie

TODO for production:

- Replace with SSO (OIDC/SAML)
- Add user-level authorization and audit logging
- Add brute-force protection/rate limiting

## Limitations

- Export rendering runs client-side; very large sets can be slow.
- No collaborative editing locks.
- No image manipulation tools (crop/rotate/mask).
- Minimal validation UX; DB-level validation is enforced.
- No automated screenshot visual regression tests.

## Suggested next improvements

1. Move rendering/export pipeline to Convex actions or dedicated worker for reliability.
2. Add template themes and richer typography controls.
3. Add export preset management (App Store/Play Store region-specific packs).
4. Integrate real auth and role-based access controls.
5. Add integration tests (Playwright) for end-to-end flow.
