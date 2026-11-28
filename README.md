# Still

A calm, local-first vocabulary flashcard app with spaced repetition, tolerant typed answers, natural on-device pronunciation, deck transfers, and installable PWA support.

## Run locally

```sh
npm install
npm run dev
```

Create a production build with `npm run build`. The output is written to `dist/`.

## Data and pronunciation

Cards, settings, and review history are stored in the current browser. Decks and complete backups can be transferred as readable TXT or spreadsheet-friendly TSV files. Full backups include settings and learning progress.

The US and UK Kokoro voices run on-device. The first pronunciation downloads a 92 MB model from Hugging Face and caches it for offline use. No account is required.

## Deployment

The `main` branch deploys to GitHub Pages through `.github/workflows/deploy.yml`.

See `THIRD_PARTY_NOTICES.md` for pronunciation-model credits and licensing.
