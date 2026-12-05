# Heartspace

Heartspace is a privacy-first emotional support and anonymous community starter built with Next.js, TypeScript, Tailwind CSS, and Supabase.

Signup confirmation and password recovery use numeric email OTPs (the app accepts 6- to 8-digit codes). Signup verification returns users to sign-in; recovery verification opens `/auth/reset` to choose a new password. Keep email confirmation enabled in Supabase. In the Supabase Auth email templates for **Confirm signup** and **Reset Password**, include `{{ .Token }}` so the email contains the OTP. A working custom SMTP sender is required for public email delivery. Existing confirmation/reset links remain supported by `/auth/confirm`.

