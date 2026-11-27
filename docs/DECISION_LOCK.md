# Pre-Build Decision Lock

Locked engineering and product choices for `fan-competition` (resolving PRD §18 Open Decisions and Web + APK architecture before implementation).

| Decision Area | Locked Value | Config / Enforcement Point |
| :--- | :--- | :--- |
| **Web + APK Architecture** | Single-codebase **Next.js 16 (App Router) + Tailwind CSS + Supabase** web app + **Capacitor Android APK** native shell | `next.config.ts`, `capacitor.config.ts`, `android/` |
| **Brand Name & Package ID** | Configurable working brand `HypeCheck`, Android ID `com.hypecheck.app` (zero hardcoded strings outside brand config) | `src/config/brand.ts`, `NEXT_PUBLIC_APP_NAME`, `NEXT_PUBLIC_APP_URL` |
| **Authentication (MVP)** | **Email 6-digit OTP / Magic Code + Email/Password** via Supabase Auth (compatible with both mobile browser and Android WebView without Google OAuth WebView blocks) | `src/app/auth/`, `src/lib/supabase/` |
| **Guest Practice Mode (v1)** | **Deferred post-MVP** (guests may browse battle rules & standings publicly; competitive play requires fast 1-step authenticated sign-in so zero unverified attempts pollute the engine) | `/b/[slug]` |
| **Daily Limit Timezone** | `Africa/Lagos` (`UTC+01:00`, configurable per battle via `battles.limit_timezone`) | `battles.limit_timezone` + `DEFAULT_LIMIT_TIMEZONE` |
| **Standings Precision & Ties** | `NUMERIC(5,2)` (2 decimal places). Equal weight per eligible user (`>= 1` completed competitive attempt, `status = 'active'`, `role != 'admin'`, `is_test_account = false`). Official winner requires `>= 30` eligible players on **each** side. Individual ties broken by `avg_score DESC, attempts_completed DESC, last_completed_at ASC`. | `supabase/migrations/*` (`get_battle_standings`) |
| **Analytics & Hosting** | First-party `analytics_events` table in Supabase Postgres (no invasive ad cookies), deployed on **Vercel** + **Supabase Cloud** | `supabase/migrations/*`, `src/lib/analytics/` |
| **Launch Battle Dataset** | 1 high-interest Football or Music battle with `>= 40` reviewed, source-cited questions per side (`>= 80` total) under `content/launch-battle.json` | `content/launch-battle.json`, `scripts/validate-questions.mjs` |
