// Book covers for the shelf. The pictures are open-access (CC0) photographs of works in The Metropolitan Museum of Art;
// the number is the museum's object id. bg and fg colour the printed part, lay picks the layout, y is the part to keep when cropped.
const ART = {
  547951: { bg: '#f2b3c4', fg: '#2a0f1a', lay: 'band', y: 74 }, // portrait of a boy, Roman Egypt
  435809: { bg: '#e9562b', fg: '#fff4e6', lay: 'foot', y: 88 }, // Bruegel, The Harvesters
  436105: { bg: '#d9e2df', fg: '#17201f', lay: 'band', y: 55 }, // David, The Death of Socrates
  435868: { bg: '#dba45c', fg: '#2a1a0c', lay: 'foot', y: 62 }, // Cezanne, The Card Players
  436095: { bg: '#5b1a14', fg: '#ffdf9e', lay: 'full', y: 60 }, // Daumier, The Third-Class Carriage
  435888: { bg: '#e7dfd0', fg: '#241a12', lay: 'plate', y: 50 }, // Chardin, Soap Bubbles
  437881: { bg: '#2454a6', fg: '#fff', lay: 'band', y: 40 }, // Vermeer, Young Woman with a Water Pitcher
  436532: { bg: '#f7c21b', fg: '#1d1a12', lay: 'foot', y: 42 }, // Van Gogh, Self-Portrait with a Straw Hat
  39799: { bg: '#f3ead6', fg: '#16305a', lay: 'plate', y: 40 }, // Hokusai, Under the Wave off Kanagawa
  436528: { bg: '#bfe3cf', fg: '#1b2f6b', lay: 'band', y: 30 }, // Van Gogh, Irises
  436535: { bg: '#cfe6f5', fg: '#17324a', lay: 'foot', y: 40 }, // Van Gogh, Wheat Field with Cypresses
  437980: { bg: '#0f5a4a', fg: '#eafff2', lay: 'plate', y: 40 }, // Van Gogh, Cypresses
  10154: { bg: '#fff', fg: '#1b2a33', lay: 'band', y: 55 }, // Bierstadt, The Rocky Mountains
  437430: { bg: '#0f2f55', fg: '#ffe9b8', lay: 'foot', y: 30 }, // Renoir, By the Seashore
  459080: { bg: '#0c5160', fg: '#fff', lay: 'band', y: 28 }, // Holbein, Erasmus of Rotterdam
  438817: { bg: '#f6d3d8', fg: '#2b3a2e', lay: 'plate', y: 55 }, // Degas, The Dance Class
  544442: { bg: '#e5e3e0', fg: '#2a2422', lay: 'full', y: 45 }, // Sphinx of Hatshepsut
  11417: { bg: '#243447', fg: '#ffeccb', lay: 'full', y: 50 }, // Leutze, Washington Crossing the Delaware
  437329: { bg: '#a32a21', fg: '#fff0dc', lay: 'band', y: 65 }, // Poussin, The Abduction of the Sabine Women
  436947: { bg: '#8ec4ea', fg: '#10273c', lay: 'foot', y: 32 }, // Manet, Boating
};
const THEMES = [[/dialog|chit-chat|대화|conversation|chatbot/, 436105], [/generative agents|에이전트|multi-agent/, 435868], [/usability|web design|interface|사용성/, 437881], [/experiment|replicat|실험/, 435888], [/sample|survey|표본|population/, 436095],
  [/communit|social simulacra|공동체|마을|로컬|local/, 435809], [/generative ai.*persona|persona.*generative ai/, 436532], [/persona|페르소나|user research/, 547951], [/perform|training|education|교육|학습/, 438817], [/ocean|risk|disaster|바다/, 39799], [/nature|sustain|환경|growth/, 437980], [/philosoph|theory|human(ism|ities)|이론/, 459080]];

// The same shelf always gives the same covers: the first paper added picks first.
function dressAll(list) {
  const got = new Map(), used = new Set(), ids = Object.keys(ART);
  for (const p of [...list].sort((a, b) => (a.addedAt < b.addedAt ? -1 : 1))) {
    const h = [...p.id].reduce((s, c) => (s * 31 + c.codePointAt(0)) >>> 0, 7), words = [p.title, ...(p.keywords || [])].join(' ').toLowerCase();
    if (used.size === ids.length) used.clear();
    const free = ids.filter(k => !used.has(k)), pick = String(THEMES.find(([re, k]) => re.test(words) && !used.has(String(k)))?.[1] || free[h % free.length]);
    used.add(pick); got.set(p.id, { ...ART[pick], src: `art/${pick}.webp` });
  }
  return got;
}
