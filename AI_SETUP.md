# FORGE AI Coach — deployment setup

The GitHub Pages app and this Worker are separate. The app UI is committed, but AI responses will remain unavailable until the Worker is deployed and its URL is saved in the app.

## 1. Create a free Gemini API key
1. Open Google AI Studio: https://aistudio.google.com/apikey
2. Create an API key and check that the project is eligible for Gemini API free-tier use.
3. Do not paste the key into GitHub, the app, or a public issue.

Free-tier availability and quotas depend on Google's current project eligibility and model limits. The app does not enable paid billing or a paid fallback.

## 2. Create the Cloudflare Worker
1. Create a Cloudflare account and open Workers & Pages.
2. Create a Worker named `forge-ai-coach`.
3. Replace its starter code with the contents of `worker.js` from this repository and deploy.
4. Under Worker Settings → Variables and Secrets, add a secret named `GEMINI_API_KEY` containing your Gemini key.
5. Create a Workers KV namespace named `FORGE_LIMITS` and bind it to this Worker with the variable name `RATE_LIMITS`.
6. Optional: add a text variable `GEMINI_MODEL` if you want to override the default model identifier.

The Worker enforces 30 requests per IP per UTC day using KV. Cloudflare Workers Free includes 100,000 requests/day; check current limits before use. No paid fallback is configured.

## 3. Connect FORGE
1. Copy the deployed Worker URL (for example, `https://forge-ai-coach.<your-subdomain>.workers.dev`).
2. Open FORGE → AI Coach.
3. Paste the Worker URL into the connection field and save it.
4. Send a short test message.

## Data and privacy
FORGE sends the coach your recent 60 logged workouts, recent planned sessions, recovery check-ins, race events, threshold settings, and training-load estimates with each request. This information is sent to Google Gemini through your Cloudflare Worker to generate a response. Do not use the feature if you do not want this data sent to the AI provider. The API key remains in Cloudflare and is never included in the browser app.

The 30-request limit is per IP per UTC day and depends on the KV binding being configured. The browser also applies a convenience limit of 30 requests/day, which can be reset by clearing local browser storage; the server-side KV limit remains authoritative.
