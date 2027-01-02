# Publishing Niduna stories

Edit the JSON values in Cloudflare Workers KV. Use niduna-stories-dev first, then copy approved content to niduna-stories-prod. Changes propagate asynchronously. Reopen Relevo after saving.

- stories:settings: boolean flags monthlyWrapped, annualWrapped, holidays and announcements. All default to true. Set `"wrappedVisibleDays": 3` in the same object for both recaps. Accepts 1, 2 or 3 local calendar days including the closing day. Missing or invalid values default to 3.
- stories:calendar: recurring public greetings by local month and day. Edit one entry in the existing array. Set enabled to false to skip an entry. Use [] to clear. The bundled default-calendar.json is the offline fallback.
- stories:announcements: one-off public stories with UTC timestamps, as below. Use [] to clear. The legacy NIDUNA_STORIES secret is only read if this key is missing.

The v2 endpoint exposes the **entire** public calendar. Never store drafts, secrets or family data here. Only currently active one-off messages are returned.

```json
[{"title":"Niduna","startsAt":"2027-01-01T00:00:00Z","endsAt":"2027-01-08T00:00:00Z","slides":[{"headline":"¡Feliz 2027!","caption":"Que cada pañal limpio dure más de cinco minutos."}]}]
```

Everything here is public, including image URLs. Never include personal data. Up to five campaigns, eight slides each. Optional slide field image: HTTPS PNG, JPEG or WebP on niduna.com, dev.niduna.com or app.niduna.com. Reopen Relevo to refresh.

Monthly and annual recaps use the selected baby's authorized summary on the device. Only their visibility flags are stored in KV. No care data is sent to the Worker.
