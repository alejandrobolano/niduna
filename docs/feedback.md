# Public feedback

The account menu opens a preview and requires a separate public confirmation. The Worker at POST /api/feedback validates the signed-in user against Supabase Auth. No feedback is stored there. The repository and category IDs are fixed server-side. Both environments publish to the same public Discussions board using the token owner's identity.

Set GITHUB_DISCUSSIONS_TOKEN as an encrypted Worker secret on niduna-dev and separately on niduna before release. Use a dedicated account with a fine-grained token restricted to alejandrobolano/niduna and Discussions write permission. Never use EXPO_PUBLIC for this token. Deployment injects the existing public Supabase URL and publishable key.

Run pnpm test for mocked publishing tests. Verify unauthorized requests are rejected and missing configuration returns 503. Do not retry an uncertain post without checking Discussions first.
