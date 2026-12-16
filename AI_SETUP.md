# FORGE AI Coach — optional setup

The training log has no checkout, subscription, payment form, or in-app purchase mechanism. AI Coach is optional and locked by default.

## Important: preventing charges

- Do not attach a billing account to the Google Cloud project used for Gemini API.
- Confirm in Google AI Studio / Google Cloud that billing is not enabled before creating or using an API key.
- Keep Cloudflare Workers on its Free plan; do not upgrade or enable paid add-ons.
- The app cannot inspect or guarantee the billing status of Google or Cloudflare accounts. If you need an absolute guarantee of zero external charges, do not deploy or connect the AI Worker.
- The browser requires an explicit checkbox confirmation each time the page is opened or refreshed before sending an AI request.
- The Worker is hard-coded to Gemini 3.5 Flash-Lite, limits requests to 5 per IP per UTC day, caps input sizes and output tokens, and counts failed provider attempts too. These controls limit usage; they do not override provider billing settings.

## 1. Gemini API key

Only proceed if you have verified that billing is disabled for the Google project. Create a key in Google AI Studio and keep it private. Never paste it into the app or GitHub.

## 2. Cloudflare Worker

1. Create a Worker named `forge-ai-coach`.
2. Paste the contents of `worker.js` and deploy.
3. Add a secret named `GEMINI_API_KEY`.
4. Create a Workers KV namespace and bind it as `RATE_LIMITS`.
5. Keep the account on Cloudflare's Free plan. Do not enable paid features.

## 3. Connect

Paste the Worker URL into FORGE → AI Coach. Each page load starts with AI locked; the billing confirmation checkbox must be deliberately selected before a request can be sent.

## Data and privacy

When enabled, FORGE sends recent workouts, planned sessions, recovery check-ins, race events, threshold settings, and training-load estimates to Google Gemini through your Cloudflare Worker. Do not enable the feature if you do not want this data sent to the provider.


## AI plan approval

The AI Coach can return a structured 28-day draft plan. In FORGE, select Generate 4-week plan, review the assumptions and individual sessions, deselect any sessions you do not want, then select Approve selected & add to calendar. Only approved sessions are imported. Existing planned sessions are preserved; exact duplicates are skipped. To enable this feature, redeploy the latest `worker.js` from the repository in your Cloudflare Worker. The Worker returns structured JSON for plan requests and ordinary text for chat requests.
