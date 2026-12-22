# Kani Admin Panel (staging branch)

This branch adds a separate admin interface at `/admin`. It does not change the `main` branch or the live Worker until you deliberately configure and deploy this branch.

## Required Worker secrets

Configure these as **Worker secrets**, not plain-text variables and never commit them:

- `ADMIN_PASSWORD`: a long, unique admin password.
- `ADMIN_SESSION_SECRET`: at least 32 random characters.

Example using Wrangler (run locally in the repository):

```sh
openssl rand -base64 48
npx wrangler secret put ADMIN_PASSWORD
npx wrangler secret put ADMIN_SESSION_SECRET
```

When prompted, paste a newly chosen admin password and a separately generated random session secret. Do not share either value in chat, GitHub, screenshots, or source files.

## Deploy safely

1. In Cloudflare Workers & Pages, create a preview/staging Worker from the `admin-panel` branch (or configure the Git integration to build this branch as a separate Worker).
2. Confirm the D1 binding is named `DB` and points to `dao-quai-db`.
3. Add the two secrets above to the **staging Worker**.
4. Deploy the staging Worker and open `https://<staging-worker-domain>/admin`.
5. Test login, list/search, and editing on a test account first. Back up D1 before any production rollout.
6. Only after review, decide whether to deploy the branch to the production Worker. Do not change the production branch setting until staging is verified.

## Included features

- Admin login with an HttpOnly, Secure, SameSite=Strict, eight-hour signed cookie.
- Server-side authentication for every admin data endpoint.
- List/search up to 200 player records without returning PIN hashes or character JSON.
- Edit level and gold while updating both the indexed columns and the character JSON.
- Optimistic version check using `ver`, and an `admin_audit` table for edits.

## Important limitations

- The admin login uses one shared admin password, not individual admin accounts.
- The current audit table records the admin label `admin`; add individual identities before sharing access.
- The player API in the original game still accepts player PINs as before. This admin module does not change game login behavior.
- The admin panel does not expose PIN values, delete accounts, or edit arbitrary character JSON.
- The first deployment may create `admin_audit` when an authorized admin makes the first edit. Back up the D1 database before testing edits.
