# Google Sheets Backend Setup (FIT-ARCADE)

FIT-ARCADE supports a **zero-server, $0 Google Sheets backend** via Google Apps Script (`tools/google-apps-script/Code.gs`) powering:
- **Personal Workout Log (`Workouts` tab)** — every completed Story, Circuit, or Single-game session.
- **Global Arcade Leaderboard (`HighScores` tab)** — top scores per game and overall total score.
- **Cross-Device Sync (`Players` tab)** — syncs XP, Level, Streak, Story Chapter progress/stars, and Personal Bests using your Player Sync ID.
- **Research & Study Telemetry (`ResearchTelemetry` tab)** — pseudonymous Participant ID logging with rPPG HR, confidence, effort, reps, and score.

---

## 60-Second Deployment Guide

1. Open your Google Sheet (or create a new blank sheet in Google Drive — the script auto-creates all 4 tabs if missing).
2. Click **Extensions → Apps Script**.
3. Delete any starter code in `Code.gs` and paste the full contents of [`tools/google-apps-script/Code.gs`](../tools/google-apps-script/Code.gs).
   - *(Optional)* Set `var APP_TOKEN = 'your-secret-passphrase';` if you want to restrict writes.
4. Click **Deploy → New deployment** → gear icon → **Web app**:
   - **Execute as:** `Me`
   - **Who has access:** `Anyone`
5. Authorize the script once, then copy the **Web app URL** (ends with `/exec`).
6. Open **FIT-ARCADE → Settings → Google Sheets Backend**:
   - Paste the Web App URL (and optional API Token).
   - Set your **Player Nickname** and optional **Research Participant ID** (e.g., `P01`).
   - Click **TEST CONNECTION** — you're live!

## Offline Reliability
Every workout, high score, and telemetry record is saved locally in `localStorage` first and pushed to Google Sheets asynchronously. If you lose internet mid-session, unsent records stay queued in `fitarcade.sheetsQueue` and flush automatically the next time the page connects or you click **SYNC NOW**.
