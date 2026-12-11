# Relevo offline rollout (#153)

This slice queues new feeding, diaper, note, and measurement records. It does not queue sleep, edits, deletes, attachments, or writes from other screens. Feeding or diaper with “También se despertó” still uses the existing online-only atomic operation.

- Apply the Supabase migration before deploying the client. Older clients continue to use their existing write paths. Monitor for missing-RPC errors after the first rollout.
- The application preserves the input and timestamp in IndexedDB (web/PWA) or SQLite (native) under the account that created it. It retries in the foreground on reconnection or app resume. Pending records are not visible to other users yet. Logout removes read snapshots but keeps unsent records for the same account.
- The server inserts a private account-bound receipt and the care record in one transaction. Losing the response does not create another record, even if the original was later retired. Current membership is checked on every attempt. Push dispatch is best-effort, and is not repeated on a replay.
- The Relevo snapshot can be used for up to 24 hours after a successful load, only after transport failure and while a local session is available. Signing in again requires connectivity. The service worker caches the exported web shell, not authenticated HTTP responses. The first visit must be online, and clearing app data or browser storage can delete the local queue.

## Device checks before production

1. Apply migrations to a local or development database and run `supabase test db`.
2. With a caregiver account, open Relevo online. On browser, installed PWA (Android and iPhone), and native, go offline, reopen Relevo and save one of each supported record. Confirm the local copy banner and pending count.
3. Reconnect. Confirm each entry appears once, with its original timestamp, on another device. In web, repeat with multiple tabs and test a lost RPC response after commit.
4. Repeat with a viewer and with a caregiver whose role is revoked before they reconnect. Verify the server rejects the write and the client does not mark it shared. Switch accounts and verify the prior account's queue is not exposed.
5. Test existing push delivery and app update detection with the same root service worker.
