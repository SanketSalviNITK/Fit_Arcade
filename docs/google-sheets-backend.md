# Google Sheets Backend Setup (FIT-ARCADE)

FIT-ARCADE supports a **zero-server, $0 Google Sheets backend** via Google Apps Script (`tools/google-apps-script/Code.gs`) powering 6 auto-managed tabs:
- **Cross-Device Profiles & Auth (`Players` tab)** — PBKDF2-SHA-256 salted login (`passSalt` + `passHash`), XP, Level, Streak, Story Chapter progress/stars, Achievements, and Participant IDs.
- **Personal Workout Log (`Workouts` tab)** — every completed Story, Circuit, or Single-game session.
- **Global Arcade Leaderboard (`HighScores` tab)** — top scores per game and overall total score.
- **Research & Study Telemetry (`ResearchTelemetry` tab)** — pseudonymous Participant ID logging with rPPG HR, confidence, effort, reps, and score.
- **Community Game Submissions (`CommunityGames` tab)** — external developer submissions, motion maps, approval workflow (`pending` / `approved` / `changes_requested`), review notes, play counts, and ratings.
- **Per-Game Experience Feedback (`GameRatings` tab)** — 1–5★ post-game ratings and comments tagged with `inputMethod` (`clap`, `gesture`, or `click`) for both official and community stages.

---

## 60-Second Deployment Guide

1. Open your Google Sheet (or create a new blank sheet in Google Drive — the script auto-creates all 6 tabs and automatically appends any new schema columns on upgrade).
2. Click **Extensions → Apps Script**.
3. Delete any starter code in `Code.gs` and paste the full contents of [`tools/google-apps-script/Code.gs`](../tools/google-apps-script/Code.gs).
   - Set `var ADMIN_TOKEN = 'your-admin-passphrase';` (default: `FITARCADE-ADMIN-2026`) to unlock **Creator Studio → `4. ADMIN & STUDY A`** (Review Queue, People & Study A cohort table, Overall & Games KPIs, and CSV exports).
   - *(Optional)* Set `var APP_TOKEN = 'your-secret-passphrase';` if you want to restrict general writes.
4. Click **Deploy → New deployment** (or **Deploy → Manage deployments → Edit → New version** when updating an existing deployment so your Web App URL stays unchanged):
   - **Type:** `Web app`
   - **Execute as:** `Me`
   - **Who has access:** `Anyone`
5. Authorize the script once, then copy the **Web app URL** (ends with `/exec`).
6. Open **FIT-ARCADE → Settings → Google Sheets Backend**:
   - Paste the Web App URL (and optional API Token).
   - Set your **Player Nickname** and optional **Research Participant ID** (e.g., `P01`).
   - Click **TEST CONNECTION** — you're live!

## Offline Reliability
Every workout, high score, and telemetry record is saved locally in `localStorage` first and pushed to Google Sheets asynchronously. If you lose internet mid-session, unsent records stay queued in `fitarcade.sheetsQueue` and flush automatically the next time the page connects or you click **SYNC NOW**.
