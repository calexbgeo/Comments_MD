# Comments MD

AI-first document collaboration on Markdown files. Comments work like in Google Docs:
select text, comment, reply and resolve. Every change is a commit on GitHub, which
is the source of truth for people and AI agents.

- **Projects:** connect any GitHub repo (`owner/repo`) and work on its `.md` files.
- **Comments:** select text → 💬 → Save. Reply, Resolve/Reopen. Author and date are saved.
- **Editing:** edit the Markdown source; "Save without comments" removes every comment.
- **Versions:** document history = Git commits; view or restore any version.
- **Several users:** comments are reloaded when you open a document, press Refresh or
  return to the tab; simultaneous saves are merged automatically (3-way merge).
- **Agents:** comments live inside the `.md` file in a documented format, see
  [docs/FORMAT.md](docs/FORMAT.md).

## Run locally

Requires Node.js 20+.

```bash
npm install
cp .env.example .env.local   # then fill SESSION_SECRET (openssl rand -hex 32)
npm run dev                  # http://localhost:3000
```

Sign in with a GitHub personal access token (PAT). The app sees exactly the repos
the token can access, public or private:

- classic token with scope `repo` (all your repos) or `public_repo` (public only);
- fine-grained token: only the repos you pick, with *Contents: Read and write*.

Images in documents are served through the app with the same token, so they work in
private repos too.

Or configure GitHub OAuth for a "Sign in with GitHub" button (scope `repo read:user`
by default; set `GITHUB_OAUTH_SCOPE="public_repo read:user"` for public repos only):

1. GitHub → Settings → Developer settings → OAuth Apps → New OAuth App
2. Homepage URL `http://localhost:3000`, callback URL `http://localhost:3000/api/auth/callback`
3. Put the Client ID and a new Client Secret in `.env.local` as
   `GITHUB_CLIENT_ID` and `GITHUB_CLIENT_SECRET`.

For production (e.g. Vercel) set the same three variables and add a second OAuth
App (or update the URLs) with your production domain.

## Tests

```bash
node scripts/selftest.ts   # format round-trip and merge
npx tsc --noEmit && npm run lint
```
