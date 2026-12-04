# Heartspace

Heartspace is a privacy-first emotional support and anonymous community starter built with Next.js, TypeScript, Tailwind CSS, and Supabase.

## Run locally

Use Node.js 20.9 or later and npm.

1. Install dependencies with `npm install`.
2. Copy `.env.example` to `.env.local`.
3. Create a Supabase project and set `NEXT_PUBLIC_SUPABASE_URL` and `NEXT_PUBLIC_SUPABASE_ANON_KEY`.
4. Run `supabase/migrations/202612050001_heartspace_core.sql` in the Supabase SQL editor.
5. In Supabase Auth, configure the site URL and add `http://localhost:3000/auth/reset` to allowed redirect URLs.
6. Start the app with `npm run dev`.

The app intentionally does not include seeded user stories or simulated AI output. Without Supabase, account-backed experiences show a setup notice. The AI companion requires a server-side provider key; the local template defaults to the OpenAI-compatible `gpt-4o-mini` model.

## Optional integrations

- **AI companion:** Set `AI_API_KEY` and `AI_MODEL`. `AI_BASE_URL` defaults to OpenAI’s API and can be changed for another OpenAI-compatible provider. These values are server-only; never use a `NEXT_PUBLIC_` prefix. Configure provider data-retention settings before processing real user conversations.
- **Free local AI:** Install [Ollama](https://ollama.com/download), run `ollama pull gemma3:1b`, and set `AI_API_KEY=ollama-local`, `AI_BASE_URL=http://localhost:11434/v1`, and `AI_MODEL=gemma3:1b`. Ollama runs on this computer and does not require OpenAI credits; response speed and quality depend on your hardware.
- **Account deletion:** Set `SUPABASE_SERVICE_ROLE_KEY` on the server only. Never prefix this key with `NEXT_PUBLIC_` or expose it to a browser.
- **Crisis resources:** Set `NEXT_PUBLIC_CRISIS_RESOURCES_URL` only after verifying that it leads to appropriate, current resources for your users’ region. The app does not invent local phone numbers.
- **Production auth links:** Set `NEXT_PUBLIC_SITE_URL` to the canonical HTTPS origin and configure matching Supabase redirect URLs.

Add moderators manually after their accounts exist:

```sql
insert into public.admin_users (user_id, role, active)
values ('AUTH_USER_UUID', 'admin', true);
```

New community posts and replies remain pending until an active moderator reviews them. Reports and pending content appear in the moderation dashboard; moderator decisions are recorded in `moderation_logs`. Do not grant moderator access to routine journal or AI-conversation data.

## Checks

- `npm run typecheck`
- `npm run lint`
- `npm run build`

The Supabase migration must be applied before exercising authenticated data features. Keep the Supabase service-role key and AI key in server-side environment configuration.

## Deployment readiness

This is an implementation foundation, not a clinical or crisis service. Before opening it to the public, configure verified regional support resources, test Supabase RLS policies in a separate project, establish human moderation coverage and an appeals process, review the AI provider’s privacy terms, and publish the operator’s complete privacy and community policies.
