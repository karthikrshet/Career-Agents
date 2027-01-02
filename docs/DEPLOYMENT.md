# Run your own website

The website is a Next.js app in `apps/web`. It works without any setting. Accounts, shared AI and more programming languages are optional.

## Vercel

1. Import the repository, and set **Root Directory** to `apps/web`. Keep "Include source files outside of the Root Directory" on, because the app uses the shared packages.
2. Add the settings you want from the table below.
3. For accounts, create the tables once from your computer:

   ```bash
   cd apps/web
   npm install
   DATABASE_URL="postgresql://..." npm run db:push
   ```

Run `npm run db:push` again after an update that changes `prisma/schema.prisma`.

## Docker

```bash
NEXTAUTH_SECRET=$(openssl rand -base64 32) POSTGRES_PASSWORD=$(openssl rand -hex 16) docker compose up --build
```

This starts the website, PostgreSQL, and a one-time step that creates the tables. For the website alone, use `docker build -t career-agents .` and `docker run -p 3000:3000 career-agents`.

## Settings

| Variable | What it does |
| --- | --- |
| `NEXTAUTH_URL` | The address people open. Needed for accounts outside Vercel. |
| `NEXTAUTH_SECRET`, `DATABASE_URL` | Turn accounts on. Both are needed. Make the secret with `openssl rand -base64 32`. |
| `GITHUB_CLIENT_ID`, `GITHUB_CLIENT_SECRET` | "Continue with GitHub". The same pair exists for `GOOGLE`, `LINKEDIN` and `AZURE_AD`, which also needs `AZURE_AD_TENANT_ID`. |
| `RESEND_API_KEY`, `EMAIL_FROM` | Password reset emails. |
| `GROQ_API_KEY` or another key from [Settings](./CONFIGURATION.md) | Shared AI for visitors without a key. |
| `AI_DAILY_LIMIT` | Requests per visitor and day on the shared key. The default is 150. |
| `GITHUB_TOKEN` | Raises GitHub's limit for profile checks. It needs no permissions. |
| `JUDGE0_API_URL`, `JUDGE0_API_KEY`, `JUDGE0_API_HOST` | Java, C++, Go and more in coding practice. |
| `PISTON_API_URL`, `PISTON_API_KEY` | The same with a Piston server. |
| `CONTACT_EMAIL` | Shown on the About, Privacy and Terms pages. Without it they link to GitHub. |
| `TRUST_PROXY` | Set to `true` behind your own proxy that sets `X-Real-IP`, so each visitor gets their own limit. Vercel does not need it. |
| `ALLOW_LOCAL_PROVIDERS` | Set to `true` to use Ollama or LM Studio from a server you run for yourself. |

The callback address for sign-in providers is `<your address>/api/auth/callback/<github, google, linkedin or azure-ad>`.

## Before you share the address

- Open `/api/system/health`. `"database": "ok"` means the database answers.
- Limits are counted in memory, so each server instance counts on its own. For a busy site with a shared AI key, also set a spending limit at the AI provider.
- The Privacy and Terms pages describe the code as it is published. Change them for your own site.
