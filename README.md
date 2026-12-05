# Heartspace

Heartspace is a privacy-first emotional support and anonymous community starter built with Next.js, TypeScript, Tailwind CSS, and Supabase.

The auth page supports Supabase Google OAuth as well as email and password. Enable Google under Supabase Authentication providers, add `https://<your-project-ref>.supabase.co/auth/v1/callback` as an authorized redirect URI in the Google OAuth client, and allow `https://heartspace-nu.vercel.app/auth/confirm` in Supabase Auth URL Configuration.

