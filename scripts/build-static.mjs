// AI·검색엔진이 읽을 수 있는 정적 파일을 만들어요.
// - llms.txt        : AI 어시스턴트용 사이트 안내 + 공개 작품 목록
// - sitemap.xml     : 검색엔진용 주소 목록
// - api/projects.json : 누구나 읽을 수 있는 공개 작품 데이터
// - p/<짧은주소>/   : 작품마다 자바스크립트 없이도 읽히는 소개 페이지 (구조화 데이터 포함)
// - a/<짧은주소>/   : 짧은 주소 공유 시 카톡·SNS 미리보기가 작품 이미지로 보이게
// 실행: node scripts/build-static.mjs  (GitHub Actions가 3시간마다 자동 실행)
import fs from "node:fs";
import path from "node:path";
import vm from "node:vm";

const ROOT = path.resolve(path.dirname(new URL(import.meta.url).pathname), "..");
const cfgSrc = fs.readFileSync(path.join(ROOT, "config.js"), "utf8");
const ctx = { window: {} }; vm.runInNewContext(cfgSrc, ctx);
const CFG = ctx.window.APP_CONFIG;
const SITE = (process.env.SITE_ORIGIN || "https://rladusgml190-debug.github.io") + CFG.BASE_PATH;
const KINDS = { game: "게임", app: "앱", web: "웹서비스", portfolio: "학생 포트폴리오" };

async function rest(q) {
  const r = await fetch(`${CFG.SUPABASE_URL}/rest/v1/${q}`, { headers: { apikey: CFG.SUPABASE_KEY, Authorization: `Bearer ${CFG.SUPABASE_KEY}` } });
  if (!r.ok) throw new Error(`${q} → ${r.status} ${await r.text()}`);
  return r.json();
}
const esc = s => String(s ?? "").replace(/[&<>"']/g, c => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" }[c]));
const media = p => p ? `${CFG.SUPABASE_URL}/storage/v1/object/public/media/${p.split("/").map(encodeURIComponent).join("/")}` : null;
const arr = v => Array.isArray(v) ? v : [];
const day = v => String(v || "").slice(0, 10);
const safeUrl = u => { try { const x = new URL(String(u || "")); return /^https?:$/.test(x.protocol) ? x.href : null; } catch { return null; } };

const projects = (await rest("projects?select=*&status=eq.approved&hidden=is.false&slug=not.is.null&order=created_at.desc")).filter(p => /^[a-z0-9]{4,12}$/.test(p.slug));
const ids = projects.map(p => p.id);
const inList = list => `(${list.map(x => `"${x}"`).join(",")})`;
const [scores, profiles, updates, reviews] = ids.length ? await Promise.all([
  rest(`project_scores?select=*&project_id=in.${inList(ids)}`),
  rest(`profiles?select=id,display_name&id=in.${inList([...new Set(projects.map(p => p.owner_id))])}`),
  rest(`updates?select=project_id,title,body,created_at,review_ids&project_id=in.${inList(ids)}&order=created_at.desc`),
  rest(`reviews?select=project_id,recommend,body,stuck,suggestion,mission_done,applied_at,created_at&project_id=in.${inList(ids)}&hidden=is.false&order=created_at.desc`)
]) : [[], [], [], []];
const SC = Object.fromEntries(scores.map(s => [s.project_id, s]));
const NAME = Object.fromEntries(profiles.map(p => [p.id, p.display_name]));

