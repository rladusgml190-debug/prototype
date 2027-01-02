// 나눔용 논문책장의 AI 창구: 초대 코드와 한도를 확인하고 연희님 API로 물어봐요. 논문·표시·대화 글은 저장하지도 기록하지도 않아요.
// 동의한 사람의 사용 기록(동작 이름·횟수·시간)과 직접 보낸 의견만 ps_events, ps_feedback에 담아요.
const ORIGIN = "https://rladusgml190-debug.github.io";
const cors = { "Access-Control-Allow-Origin": ORIGIN, "Access-Control-Allow-Headers": "content-type", "Access-Control-Allow-Methods": "POST, OPTIONS", "Vary": "Origin" };
const out = (body: unknown, status = 200) => new Response(JSON.stringify(body), { status, headers: { ...cors, "Content-Type": "application/json" } });
// 1백만 토큰에 몇 달러인지: [입력, 출력, 캐시 쓰기, 캐시 읽기]
const PRICE: Record<string, number[]> = { "claude-sonnet-5-6": [2, 10, 2.5, 0.1], "claude-haiku-5-5": [0.5, 2.5, 0.625, 0.05] };
const KIND: Record<string, { effort: string; max_tokens: number }> = { sort: { effort: "low", max_tokens: 4000 }, chat: { effort: "low", max_tokens: 8000 }, write: { effort: "medium", max_tokens: 24000 } };

const rpc = async (name: string, args: unknown) => {
  const svc = Deno.env.get("SUPABASE_SERVICE_ROLE_KEY")!;
  const r = await fetch(Deno.env.get("SUPABASE_URL") + "/rest/v1/rpc/" + name, { method: "POST", headers: { "Content-Type": "application/json", apikey: svc, Authorization: "Bearer " + svc }, body: JSON.stringify(args) });
  if (!r.ok) { console.error(name, r.status); throw new Error(name); }
  const t = await r.text(); return t ? JSON.parse(t) : null;
};
const hash = async (s: string) => Array.from(new Uint8Array(await crypto.subtle.digest("SHA-256", new TextEncoder().encode("ps:" + s)))).slice(0, 12).map((b) => b.toString(16).padStart(2, "0")).join("");

