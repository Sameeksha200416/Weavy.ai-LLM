<<<<<<< HEAD
# Weavy.ai

Lightweight visual workflow builder for AI-powered data pipelines.

**Stack**
- Next.js (App Router), TypeScript
- tRPC, Prisma (Postgres), Clerk (auth)

## Quickstart

1. Clone and install

```bash
git clone <repo>
cd weavy.ai
npm install
```

2. Environment

- Copy `.env.example` (if present) to `.env.local` and set values.
- Required: `DATABASE_URL` (Neon Postgres recommended). Add Clerk and any AI provider keys as needed.

3. Prisma

```bash
npx prisma db push --schema=prisma/schema.prisma --accept-data-loss
npx prisma generate --schema=prisma/schema.prisma
```

4. (Optional) Seed database

```bash
# Example: run the seed file
node prisma/seed.ts
```

5. Run dev server

```bash
npm run dev
```

Open http://localhost:3000 (Next will fall back to the next available port if 3000 is taken).

## Important notes

- OneDrive can lock files and cause `prisma generate` to fail when Prisma writes native binaries. Pause/stop OneDrive and re-run `npx prisma generate` if you see EPERM/native engine errors.
- Ensure the running dev server picks up `.env.local` (stop and restart the server after env changes).
- Large JSON payloads: Node `data` fields may contain very large strings. The backend includes truncation/sanitization to avoid Postgres jsonb insertion errors; if you store large blobs consider external storage.

## Useful scripts

- `scripts/check-old.js` — checks DB for legacy strings (e.g., old usernames).
- `scripts/replace-name.js` — backs up and replaces persisted name occurrences. These scripts require `.env.local` with `DATABASE_URL`.

Run them from project root (weavy.ai):

```bash
node scripts/check-old.js
node scripts/replace-name.js
```

If the dev server is running it will produce logs; stop the server for an isolated run.

## Files of interest

- [prisma/schema.prisma](prisma/schema.prisma)
- [prisma/seed.ts](prisma/seed.ts)
- [src/server/api/routers/workflow.ts](src/server/api/routers/workflow.ts)
- `scripts/replace-name.js`, `scripts/check-old.js`

## Troubleshooting

- "Prisma Client not found": `npx prisma generate`
- "Database connection failed": verify `DATABASE_URL`, network, and that Neon is reachable
- "string too long to represent as jsonb string": trim or offload large strings, or increase truncation limits server-side

## Contributing

- Open issues or PRs. Run the dev server and Prisma commands locally before submitting changes.

---
_This README is a concise reference — expand sections as needed for onboarding or deploy steps._
=======
# Weavy.ai-LLM
>>>>>>> 837acf430540f90bb5a3981f4163e44e7252aa26