function score(pid) {
  const s = SC[pid] || {};
  const ax = ["design", "usability", "creativity", "content"].map(k => s["avg_" + k] == null ? null : Number(s["avg_" + k]));
  const overall = ax.every(v => v != null) ? ax.reduce((a, b) => a + b, 0) / 4 : null;
  return { overall, scored: Number(s.scored_count) || 0, reviews: Number(s.review_count) || 0, up: Number(s.up_count) || 0 };
}
function ld(p) {
  const s = score(p.id);
  const o = {
    "@context": "https://schema.org", "@type": p.kind === "game" ? "VideoGame" : "SoftwareApplication",
    name: p.title, description: p.tagline || undefined, url: `${SITE}p/${p.slug}/`, sameAs: safeUrl(p.link) || undefined,
    applicationCategory: arr(p.use_cases).join(", ") || KINDS[p.kind], operatingSystem: arr(p.platforms).join(", ") || undefined,
    audience: arr(p.audiences).length ? { "@type": "Audience", audienceType: arr(p.audiences).join(", ") } : undefined,
    keywords: arr(p.tags).join(", ") || undefined, image: media(p.cover_path) || undefined, inLanguage: "ko",
    author: { "@type": "Person", name: NAME[p.owner_id] || "크리에이터" }, datePublished: day(p.created_at), dateModified: day(p.updated_at),
    offers: { "@type": "Offer", price: "0", priceCurrency: "KRW" },
    aggregateRating: s.scored ? { "@type": "AggregateRating", ratingValue: s.overall.toFixed(1), bestRating: "10", worstRating: "1", ratingCount: s.scored } : undefined
  };
  return JSON.stringify(o).replace(/</g, "\\u003c");
}
const CSS = `body{margin:0;font-family:"Gothic A1",system-ui,sans-serif;color:#161616;background:#fff;line-height:1.65}
main{max-width:760px;margin:0 auto;padding:32px 20px 60px}a{color:#161616}.logo{font-weight:900;font-size:22px;text-decoration:none}.logo span{color:#FF4F1F}
h1{font-size:34px;line-height:1.2;margin:28px 0 6px}.lede{font-size:18px;color:#444;margin:0 0 18px}img.cover{width:100%;border-radius:18px;border:1px solid #E6E6E3;aspect-ratio:16/9;object-fit:cover}
dl{display:grid;grid-template-columns:110px 1fr;gap:6px 12px;margin:20px 0}dt{color:#6F6F6F}dd{margin:0}
.btns{display:flex;gap:10px;flex-wrap:wrap;margin:22px 0}.btn{display:inline-block;padding:12px 20px;border-radius:999px;border:1px solid #161616;text-decoration:none;font-weight:600}
.btn.p{background:#FF4F1F;border-color:#FF4F1F;color:#fff}.m{background:#FFE7DE;border-radius:14px;padding:14px 16px}section{margin-top:30px}h2{font-size:20px}
blockquote{margin:10px 0;padding:10px 14px;border-left:3px solid #E6E6E3;color:#333}small{color:#6F6F6F}footer{margin-top:48px;color:#6F6F6F;font-size:14px}`;
function page(p) {
  const s = score(p.id), link = safeUrl(p.link), store = `${SITE}#/p/${p.id}`;
  const ups = updates.filter(u => u.project_id === p.id).slice(0, 5);
  const rvs = reviews.filter(r => r.project_id === p.id).slice(0, 5);
  const desc = p.tagline || `${NAME[p.owner_id] || "인디 메이커"}가 만든 ${KINDS[p.kind] || "작품"}`;
  const img = media(p.cover_path);
  const row = (k, v) => v ? `<dt>${esc(k)}</dt><dd>${esc(v)}</dd>` : "";
  return `<!DOCTYPE html><html lang="ko"><head><meta charset="utf-8"><meta name="viewport" content="width=device-width, initial-scale=1">
<title>${esc(p.title)} – ${esc(desc)} | prototype.</title><meta name="description" content="${esc(desc)}">
<link rel="canonical" href="${SITE}p/${p.slug}/"><meta property="og:type" content="website"><meta property="og:title" content="${esc(p.title)} – prototype.">
<meta property="og:description" content="${esc(desc)}"><meta property="og:url" content="${SITE}p/${p.slug}/">${img ? `<meta property="og:image" content="${esc(img)}"><meta name="twitter:card" content="summary_large_image">` : ""}
<script type="application/ld+json">${ld(p)}</script><style>${CSS}</style></head><body><main>
<a class="logo" href="${SITE}">prototype<span>.</span></a>
<article><h1>${esc(p.title)}</h1><p class="lede">${esc(p.tagline || "")}</p>
${img ? `<img class="cover" src="${esc(img)}" alt="${esc(p.title)} 화면">` : ""}
<div class="btns">${link ? `<a class="btn p" href="${esc(link)}" rel="noopener">지금 써 보기 ↗</a>` : ""}<a class="btn" href="${store}">리뷰 보기 · 남기기</a></div>
${p.mission ? `<p class="m"><b>테스터 미션</b> ${esc(p.mission)}</p>` : ""}
<dl>${row("종류", KINDS[p.kind])}${row("용도", arr(p.use_cases).join(", "))}${row("대상", arr(p.audiences).join(", "))}${row("플랫폼", arr(p.platforms).join(", "))}${row("태그", arr(p.tags).map(t => "#" + t).join(" "))}
${row("만든 사람", NAME[p.owner_id] || "크리에이터")}${row("공개일", day(p.created_at))}${row("가격", "무료")}
${row("평가", s.reviews ? `리뷰 ${s.reviews}개 · 추천 ${Math.round(s.up / s.reviews * 100)}%${s.overall != null ? ` · 평균 ${s.overall.toFixed(1)}/10 (${s.scored}명)` : ""}` : "아직 리뷰 없음")}</dl>
${p.description ? `<section><h2>이 작품에 대하여</h2><p>${esc(p.description).replace(/\n/g, "<br>")}</p></section>` : ""}
${ups.length ? `<section><h2>업데이트 노트</h2>${ups.map(u => `<p><b>${esc(u.title)}</b> <small>${day(u.created_at)}${arr(u.review_ids).length ? ` · 리뷰 ${arr(u.review_ids).length}개 반영` : ""}</small>${u.body ? `<br>${esc(u.body)}` : ""}</p>`).join("")}</section>` : ""}
${rvs.length ? `<section><h2>테스터 리뷰</h2>${rvs.map(r => `<blockquote>${r.recommend ? "👍 추천" : "👎 아쉬워요"}${r.mission_done ? " · 미션 완료" : ""}${r.applied_at ? " · 메이커가 반영함" : ""}<br>${esc(r.body)}${r.suggestion ? `<br><small>제안: ${esc(r.suggestion)}</small>` : ""}</blockquote>`).join("")}</section>` : ""}
</article><footer>prototype. – 만들고, 써 보고, 함께 키우는 인디 메이커 스토어 · <a href="${SITE}llms.txt">llms.txt</a></footer></main></body></html>`;
}
function shortPage(p) {
  const img = media(p.cover_path), desc = p.tagline || "prototype. 인디 메이커 스토어";
  return `<!DOCTYPE html><html lang="ko"><head><meta charset="utf-8"><title>${esc(p.title)} | prototype.</title>
<link rel="canonical" href="${SITE}p/${p.slug}/"><meta name="robots" content="noindex"><meta property="og:title" content="${esc(p.title)} – prototype."><meta property="og:description" content="${esc(desc)}">
<meta property="og:url" content="${SITE}a/${p.slug}">${img ? `<meta property="og:image" content="${esc(img)}"><meta name="twitter:card" content="summary_large_image">` : ""}
<script>location.replace(${JSON.stringify(CFG.BASE_PATH + "#/p/" + p.id)});</script></head><body><a href="${CFG.BASE_PATH}#/p/${p.id}">${esc(p.title)}</a></body></html>`;
}

