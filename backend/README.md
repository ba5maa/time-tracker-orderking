# Backend (Fastify + TypeScript)

REST API for the time tracker. Talks to Supabase with the service-role key; every route
verifies the caller's JWT and checks their role.

## Setup
1. `npm install`
2. `cp .env.example .env` and fill in the Supabase values.
3. Run `../supabase/migrations/0001_schema.sql` in the Supabase SQL editor.
4. `npm run dev` (http://localhost:3000)

Scripts: `dev`, `build`, `start`, `typecheck`, `test`, `seed`.
