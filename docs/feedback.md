# Public feedback

Set the runtime secret NIDUNA_FEEDBACK_ENABLED to true or false on each Worker. When unset, only dev.niduna.com enables feedback. GET /api/feedback returns the switch when the account panel opens. Disabled Workers also reject direct posts from older clients.

The account menu opens a preview and requires a separate public confirmation. The Worker at POST /api/feedback validates the signed-in user against Supabase Auth. No feedback is stored there. The repository and category IDs are fixed server-side. Both environments publish to the same public Discussions board as the GitHub App, without sending the user's account fields.

1. Register a private GitHub App without webhooks or user authorization. Grant only Discussions read/write and the mandatory Metadata read permission. Install on alejandrobolano/niduna only.
2. Generate a private key. Set GITHUB_APP_CLIENT_ID (Client ID, not Client secret) and GITHUB_APP_PRIVATE_KEY (entire PEM including header and footer) as encrypted runtime secrets on niduna-dev. Never include these in Expo or Wrangler vars. Deployment injects the existing public Supabase URL and publishable key.
3. Check the author on a public test discussion. Remove GITHUB_DISCUSSIONS_TOKEN and revoke the old personal token if dedicated to feedback. Existing posts retain their original author.
4. Configure niduna separately for production, preferably with a separate app. The Worker discovers the installation and requests a repository-scoped token for each submission. It never falls back to personal credentials.

Run pnpm test for mocked publishing tests. Verify unauthorized requests are rejected and missing configuration returns 503. Do not retry an uncertain post without checking Discussions first.
