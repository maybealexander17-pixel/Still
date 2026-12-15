# Still

A calm, local-first vocabulary flashcard app with spaced repetition, tolerant typed answers, natural on-device pronunciation, deck transfers, and installable PWA support.

## Run locally

```sh
npm ci --onnxruntime-node-install-cuda=skip
npm run dev
```

Use Node.js 22, as in the deployment workflow. Create a production build with `npm run build`. The output is written to `dist/`. Use `npm run preview` to test installation and offline behavior locally.

## Data and pronunciation

Cards, settings, and review history are stored in the current browser. Decks and complete backups can be transferred as readable TXT or spreadsheet-friendly TSV files. Full backups include settings and learning progress.

The US and UK Kokoro voices run on-device. The first pronunciation downloads a 92 MB model from Hugging Face and caches it for offline use. No account is required.

## Reminders

Still checks for newly due reviews and the chosen daily practice time while it is running. On phones, use **Menu → Reminders → Add daily calendar alert** for a daily alert when Still is closed. Confirm the subscription in Calendar and enable Event Alerts. Calendar sends the alert every day. To change its time, remove the old Still calendar before subscribing to the new time.

## Publish a short deck link

1. In Still, open a deck and choose **Share deck → Publish short link**. Choose a link name and check it.
2. Select **Download deck file**, then **Open GitHub upload**. Commit the downloaded TXT file to `public/decks/` on `main`, keeping its filename. These published files are public and include the deck content.
3. After the Pages deployment, select **Check link → Copy short link**. The address uses `/d/<link-name>/`. To publish an update, use the same link name and replace its TXT file.

The downloaded file contains the signed deck, including its source, icon, accepted answers, and speaking prompts when present. Keep a Still backup to retain the signing key for future updates.

## Deployment

The `main` branch deploys to GitHub Pages through `.github/workflows/deploy.yml`.

See `THIRD_PARTY_NOTICES.md` for pronunciation-model credits and licensing.
