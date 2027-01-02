// 나눔용 논문책장: 논문·표시·노트는 이 기기(IndexedDB)에만 두고, AI는 초대 코드로 나눔 서버를 거쳐 물어봐요.
window.Share = (() => {
  const API = 'https://neoisnzhuilcfqrgnewy.supabase.co/functions/v1/paper-shelf-ai';
  const keep = (k, v) => { try { if (v === undefined) return localStorage.getItem('ps-' + k) || ''; localStorage.setItem('ps-' + k, v); } catch { return ''; } };
  const fail = (code, message = code, text) => Object.assign(new Error(message), { code, text });
  const device = keep('device') || (() => { const d = crypto.randomUUID(); keep('device', d); return d; })();

  // ---------- storage on this device ----------
  const base = new Promise((ok, no) => {
    const q = indexedDB.open('paper-shelf-share', 1);
    q.onupgradeneeded = () => { q.result.createObjectStore('docs'); q.result.createObjectStore('pdf'); };
    q.onsuccess = () => ok(q.result); q.onerror = () => no(q.error);
  });
  base.catch(() => {});
  const run = async (store, mode, fn) => {
    const d = await base;
    return new Promise((ok, no) => {
      const t = d.transaction(store, mode), q = fn(t.objectStore(store));
      const bad = () => { const e = t.error || q?.error; no(fail(e?.name === 'QuotaExceededError' ? 'quota_exceeded' : 'storage', String(e))); };
      t.oncomplete = () => ok(q?.result); t.onerror = t.onabort = bad;
    });
  };
  const watch = new Map(), other = window.BroadcastChannel ? new BroadcastChannel('paper-shelf-share') : null;
  const range = col => IDBKeyRange.bound(col + '/', col + '/\uffff');
  const tell = async col => {
    const fns = watch.get(col); if (!fns) return;
    const [keys, rows] = await Promise.all([run('docs', 'readonly', s => s.getAllKeys(range(col))), run('docs', 'readonly', s => s.getAll(range(col)))]);
    const docs = keys.map((k, i) => ({ id: k.slice(col.length + 1), data: () => rows[i] }));
    for (const fn of fns) fn({ docs, metadata: { fromCache: false } });
  };
  const changed = path => { const col = path.split('/')[0]; tell(col).catch(console.error); other?.postMessage(col); };
  if (other) other.onmessage = e => tell(e.data).catch(console.error);
  const db = {
    doc: path => ({
      get: async () => { const v = await run('docs', 'readonly', s => s.get(path)); return { exists: v !== undefined, data: () => v }; },
      set: async v => { await run('docs', 'readwrite', s => s.put(v, path)); changed(path); },
      delete: async () => { await run('docs', 'readwrite', s => s.delete(path)); changed(path); },
      update: async v => { // read and write in one go, so that two edits never undo each other
        let found = true;
        await run('docs', 'readwrite', s => { const q = s.get(path); q.onsuccess = () => { if (q.result === undefined) found = false; else s.put({ ...q.result, ...v }, path); }; return q; });
        if (!found) throw fail('not_found'); changed(path);
      },
    }),
    collection: col => ({ onSnapshot: (fn, bad) => { watch.set(col, [...(watch.get(col) || []), fn]); tell(col).catch(e => bad?.(e)); } }),
  };
  const assets = {
    upload: async f => { const id = crypto.randomUUID(); const bytes = await f.arrayBuffer(); await run('pdf', 'readwrite', s => s.put(bytes, id)).catch(e => { throw fail(e.code === 'quota_exceeded' ? 'quota_or_state' : e.code, e.message); }); navigator.storage?.persist?.().catch(() => {}); return { id }; },
    delete: id => run('pdf', 'readwrite', s => s.delete(id)),
  };
  const pdf = id => run('pdf', 'readonly', s => s.get(id));

  // ---------- AI ----------
  const SAY = {
    bad_code: '초대 코드를 확인해 주세요.', devices: '이 코드는 이미 다른 기기 3대에서 쓰고 있어요.', too_fast: '잠시 뒤에 다시 해 주세요.',
    day_limit: '오늘 쓸 수 있는 AI 사용량을 다 썼어요. 내일 다시 만나요.', month_limit: '이번 달 나눔 사용량이 모두 찼어요. 책장과 표시는 그대로 쓸 수 있어요.',
    not_ready: 'AI를 아직 준비하고 있어요. 책장과 표시는 지금도 쓸 수 있어요.',
  };
  const call = async (body, signal) => {
    let r;
    try { r = await fetch(API, { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify({ code: keep('code'), device, ...body }), signal }); }
    catch (e) { throw fail(signal?.aborted ? 'cancelled' : 'offline', String(e)); }
    if (!r.ok) { const e = (await r.json().catch(() => ({}))).error || 'failed'; throw fail(e, SAY[e] || e); }
    return r;
  };
  const check = async code => { const was = keep('code'); keep('code', code); try { return await (await call({ check: true })).json(); } catch (e) { keep('code', was); throw e; } };
  async function turn(body, signal, onText) { // one reply, as lines of JSON
    const r = await call(body, signal), rd = r.body.getReader(), dec = new TextDecoder(); let rest = '', text = '', end = null;
    const line = l => { if (!l) return; const j = JSON.parse(l); if (j.text) { text += j.text; onText?.(text); } else if (j.end) end = j.end; else if (j.error) throw fail(j.error, j.error, text); };
    try { for (;;) { const { done, value } = await rd.read(); rest += dec.decode(value, { stream: !done }); const ls = rest.split('\n'); rest = ls.pop(); ls.forEach(line); if (done) break; } line(rest); }
    catch (e) { throw e.code && typeof e.code === 'string' ? e : fail(signal?.aborted ? 'cancelled' : 'offline', String(e), text); }
    if (!end) throw fail('offline', 'cut off', text);
    return { text, ...end };
  }
  async function sample(input, { signal, onText, tools, kind = tools ? 'chat' : 'write' } = {}) {
    const messages = typeof input === 'string' ? [{ role: 'user', content: input }] : input.map(m => ({ ...m })), defs = tools?.map(t => ({ name: t.name, description: t.description, input_schema: t.inputSchema }));
    for (let n = 0; ; n++) {
      const r = await turn({ kind, messages, tools: defs, last: n >= 5 }, signal, t => onText?.({ text: t }));
      if (r.stop === 'refusal') throw fail('refused', 'refused', r.text);
      if (r.stop !== 'tool_use') return { text: r.text, truncated: r.stop === 'max_tokens' };
      const results = await Promise.all(r.content.filter(b => b.type === 'tool_use').map(async b => {
        try { const t = tools.find(t => t.name === b.name); if (!t) throw new Error('없는 도구입니다.'); return { type: 'tool_result', tool_use_id: b.id, content: String(await t.execute(b.input)) }; }
        catch (e) { return { type: 'tool_result', tool_use_id: b.id, content: String(e.message), is_error: true }; }
      }));
      messages.push({ role: 'assistant', content: r.content }, { role: 'user', content: results });
    }
  }
  sample.limits = async () => ({ tools: true });
  sample.json = async (input, o) => {
    const { text } = await sample(input, { ...o, kind: 'sort' }), a = text.indexOf('{'), b = text.lastIndexOf('}');
    try { return JSON.parse(text.slice(a, b + 1)); } catch { throw fail('invalid_json'); }
  };

  // ---------- saving files, speaking, listening ----------
  const downloads = { save: async ({ filename, data }) => {
    const blob = data instanceof Blob ? data : new Blob([data]), f = new File([blob], filename, { type: blob.type });
    if (matchMedia('(pointer:coarse)').matches && navigator.canShare?.({ files: [f] })) try { await navigator.share({ files: [f] }); return; } catch (e) { if (e.name === 'AbortError') throw fail('declined'); }
    const a = document.createElement('a'); a.href = URL.createObjectURL(blob); a.download = filename; document.body.append(a); a.click(); a.remove(); setTimeout(() => URL.revokeObjectURL(a.href), 60000);
  } };
  const tts = window.speechSynthesis && window.SpeechSynthesisUtterance ? (() => {
    let tell = () => {}, no = null;
    return { onState: f => { tell = f; }, stop: () => { speechSynthesis.cancel(); no?.(fail('stopped')); tell({ state: 'idle' }); },
      speak: async parts => { speechSynthesis.cancel(); try { for (const { text } of parts) for (const t of text.match(/[^.!?。]+[.!?。]*/g) || [text]) await new Promise((ok, bad) => { no = bad; const u = new SpeechSynthesisUtterance(t); u.lang = 'ko-KR'; u.onend = ok; u.onerror = e => bad(fail(e.error === 'canceled' || e.error === 'interrupted' ? 'stopped' : 'unavailable')); speechSynthesis.speak(u); }); } finally { no = null; tell({ state: 'idle' }); } } };
  })() : null;
  const Heard = window.SpeechRecognition || window.webkitSpeechRecognition;
  const dictation = Heard ? (() => {
    let part = () => {}, final = () => {}, tell = () => {}, r = null, asked = false;
    return { onPartial: f => { part = f; }, onFinal: f => { final = f; }, onState: f => { tell = f; }, stop: () => { asked = true; tell({ state: 'finishing' }); r?.stop(); },
      start: () => new Promise((ok, no) => {
        let begun = false, why = ''; asked = false; r = new Heard(); r.lang = 'ko-KR'; r.continuous = true; r.interimResults = true; let sent = 0;
        r.onstart = () => { begun = true; tell({ state: 'listening' }); ok(); };
        r.onresult = e => { let guess = ''; for (let i = sent; i < e.results.length; i++) { if (e.results[i].isFinal) { final({ text: e.results[i][0].transcript }); sent = i + 1; } else guess += e.results[i][0].transcript; } if (guess) part({ text: guess }); };
        r.onerror = e => { why = e.error; };
        r.onend = () => { tell({ state: 'idle', reason: asked ? 'stopped' : why || 'time_limit' }); if (!begun || why === 'not-allowed' || why === 'service-not-allowed') no(fail(why === 'not-allowed' ? 'not_granted' : 'unavailable')); };
        tell({ state: 'starting' }); try { r.start(); } catch { tell({ state: 'idle' }); no(fail('unavailable')); }
      }) };
  })() : null;

  // ---------- the invitation ----------
  const apple = /iPhone|iPad/.test(navigator.userAgent) || navigator.maxTouchPoints > 1 && /Mac/.test(navigator.userAgent), app = navigator.standalone || matchMedia('(display-mode:standalone)').matches;
  function welcome() {
    if (keep('code')) return;
    const d = document.createElement('dialog'); d.id = 'hello';
    d.innerHTML = `<form><h2>나의 논문책장에<br>오신 걸 환영해요</h2><p>연쌤이 보내 드린 초대 코드를 적어 주세요.</p>
<label>초대 코드<input id="h-code" autocomplete="off" autocapitalize="characters" spellcheck="false" maxlength="20" required></label><p id="h-bad" role="alert"></p>
${apple && !app ? '<p class="tip"><b>아이폰이라면 먼저 홈 화면에 추가해 주세요.</b> 공유 버튼에서 \u2018홈 화면에 추가\u2019를 누르고, 새로 생긴 아이콘으로 열어 코드를 적어요. 사파리에서만 쓰면 일주일 넘게 열지 않았을 때 책장이 비워질 수 있어요.</p>' : ''}
<p class="tip">논문과 표시는 이 기기에만 저장돼요. 브라우저 기록을 지우면 함께 지워져요. AI에게 물어볼 때는 논문 글 일부와 표시가 AI 회사로 보내지고, 나눔 서버에는 남기지 않아요.</p>
<button class="main">책장 열기</button></form>`;
    document.body.append(d); d.addEventListener('cancel', e => e.preventDefault());
    const q = s => d.querySelector(s);
    q('form').onsubmit = async e => {
      e.preventDefault(); const b = q('button'); b.disabled = true; b.textContent = '확인하는 중'; q('#h-bad').textContent = '';
      try { await check(q('#h-code').value.trim().toUpperCase()); d.close(); d.remove(); }
      catch (x) { q('#h-bad').textContent = SAY[x.code] || '연결되지 않았어요. 인터넷을 확인하고 다시 눌러 주세요.'; b.disabled = false; b.textContent = '책장 열기'; }
    };
    d.showModal();
  }
  addEventListener('DOMContentLoaded', welcome);
  const all = { db, assets, sample, downloads, tts, dictation };
  return { use: async n => { if (n === 'db') await base; return all[n] || null; }, pdf, say: e => SAY[e.code], forget: () => { keep('code', ''); welcome(); } };
})();
