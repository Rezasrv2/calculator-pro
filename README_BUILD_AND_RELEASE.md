# Build, Server Deployment & Android Packaging Guide

## 1. Server Environment Variables (Secrets)
Never hardcode credentials in client source code, APK bundles, or release ZIPs.

Required / Recommended variables (see `.env.example`):
- `GEMINI_API_KEY2`: Primary server-side Google Gemini API key (matches GitHub Secrets name `GEMINI_API_KEY2`). Falls back to `GEMINI_API_KEY` if unset.
- `OWNER_PASSWORD`: Owner login password for username `Reza`. If omitted, opening the secret Owner Console (15 consecutive taps on Settings) guides you through a secure one-time initial password setup stored as an `scrypt` salt+hash in `server_data/db.json`.
- `CORS_ALLOWED_ORIGINS`: Optional comma-separated origins for external Web/Capacitor clients (`capacitor://localhost` and `https://localhost` are allowed automatically for client API routes).
- `PORT`: Defaults to `3000`.

## 2. Deploying the Node/Express Server
You can deploy directly via Node, Docker (`Dockerfile`), or Render (`render.yaml`):
```bash
npm install
npm run build      # Builds the Vite frontend into dist/
npm start          # Starts server.ts on port 3000
```

## 3. Downloading the Complete Project ZIP from the Owner Panel
1. Open the **Settings** tab and tap the Settings navigation icon **15 times consecutively** within 3 seconds.
2. Sign in with username `Reza` and your configured owner password.
3. Open the **نسخه‌ها و ZIP/APK (Releases)** tab.
4. Click **ساخت ZIP جدید از پروژه** and then **دانلود سورس کامل پروژه (ZIP)**.
5. The downloaded `.zip` contains all client, server, Capacitor, Dockerfile, GitHub Actions workflow, and documentation files with `.env` and runtime secrets excluded.

## 4. Packaging as a Native Android `.apk` (Capacitor / GitHub Actions)
- **Automated CI**: `.github/workflows/build-and-apk.yml` verifies TypeScript & tests with `GEMINI_API_KEY2` on the server job and builds `app-debug.apk` with Capacitor using `vars.BACKEND_PUBLIC_URL` (`VITE_API_BASE_URL`) so the APK talks securely to your deployed server over HTTPS without ever embedding any API key inside the APK.
- **Manual Android Studio Build**:
```bash
# Point APK requests to your deployed backend HTTPS URL (optional for local dev):
export VITE_API_BASE_URL="https://your-deployed-server.example.com"
npm install
npm run build
npm install @capacitor/core @capacitor/cli @capacitor/android
npx cap add android
npx cap sync android
npx cap open android
```
Inside **Android Studio**, build a signed release APK via **Build → Generate Signed Bundle / APK**, and optionally upload the compiled `.apk` into the Owner Panel Release Manager.
