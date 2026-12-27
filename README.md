# ShredOne — Family Streaming MVP

A Netflix-inspired React app for organizing and watching Google Drive videos.

## 1. Run locally

Install Node.js (LTS), then in this folder run:

```bash
npm install
npm run dev
```

Open the local URL printed by Vite (usually http://localhost:5173).

## 2. Add a Google Drive video

1. In Google Drive, right-click the video → Share.
2. Under General access choose **Anyone with the link**.
3. Set permission to **Viewer**.
4. Copy the link and paste it into ShredOne → Add video.

The app converts common Drive file links into the Drive preview player. The Google Drive player supplies its own playback controls.

## 3. Enable a shared family library (Firebase)

Without Firebase, the app stores added titles in the current browser only. To make every family member see the same library:

1. Create a project at https://console.firebase.google.com/
2. Add a Web App and copy its Firebase config.
3. Enable **Cloud Firestore**.
4. Copy `.env.example` to `.env` and fill in the `VITE_FIREBASE_*` values.
5. For a quick private test, use Firestore rules that allow read/write only for authenticated family members. This starter does not yet include sign-in, so do not deploy open write rules to the public internet.
6. Restart `npm run dev`.

### Important security note
The starter is an MVP, not a production-secure family service. Before public deployment, add Firebase Authentication (family sign-in), restrict Firestore rules to signed-in users, and add admin-only permissions for adding/deleting videos. Anyone with a public Drive link may be able to view that video outside ShredOne too.

## 4. Deploy

You can deploy the built app to Vercel:
1. Push this folder to a GitHub repository.
2. Import the repository into https://vercel.com/
3. Add the same `VITE_FIREBASE_*` environment variables in Vercel project settings.
4. Deploy.

## Current MVP features

- Dark streaming-style home page and featured banner
- Add Google Drive links, titles, categories, years, descriptions and poster URLs
- Search and category filters
- Google Drive embedded playback
- Watchlist (stored per browser)
- Remove a title
- Responsive layout for mobile and desktop
- Local browser storage fallback when Firebase is not configured

## Current limitations

- Drive embeds use Google's player; custom seek/speed/subtitle controls are not controlled by this app.
- Watchlist is browser-local, not synced across family devices yet.
- No sign-in or admin roles yet.
- A Drive video must be shared with the intended viewers and may be subject to Google Drive playback/streaming limits.
