# Publishing Niduna stories

Set the Worker runtime secret `NIDUNA_STORIES` on niduna-dev, then on niduna after preview. Save and deploy the configuration. No client rebuild is needed once the viewer is installed. Use [] to remove all editorial stories.

```json
[{"title":"Niduna","startsAt":"2027-01-01T00:00:00Z","endsAt":"2027-01-08T00:00:00Z","slides":[{"headline":"¡Feliz 2027!","caption":"Que cada pañal limpio dure más de cinco minutos."}]}]
```

Everything here is public, including image URLs. Never include personal data. Up to five campaigns, eight slides each. Optional slide field image: HTTPS PNG, JPEG or WebP on niduna.com, dev.niduna.com or app.niduna.com. Reopen Relevo to refresh.

The private annual recap is independent: it uses the previous local calendar year and the signed-in user's existing summary access for the selected baby. No care data is sent to the Worker.
