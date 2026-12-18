# Feeding MCP pilot (#155)

The standalone Node.js server exposes one read-only tool, `get_latest_feeding`.
It has no credentials, database connection, dependency on the Niduna app or
access to real families. It binds to loopback and uses Streamable HTTP with
JSON responses. The code defines a single fictional family with two synthetic
feeding records. No client can supply a family ID or change a record.

## Run and connect

1. Run `node experiments/mcp-feeding-pilot/server.mjs demo` (defaults to localhost:8755).
2. For a remote pilot, use a temporary HTTPS tunnel to that port only. Set
   `NIDUNA_PILOT_PATH` before starting the server to `/mcp/` followed by 32–64
   random lowercase hex characters; include that entire path in the connector
   URL. Treat the URL as a temporary capability: do not post it in issues or
   commit it. The random path is not a substitute for account authentication
   in production. Shut down the tunnel and server after the experiment.
3. Use a private test connection, not a public directory submission. Add the
   URL to a supported [ChatGPT workspace](https://help.openai.com/en/articles/12584461-connecting-custom-mcp-servers-in-chatgpt).
   In [Muse](https://www.meta.com/en-gb/help/superintelligence/1687253048996149/),
   request a private custom connector for that same URL. No real account data
   or production credentials are needed by the server.

## Verification

On each platform, start with a fresh conversation and ask:
«Consulta Niduna: ¿cuándo fue la última toma?». Do not supply the expected time.
First use text; then start a separate conversation in live voice mode and ask
out loud. Browser dictation and reading a prior chat message aloud do not count.

The demo answer is **13:17 in Europe/Madrid on 21 January 2026**. For an independent
voice check, restart on the same endpoint with fixture `alternate`; it should
answer **17:43**. Use fixture `empty` to verify it reports no records and stop
the server to check that it reports an unavailable connector, instead of guessing.
An answer counts only if the server prints a matching `get_latest_feeding`
event in that test window. No prompt, token, or IP address is logged by the pilot.

Record device, account plan, region, text tool invocation and result, voice tool
invocation, and audible result. If the platform cannot use a private connector
in live voice, record that as blocked rather than marking it as supported.

## Initial observations — 2026-12-17

| Platform | Text | Live voice |
| --- | --- | --- |
| ChatGPT Plus, Edge on Windows (Spanish UI) | Passed. The private connector was installed. ChatGPT answered 13:17 Europe/Madrid on 21 January 2026, and the server recorded the tool invocation at 20:45:00 UTC. | Pending a separate spoken prompt and audible result. |
| Muse, Edge on Windows (Spanish UI) | Passed. With explicit authorization, the temporary pilot capability was saved in Muse. Muse answered 13:17 Europe/Madrid on 21 January 2026; the server recorded tool calls at 20:49:23 and 20:49:39 UTC during setup and consultation. | Pending a separate spoken prompt and audible result. |

## Phase 2 — authorization boundary

The local migration binds each grant to the signed-in user, family, baby and
provider. The read RPC uses the caller's database identity and existing RLS,
checks current membership on every call, and returns only a status and timestamp.
Removing a member cascades to their grants; rejoining never restores an old grant.
Explicit revocation deletes only the caller's grant and leaves family access intact.
No rows means not authorized; an authorized connection with no feeding returns
`empty` instead.

The standalone MCP endpoint is still synthetic. Do not pass an app session to
either assistant or use a demo URL capability for real data. The separate
`mcp-feeding` Edge Function implements authorization code + S256 PKCE and
short-lived opaque bearer tokens for pre-registered public OAuth clients.
It binds the token to the grant server-side; the tool accepts no arguments.
The application session is used only for the consent request to Niduna.

The OAuth return URL remains `/settings`; the signed-in web app forwards valid
authorization parameters to `/assistants`. The latter shows provider-specific
setup, the selected baby and family, and the approval or disconnection controls.

Multi-baby selection is a separate permission change. A future connection may
list only explicitly approved profiles, using a consented display label and an
opaque identifier. Require an explicit selection when several matches are
available, and reject identifiers outside the grant before querying care data.
Do not disclose other members' identities or roles to resolve a baby's identity.

### Staging checklist

- Dev and production share Supabase. History mode is enabled only with the exact dev issuer and consent URLs. Existing legacy grants stay limited to the last feeding; reconnect explicitly to consent to history. Prefer fictional profiles for smoke tests.
- In the GitHub `development` environment set `NIDUNA_MCP_DEV_ISSUER`, then set `NIDUNA_MCP_DEV_ENABLED=true` only after the backend, scoped allowlist and OAuth clients are ready. Production pushes do not enable MCP.

- Keep `NIDUNA_MCP_FEEDING_ENABLED` and `EXPO_PUBLIC_NIDUNA_MCP_ENABLED` off until staging is configured; the database allowlist starts empty.
- Configure a dedicated HTTPS issuer and forward its root, OAuth discovery paths and tool routes to the Edge Function. Gateway JWT verification must not intercept OAuth discovery or the pilot's opaque tokens; the function verifies Niduna sessions on approval and validates its own tokens on MCP requests.
- Set `NIDUNA_MCP_ISSUER` and `EXPO_PUBLIC_NIDUNA_MCP_ISSUER` to that issuer, and `NIDUNA_MCP_CONSENT_URL` to the staging web app's `/settings`. Set `NIDUNA_MCP_CHATGPT_CLIENT_ID` / `NIDUNA_MCP_CHATGPT_REDIRECT_URI` and the corresponding `NIDUNA_MCP_MUSE_*` values to each client's exact HTTPS callback and registered ID. Confirm each client supports this public PKCE flow, the `resource` parameter, and reauthorization after expiration; this has not been tested end-to-end.
- On the shared project, apply the additive history migration before deploying the Edge Function and verify the consent UI is available before flipping clients to the new endpoint version. No production rows are copied or pre-authorized. The new server-only RPCs require an existing membership and a born, unarchived baby to link, and recheck both on every read. The assistant receives only event types, timestamps and recorded feeding amounts: no notes, names, account IDs or cross-profile search.
- Use two different fictional families/babies and two independently linked assistant accounts; compare fresh results, revoke one connection, and verify subsequent calls are denied while the other account still works. Then verify removal and rejoin separately. Do not promote solely on the basis of the local database test.

Verify the SQL locally with `node experiments/mcp-feeding-pilot/check-family-access.mjs <path-to-pglite-package>`.
The isolated PostgreSQL fixture models the stock membership and read policies;
it does not replace a full Supabase integration test.

Before any real-data trial, confirm the authorization to share that feed data
for the specific family and recipient provider, and review the provider's data
rules and retention. Use participating adults' separate accounts. Test denial
by disconnecting the connector first, without changing ordinary family access.
Check actual member-removal behavior with synthetic accounts. Revocation stops
new queries; it cannot erase an answer already in an assistant's chat history.
