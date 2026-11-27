# Operations, Migration & Rollback Runbook

## 1. Environment Variables

Copy `.env.example` to `.env.local` (for local development) and configure the same keys in **Vercel Project Settings** (Preview + Production). Never commit `.env.local` or `SUPABASE_SERVICE_ROLE_KEY`.

| Variable | Scope | Purpose |
| :--- | :--- | :--- |
| `NEXT_PUBLIC_APP_NAME` | Public | Display brand name (configurable; never hardcoded) |
| `NEXT_PUBLIC_APP_URL` | Public | Canonical HTTPS base URL for Open Graph links & App Links |
| `NEXT_PUBLIC_SUPPORT_EMAIL` | Public | Operator contact email shown in privacy/takedown routes |
| `NEXT_PUBLIC_ANDROID_PACKAGE_ID` | Public | Android package ID (`com.hypecheck.app`) |
| `NEXT_PUBLIC_DEFAULT_TIMEZONE` | Public | Default IANA business timezone (`Africa/Lagos`) |
| `NEXT_PUBLIC_SUPABASE_URL` | Public | Supabase project URL |
| `NEXT_PUBLIC_SUPABASE_ANON_KEY` | Public | Supabase anon/publishable key (subject to RLS) |
| `SUPABASE_SERVICE_ROLE_KEY` | **Server-only** | Privileged key for server routes & admin checks |
| `CAPACITOR_APP_URL` | Build-time (Android) | Live HTTPS URL embedded in Capacitor release APK |
| `ANDROID_SHA256_CERT_FINGERPRINT` | Server / `.well-known` | SHA-256 fingerprint for `assetlinks.json` |

## 2. Database Migrations

Migrations live under `supabase/migrations/` in strict numerical order:
1. `0001_core_schema.sql` — tables, constraints, indexes, publish gate, privilege-escalation trigger
2. `0002_rls_policies.sql` — default-deny RLS policies across all 10 tables
3. `0003_rpcs_and_standings.sql` — `start_or_resume_attempt`, `submit_attempt_answer`, `get_attempt_state`, `get_battle_standings`, `get_verified_result_card`
4. `0004_table_grants.sql` — least-privilege API role grants (`anon`, `authenticated`, `service_role`)

### Apply Migrations (Linked Supabase Project)
```bash
supabase login
supabase link --project-ref <PROJECT_REF>
supabase db push
```

### Rollback Procedure
**Never silently drop production tables.**
1. **Application rollback (fastest):** In Vercel Dashboard or CLI (`vercel rollback <deployment-url>`), immediately revert to the prior verified production deployment.
2. **Database migration rollback:** Before applying a new forward migration (`000N_*.sql`), verify additive-only schema changes whenever possible. If a migration introduced a defective function/trigger/policy, deploy a forward compensating migration (`000N+1_revert_*.sql`) via `supabase db push` that restores the previous function/policy definition without dropping user tables (`profiles`, `attempts`, `battle_memberships`).
3. **Full DB recovery:** Restore to the pre-deploy automated Supabase Point-in-Time Recovery (PITR) or pre-release backup snapshot in Supabase Dashboard if data corruption occurred.

## 3. Verification Gates (Run Before Every Release)
```bash
pnpm verify:strict
pnpm typecheck
pnpm lint
pnpm test:unit
pnpm build
```
