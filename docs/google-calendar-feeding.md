# Google Calendar feeding sync

This integration is independent from assistant connections. It uses a secondary Google calendar per linked Google account and Niduna family. The pilot calendar title is "Niduna". Each family has a separate connection and calendar. Each eligible baby has at most one current estimated-feeding event.

- Authorize a family explicitly. On every sync, verify that the account still belongs to that family and that the baby is born and unarchived. The current Relevo selection is not part of the authorization.
- Reuse the Relevo calculation and its rolling 24-hour feeding input. The calendar event title uses the profile name after disclosing this before consent. Do not send notes, quantities, names of other members, or feeding history. Disable default reminders.
- Update the existing event using its remote ID when the estimate changes. Remove it when there is no future estimate; use a different event ID when recreating after deletion. Do not infer identity from the Google event title.
- Run synchronization on the server after committed inserts, edits, and removals of feeding records, including offline records after upload. Reconcile expiration and retry failures. Serialize work per connection and baby, re-read the latest state before writing, and retry creates with the same event ID.
- Use Google OAuth with offline access, calendar.app.created for writes and calendar.calendarlist.readonly to recover the calendar if the first creation response is lost. No existing calendar events are read. Keep credentials server-side. Disconnect must stop future work and remove integration-owned events when possible; if Google access was already revoked, explain manual cleanup.
- Test on a personal Google account and enable the secondary calendar in Google Home. Verify generic calendar queries, queries scoped to Niduna, and baby label queries separately; availability and spoken detail depend on device and language.

## Enable in dev

1. In Google Cloud, enable the Google Calendar API. Create a Web application OAuth client with exact authorized redirect URI `https://dev.niduna.com/settings?feedingCalendar=return`. Add the pilot account as a test user if the consent screen is in Testing.
2. Set `FEEDING_CALENDAR_GOOGLE_CLIENT_ID`, `FEEDING_CALENDAR_GOOGLE_CLIENT_SECRET`, `FEEDING_CALENDAR_WORKER_SECRET` and `FEEDING_CALENDAR_ENABLED=true` as Edge Function secrets. Do not send secrets in chat or commit them. Store the same worker secret in Vault as `feeding_calendar_worker`; the project URL Vault secret must already exist as `project_url`.
3. Apply the migration, then deploy `google-feeding-calendar` without gateway JWT verification: the worker authenticates with its dedicated secret and interactive requests verify the Niduna user session inside the function. The cron job runs once a minute and stays idle without its Vault secret.
4. Set `NIDUNA_FEEDING_CALENDAR_DEV=true` in GitHub's development environment and deploy the PR preview. For a native pilot build set `EXPO_PUBLIC_NIDUNA_FEEDING_CALENDAR=true`; native settings open the same authenticated web flow in the system browser.

## Voice smoke test

Open Settings → Data and privacy → Google Calendar in dev, select a fictional family and connect the personal Google account linked to the speaker. Record enough feeds to produce a future estimate; confirm one entry per baby. Record another feeding from a second device and confirm the same event moves after the next synchronization. Enable the Niduna calendar in Google Home and ask what is next on that calendar, then ask by baby name. Verify what the device actually reads. Disconnect and confirm the entries disappear. If Google access was revoked first, remove any remaining entries directly in Calendar.