// 예전에 만든 작품 폴더 정리 (숨김·삭제된 작품)
const keep = new Set(projects.map(p => p.slug));
for (const dir of ["p", "a"]) {
  const d = path.join(ROOT, dir);
  if (fs.existsSync(d)) for (const n of fs.readdirSync(d)) if (!keep.has(n) && /^[a-z0-9]{4,12}$/.test(n)) fs.rmSync(path.join(d, n), { recursive: true });
}
for (const p of projects) {
  fs.mkdirSync(path.join(ROOT, "p", p.slug), { recursive: true });
  fs.writeFileSync(path.join(ROOT, "p", p.slug, "index.html"), page(p));
  fs.mkdirSync(path.join(ROOT, "a", p.slug), { recursive: true });
  fs.writeFileSync(path.join(ROOT, "a", p.slug, "index.html"), shortPage(p));
}

const byUse = {};
projects.forEach(p => (arr(p.use_cases).length ? arr(p.use_cases) : ["기타"]).forEach(u => (byUse[u] ||= []).push(p)));
const line = p => { const s = score(p.id); return `- [${p.title}](${SITE}p/${p.slug}/): ${p.tagline || KINDS[p.kind]}` +
  ` (${[KINDS[p.kind], arr(p.audiences).length ? "대상: " + arr(p.audiences).join("·") : "", arr(p.platforms).join("·"), "무료", s.reviews ? `리뷰 ${s.reviews}개·추천 ${Math.round(s.up / s.reviews * 100)}%` : ""].filter(Boolean).join(", ")})`; };
