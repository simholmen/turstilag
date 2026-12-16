# Local test environment

Lets you test new features on your own PC before they go to production.
The production database is never changed from here.

Everything runs in Docker:

- **Supabase** (database, login, images) is started with `supabase start`. The Supabase CLI creates its containers.
- **The website** (Vite) is started with `docker compose`, see `docker-compose.yml`.

## Requirements

- Docker Desktop is running.
- `npm install` has been run in `turstilagReact`.

## Usage (in `turstilagReact`)

| Command | What it does |
| --- | --- |
| `npm run local` | Starts Supabase and the website |
| `npm run local:data` | Copies the production data into the local database. Production is only read. |
| `npm run local:data -- --reuse` | Loads the last dump again, without contacting production |
| `npm run local:admin` | Recreates the local admin user |
| `npm run local:logs` | Shows the website's log |
| `npm run local:stop` | Stops everything. The local data is kept. |

## Addresses

- Website: http://localhost:5173. The browser tab shows "[LOKAL]".
- Admin: http://localhost:5173/admin. Log in with `admin@lokal.test` / `lokal123`.
- Supabase Studio, the database in the browser: http://127.0.0.1:54323

## How it fits together

- `.env.local` points at **production**. Use it only with `npm run dev`.
- The Docker website gets the local addresses from `docker-compose.yml`, and they always override `.env.local`.
- Without Docker for the website you can run `npx vite --mode localdb`. It uses `.env.localdb`.
  - The mode can't be called `local`, because Vite would then load `.env.local`, which is production.
- New migrations in `supabase/migrations` run locally with `local:data` and `npx supabase migration up --local`. That way you see that they work before you run `supabase db push`.
- Images live in production storage and are not copied. Locally you see a drawn test image instead, with its own colour and code (`src/lib/localImages.js`). Images you upload locally are shown as usual, and stay local.
- The production dump is saved in `local-dev/data/`. It holds personal data and is kept out of git.
- Realtime, edge functions and analytics are turned off in `supabase/config.toml`. The app doesn't use them, and they made Docker very slow.
