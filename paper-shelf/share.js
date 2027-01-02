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
      set: async v => { await run('docs', 'readwrite', s => s.put(v, path)); changed(path); made(path, v); },
      delete: async () => { await run('docs', 'readwrite', s => s.delete(path)); changed(path); },
      update: async v => { // read and write in one go, so that two edits never undo each other
        let found = true;
        await run('docs', 'readwrite', s => { const q = s.get(path); q.onsuccess = () => { if (q.result === undefined) found = false; else s.put({ ...q.result, ...v }, path); }; return q; });
        if (!found) throw fail('not_found'); changed(path); edited(path, v);
      },
    }),
    collection: col => ({ onSnapshot: (fn, bad) => { watch.set(col, [...(watch.get(col) || []), fn]); tell(col).catch(e => bad?.(e)); } }),
  };
  const assets = {
    upload: async f => { const id = crypto.randomUUID(); const bytes = await f.arrayBuffer(); await run('pdf', 'readwrite', s => s.put(bytes, id)).catch(e => { throw fail(e.code === 'quota_exceeded' ? 'quota_or_state' : e.code, e.message); }); navigator.storage?.persist?.().catch(() => {}); return { id }; },
    delete: id => run('pdf', 'readwrite', s => s.delete(id)),
  };
  const pdf = id => run('pdf', 'readonly', s => s.get(id));

  // ---------- how the shelf is used: only names, counts and seconds, and only after a yes ----------
  const sharing = () => keep('share') === 'yes';
  const log = () => { try { return JSON.parse(keep('log')) || []; } catch { return []; } };
  const track = (name, val = '', n) => { if (sharing()) keep('log', JSON.stringify([...log(), { at: Date.now(), name, val, ...(n === undefined ? {} : { n: Math.round(n * 10) / 10 }) }].slice(-400))); };
  let sending = false;
  async function flush(keepalive = false) {
    const all = log().slice(0, 200); if (sending || !sharing() || !all.length || !keep('code')) return; sending = true;
    try {
      const r = await fetch(API, { method: 'POST', keepalive, headers: { 'Content-Type': 'application/json' }, body: JSON.stringify({ code: keep('code'), device, log: all.map(({ at, ...e }) => ({ ...e, ago: Math.max(0, Math.round((Date.now() - at) / 1000)) })) }) });
      if (r.ok && sharing()) keep('log', JSON.stringify(log().slice(all.length)));
    } catch { /* kept, and sent next time */ } finally { sending = false; }
  }
  const MADE = { papers: () => ['paper'], marks: v => ['mark', v.type || 'text'], notes: v => ['note', v.kind || (v.by === 'me' ? 'collect' : 'chat')], chats: () => ['talk'], questions: () => ['question'] }, thought = new Set();
  const made = (path, v) => { const m = MADE[path.split('/')[0]]; if (m) track(...m(v)); };
  const edited = (path, v) => { if (path.startsWith('marks/') && v.note && !thought.has(path)) { thought.add(path); track('thought'); } if (v.status === 'done') track('finished'); };
  // the messages that mean somebody got stuck
  const STUCK = [[/32MB까지/, 'pdf_big'], [/비밀번호가 걸린/, 'pdf_locked'], [/PDF는 열리지|PDF를 가져오지/, 'pdf_broken'], [/PDF 파일/, 'pdf_only'], [/이미 책장에/, 'pdf_twice'], [/보관하지 못|저장하지 못했어요. 다시|^넣지 못/, 'pdf_save'], [/스캔한 그림/, 'pdf_scan'], [/공간이 가득/, 'full'], [/저장이 안 됐/, 'save'], [/파일로 저장하지|파일을 만들지|파일 저장이 안/, 'export'], [/줄을 치거나|표시가 없어요/, 'no_marks'], [/논문을 먼저 골라|하나 이상 골라/, 'no_pick'], [/끝나면 다시|끝나면 말해/, 'busy'], [/사용량을 다/, 'day_limit'], [/사용량이 모두/, 'month_limit'], [/사용량이 잠시|잠시 뒤에/, 'too_fast'], [/답을 끝내지/, 'ai_failed'], [/AI를 쓸 수 없|AI를 아직|허용되지 않아 자동/, 'ai_off'], [/끝이 잘렸|개는 빠졌/, 'cut'], [/말하기|마이크/, 'voice'], [/불러오는 데|불러오고|열 수 없어요|끊겼어요/, 'slow']];
  const PLACES = { shelf: '책장', ask: '내 질문', marks: '모은 표시', notes: '독서노트', chat: '논문 채팅', read: '논문 읽기' };
  const place = () => document.querySelector('#reader:not([hidden])') ? 'read' : document.querySelector('.top nav a[aria-current]')?.dataset.v || 'shelf';
  function look() {
    let at = place(), secs = 0, touched = Date.now(), taps = [];
    const leave = () => { if (secs) track('view', at, secs); secs = 0; };
    setInterval(() => { const p = place(); if (p !== at) { leave(); at = p; } if (!document.hidden && !document.querySelector('#hello,#say') && Date.now() - touched < 120000) secs++; }, 1000);
    for (const e of ['pointerdown', 'keydown', 'wheel', 'touchmove']) addEventListener(e, () => { touched = Date.now(); }, { passive: true, capture: true });
    addEventListener('visibilitychange', () => { if (document.hidden) { leave(); flush(true); } });
    setInterval(flush, 60000); setTimeout(flush, 5000);
    addEventListener('pointerdown', e => { // three quick taps on something that does nothing
      if (place() === 'shelf' || e.target.closest?.('button,a,input,select,textarea,label,summary,[role],[tabindex],canvas,#pages,dialog')) { taps = []; return; }
      taps = [...taps.filter(t => Date.now() - t.at < 1200 && Math.hypot(t.x - e.clientX, t.y - e.clientY) < 30), { at: Date.now(), x: e.clientX, y: e.clientY }];
      if (taps.length === 3) { track('stuck', 'dead_' + place()); taps = []; }
    }, true);
    addEventListener('error', e => { if (e.message) track('stuck', 'crash'); }); addEventListener('unhandledrejection', () => track('stuck', 'crash'));
    const last = {}, read = (key, t) => { if (!t || last[key] === t && key !== 'toast') return; last[key] = t; const hit = STUCK.find(([r]) => r.test(t)); if (hit) track('stuck', hit[1]); };
    const see = (id, fn) => { const n = document.getElementById(id); if (n) new MutationObserver(fn).observe(n, { childList: true, subtree: true }); };
    see('toast', () => read('toast', document.querySelector('#toast span')?.textContent)); see('notice', () => read('notice', document.getElementById('notice').textContent));
    see('jobs', () => read('jobs', [...document.querySelectorAll('.job.bad')].at(-1)?.textContent));
    opened();
  }
  const opened = () => track('open', /iPhone/.test(navigator.userAgent) ? app ? 'iphone_app' : 'iphone' : apple ? 'ipad' : /Android/.test(navigator.userAgent) ? 'android' : 'computer');
  addEventListener('DOMContentLoaded', look);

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
  async function sample(input, o = {}) { // how long people wait, and how it ended
    const kind = o.kind || (o.tools ? 'chat' : 'write'), from = Date.now(), done = how => track('ai', kind + '_' + how, (Date.now() - from) / 1000);
    try { const r = await answer(input, { ...o, kind }); done('ok'); return r; }
    catch (e) { done(e.code === 'cancelled' ? 'stop' : /^(day_limit|month_limit)$/.test(e.code) ? 'limit' : e.code === 'offline' ? 'offline' : 'fail'); throw e; }
  }
  async function answer(input, { signal, onText, tools, kind }) {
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
    track('save', /\.(pdf|docx)$/i.exec(filename)?.[1].toLowerCase() || 'other');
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
    if (keep('code')) { if (!keep('share')) ask(); return; }
    const d = document.createElement('dialog'); d.id = 'hello';
    d.innerHTML = `<form><h2>나의 논문책장에<br>오신 걸 환영해요</h2><p>연쌤이 보내 드린 초대 코드를 적어 주세요.</p>
<label>초대 코드<input id="h-code" autocomplete="off" autocapitalize="characters" spellcheck="false" maxlength="20" required></label><p id="h-bad" role="alert"></p>
${apple && !app ? '<p class="tip"><b>아이폰이라면 먼저 홈 화면에 추가해 주세요.</b> 공유 버튼에서 \u2018홈 화면에 추가\u2019를 누르고, 새로 생긴 아이콘으로 열어 코드를 적어요. 사파리에서만 쓰면 일주일 넘게 열지 않았을 때 책장이 비워질 수 있어요.</p>' : ''}
<p class="tip">논문과 표시는 이 기기에만 저장돼요. 브라우저 기록을 지우면 함께 지워져요. AI에게 물어볼 때는 논문 글 일부와 표시가 AI 회사로 보내지고, 그 글은 나눔 서버에 남기지 않아요.</p>
<button class="main">책장 열기</button></form>`;
    document.body.append(d); d.addEventListener('cancel', e => e.preventDefault());
    const q = s => d.querySelector(s);
    q('form').onsubmit = async e => {
      e.preventDefault(); const b = q('button'); b.disabled = true; b.textContent = '확인하는 중'; q('#h-bad').textContent = '';
      try { await check(q('#h-code').value.trim().toUpperCase()); d.close(); d.remove(); if (!keep('share')) ask(); }
      catch (x) { q('#h-bad').textContent = SAY[x.code] || '연결되지 않았어요. 인터넷을 확인하고 다시 눌러 주세요.'; b.disabled = false; b.textContent = '책장 열기'; }
    };
    d.showModal();
  }
  const choose = yes => { keep('share', yes ? 'yes' : 'no'); if (yes) { opened(); flush(); } else keep('log', '[]'); };
  function ask() {
    const d = document.createElement('dialog'); d.id = 'hello';
    d.innerHTML = `<h2>사용 기록을<br>나눠 주실래요?</h2><p>어디서 불편한지 알면 연쌤이 더 편하게 고칠 수 있어요.</p>
<dl><dt>보내는 것</dt><dd>연 화면과 머문 시간, 쓴 기능과 횟수, 오류 안내, 기기 종류</dd><dt>보내지 않는 것</dt><dd>논문 제목과 내용, 밑줄, 메모, 대화와 노트에 적은 글</dd></dl>
<p class="tip">초대 코드와 함께 저장돼서 연쌤은 누구의 기록인지 알 수 있어요. 90일이 지나면 지워요. 보내지 않아도 책장은 똑같이 쓸 수 있고, 위쪽 \u2018의견\u2019에서 언제든 바꿀 수 있어요.</p>
<button class="main" value="yes">사용 기록 보내기</button><button value="no">보내지 않기</button>`;
    document.body.append(d); d.addEventListener('cancel', e => e.preventDefault());
    d.onclick = e => { const v = e.target.value; if (v !== 'yes' && v !== 'no') return; choose(v === 'yes'); d.close(); d.remove(); };
    d.showModal();
  }
  function say() {
    const at = place(), d = document.createElement('dialog'), q = s => d.querySelector(s); d.id = 'say';
    d.innerHTML = `<form><h2>써 보니 어떠세요?</h2><div class="moods" role="radiogroup" aria-label="써 본 느낌">${[['good', '편해요'], ['soso', '그저 그래요'], ['hard', '불편해요']].map(([v, t]) => `<label><input type="radio" name="mood" value="${v}"><span>${t}</span></label>`).join('')}</div>
<label>하고 싶은 말<textarea rows="4" maxlength="1000" required placeholder="어디서 막혔는지, 무엇이 있으면 좋을지 편하게 적어 주세요"></textarea></label>
<p class="tip">초대 코드와 지금 보던 화면 이름(${PLACES[at]})이 연쌤에게 함께 가요.</p><p id="s-bad" role="alert"></p>
<div class="end"><button type="button" id="s-no">닫기</button><button class="main">의견 보내기</button></div></form><p class="tip" id="s-log"></p>`;
    document.body.append(d); const shut = () => { d.close(); }; d.addEventListener('close', () => d.remove()); q('#s-no').onclick = shut;
    q('textarea').value = keep('draft'); q('textarea').oninput = e => keep('draft', e.target.value);
    const state = () => { q('#s-log').innerHTML = `사용 기록 보내기: <b>${sharing() ? '켜짐' : '꺼짐'}</b> <button type="button">${sharing() ? '끄고 이 기기의 기록 지우기' : '켜기'}</button>`; q('#s-log button').onclick = async e => {
      if (!sharing()) { choose(true); state(); return; }
      e.target.disabled = true; choose(false);
      try { await call({ unlog: true }); state(); q('#s-log').append(' 지웠어요.'); } catch { state(); q('#s-log').append(' 더 보내지 않아요. 보낸 기록은 지우지 못했으니 켰다가 다시 꺼 주세요.'); }
    }; };
    state();
    q('form').onsubmit = async e => {
      e.preventDefault(); const b = q('.main'), body = q('textarea').value.trim(); if (!body) { q('textarea').focus(); return; }
      b.disabled = true; b.textContent = '보내는 중'; q('#s-bad').textContent = '';
      try { await call({ say: { mood: q('input:checked')?.value || '', place: at, body } }); keep('draft', ''); d.innerHTML = '<h2>잘 받았어요</h2><p>적어 주신 이야기로 책장을 고쳐 볼게요. 고마워요.</p><div class="end"><button class="main">닫기</button></div>'; q('button').onclick = shut; q('button').focus(); }
      catch (x) { q('#s-bad').textContent = x.code === 'too_fast' ? SAY.too_fast : '보내지 못했어요. 적은 글은 그대로 있으니 조금 뒤에 다시 눌러 주세요.'; b.disabled = false; b.textContent = '의견 보내기'; }
    };
    d.showModal();
  }
  addEventListener('DOMContentLoaded', () => { const b = document.createElement('button'); b.id = 'say-btn'; b.textContent = '의견'; b.setAttribute('aria-label', '의견 보내기'); b.onclick = say; document.querySelector('.top nav').append(b); welcome(); });
  const all = { db, assets, sample, downloads, tts, dictation };
  return { use: async n => { if (n === 'db') await base; return all[n] || null; }, pdf, say: e => SAY[e.code], forget: () => { keep('code', ''); welcome(); } };
})();