const llms = `# prototype.

> 한국의 인디 메이커와 학생이 만든 게임·앱·웹서비스·포트폴리오를 직접 써 보고, 미션 기반 피드백으로 함께 키우는 스토어예요. 모든 작품은 무료로 써 볼 수 있어요.
> prototype. is a Korean indie maker store where people try games, apps, web services and student portfolios for free and leave mission-based feedback.

- 작품마다 메이커가 정한 '테스터 미션'이 있고, 리뷰는 추천 여부와 디자인·사용성·창의성·완성도 10점 점수로 남겨요.
- 분류: 용도(${Object.keys(byUse).join(", ")}), 대상(학생, 직장인, 유학생·외국인 등), 플랫폼.
- 사람이 보는 스토어: ${SITE}
- 기계가 읽는 공개 데이터(JSON): ${SITE}api/projects.json
- 마지막 갱신: ${new Date().toISOString().slice(0, 16).replace("T", " ")} UTC · 공개 작품 ${projects.length}개

${Object.entries(byUse).map(([u, list]) => `## ${u}\n\n${list.map(line).join("\n")}`).join("\n\n")}

## Optional

- [가이드](${SITE}#/guide): 올리는 법, 리뷰·품앗이 포인트, 심사 기준
- [메이커 플랜](${SITE}#/pricing): 무료 등록과 선택 옵션
`;
fs.writeFileSync(path.join(ROOT, "llms.txt"), llms);

fs.mkdirSync(path.join(ROOT, "api"), { recursive: true });
fs.writeFileSync(path.join(ROOT, "api", "projects.json"), JSON.stringify({
  site: SITE, generated_at: new Date().toISOString(), count: projects.length,
  projects: projects.map(p => { const s = score(p.id); return {
    name: p.title, tagline: p.tagline, kind: KINDS[p.kind], use_cases: arr(p.use_cases), audiences: arr(p.audiences), platforms: arr(p.platforms), tags: arr(p.tags),
    maker: NAME[p.owner_id] || null, price: "무료", try_url: safeUrl(p.link), page_url: `${SITE}p/${p.slug}/`, store_url: `${SITE}#/p/${p.id}`,
    mission: p.mission || null, review_count: s.reviews, recommend_pct: s.reviews ? Math.round(s.up / s.reviews * 100) : null,
    avg_score_10: s.overall != null ? Number(s.overall.toFixed(1)) : null, image: media(p.cover_path), published: day(p.created_at),
    last_update: (updates.find(u => u.project_id === p.id) || {}).title || null }; })
}, null, 2));

const urls = [{ loc: SITE, mod: day(new Date().toISOString()) }, ...projects.map(p => ({ loc: `${SITE}p/${p.slug}/`, mod: day(p.updated_at) }))];
fs.writeFileSync(path.join(ROOT, "sitemap.xml"), `<?xml version="1.0" encoding="UTF-8"?>\n<urlset xmlns="http://www.sitemaps.org/schemas/sitemap/0.9">\n${urls.map(u => `  <url><loc>${esc(u.loc)}</loc><lastmod>${u.mod}</lastmod></url>`).join("\n")}\n</urlset>\n`);
console.log(`built ${projects.length} projects`);
