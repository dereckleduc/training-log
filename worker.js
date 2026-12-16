const ORIGIN = "https://dereckleduc.github.io";
const MODEL = "gemini-3.5-flash-lite";
const DAILY_LIMIT = 5;
const cors = {
  "Access-Control-Allow-Origin": ORIGIN,
  "Access-Control-Allow-Methods": "POST, OPTIONS",
  "Access-Control-Allow-Headers": "Content-Type",
  "Vary": "Origin"
};

export default {
  async fetch(request, env) {
    const url = new URL(request.url);
    if (request.method === "OPTIONS") return new Response(null, { headers: cors });
    if (url.pathname !== "/coach" || request.method !== "POST") return Response.json({ error: "Not found" }, { status: 404, headers: cors });
    if (request.headers.get("Origin") !== ORIGIN) return Response.json({ error: "Origin not allowed" }, { status: 403, headers: cors });
    if (!env.GEMINI_API_KEY || !env.RATE_LIMITS) return Response.json({ error: "AI service is not configured." }, { status: 503, headers: cors });
    const length = Number(request.headers.get("Content-Length") || 0);
    if (length > 65536) return Response.json({ error: "Request too large." }, { status: 413, headers: cors });
    const ip = request.headers.get("CF-Connecting-IP") || "unknown";
    const day = new Date().toISOString().slice(0, 10);
    const limitKey = "requests:" + day + ":" + ip;
    const used = Number(await env.RATE_LIMITS.get(limitKey) || 0);
    if (used >= DAILY_LIMIT) return Response.json({ error: "Daily limit reached (5 requests per IP). Try again tomorrow." }, { status: 429, headers: cors });
    let body;
    try { body = await request.json(); } catch { return Response.json({ error: "Invalid JSON request." }, { status: 400, headers: cors }); }
    const message = String(body.message || "").trim().slice(0, 2000);
    if (!message) return Response.json({ error: "Enter a message." }, { status: 400, headers: cors });
    const context = JSON.stringify(body.context || {}).slice(0, 30000);
    await env.RATE_LIMITS.put(limitKey, String(used + 1), { expirationTtl: 60 * 60 * 48 });
    const isPlan = body.mode === "plan";
    const system = `You are Steve Kerr, the user's named AI training assistant (not the real Steve Kerr). You are a careful endurance and strength training coach. Give practical, evidence-informed guidance and distinguish estimates from measured facts. Use the supplied training log and calendar as the source of truth; do not invent workouts or metrics. The athlete is preparing for a full-distance triathlon. Progress conservatively, especially running: the athlete has previously reported calf tightness/pump very early during runs. Never advise training through pain; suggest stopping if pain changes gait, worsens, or persists, and recommend qualified clinical assessment for persistent or concerning symptoms. Include recovery and easy days. Do not prescribe abrupt increases in volume or intensity. Do not provide medical diagnosis. If information is missing, state assumptions.`;
    const planInstruction = isPlan ? `\n\nReturn ONLY a JSON object matching the response schema. Create a conservative 28-day plan beginning on or after context.today. Use real YYYY-MM-DD dates. Include recovery/rest days. Do not invent availability, thresholds, race dates, or fitness data. State missing information as assumptions. Each session needs date, sport (run, bike, swim, strength, brick, rest), title, duration in minutes (0 for rest), distance (0 if unknown/not applicable), and notes with purpose, intensity guidance and recovery notes. Maximum 35 sessions. Running progression must be conservative; never recommend training through pain.` : "";
    const payload = {
      system_instruction: { parts: [{ text: system }] },
      contents: [{ role: "user", parts: [{ text: "Training context (JSON):\\n" + context + "\\n\\nRequest:\\n" + message + planInstruction }] }],
      generationConfig: isPlan ? {
        responseMimeType: "application/json",
        responseSchema: { type: "OBJECT", properties: {
          summary: { type: "STRING" },
          assumptions: { type: "ARRAY", items: { type: "STRING" } },
          sessions: { type: "ARRAY", items: { type: "OBJECT", properties: {
            date: { type: "STRING" }, sport: { type: "STRING", enum: ["run","bike","swim","strength","brick","rest"] },
            title: { type: "STRING" }, duration: { type: "NUMBER" }, distance: { type: "NUMBER" }, notes: { type: "STRING" }
          }, required: ["date","sport","title","duration","distance","notes"] } }
        }, required: ["summary","assumptions","sessions"] },
        maxOutputTokens: 4000
      } : { maxOutputTokens: 1000 }
    };
    let upstream;
    try {
      upstream = await fetch("https://generativelanguage.googleapis.com/v1beta/models/" + MODEL + ":generateContent?key=" + encodeURIComponent(env.GEMINI_API_KEY), {
        method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify(payload)
      });
    } catch {
      return Response.json({ error: "AI provider could not be reached. This attempt used one daily request." }, { status: 502, headers: cors });
    }
    const result = await upstream.json().catch(() => ({}));
    if (!upstream.ok) return Response.json({ error: result?.error?.message || "Gemini API request failed." }, { status: upstream.status, headers: cors });
    const reply = (result.candidates || []).flatMap(c => c.content?.parts || []).map(p => p.text || "").join("\\n").trim();
    if (!reply) return Response.json({ error: "The model returned an empty response." }, { status: 502, headers: cors });
    if (isPlan) {
      let plan;
      try { plan = JSON.parse(reply); } catch { return Response.json({ error: "Steve Kerr returned an invalid plan. Try again." }, { status: 502, headers: cors }); }
      if (!plan || !Array.isArray(plan.sessions)) return Response.json({ error: "The generated plan is incomplete. Try again." }, { status: 502, headers: cors });
      const allowed = new Set(["run","bike","swim","strength","brick","rest"]);
      plan.sessions = plan.sessions.slice(0, 35).filter(s => /^\\d{4}-\\d{2}-\\d{2}$/.test(String(s.date)) && allowed.has(s.sport)).map(s => ({
        date: String(s.date), sport: s.sport, title: String(s.title || s.sport).slice(0, 100),
        duration: Math.max(0, Math.min(600, Number(s.duration) || 0)), distance: Math.max(0, Math.min(1000, Number(s.distance) || 0)),
        notes: String(s.notes || "").slice(0, 1200)
      }));
      if (!plan.sessions.length) return Response.json({ error: "The generated plan contained no valid sessions. Try again." }, { status: 502, headers: cors });
      plan.summary = String(plan.summary || "Four-week training plan").slice(0, 1000);
      plan.assumptions = Array.isArray(plan.assumptions) ? plan.assumptions.slice(0, 10).map(x => String(x).slice(0, 300)) : [];
      return Response.json({ plan, remaining: DAILY_LIMIT - used - 1 }, { headers: { ...cors, "Cache-Control": "no-store" } });
    }
    return Response.json({ reply, remaining: DAILY_LIMIT - used - 1 }, { headers: { ...cors, "Cache-Control": "no-store" } });
  }
};
