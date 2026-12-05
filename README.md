# Heartspace

Heartspace is a privacy-first emotional support and anonymous community starter built with Next.js, TypeScript, Tailwind CSS, and Supabase.

## Run locally

Use Node.js 20.9 or later and npm.

1. Install dependencies with `npm install`.
2. Copy `.env.example` to `.env.local`.
3. Create a Supabase project and set `NEXT_PUBLIC_SUPABASE_URL` and `NEXT_PUBLIC_SUPABASE_ANON_KEY`.
4. Run `supabase/migrations/202612050001_heartspace_core.sql` in the Supabase SQL editor.
5. Run `supabase/migrations/202612050002_match_buddy.sql` in the same SQL editor after the core migration.
6. In Supabase Auth → URL Configuration, set the site URL to `http://localhost:3000` and add both `http://localhost:3000/auth/confirm` and `http://localhost:3000/auth/reset` to allowed redirect URLs. Signup confirmation and password recovery return through `/auth/confirm`; recovery then continues to `/auth/reset`.
7. Start the app with `npm run dev`.

The app intentionally does not include seeded user stories or simulated AI output. Without Supabase, account-backed experiences show a setup notice. The AI companion requires a server-side provider key; the local template defaults to the OpenAI-compatible `gpt-4o-mini` model.

## Publish for other users

`localhost:3000` is only for development on your own computer. To let other people visit and create accounts, deploy the Next.js app (Vercel is the simplest option):

1. Push the project to a GitHub repository and import it into Vercel.
2. In Vercel project settings, add `NEXT_PUBLIC_SUPABASE_URL`, `NEXT_PUBLIC_SUPABASE_ANON_KEY`, and `NEXT_PUBLIC_SITE_URL`. For this deployment, set `NEXT_PUBLIC_SITE_URL` to `https://heartspace-nu.vercel.app` (the origin only, without `/community`), then deploy.
3. In Supabase Dashboard → Authentication → URL Configuration, set **Site URL** to `https://heartspace-nu.vercel.app`. Add these **Redirect URLs**:
   - `https://heartspace-nu.vercel.app/auth/confirm`
   - `https://heartspace-nu.vercel.app/auth/reset`
   - Keep `http://localhost:3000/auth/confirm` and `http://localhost:3000/auth/reset` for local testing.
4. If you connect a custom domain later, update `NEXT_PUBLIC_SITE_URL`, the Supabase Site URL, and the allowed redirect URLs, then redeploy.

The confirmation callback accepts both Supabase’s default PKCE `code` redirect and `token_hash` email-template links. Signup confirmation and password recovery both return through `/auth/confirm`; recovery then continues to `/auth/reset`. Make sure custom Supabase email templates do not hardcode `localhost` as a destination.

On Vercel, auth callbacks use `NEXT_PUBLIC_SITE_URL` when it is a non-local URL. If it is missing or points to localhost, callbacks fall back to `https://heartspace-nu.vercel.app`; local Next.js development continues to use `http://localhost:3000`.

The Supabase publishable key is intended for browser use with RLS enabled. Never add a secret/service-role key to a `NEXT_PUBLIC_` variable. For reliable production email confirmations, configure an SMTP provider in Supabase Auth.

The local Ollama model is only reachable from the computer running it. A deployed Vercel app cannot use `http://localhost:11434`; production AI requires a hosted inference provider or a separately hosted model endpoint. You can deploy account and community features without AI, but the companion will show that AI setup is needed until a reachable provider is configured.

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

Match Buddy requires the second migration above. It is an opt-in, adult-only feature using generated aliases and selected interests. Users must accept a request before messaging. Buddy chats are stored in Supabase and are not end-to-end encrypted; only messages attached to open reports are available to moderators. Restricting a reported profile hides it from discovery and ends its open requests/chats. Do not promise continuous monitoring or professional support.

## Checks

- `npm run typecheck`
- `npm run lint`
- `npm run build`

The Supabase migration must be applied before exercising authenticated data features. Keep the Supabase service-role key and AI key in server-side environment configuration.

For an existing Heartspace Supabase project where the core migration is already applied, apply only `supabase/migrations/202612050002_match_buddy.sql` to add Match Buddy. Do not rerun the core migration.

## Deployment readiness

This is an implementation foundation, not a clinical or crisis service. Before opening it to the public, configure verified regional support resources, test Supabase RLS policies in a separate project, establish human moderation coverage and an appeals process, review the AI provider’s privacy terms, and publish the operator’s complete privacy and community policies.
