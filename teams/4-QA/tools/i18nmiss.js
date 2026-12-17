// 번역 빠짐: i18n.js의 글자 키마다 언어별 I18N.t 결과가 영어와 똑같으면(=번역 없어 영어로 나옴) 셈. 고유명사·기호처럼 원래 같은 것도 섞여서 '후보'로 봐요
// 사용: npm run dev 켠 채  NODE_PATH=$(npm root -g) node teams/4-QA/tools/i18nmiss.js [키 앞글자=duel.]
const { chromium } = require('playwright'); const fs = require('fs');
const PRE = process.argv[2] || 'duel.';
const src = fs.readFileSync(__dirname + '/../../../src/i18n.js', 'utf8');
const keys = [...new Set([...src.matchAll(/'([a-zA-Z0-9_]+\.[a-zA-Z0-9_.]+)'\s*:/g)].map(m => m[1]).filter(k => k.startsWith(PRE)))];
(async () => { const b = await chromium.launch(); const p = await b.newPage();
  await p.goto('http://localhost:8080/web/'); await p.waitForFunction(() => window.I18N && window.DATA);
  const r = await p.evaluate(keys => { const langs = [...new Set(DATA.COUNTRIES.map(c => c.lang))].filter(l => l !== 'en'); const byKey = {};
    for (const k of keys) { const en = I18N.t(k, { n: 5 }, 'en'); const same = langs.filter(l => I18N.t(k, { n: 5 }, l) === en); if (same.length) byKey[k] = same.length === langs.length ? '전부(' + same.length + ')' : same.join(','); }
    return { langs: langs.length, keys: keys.length, byKey }; }, keys);
  console.log(JSON.stringify(r, null, 1)); await b.close(); })();
