# 연희님 책장(아티팩트) 원본에서 나눔용 책장을 만들어요: python3 setup/paper-shelf/build.py <원본 폴더>
import re, shutil, sys, pathlib
src, out = pathlib.Path(sys.argv[1]), pathlib.Path(__file__).resolve().parents[2] / 'paper-shelf'
for d in ('art', 'vendor'): shutil.copytree(src / d, out / d, dirs_exist_ok=True)
for f in ('air.js', 'covers.js', 'flight.js', 'gloss.js', 'ink.js', 'style.css'): shutil.copy(src / f, out / f)
def swap(t, a, b, n=1):
    assert t.count(a) == n, (t.count(a), a); return t.replace(a, b)
js = (src / 'app.js').read_text()
js = swap(js, "const use = n => window.claude?.use ? claude.use(n).catch(() => null) : Promise.resolve(null);", "const use = n => Share.use(n).catch(() => null);")
js = swap(js, "async function fromStorage(file, log = []) {\n", "async function fromStorage(file) { return Share.pdf(file); }\nasync function oldStorage(file, log = []) {\n")
js = swap(js, "mem.set(file, bytes); await idb('readwrite', st => st.put(bytes, file)); }", "mem.set(file, bytes); }")
js = swap(js, "책장을 열 수 없어요. Claude에 로그인한 상태로 이 페이지를 다시 열어 주세요.", "책장을 열 수 없어요. 시크릿 창이라면 일반 창에서 다시 열어 주세요.")
js = swap(js, "function sampleError(e) {\n  if (e.code === 'cancelled') return;\n", "function sampleError(e) {\n  if (e.code === 'cancelled') return;\n  if (e.code === 'bad_code') { Share.forget(); return; }\n  if (Share.say(e)) { toast(Share.say(e)); return; }\n")
js = re.sub(r"async function oldStorage.*?\n}\n", "", js, flags=re.S)
js = re.sub(r"Claude(가|를|와|는| )", lambda m: "AI" + m[1], js)
js = js.replace('Claude', 'AI')
assert 'Claude' not in js, re.findall(r'.{20}Claude.{20}', js)
(out / 'app.js').write_text(js)
h = (src / 'index.html').read_text()
url = 'https://rladusgml190-debug.github.io/prototype/paper-shelf/'
h = re.sub(r'<meta name="claude:search".*?>\n', f'''<meta name="description" content="논문 PDF를 넣으면 AI가 주제별로 꽂아 주고, 밑줄 친 문장으로 논문들과 대화하는 나만의 책장">
<meta name="robots" content="noindex">
<meta name="theme-color" content="#0a5be0">
<meta property="og:title" content="나의 논문책장">
<meta property="og:description" content="논문을 꽂고, 밑줄 긋고, 논문들과 이야기해요.">
<meta property="og:url" content="{url}">
<meta property="og:image" content="{url}og.jpg">
<link rel="manifest" href="manifest.json">
<link rel="apple-touch-icon" href="icon.png">
<link rel="icon" href="icon.png">
<meta name="apple-mobile-web-app-title" content="논문책장">
''', h, flags=re.S)
h = swap(h, '<link rel="stylesheet" href="style.css">', '<link rel="stylesheet" href="style.css">\n<link rel="stylesheet" href="share.css">')
h = swap(h, '<script src="vendor/pdf.min.js"></script>', '<script src="share.js"></script>\n<script src="vendor/pdf.min.js"></script>')
assert 'claude' not in h.lower()
(out / 'index.html').write_text(h)
