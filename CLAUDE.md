# Turstilag

The app lives in `turstilagReact/` (React + Vite, Supabase). Run npm commands from there.
Local environment: `npm run local`, see `turstilagReact/local-dev/README.md`.

## Branches and releases

People use the production version, so changes are collected and released a few at a time.

| Branch | Purpose |
| --- | --- |
| `main` | Production. Changes only through a release or an urgent fix. |
| `develop` | Finished features waiting for the next release. |
| `feature/<name>` | One feature. Branches from `develop`, merges back into `develop`. |
| `fix/<name>` | Urgent production fix. Branches from `main`. |

### Committing and pushing

- Never commit or push directly to `main`.
- Start new work from an up-to-date `develop`: `git switch develop && git pull && git switch -c feature/<name>`.
- Commit or push only when the user asks. Stage only the files that belong to the change.
- Commit messages follow the existing style: `feat: ...`, `fix: ...`, `chore: ...`.
- Before merging into `develop`, run `npm run lint`, `npm test` and `npm run build`, and test locally.
- Add what changed to `CHANGELOG.md` under «Klar for neste utgivelse»: in Norwegian, in words the users
  understand, with a link to the issue if there is one.
- Merge into `develop` only when the feature is ready to ship: everything there is released together.

### Releasing

Only when the user explicitly asks for a release:

1. Test `develop` locally, and there move «Klar for neste utgivelse» in `CHANGELOG.md` to «Ute nå» with
   the version and date.
2. Open a pull request from `develop` to `main`, with the release notes in the description.
3. Follow «Sjekkliste for produksjon» in `CHANGELOG.md`: apply the migrations (see below), then merge with a merge commit, not a squash.
4. Tag `main` (`v1.1.0`, `v1.2.0`, ...) and push the tag.
5. Give the user a short, non-technical summary of what's new to send to the people using the app.

### Urgent fixes

Branch `fix/<name>` from `main`, merge it into `main` through a pull request and tag it
(`v1.1.1`), then merge `main` back into `develop`.

### Database

- `supabase db push` changes the production database immediately, whatever branch you are on.
  Run it only as part of a release or urgent fix, and only after the user confirms.
- A change with a migration lists it in `CHANGELOG.md` under «Sjekkliste for produksjon», in the same commit:
  the file, what it does, whether it can be undone, and anything to do before or after it.
- Test migrations against the local database first: `npx supabase migration up --local`.
- Migrations must work with the code already in production: add tables and columns before the
  code that uses them, and drop old ones in a later release.
- `npm run dev` uses the production database (`.env.local`). Use `npm run local` for testing.