Deno.serve(async (req: Request) => {
  if (req.method === "OPTIONS") return new Response(null, { headers: cors });
  if (req.method !== "POST") return out({ error: "method" }, 405);
  if (req.headers.get("origin") !== ORIGIN) return out({ error: "origin" }, 403);
  // deno-lint-ignore no-explicit-any
  let b: any; const raw = await req.text();
  if (raw.length > 900000) return out({ error: "too_long" }, 413);
  try { b = JSON.parse(raw); } catch { return out({ error: "bad_request" }, 400); }
  if (typeof b?.code !== "string" || b.code.length > 20 || typeof b.device !== "string" || !/^[0-9a-f-]{36}$/.test(b.device)) return out({ error: "bad_code" }, 403);
  const key = Deno.env.get("ANTHROPIC_API_KEY"), who = await hash(req.headers.get("cf-connecting-ip") ?? req.headers.get("x-forwarded-for")?.split(",")[0] ?? "none");
  // deno-lint-ignore no-explicit-any
  let gate: any;
  try { gate = await rpc("ps_gate", { p_code: b.code, p_device: b.device, p_who: who, p_call: !b.check && !b.log && !b.unlog && !b.say && !b.report && !!key }); } catch { return out({ error: "failed" }, 500); }
  if (gate.error) return out({ error: gate.error }, gate.error === "bad_code" || gate.error === "devices" ? 403 : 429);
  if (b.check) return out({ ok: true, ready: !!key });
  try {
    const me = { p_code: b.code, p_device: b.device };
    if (b.log) {
      const num = (v: unknown) => typeof v === "number" && Number.isFinite(v);
      const ok = Array.isArray(b.log) ? b.log.slice(0, 200).filter((e: Record<string, unknown>) => e && /^[a-z_]{1,16}$/.test(String(e.name)) && /^[a-z0-9_-]{0,24}$/.test(String(e.val ?? ""))).map((e: Record<string, unknown>) => ({ name: e.name, val: e.val ?? "", ago: num(e.ago) ? e.ago : 0, ...(num(e.n) ? { n: e.n } : {}) })) : [];
      if (ok.length) await rpc("ps_log", { ...me, p_events: ok });
      return out({ ok: true });
    }
    if (b.unlog) { await rpc("ps_unlog", me); return out({ ok: true }); }
    if (b.say) {
      const { mood, place, body } = b.say, text = typeof body === "string" ? body.trim().slice(0, 1000) : "";
      if (!text) return out({ error: "bad_request" }, 400);
      const r = await rpc("ps_say", { ...me, p_mood: ["good", "soso", "hard"].includes(mood) ? mood : "", p_place: /^[a-z]{1,12}$/.test(place) ? place : "", p_body: text });
      return r.error ? out(r, 429) : out(r);
    }
    if (b.report) { const r = await rpc("ps_report", { p_code: b.code, p_days: [7, 30, 90].includes(b.report) ? b.report : 30 }); return out(r, r.error ? 403 : 200); }
  } catch { return out({ error: "failed" }, 500); }
  if (!key) return out({ error: "not_ready" }, 503);

  const kind = KIND[b.kind], roles = (m: { role?: string }) => m?.role === "user" || m?.role === "assistant";
  if (!kind || !Array.isArray(b.messages) || !b.messages.length || b.messages.length > 60 || !b.messages.every(roles)) return out({ error: "bad_request" }, 400);
  const tools = Array.isArray(b.tools) ? b.tools.slice(0, 4).map((t: Record<string, unknown>) => ({ name: t.name, description: t.description, input_schema: t.input_schema })) : undefined;
  const messages = b.messages.map((m: { role: string; content: unknown }) => ({ role: m.role, content: m.content }));
  const sonnet = gate.model.includes("sonnet"), p = PRICE[gate.model] ?? PRICE["claude-sonnet-5-6"];
  const ctl = new AbortController();
  const res = await fetch("https://api.anthropic.com/v1/messages", {
    method: "POST", signal: ctl.signal,
    headers: { "Content-Type": "application/json", "x-api-key": key, "anthropic-version": "2026-10-21", ...(sonnet ? { "anthropic-beta": "server-side-fallback-2026-07-01" } : {}) },
    body: JSON.stringify({ model: gate.model, max_tokens: kind.max_tokens, stream: true, output_config: { effort: kind.effort }, cache_control: { type: "ephemeral" }, messages, ...(tools ? { tools, ...(b.last ? { tool_choice: { type: "none" } } : {}) } : {}), ...(sonnet ? { fallbacks: "default" } : {}) }),
  }).catch((e) => { console.error("claude", String(e)); return null; });
  if (!res?.ok || !res.body) {
    const t = await res?.text().catch(() => "") ?? ""; let type = ""; try { type = JSON.parse(t).error?.type ?? ""; } catch { /* 글이 아니에요 */ }
    console.error("claude", res?.status, type); // 내용은 남기지 않아요
    return out({ error: res?.status === 429 || res?.status === 529 ? "rate_limited" : "failed" }, 502);
  }

  const enc = new TextEncoder(), use = { i: 0, o: 0, w: 0, r: 0 };
  // deno-lint-ignore no-explicit-any
  const content: any[] = [], parts: string[] = []; let stop = "", open = true, typed = 0;
  const body = new ReadableStream({
    async start(c) {
      const say = (v: unknown) => { if (open) try { c.enqueue(enc.encode(JSON.stringify(v) + "\n")); } catch { open = false; } };
      // deno-lint-ignore no-explicit-any
      const usage = (u: any) => { if (!u) return; use.i = u.input_tokens ?? use.i; use.o = u.output_tokens ?? use.o; use.w = u.cache_creation_input_tokens ?? use.w; use.r = u.cache_read_input_tokens ?? use.r; };
      const on = (line: string) => {
        if (!line.startsWith("data:")) return; const e = JSON.parse(line.slice(5));
        if (e.type === "message_start") usage(e.message.usage);
        else if (e.type === "content_block_start") { content[e.index] = { ...e.content_block }; parts[e.index] = ""; }
        else if (e.type === "content_block_delta") {
          const k = content[e.index], d = e.delta;
          if (d.type === "text_delta") { k.text += d.text; typed += d.text.length; say({ text: d.text }); }
          else if (d.type === "input_json_delta") parts[e.index] += d.partial_json;
          else if (d.type === "thinking_delta") k.thinking = (k.thinking ?? "") + d.thinking;
          else if (d.type === "signature_delta") k.signature = (k.signature ?? "") + d.signature;
        } else if (e.type === "content_block_stop") { const k = content[e.index]; if (k?.type === "tool_use" && parts[e.index]) k.input = JSON.parse(parts[e.index]); }
        else if (e.type === "message_delta") { stop = e.delta.stop_reason ?? stop; usage(e.usage); }
        else if (e.type === "error") throw new Error(e.error?.type ?? "stream");
      };
      try {
        const rd = res.body!.pipeThrough(new TextDecoderStream()).getReader(); let rest = "";
        for (;;) { const { done, value } = await rd.read(); rest += value ?? ""; const ls = rest.split("\n"); rest = ls.pop()!; for (const l of ls) on(l.trim()); if (done) break; }
        if (!stop) throw new Error("cut off");
        say({ end: { stop, content: stop === "tool_use" ? content.filter(Boolean) : [] } });
      } catch (e) { if (open) { console.error("stream", (e as Error).message.slice(0, 80)); say({ error: "failed" }); } }
      const o = Math.max(use.o, Math.ceil(typed * 0.8)); // 중간에 멈추면 받은 글 길이로 어림해요
      await rpc("ps_spend", { p_code: b.code, p_usd: (use.i * p[0] + o * p[1] + use.w * p[2] + use.r * p[3]) / 1e6 }).catch(() => {});
      if (open) try { c.close(); } catch { /* 이미 닫혔어요 */ }
    },
    cancel() { open = false; ctl.abort(); },
  });
  return new Response(body, { headers: { ...cors, "Content-Type": "application/x-ndjson; charset=utf-8", "Cache-Control": "no-store" } });
});
