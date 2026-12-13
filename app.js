'use strict';
const APP_VERSION = '20261213222922'; // build.sh 가 빌드 시각으로 바꿔 넣음
const TOTAL = 54, HALF = 27, KEY = 'novena.v1';
const $ = (s, el = document) => el.querySelector(s);
const esc = (s) => String(s).replace(/[&<>"']/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));

// ---------- 날짜 ----------
const pad = (n) => String(n).padStart(2, '0');
const ymd = (d) => `${d.getFullYear()}-${pad(d.getMonth() + 1)}-${pad(d.getDate())}`;
const parse = (s) => { const [y, m, d] = s.split('-').map(Number); return new Date(y, m - 1, d); };
const utc = (s) => { const [y, m, d] = s.split('-').map(Number); return Date.UTC(y, m - 1, d); };
const diff = (a, b) => Math.round((utc(b) - utc(a)) / 86400000);
const addDays = (s, n) => { const d = parse(s); d.setDate(d.getDate() + n); return ymd(d); };
const today = () => ymd(new Date());
const fmt = (s) => { const d = parse(s); return `${d.getFullYear()}. ${d.getMonth() + 1}. ${d.getDate()}.`; };

// ---------- 저장 ----------
let data = { intentions: [], session: null };
try { const raw = localStorage.getItem(KEY); if (raw) data = Object.assign(data, JSON.parse(raw)); } catch (e) { /* 저장소 사용 불가 시 메모리로만 동작 */ }
const save = () => { try { localStorage.setItem(KEY, JSON.stringify(data)); } catch (e) { toast('저장하지 못했습니다'); } };
if (navigator.storage && navigator.storage.persist) navigator.storage.persist().catch(() => {});

let ui = { tab: 'list', detail: null, sub: null, flash: null };

// ---------- 지향 계산 ----------
const findI = (id) => data.intentions.find((x) => x.id === id);
const endOf = (it) => addDays(it.start, TOTAL - 1);
const dayNo = (it, date) => diff(it.start, date) + 1; // 1..54
const doneCount = (it) => Object.keys(it.done || {}).filter((d) => { const n = dayNo(it, d); return n >= 1 && n <= TOTAL; }).length;
const isActiveToday = (it) => { const n = dayNo(it, today()); return n >= 1 && n <= TOTAL; };
function dayInfo(n) {
  const mystery = MYSTERIES[(n - 1) % MYSTERIES.length];
  const phase = n <= HALF ? PHASES[0] : PHASES[1];
  return { mystery, phase, phaseDay: n <= HALF ? n : n - HALF };
}
const textOf = (k) => (PRAYERS[k] ? PRAYERS[k].text : '');
delete data.texts; // 예전 버전의 기도문 수정 내용은 쓰지 않음

// ---------- 기도 순서 (사용자 제공 기도문 파일의 구성) ----------
function buildSteps(n) {
  const { mystery: m, phase: p } = dayInfo(n);
  const S = [];
  const fixed = (k, extra) => S.push(Object.assign({ key: k, title: PRAYERS[k].title }, extra));
  fixed('sign', { kicker: '시작' });
  fixed('hail', { kicker: '시작' });
  S.push({ title: `${p.name} 기도`, text: p.id === 'petition' ? m.petition : m.thanks, kicker: m.name });
  fixed('creed', { bead: 0 });
  fixed('our', { bead: 1 });
  for (let i = 0; i < 3; i++) fixed('hail', { bead: 2 + i, count: [i + 1, 3] });
  fixed('glory', { bead: 4 });
  fixed('fatima', { bead: 4 });
  for (let d = 0; d < 5; d++) {
    const base = 5 + d * 11, kicker = `${m.name} ${d + 1}단`;
    S.push({ title: `${d + 1}단`, text: m.items[d], bead: base, kicker: m.name, mystery: true });
    S.push({ title: '묵상', text: m.meditations[d], bead: base, kicker });
    fixed('our', { bead: base, kicker });
    for (let i = 0; i < 10; i++) fixed('hail', { bead: base + 1 + i, count: [i + 1, 10], kicker });
    fixed('glory', { bead: base + 10, kicker });
    fixed('fatima', { bead: base + 10, kicker });
    S.push({ title: '꽃다발 봉헌', text: m.bouquet[d], bead: base + 10, kicker });
  }
  fixed('communion', { kicker: '마침' });
  fixed(p.id === 'petition' ? 'commPet' : 'commThx', { kicker: '마침' });
  fixed('hail', { kicker: '마침' });
  fixed('salve', { kicker: '마침' });
  fixed('salvePray', { kicker: '마침' });
  fixed('sign', { kicker: '마침' });
  return S;
}

// 일반 묵주기도 (9일기도의 청원·감사·묵상·꽃다발 없이, 『가톨릭 기도서』 순서)
function buildFreeSteps(m) {
  const S = [];
  const fixed = (k, extra) => S.push(Object.assign({ key: k, title: PRAYERS[k].title }, extra));
  fixed('sign', { kicker: '시작' });
  fixed('creed', { bead: 0, kicker: '시작' });
  fixed('our', { bead: 1, kicker: '시작' });
  for (let i = 0; i < 3; i++) fixed('hail', { bead: 2 + i, count: [i + 1, 3], kicker: '시작' });
  fixed('glory', { bead: 4, kicker: '시작' });
  fixed('fatima', { bead: 4, kicker: '시작' });
  for (let d = 0; d < 5; d++) {
    const base = 5 + d * 11, kicker = `${m.name} ${d + 1}단`;
    S.push({ title: `${d + 1}단`, text: m.items[d], bead: base, kicker: m.name, mystery: true });
    fixed('our', { bead: base, kicker });
    for (let i = 0; i < 10; i++) fixed('hail', { bead: base + 1 + i, count: [i + 1, 10], kicker });
    fixed('glory', { bead: base + 10, kicker });
    fixed('fatima', { bead: base + 10, kicker, endDecade: d });
  }
  fixed('salve', { kicker: '마침' });
  fixed('salvePray', { kicker: '마침' });
  fixed('sign', { kicker: '마침' });
  return S;
}
// 요일별 신비 (월·토 환희, 화·금 고통, 수·일 영광, 목 빛)
const WEEK_MYS = ['glory', 'joy', 'sorrow', 'glory', 'light', 'sorrow', 'joy'];
const MYS_DAYS = { joy: '월·토', light: '목', sorrow: '화·금', glory: '수·일' };
const MYS_ICON = {
  joy: '<path d="M12 2.8l1.9 6.1 6.3-.1-5.1 3.7 2 6.1L12 14.8l-5.1 3.8 2-6.1-5.1-3.7 6.3.1z"/>',
  light: '<circle cx="12" cy="12" r="4.2"/><path d="M12 2.5v2.6M12 18.9v2.6M2.5 12h2.6M18.9 12h2.6M5.3 5.3l1.8 1.8M16.9 16.9l1.8 1.8M5.3 18.7l1.8-1.8M16.9 7.1l1.8-1.8"/>',
  sorrow: '<path fill="none" d="M20.60 12.60 L20.73 12.86 L20.83 13.14 L20.89 13.44 L20.89 13.74 L20.83 14.04 L20.71 14.33 L20.53 14.60 L20.30 14.83 L20.02 15.04 L19.69 15.20 L19.33 15.33 L18.96 15.42 L18.57 15.49 L18.18 15.54 L17.80 15.59 L17.43 15.65 L17.07 15.73 L16.73 15.84 L16.39 15.98 L16.06 16.16 L15.72 16.37 L15.38 16.62 L15.03 16.89 L14.66 17.17 L14.26 17.44 L13.85 17.69 L13.41 17.90 L12.95 18.06 L12.48 18.17 L12.00 18.20 L11.52 18.17 L11.05 18.06 L10.59 17.90 L10.15 17.69 L9.74 17.44 L9.34 17.17 L8.97 16.89 L8.62 16.62 L8.28 16.37 L7.94 16.16 L7.61 15.98 L7.27 15.84 L6.93 15.73 L6.57 15.65 L6.20 15.59 L5.82 15.54 L5.43 15.49 L5.04 15.42 L4.67 15.33 L4.31 15.20 L3.98 15.04 L3.70 14.83 L3.47 14.60 L3.29 14.33 L3.17 14.04 L3.11 13.74 L3.11 13.44 L3.17 13.14 L3.27 12.86 L3.40 12.60 L3.56 12.36 L3.73 12.14 L3.90 11.94 L4.06 11.75 L4.22 11.56 L4.35 11.36 L4.48 11.16 L4.59 10.93 L4.69 10.68 L4.79 10.40 L4.91 10.10 L5.04 9.78 L5.20 9.45 L5.40 9.12 L5.64 8.81 L5.92 8.52 L6.25 8.27 L6.62 8.07 L7.02 7.93 L7.46 7.84 L7.92 7.82 L8.39 7.85 L8.87 7.93 L9.34 8.03 L9.81 8.16 L10.27 8.30 L10.72 8.42 L11.15 8.52 L11.58 8.58 L12.00 8.60 L12.42 8.58 L12.85 8.52 L13.28 8.42 L13.73 8.30 L14.19 8.16 L14.66 8.03 L15.13 7.93 L15.61 7.85 L16.08 7.82 L16.54 7.84 L16.98 7.93 L17.38 8.07 L17.75 8.27 L18.08 8.52 L18.36 8.81 L18.60 9.12 L18.80 9.45 L18.96 9.78 L19.09 10.10 L19.21 10.40 L19.31 10.68 L19.41 10.93 L19.52 11.16 L19.65 11.36 L19.78 11.56 L19.94 11.75 L20.10 11.94 L20.27 12.14 L20.44 12.36 L20.60 12.60Z"/><path fill="none" d="M20.60 12.60 L20.44 12.84 L20.27 13.06 L20.10 13.26 L19.94 13.45 L19.78 13.64 L19.65 13.84 L19.52 14.04 L19.41 14.27 L19.31 14.52 L19.21 14.80 L19.09 15.10 L18.96 15.42 L18.80 15.75 L18.60 16.08 L18.36 16.39 L18.08 16.68 L17.75 16.93 L17.38 17.13 L16.98 17.27 L16.54 17.36 L16.08 17.38 L15.61 17.35 L15.13 17.27 L14.66 17.17 L14.19 17.04 L13.73 16.90 L13.28 16.78 L12.85 16.68 L12.42 16.62 L12.00 16.60 L11.58 16.62 L11.15 16.68 L10.72 16.78 L10.27 16.90 L9.81 17.04 L9.34 17.17 L8.87 17.27 L8.39 17.35 L7.92 17.38 L7.46 17.36 L7.02 17.27 L6.62 17.13 L6.25 16.93 L5.92 16.68 L5.64 16.39 L5.40 16.08 L5.20 15.75 L5.04 15.42 L4.91 15.10 L4.79 14.80 L4.69 14.52 L4.59 14.27 L4.48 14.04 L4.35 13.84 L4.22 13.64 L4.06 13.45 L3.90 13.26 L3.73 13.06 L3.56 12.84 L3.40 12.60 L3.27 12.34 L3.17 12.06 L3.11 11.76 L3.11 11.46 L3.17 11.16 L3.29 10.87 L3.47 10.60 L3.70 10.37 L3.98 10.16 L4.31 10.00 L4.67 9.87 L5.04 9.78 L5.43 9.71 L5.82 9.66 L6.20 9.61 L6.57 9.55 L6.93 9.47 L7.27 9.36 L7.61 9.22 L7.94 9.04 L8.28 8.83 L8.62 8.58 L8.97 8.31 L9.34 8.03 L9.74 7.76 L10.15 7.51 L10.59 7.30 L11.05 7.14 L11.52 7.03 L12.00 7.00 L12.48 7.03 L12.95 7.14 L13.41 7.30 L13.85 7.51 L14.26 7.76 L14.66 8.03 L15.03 8.31 L15.38 8.58 L15.72 8.83 L16.06 9.04 L16.39 9.22 L16.73 9.36 L17.07 9.47 L17.43 9.55 L17.80 9.61 L18.18 9.66 L18.57 9.71 L18.96 9.78 L19.33 9.87 L19.69 10.00 L20.02 10.16 L20.30 10.37 L20.53 10.60 L20.71 10.87 L20.83 11.16 L20.89 11.46 L20.89 11.76 L20.83 12.06 L20.73 12.34 L20.60 12.60Z"/><path fill="none" d="M20.56 14.24L22.65 14.42M17.29 16.89L17.17 18.99M12.00 17.90L12.90 19.80M6.71 16.89L5.16 18.31M3.44 14.24L2.25 15.97M3.44 10.96L2.25 9.23M6.71 8.31L5.16 6.89M12.00 7.30L12.90 5.40M17.29 8.31L17.17 6.21M20.56 10.96L22.65 10.78"/>',
  glory: '<path d="M4 18.5h16M4.6 15.8L3.4 7.6l4.8 3.6L12 4.4l3.8 6.8 4.8-3.6-1.2 8.2z"/>',
};
const mysById = (id) => MYSTERIES.find((m) => m.id === id) || MYSTERIES[0];

// 일자형 5단 묵주 (십자가 → 1 → 3 → [1+10]×5)
const BEADS = (() => {
  const arr = [{ t: 'x', y: 15 }];
  let y = 30;
  const add = (t) => { y += t === 'L' ? 15 : 10.5; arr.push({ t, y }); if (t === 'L') y += 4; };
  add('L'); add('s'); add('s'); add('s');
  for (let d = 0; d < 5; d++) { y += 5; add('L'); for (let i = 0; i < 10; i++) add('s'); }
  return { arr, h: y + 10 };
})();
// 십자가가 아래, 위로 올라가며 바친다 (y 좌표를 뒤집어 그림)
// 묵주 재질: 알마다 [몸체 음영 + 결/무늬 + 투과광 + 반사 + 하이라이트]를 겹쳐 실제 재질처럼 그린다.
// body: 몸체 방사 그라데이션 [밝은 쪽, 본색, 가장자리]
// tex: 결·무늬(feTurbulence) { t:종류, f:주파수, o:옥타브, c:색, a:[기울기, 절편] }
// glow: 빛이 알을 통과해 반대편이 밝아지는 투과광 색 (옥·장미석)
// env: 금속의 주변 반사 띠 [하늘, 수평선, 땅]
// spec: 하이라이트 [크기, 선명도(0~1), 불투명도]
// link: 'cord'(끈) | 'chain'(사슬)
const BEAD_MATS = {
  basic:  { l: '기본' },
  wood:   { l: '나무', body: ['#b98552', '#7c4f27', '#3d2410'], tex: { t: 'fractalNoise', f: '0.06 1.6', o: 2, c: '#2b170a', a: [2.6, -1.05] }, spec: [1.1, 0.1, 0.22], link: 'cord', lc: ['#6b4a2c', '#9a7650'], cross: ['#8a5a30', '#5e3a1b', '#a36d3d'] },
  silver: { l: '은',   body: ['#f4f6f8', '#aab1b8', '#4d545b'], env: ['#ffffff', '#3c434a', '#dfe4e8'], spec: [0.55, 0.85, 1], link: 'chain', lc: ['#7c838a', '#e6e9ec'], cross: ['#eef1f3', '#7d858c', '#cfd4d8'] },
  gold:   { l: '금',   body: ['#fff0b8', '#d4a238', '#6e4b0c'], env: ['#fff8d8', '#6b4810', '#f3cf70'], spec: [0.55, 0.85, 1], link: 'chain', lc: ['#8f6a1c', '#f3d27a'], cross: ['#fbe7a0', '#a77a1e', '#e8bf56'] },
  jade:   { l: '옥',   body: ['#9fd8b6', '#3f8f66', '#143f2b'], tex: { t: 'fractalNoise', f: '0.55', o: 3, c: '#e9fff2', a: [2.2, -1.0] }, glow: '#b8f0cf', spec: [0.4, 0.9, 0.95], link: 'chain', lc: ['#7c838a', '#dfe3e6'], cross: ['#e9ecee', '#8a9198', '#c9ced2'] },
  pearl:  { l: '진주', body: ['#ffffff', '#ebe4d8', '#a99d8b'], tex: { t: 'fractalNoise', f: '1.4', o: 2, c: '#ffffff', a: [1.2, -0.45] }, sheen: true, spec: [0.75, 0.35, 0.85], link: 'chain', lc: ['#a3a9ae', '#f0f2f3'], cross: ['#f1f3f4', '#959ca2', '#d4d8db'] },
  rose:   { l: '장미석', body: ['#fbe1e6', '#d996a3', '#8c4f5c'], tex: { t: 'fractalNoise', f: '0.45', o: 3, c: '#fff6f8', a: [1.8, -0.75] }, glow: '#ffe6eb', spec: [0.4, 0.9, 0.95], link: 'chain', lc: ['#a3a9ae', '#f0f2f3'], cross: ['#eef0f2', '#8f969c', '#cdd2d6'] },
  onyx:   { l: '흑요석', body: ['#4a4e57', '#1b1d22', '#050506'], env: ['#9aa0aa', '#000000', '#2a2d33'], spec: [0.38, 0.95, 1], link: 'chain', lc: ['#5a5f66', '#c9ced3'], cross: ['#3a3d44', '#0b0c0e', '#2a2c31'] },
};
// p: id 접두사 (한 문서에 여러 묵주 그림이 있어도 겹치지 않게)
function matDefs(p, k, H) {
  const m = BEAD_MATS[k], [s0, s1, s2] = m.body;
  let d = `<radialGradient id="${p}b" cx="36%" cy="30%" r="78%"><stop offset="0" stop-color="${s0}"/><stop offset=".5" stop-color="${s1}"/><stop offset="1" stop-color="${s2}"/></radialGradient>`;
  // 가장자리로 갈수록 어두워지는 테두리 그늘 (공 모양 입체감)
  d += `<radialGradient id="${p}r" cx="50%" cy="50%" r="50%"><stop offset=".62" stop-color="#000" stop-opacity="0"/><stop offset="1" stop-color="#000" stop-opacity="${m.env ? 0.35 : 0.3}"/></radialGradient>`;
  if (m.env) { // 금속·유리: 위는 하늘, 가운데 어두운 수평선, 아래는 바닥 반사
    const [a, b, c] = m.env;
    d += `<linearGradient id="${p}e" x1="0" y1="0" x2=".25" y2="1"><stop offset="0" stop-color="${a}" stop-opacity=".7"/><stop offset=".35" stop-color="${a}" stop-opacity="0"/><stop offset=".55" stop-color="${b}" stop-opacity=".28"/><stop offset=".72" stop-color="${b}" stop-opacity="0"/><stop offset=".92" stop-color="${c}" stop-opacity=".45"/></linearGradient>`;
  }
  if (m.glow) d += `<radialGradient id="${p}g" cx="62%" cy="72%" r="48%"><stop offset="0" stop-color="${m.glow}" stop-opacity=".85"/><stop offset=".6" stop-color="${m.glow}" stop-opacity=".25"/><stop offset="1" stop-color="${m.glow}" stop-opacity="0"/></radialGradient>`;
  if (m.sheen) d += `<linearGradient id="${p}i" x1="0" y1="0" x2="1" y2="1"><stop offset=".1" stop-color="#ffc8dc" stop-opacity=".35"/><stop offset=".35" stop-color="#fff" stop-opacity="0"/><stop offset=".55" stop-color="#bfe9e2" stop-opacity=".3"/><stop offset=".75" stop-color="#fff" stop-opacity="0"/><stop offset=".95" stop-color="#d6c8ff" stop-opacity=".35"/></linearGradient>`;
  const [, sh, so] = m.spec;
  d += `<radialGradient id="${p}s"><stop offset="0" stop-color="#fff" stop-opacity="${so}"/><stop offset="${(0.15 + sh * 0.6).toFixed(2)}" stop-color="#fff" stop-opacity="${(so * (0.4 + sh * 0.5)).toFixed(2)}"/><stop offset="1" stop-color="#fff" stop-opacity="0"/></radialGradient>`;
  const [c0, c1, c2] = m.cross;
  d += `<linearGradient id="${p}c" x1="0" y1="0" x2="1" y2=".35"><stop offset="0" stop-color="${c0}"/><stop offset=".45" stop-color="${c1}"/><stop offset=".7" stop-color="${c2}"/><stop offset="1" stop-color="${c1}"/></linearGradient>`;
  if (m.tex) {
    const t = m.tex, rgb = t.c.match(/\w\w/g).map((h) => (parseInt(h, 16) / 255).toFixed(3));
    d += `<filter id="${p}t" filterUnits="userSpaceOnUse" x="0" y="0" width="30" height="${H}"><feTurbulence type="${t.t}" baseFrequency="${t.f}" numOctaves="${t.o}" seed="${k.length * 7}"/><feColorMatrix type="matrix" values="0 0 0 0 ${rgb[0]}  0 0 0 0 ${rgb[1]}  0 0 0 0 ${rgb[2]}  ${t.a[0]} 0 0 0 ${t.a[1]}"/></filter>`;
  }
  return d;
}
// 알 하나 (몸체·투과광·반사·테두리·하이라이트). 결 무늬는 묶음 전체에 한 번에 입힌다.
function beadBody(p, m, cx, cy, r) {
  const [sz] = m.spec;
  let s = `<circle cx="${cx}" cy="${cy + r * 0.18}" r="${r * 1.02}" fill="#000" opacity=".18"/>`; // 바닥 그림자
  s += `<circle cx="${cx}" cy="${cy}" r="${r}" fill="url(#${p}b)"/>`;
  return s;
}
function beadTop(p, m, cx, cy, r) {
  const [sz] = m.spec;
  let s = '';
  if (m.glow) s += `<circle cx="${cx}" cy="${cy}" r="${r}" fill="url(#${p}g)"/>`;
  if (m.sheen) s += `<circle cx="${cx}" cy="${cy}" r="${r}" fill="url(#${p}i)"/>`;
  if (m.env) s += `<circle cx="${cx}" cy="${cy}" r="${r}" fill="url(#${p}e)"/>`;
  s += `<circle cx="${cx}" cy="${cy}" r="${r}" fill="url(#${p}r)"/>`;
  const hx = cx - r * 0.36, hy = cy - r * 0.4;
  s += `<ellipse cx="${hx}" cy="${hy}" rx="${r * 0.42 * sz}" ry="${r * 0.3 * sz}" transform="rotate(-35 ${hx} ${hy})" fill="url(#${p}s)"/>`;
  if (m.glow || m.env) s += `<circle cx="${cx + r * 0.42}" cy="${cy + r * 0.5}" r="${r * 0.12}" fill="#fff" opacity="${m.env ? 0.35 : 0.5}"/>`; // 반대편 작은 반사점
  return s;
}
// 여러 알과 십자가를 같은 재질로 그린다. items: [{c:[cx,cy,r]} | {x:path}]
function matGroup(p, k, items, H) {
  const m = BEAD_MATS[k];
  let s = '', clip = '';
  items.forEach((it) => {
    if (it.x) { s += `<path d="${it.x}" fill="#000" opacity=".18" transform="translate(0 .7)"/><path d="${it.x}" fill="url(#${p}c)" stroke="${m.body[2]}" stroke-width=".35" stroke-opacity=".7"/>`; if (k === 'wood') clip += `<path d="${it.x}"/>`; }
    else { s += beadBody(p, m, ...it.c); clip += `<circle cx="${it.c[0]}" cy="${it.c[1]}" r="${it.c[2]}"/>`; }
  });
  if (m.tex && clip) {
    const cid = p + 'k' + (matGroup.n = (matGroup.n || 0) + 1);
    s += `<clipPath id="${cid}">${clip}</clipPath><rect x="0" y="0" width="30" height="${H}" filter="url(#${p}t)" clip-path="url(#${cid})"/>`;
  }
  items.forEach((it) => {
    if (it.x) s += `<path d="${it.hl}" stroke="#fff" stroke-opacity="${m.env ? 0.6 : 0.3}" stroke-width=".45" stroke-linecap="round" fill="none"/>`;
    else s += beadTop(p, m, ...it.c);
  });
  return s;
}
function crossPath(H, now) {
  const w = now ? 2 : 1.7, top = H - 27, bot = H - 3, ay = H - 20, l = 8, r = 22;
  const x = `M${15 - w} ${top + 0.6}q0 -.6 .6 -.6h${2 * w - 1.2}q.6 0 .6 .6V${ay - w}H${r - 0.6}q.6 0 .6 .6v${2 * w - 1.2}q0 .6 -.6 .6H${15 + w}V${bot - 0.6}q0 .6 -.6 .6h${-(2 * w - 1.2)}q-.6 0 -.6 -.6V${ay + w}H${l + 0.6}q-.6 0 -.6 -.6v${-(2 * w - 1.2)}q0 -.6 .6 -.6H${15 - w}Z`;
  const hl = `M${15 - w + 0.6} ${top + 0.8}V${ay - w - 0.2}M${l + 0.8} ${ay - w + 0.6}H${15 - w - 0.2}`;
  return { x, hl };
}
function swatchSvg(k) {
  if (k === 'basic') return '<svg viewBox="0 0 30 30"><circle cx="15" cy="15" r="10" style="fill:var(--accent)" fill-opacity=".85"/></svg>';
  const p = 'sw' + k;
  return `<svg viewBox="0 0 30 30"><defs>${matDefs(p, k, 30)}</defs>${matGroup(p, k, [{ c: [15, 14.5, 10.5] }], 30)}</svg>`;
}
function beadsSvg(cur) {
  const H = BEADS.h, Y = (y) => H - y;
  const mat = BEAD_MATS[data.bead] && data.bead !== 'basic' ? data.bead : null;
  if (!mat) {
    let s = `<svg viewBox="0 0 30 ${BEADS.h}" preserveAspectRatio="xMidYMid meet"><line x1="15" y1="10" x2="15" y2="${BEADS.h - 26}" style="stroke:rgba(var(--ink),.2)" stroke-width="1"/>`;
    BEADS.arr.forEach((b, i) => {
      const on = i < cur, now = i === cur;
      // 지난 알: 신비 색 / 지금 알: 밝은 상아색 + 얇은 테 / 남은 알: 빈 알
      const fill = now ? 'var(--cur)' : on ? 'var(--accent)' : 'var(--bead-empty)';
      if (b.t === 'x') s += `<path d="M15 ${H - 27}v24M8 ${H - 20}h14" style="stroke:${now || on ? (now ? 'var(--accent)' : fill) : 'rgba(var(--ink),.3)'}" stroke-width="${now ? 3.6 : 3}" stroke-linecap="round"/>`;
      else {
        const r = (b.t === 'L' ? 5.6 : 3.4) + (now ? 1.2 : 0);
        if (now) s += `<circle cx="15" cy="${Y(b.y)}" r="${r + 2.6}" style="fill:var(--bg);stroke:var(--accent)" stroke-width="1"/>`;
        s += `<circle cx="15" cy="${Y(b.y)}" r="${r}" style="fill:${fill};stroke:${now ? 'var(--accent)' : on ? 'none' : 'rgba(var(--ink),.28)'}"${on ? ' fill-opacity=".8"' : ''} stroke-width=".7"/>`;
      }
    });
    return s + '</svg>';
  }
  // 재질 묵주: 바친 알·지금 알은 선명하게, 남은 알은 흐리게
  const m = BEAD_MATS[mat], p = 'bm';
  let s = `<svg viewBox="0 0 30 ${H}" preserveAspectRatio="xMidYMid meet"><defs>${matDefs(p, mat, H)}</defs>`;
  const done = [], rest = [];
  let ring = '';
  BEADS.arr.forEach((b, i) => {
    const now = i === cur, it = b.t === 'x' ? crossPath(H, now) : { c: [15, Y(b.y), (b.t === 'L' ? 5.6 : 3.4) + (now ? 1.2 : 0)] };
    (i <= cur ? done : rest).push(it);
    if (now && it.c) ring = `<circle cx="15" cy="${it.c[1]}" r="${it.c[2] + 2.6}" style="fill:none;stroke:var(--accent)" stroke-width="1.2"/>`;
  });
  // 알 사이 연결: 나무는 꼰 끈, 나머지는 금속 사슬. 흐린(남은) 알 뒤로 줄이 비치지 않게 알 자리를 가린다.
  const y1 = 10, y2 = H - 26;
  const hole = [...done, ...rest].map((it) => it.c ? `<circle cx="${it.c[0]}" cy="${it.c[1]}" r="${it.c[2]}"/>` : `<path d="${it.x}"/>`).join('');
  s += `<mask id="${p}m" maskUnits="userSpaceOnUse" x="0" y="0" width="30" height="${H}"><rect width="30" height="${H}" fill="#fff"/><g fill="#000">${hole}</g></mask><g mask="url(#${p}m)">`;
  if (m.link === 'cord') s += `<line x1="15" y1="${y1}" x2="15" y2="${y2}" stroke="${m.lc[0]}" stroke-width="1.1"/><line x1="15" y1="${y1}" x2="15" y2="${y2}" stroke="${m.lc[1]}" stroke-width="1.1" stroke-dasharray=".5 .7" stroke-opacity=".8"/>`;
  else s += `<line x1="15" y1="${y1}" x2="15" y2="${y2}" stroke="${m.lc[0]}" stroke-width="1" stroke-dasharray="1.1 .45"/><line x1="15" y1="${y1}" x2="15" y2="${y2}" stroke="${m.lc[1]}" stroke-width=".35" stroke-dasharray="1.1 .45" stroke-opacity=".9"/>`;
  s += '</g>';
  if (rest.length) s += `<g opacity=".4">${matGroup(p, mat, rest, H)}</g>`;
  if (done.length) s += matGroup(p, mat, done, H);
  return s + ring + '</svg>';
}

// 선창(○)은 흰 원, 응답(●)은 검은 원: 다크 모드에서도 색이 뒤집히지 않게 글자 대신 그려 넣는다
const mark = (l) => l.replace(/^(\s*)([○●])\s?/, (_, sp, c) => `${sp}<i class="mk ${c === '○' ? 'lead' : 'resp'}" aria-label="${c === '○' ? '선창' : '응답'}"></i>`);

// ---------- 누른 위치 ----------
// 아이폰에서 투명 스위치를 누르면 click 이벤트 좌표가 실제 손가락 위치가 아니게 올 수 있어,
// 손가락이 닿는 순간(touchstart/pointerdown)의 위치를 기억했다가 판단에 쓴다.
let lastTap = { x: null, t: 0 };
const rememberTap = (x) => { lastTap = { x, t: Date.now() }; };
document.addEventListener('touchstart', (e) => { if (e.touches[0]) rememberTap(e.touches[0].clientX); }, { capture: true, passive: true });
document.addEventListener('pointerdown', (e) => rememberTap(e.clientX), { capture: true, passive: true });
function tapX(e) { return lastTap.x != null && Date.now() - lastTap.t < 1500 ? lastTap.x : e.clientX; }

// ---------- 햅틱 ----------
// 안드로이드: navigator.vibrate / 아이폰(iOS 18+ Safari): 숨긴 <input type=checkbox switch>를 누르면 나는 시스템 햅틱을 이용
function hapticOnce() {
  if (navigator.vibrate) { navigator.vibrate(12); return; }
  if (IS_IOS && $('.hapsw')) return; // 기도 화면에서는 투명 스위치가 직접 햅틱을 낸다
  try {
    const label = document.createElement('label');
    const input = document.createElement('input');
    input.type = 'checkbox'; input.setAttribute('switch', '');
    label.appendChild(input);
    label.style.display = 'none';
    document.head.appendChild(label);
    label.click();
    label.remove();
  } catch (e) { /* 지원하지 않는 기기는 조용히 무시 */ }
}
function haptic(times = 1) {
  if (data.haptics === false) return;
  if (times > 1 && navigator.vibrate) { navigator.vibrate([15, 60, 15]); return; }
  hapticOnce();
  for (let i = 1; i < times; i++) setTimeout(hapticOnce, i * 110);
}

// ---------- 테마 (시스템 / 라이트 / 다크) ----------
const mqDark = window.matchMedia ? matchMedia('(prefers-color-scheme: dark)') : null;
function isDark() { return data.theme === 'dark' || (data.theme !== 'light' && !!(mqDark && mqDark.matches)); }
function applyTheme() {
  const r = document.documentElement;
  if (data.theme === 'light' || data.theme === 'dark') r.dataset.theme = data.theme; else delete r.dataset.theme;
  const c = isDark() ? '#15120f' : '#f3eee5';
  document.querySelectorAll('meta[name="theme-color"]').forEach((m) => { m.setAttribute('content', c); m.removeAttribute('media'); });
}
applyTheme();
if (mqDark && mqDark.addEventListener) mqDark.addEventListener('change', () => { applyTheme(); if (!$('#modal').innerHTML) render(); });

// ---------- 글꼴 / 글자 크기 ----------
const FONTS = [
  ['system', '기본', '휴대폰 기본 글꼴'],
  ['pretendard', '프리텐다드', '깔끔한 고딕'],
  ['notosans', '본고딕', 'Noto Sans KR'],
  ['notoserif', '본명조', 'Noto Serif KR'],
  ['nanummyeongjo', '나눔명조', '네이버 나눔글꼴'],
  ['gowunbatang', '고운바탕', '부드러운 바탕체'],
];
const SYS_FONT = '-apple-system, BlinkMacSystemFont, "Apple SD Gothic Neo", "Noto Sans KR", sans-serif';
const fontStack = (k) => (k && k !== 'system' ? `'F-${k}', ${SYS_FONT}` : SYS_FONT);
const FONT_SIZES = [['s', '작게', 0.88], ['m', '중간', 1], ['l', '크게', 1.16], ['xl', '아주 크게', 1.34]];
(function addFontFaces() {
  // 글꼴 파일은 고른 글꼴만 내려받는다 (font-face는 실제로 쓰일 때만 받음)
  const css = FONTS.filter(([k]) => k !== 'system').map(([k]) => [400, 700].map((w) => `@font-face{font-family:'F-${k}';src:url(fonts/${k}-${w}.woff2) format('woff2');font-weight:${w === 400 ? '100 549' : '550 900'};font-display:swap}`).join('')).join('');
  const st = document.createElement('style'); st.textContent = css; document.head.appendChild(st);
})();
function applyFont() {
  const r = document.documentElement;
  r.style.setProperty('--font', fontStack(data.font));
  r.style.setProperty('--ps', (FONT_SIZES.find(([k]) => k === (data.fsz || 'm')) || FONT_SIZES[1])[2]);
}
applyFont();

// ---------- 설치 소개 화면 (브라우저로 열었을 때) ----------
const IS_STANDALONE = (window.matchMedia && matchMedia('(display-mode: standalone)').matches) || navigator.standalone === true;
const IN_APP_BROWSER = /KAKAOTALK|NAVER\(inapp|Line\/|Instagram|FBAN|FBAV|DaumApps|everytimeApp|; wv\)/i.test(navigator.userAgent);
let installEvt = null;
window.addEventListener('beforeinstallprompt', (e) => { e.preventDefault(); installEvt = e; });
window.addEventListener('appinstalled', () => { installEvt = null; toast('설치했습니다. 홈 화면의 「9일기도」를 열어 주세요.'); });
function wantLanding() {
  if (IS_STANDALONE) return false;
  if (/[?&]landing\b/.test(location.search)) return true;
  try { if (localStorage.getItem('novena.web') === '1') return false; } catch (e) { /* */ }
  return location.protocol === 'https:';
}
let showLanding = wantLanding();

// ---------- 익명 통계 (설치 수, 바친 단 수) ----------
// 기기마다 무작위 번호와 숫자만 보낸다. 지향·날짜·기도 내용은 보내지 않는다. 설정에서 끌 수 있다.
const STATS_URL = 'https://rosary-novena-stats.appraisal-panel.workers.dev';
function statQ() {
  if (!data.stat) {
    const r = new Uint8Array(12); crypto.getRandomValues(r);
    // 처음 한 번: 이 앱에서 이미 바친 단 수(9일기도 하루 5단 + 묵주기도 탭)도 함께 더한다
    const past = data.intentions.reduce((a, it) => a + Object.keys(it.done || {}).length * 5, 0) + ((data.free && data.free.count) || 0);
    data.stat = { id: [...r].map((x) => x.toString(36).padStart(2, '0')).join(''), dec: 0, init: past, instSent: false };
    save();
  }
  return data.stat;
}
function countDecades(n) { if (data.stats === false) return; statQ().dec += n; save(); flushStats(); }
let statBusy = false;
async function flushStats() {
  if (data.stats === false || !/^(https:|http:\/\/localhost)/.test(STATS_URL) || statBusy || !navigator.onLine) return;
  const q = statQ(), body = { id: q.id, inst: IS_STANDALONE && !q.instSent ? 1 : 0, dec: q.dec, init: q.init || 0 };
  if (!body.inst && !body.dec && !body.init) return;
  statBusy = true;
  try {
    const r = await fetch(STATS_URL + '/hit', { method: 'POST', body: JSON.stringify(body), keepalive: true }); // text/plain: 사전 요청 없이 보냄
    if (r.ok) { q.dec = Math.max(0, q.dec - body.dec); if (body.inst) q.instSent = true; if (body.init) q.init = 0; save(); }
  } catch (e) { /* 인터넷이 없으면 다음에 보냄 */ }
  statBusy = false;
}
async function loadStats() {
  if (!/^(https:|http:\/\/localhost)/.test(STATS_URL)) return;
  try {
    const r = await fetch(STATS_URL + '/stats'); if (!r.ok) return;
    const t = await r.json(), el = $('#lStat'); if (!el || !(t.installs || t.decades)) return;
    const n = (x) => Number(x).toLocaleString('ko-KR');
    el.innerHTML = `<div><b>${n(t.installs)}</b><span>명이 설치</span></div><div><b>${n(t.decades)}</b><span>단을 바쳤습니다</span></div>`;
    el.classList.add('on');
  } catch (e) {}
}
setTimeout(flushStats, 1500);
document.addEventListener('visibilitychange', () => { if (document.visibilityState === 'hidden') flushStats(); });
window.addEventListener('online', flushStats);
function renderLanding(v) {
  document.body.classList.add('landing');
  const dk = isDark() ? '-dark' : '';
  v.innerHTML = `<div class="land">
    <img class="licon" src="icons/icon-192${isDark() ? '-dark' : ''}.png?v=${APP_VERSION}" alt="">
    <h1>묵주의 9일기도</h1>
    <p class="lsub">54일 동안 묵주기도를 날마다 이어 바치도록 돕는 앱입니다.</p>
    <div class="lstat" id="lStat"></div>
    <div class="lshots">${['1-list', '2-calendar', '3-rosary', '4-meditation', '5-free'].map((n) => `<img src="shots/${n}${dk}.jpg?v=${APP_VERSION}" alt="">`).join('')}</div>
    <ul class="lfeat">
      <li><b>오늘 바칠 기도를 알아서</b>청원 27일·감사 27일과 그날의 신비를 순서대로 보여 줍니다.</li>
      <li><b>달력으로 한눈에</b>기도한 날은 녹색, 빠진 날은 빨간색. 빠진 날은 나중에 보충할 수 있어요.</li>
      <li><b>묵주와 함께</b>지금 몇 단 몇 번째 알인지 묵주에 표시됩니다.</li>
      <li><b>언제든 묵주기도</b>9일기도와 따로 평범한 묵주기도를 바치고, 바친 단 수를 셉니다.</li>
      <li><b>내 휴대폰에만 저장</b>인터넷 없이도 쓰고, 지향과 기도 기록은 어디에도 보내지 않습니다. 바친 단 수만 익명으로 합산합니다.</li>
    </ul>
    <button class="pill primary glass lbtn" id="lInstall">설치하기</button>
    <button class="lweb" id="lWeb">설치하지 않고 브라우저에서 쓰기</button>
    <p class="lfoot">기도문 출처: 『묵주기도로 드리는 9일기도』 ⓒ 아베마리아출판사(2003), 『가톨릭 기도서』 ⓒ 한국천주교중앙협의회<br>개인의 기도 생활을 돕기 위한 비영리 앱입니다.</p>
  </div>`;
  loadStats();
  v.onclick = async (e) => {
    if (e.target.closest('#lWeb')) {
      try { localStorage.setItem('novena.web', '1'); } catch (err) { /* */ }
      showLanding = false; document.body.classList.remove('landing'); render(); return;
    }
    if (!e.target.closest('#lInstall')) return;
    if (installEvt) { // 안드로이드 크롬 등: 바로 설치 창
      installEvt.prompt();
      try { const r = await installEvt.userChoice; if (r.outcome === 'accepted') installEvt = null; } catch (err) { /* */ }
      return;
    }
    installGuide();
  };
}
const SHARE_ICON = '<svg viewBox="0 0 24 24" width="22" height="22" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round" style="vertical-align:-5px"><path d="M12 3v12M8 7l4-4 4 4"/><path d="M6 11H5a1 1 0 0 0-1 1v8a1 1 0 0 0 1 1h14a1 1 0 0 0 1-1v-8a1 1 0 0 0-1-1h-1"/></svg>';
function installGuide() {
  let body;
  if (IN_APP_BROWSER) {
    body = `<p class="note" style="font-size:15px">카카오톡 같은 앱 안의 브라우저에서는 설치할 수 없습니다.</p>
      <ol class="steps"><li>화면의 <b>⋯</b> 또는 <b>공유</b> 메뉴를 누르고</li><li><b>${IS_IOS ? 'Safari' : '다른 브라우저'}로 열기</b>를 누른 뒤</li><li>열린 화면에서 다시 <b>설치하기</b>를 눌러 주세요.</li></ol>`;
  } else if (IS_IOS) {
    body = `<ol class="steps">
      <li>화면 아래(또는 위)의 <b>공유</b> 버튼 ${SHARE_ICON} 을 누릅니다.</li>
      <li>목록을 올려 <b>홈 화면에 추가</b>를 누릅니다.</li>
      <li>이름이 「9일기도」인지 보고 <b>추가</b>를 누릅니다.</li></ol>
      <p class="note">아이폰은 웹 페이지가 직접 설치할 수 없어서 이렇게 추가합니다. 홈 화면의 아이콘으로 열면 앱처럼 전체 화면으로 열립니다.</p>`;
  } else {
    body = `<ol class="steps">
      <li>브라우저 오른쪽 위 <b>⋮</b> 메뉴를 누릅니다.</li>
      <li><b>앱 설치</b> 또는 <b>홈 화면에 추가</b>를 누릅니다.</li></ol>
      <p class="note">메뉴에 보이지 않으면 이미 설치되어 있을 수 있습니다. 홈 화면에서 「9일기도」를 찾아보세요.</p>`;
  }
  const s = modal(`<h3>홈 화면에 설치하기</h3>${body}<div class="row"><button class="pill primary glass" id="gOk">확인</button></div>`);
  $('#gOk', s).onclick = closeModal;
}

// ---------- 공통 UI ----------
let toastT;
function toast(msg) { const t = $('#toast'); t.textContent = msg; t.classList.add('show'); clearTimeout(toastT); toastT = setTimeout(() => t.classList.remove('show'), 2200); }
function closeModal() {
  $('#modal').innerHTML = '';
  // 창을 열 때 남긴 기록은 지금 화면 기록으로 바꿔 둔다 (뒤로 가기 시 같은 화면은 건너뜀)
  if (typeof NAV !== 'undefined' && NAV && history.state && history.state.modal) history.replaceState(navKey(), '');
}
function modal(html) {
  $('#modal').innerHTML = `<div class="sheet glass">${html}</div>`;
  if (NAV && !(history.state && history.state.modal)) history.pushState(Object.assign(navKey(), { modal: true }), '');
  return $('#modal .sheet');
}
$('#modal').addEventListener('click', (e) => { if (e.target.id === 'modal') closeModal(); });
// 신비별 강조색: 다크용(MYSTERIES.color)과 라이트용(더 진한 색)
const ACCENT_LIGHT = { joy: '#587586', light: '#8f7140', sorrow: '#985a53', glory: '#6d6189' };
function setAccent(m) {
  const st = document.documentElement.style;
  st.setProperty('--accent-d', m ? m.color : '#c2a878');
  st.setProperty('--accent-l', m ? ACCENT_LIGHT[m.id] : '#8f7140');
}

// ---------- 뒤로 가기 (안드로이드 등, 아이폰 제외) ----------
// 아이폰은 화면 왼쪽 터치(이전 기도)와 가장자리 스와이프(뒤로 가기)가 겹치므로 켜지 않는다.
const IS_IOS = /iP(hone|ad|od)/.test(navigator.userAgent) || (navigator.platform === 'MacIntel' && navigator.maxTouchPoints > 1);
const NAV = !IS_IOS && !!(window.history && history.pushState);
const navKey = () => ({ tab: ui.tab, detail: ui.detail || null, sub: ui.sub || null });
let navPopping = false;
function syncHistory() {
  if (!NAV || navPopping) return;
  const k = navKey(), cur = history.state;
  const same = cur && cur.tab === k.tab && cur.detail === k.detail && cur.sub === k.sub;
  if (same) { ui.replaceNav = false; return; }
  if (!cur || ui.replaceNav) history.replaceState(k, ''); else history.pushState(k, '');
  ui.replaceNav = false;
}
if (NAV) {
  window.addEventListener('popstate', (e) => {
    if ($('#modal').innerHTML) { closeModal(); return; } // 뒤로 가기는 먼저 열린 창을 닫는다
    const k = e.state || { tab: 'list', detail: null, sub: null };
    if (k.tab === ui.tab && (k.detail || null) === (ui.detail || null) && (k.sub || null) === (ui.sub || null)) { history.back(); return; } // 같은 화면 기록은 건너뜀
    ui.tab = k.tab; ui.detail = k.detail; ui.sub = k.sub;
    navPopping = true; try { render(); } finally { navPopping = false; }
  });
}

function render() {
  if (showLanding) return renderLanding($('#view'));
  syncHistory();
  const v = $('#view');
  v.className = '';
  document.querySelectorAll('.tab').forEach((b) => b.classList.toggle('on', b.dataset.tab === ui.tab));
  if (ui.tab === 'pray') return renderPray(v);
  if (ui.tab === 'free') return renderFree(v);
  setAccent();
  if (ui.sub === 'settings') return renderSettings(v);
  if (ui.sub === 'help') return renderHelp(v);
  if (ui.detail && findI(ui.detail)) return renderDetail(v, findI(ui.detail));
  renderList(v);
}
$('#tabbar').addEventListener('click', (e) => {
  const b = e.target.closest('.tab'); if (!b) return;
  if (b.dataset.tab === ui.tab && ui.tab === 'list') { ui.detail = null; ui.sub = null; }
  if (b.dataset.tab !== ui.tab && (b.dataset.tab === 'free' || ui.tab === 'free')) ui.sub = null; // 탭마다 하위 화면은 따로
  ui.tab = b.dataset.tab; render();
});

// ---------- 지향 목록 ----------
function renderList(v) {
  const t = today();
  let h = `<div class="head"><h1>지향 목록</h1><div class="acts">
    <button class="iconbtn glass" id="bSet" aria-label="설정"><svg viewBox="0 0 24 24"><path d="M12.22 2h-.44a2 2 0 0 0-2 2v.18a2 2 0 0 1-1 1.73l-.43.25a2 2 0 0 1-2 0l-.15-.08a2 2 0 0 0-2.73.73l-.22.38a2 2 0 0 0 .73 2.73l.15.1a2 2 0 0 1 1 1.72v.51a2 2 0 0 1-1 1.74l-.15.09a2 2 0 0 0-.73 2.73l.22.38a2 2 0 0 0 2.73.73l.15-.08a2 2 0 0 1 2 0l.43.25a2 2 0 0 1 1 1.73V20a2 2 0 0 0 2 2h.44a2 2 0 0 0 2-2v-.18a2 2 0 0 1 1-1.73l.43-.25a2 2 0 0 1 2 0l.15.08a2 2 0 0 0 2.73-.73l.22-.39a2 2 0 0 0-.73-2.73l-.15-.08a2 2 0 0 1-1-1.74v-.5a2 2 0 0 1 1-1.74l.15-.09a2 2 0 0 0 .73-2.73l-.22-.38a2 2 0 0 0-2.73-.73l-.15.08a2 2 0 0 1-2 0l-.43-.25a2 2 0 0 1-1-1.73V4a2 2 0 0 0-2-2z"/><circle cx="12" cy="12" r="3"/></svg></button>
    <button class="iconbtn glass" id="bAdd" aria-label="지향 추가"><svg viewBox="0 0 24 24"><path d="M12 5v14M5 12h14"/></svg></button></div></div>`;
  if (!data.intentions.length) {
    h += `<div class="glass empty"><span class="big">✝</span>아직 지향이 없습니다.<br>54일 동안 바칠 기도의 지향을 추가하세요.<br><button class="pill primary glass" id="bAdd2">지향 추가</button></div>`;
  }
  for (const it of data.intentions) {
    const n = dayNo(it, t), dc = doneCount(it);
    let st = n < 1 ? `${-n + 1}일 뒤 시작` : n > TOTAL ? '기간 종료' : `${n}일째 · ${dayInfo(n).phase.name}`;
    const badge = dc >= TOTAL ? '<span class="badge">완료</span>' : (n >= 1 && n <= TOTAL && it.done && it.done[t]) ? '<span class="badge">오늘 ✓</span>' : '';
    h += `<button class="card glass" data-id="${it.id}"><h3>${esc(it.title)}${badge}</h3>
      <div class="meta"><span>${fmt(it.start)} 시작 · ${st}</span><span>${dc} / ${TOTAL}</span></div>
      <div class="bar"><b style="width:${(dc / TOTAL) * 100}%"></b></div></button>`;
  }
  v.innerHTML = h;
  v.onclick = (e) => {
    if (e.target.closest('#bAdd, #bAdd2')) return addIntention();
    if (e.target.closest('#bSet')) { ui.sub = 'settings'; return render(); }
    const c = e.target.closest('.card'); if (c) { ui.detail = c.dataset.id; render(); v.scrollTop = 0; }
  };
}

// 9일기도는 한 번에 하나씩: 기간(54일)이 겹치는 지향은 만들 수 없다
const clashOf = (start) => data.intentions.find((x) => start <= endOf(x) && x.start <= addDays(start, TOTAL - 1));
// 겹치지 않는 가장 이른 시작일 (오늘 이후)
function freeStart() {
  let d = today(), c;
  while ((c = clashOf(d))) d = addDays(endOf(c), 1);
  return d;
}
function addIntention() {
  const s = modal(`<h3>새 지향</h3>
    <label>지향</label><input id="fTitle" placeholder="예) 가족의 건강을 위하여" maxlength="80">
    <label>시작일</label><input id="fStart" type="date" value="${freeStart()}">
    <p class="note" id="fNote"></p>
    <div class="row"><button class="pill glass" id="fCancel">취소</button><button class="pill primary glass" id="fOk">추가</button></div>`);
  const note = () => {
    const st = $('#fStart', s).value, c = /^\d{4}-\d{2}-\d{2}$/.test(st) && clashOf(st);
    $('#fNote', s).innerHTML = c
      ? `<b style="color:var(--red)">'${esc(c.title)}' 기도 기간(${fmt(c.start)} ~ ${fmt(endOf(c))})과 겹칩니다.</b><br>9일기도는 한 번에 하나씩 바칩니다. <button class="linkbtn" id="fNext">${fmt(freeStartAfter(st))}부터 시작하기</button>`
      : st ? `${fmt(st)}부터 ${fmt(addDays(st, TOTAL - 1))}까지 54일(청원 27일 + 감사 27일) 동안 바칩니다.` : '';
    const nb = $('#fNext', s); if (nb) nb.onclick = () => { $('#fStart', s).value = freeStartAfter(st); note(); };
  };
  $('#fStart', s).oninput = note; note();
  $('#fCancel', s).onclick = closeModal;
  $('#fOk', s).onclick = () => {
    const title = $('#fTitle', s).value.trim(), start = $('#fStart', s).value;
    if (!title) return toast('지향을 입력하세요');
    if (!/^\d{4}-\d{2}-\d{2}$/.test(start)) return toast('시작일을 선택하세요');
    if (clashOf(start)) return toast('다른 9일기도 기간과 겹칩니다');
    const it = { id: Date.now().toString(36), title, start, done: {} };
    data.intentions.unshift(it); save(); closeModal(); ui.detail = it.id; render();
  };
}
// 고른 날짜와 겹치는 기도가 끝난 뒤, 다시 겹치지 않는 첫날
function freeStartAfter(st) {
  let d = st, c;
  while ((c = clashOf(d))) d = addDays(endOf(c), 1);
  return d;
}

// ---------- 달력 ----------
function renderDetail(v, it) {
  const t = today(), end = endOf(it), dc = doneCount(it);
  let h = `<button class="back glass" id="bBack"><svg viewBox="0 0 24 24" width="20" height="20" fill="none" stroke="currentColor" stroke-width="2.4" stroke-linecap="round"><path d="M15 5l-7 7 7 7"/></svg>목록</button>
    <h1 style="margin-top:14px">${esc(it.title)}</h1>
    <div class="glass card" style="pointer-events:none"><div class="meta"><span>${fmt(it.start)} ~ ${fmt(end)}</span><span>${dc} / ${TOTAL}</span></div><div class="bar"><b style="width:${(dc / TOTAL) * 100}%"></b></div></div>
    <div class="legend"><span><i style="background:var(--green)"></i>기도함</span><span><i style="background:var(--red)"></i>빠짐</span><span><i style="background:var(--grey)"></i>오늘·예정</span><span>✝ 마지막 날</span></div>`;
  const first = parse(it.start), last = parse(end);
  for (let y = first.getFullYear(), m = first.getMonth(); y < last.getFullYear() || (y === last.getFullYear() && m <= last.getMonth()); m === 11 ? (y++, m = 0) : m++) {
    h += `<div class="glass month"><h4>${y}년 ${m + 1}월</h4><div class="grid">${'일월화수목금토'.split('').map((d) => `<div class="dow">${d}</div>`).join('')}`;
    const lead = new Date(y, m, 1).getDay(), dim = new Date(y, m + 1, 0).getDate();
    h += '<div></div>'.repeat(lead);
    for (let d = 1; d <= dim; d++) {
      const ds = `${y}-${pad(m + 1)}-${pad(d)}`, n = dayNo(it, ds);
      if (n < 1 || n > TOTAL) { h += `<div class="day out">${d}</div>`; continue; }
      const done = it.done && it.done[ds];
      const cls = done ? 'done' : ds < t ? 'miss' : 'wait';
      const mark = n === TOTAL ? '<span class="cross">✝</span>' : '<span class="lamp"></span>';
      h += `<button class="day ${cls}${ds === t ? ' today' : ''}${ui.flash === ds ? ' flash' : ''}" data-d="${ds}">${d}${mark}</button>`;
    }
    h += '</div></div>';
  }
  h += `<div style="text-align:center"><button class="pill danger" id="bDel">이 지향 삭제</button></div>`;
  v.innerHTML = h;
  if (ui.flash) { const f = $('.flash', v); if (f) f.scrollIntoView({ block: 'center' }); ui.flash = null; }
  v.onclick = (e) => {
    if (e.target.closest('#bBack')) { ui.detail = null; return render(); }
    if (e.target.closest('#bDel')) {
      if (confirm(`"${it.title}" 지향과 기도 기록을 삭제할까요?`)) {
        data.intentions = data.intentions.filter((x) => x.id !== it.id);
        if (data.session && data.session.iid === it.id) data.session = null;
        save(); ui.detail = null; render();
      }
      return;
    }
    const b = e.target.closest('.day[data-d]'); if (!b) return;
    const ds = b.dataset.d;
    if (b.classList.contains('done')) return toast('이미 기도를 바친 날입니다');
    if (ds > t) return toast('아직 오지 않은 날입니다');
    startPrayer(it.id, ds);
  };
}

// ---------- 기도하기 ----------
function startPrayer(iid, date) {
  const s = data.session;
  if (!s || s.iid !== iid || s.date !== date) data.session = { iid, date, step: 0 };
  save(); ui.tab = 'pray'; render();
}
function renderPray(v) {
  let s = data.session;
  if (s && (!findI(s.iid) || (findI(s.iid).done || {})[s.date])) { s = data.session = null; save(); }
  if (s) return renderSession(v, s);
  setAccent();
  const t = today(), act = data.intentions.filter(isActiveToday);
  const todo = act.filter((it) => !(it.done && it.done[t]));
  if (todo.length === 1 && act.length === 1) return startPrayer(todo[0].id, t);
  let h = '<h1>9일기도</h1>';
  if (!act.length) {
    h += `<div class="glass empty"><span class="big">✝</span>${data.intentions.length ? '오늘 바칠 기도가 없습니다.' : '먼저 지향 목록에서 지향을 추가하세요.'}<br><button class="pill primary glass" data-go="list">지향 목록으로</button></div>`;
  } else if (!todo.length) {
    h += `<div class="glass empty"><span class="big" style="color:var(--green)">✓</span>오늘의 기도는 마쳤습니다.<br>내일 다시 만나요.<br><button class="pill primary glass" data-go="cal" data-id="${act[0].id}">달력 보기</button></div>`;
  } else {
    h += '<p class="note" style="margin:0 6px 14px">오늘 바칠 지향을 선택하세요.</p>';
    for (const it of act) {
      const n = dayNo(it, t), di = dayInfo(n), done = it.done && it.done[t];
      h += `<button class="card glass" data-id="${it.id}" ${done ? 'data-done="1" style="opacity:.6"' : ''}><h3>${esc(it.title)}${done ? '<span class="badge">오늘 ✓</span>' : ''}</h3>
        <div class="meta"><span>${di.phase.name} ${di.phaseDay}일째 · ${di.mystery.name}</span><span>${n} / ${TOTAL}</span></div></button>`;
    }
  }
  v.innerHTML = h;
  v.onclick = (e) => {
    const g = e.target.closest('[data-go]');
    if (g) { ui.tab = 'list'; ui.detail = g.dataset.id || null; ui.sub = null; return render(); }
    const c = e.target.closest('.card'); if (!c) return;
    if (c.dataset.done) return toast('오늘의 기도는 마쳤습니다');
    startPrayer(c.dataset.id, t);
  };
}

function renderSession(v, s) {
  const it = findI(s.iid), n = dayNo(it, s.date), di = dayInfo(n);
  const back = s.date !== today() ? ` · ${fmt(s.date)} 보충` : '';
  renderPrayer(v, {
    title: it.title, sub: `${di.phase.name} ${di.phaseDay}일째 (${n}/${TOTAL}) · ${di.mystery.name}${back}`,
    steps: buildSteps(n), mystery: di.mystery, get: () => s.step, set: (i) => { s.step = i; save(); },
    close: () => { data.session = null; save(); ui.tab = 'list'; ui.detail = it.id; render(); },
    finish: () => {
      it.done = it.done || {}; const first = !it.done[s.date]; it.done[s.date] = true; data.session = null; save();
      if (first) countDecades(5);
      ui.tab = 'list'; ui.detail = it.id; ui.sub = null; ui.flash = s.date; ui.replaceNav = true; render();
      toast(doneCount(it) >= TOTAL ? '54일 기도를 모두 마쳤습니다 ✝' : '기도를 마쳤습니다');
    },
  });
}

// 기도 화면 (9일기도·묵주기도 공통). o: { title, sub, steps, mystery, get, set, close, finish, advance(이전 단계) }
function renderPrayer(v, o) {
  const steps = o.steps;
  let cur = Math.max(0, Math.min(o.get(), steps.length - 1));
  const st = steps[cur];
  setAccent(o.mystery);
  v.className = 'pray';
  const firstBead = steps.findIndex((x) => x.bead != null);
  let lastBead = 0; steps.forEach((x, i) => { if (x.bead != null) lastBead = i; });
  const showBeads = cur >= firstBead && cur <= lastBead;
  const raw = (st.key ? textOf(st.key) : st.text);
  const body = `<p class="${st.mystery ? 'mys' : ''}">${raw.split('\n').map((l) => /^\(.*\)$/.test(l.trim()) ? `<span class="paren">${esc(l)}</span>` : mark(esc(l))).join('\n')}</p>`;
  let dots = '';
  if (st.count) { dots = '<div class="dots">'; for (let i = 1; i <= st.count[1]; i++) dots += `<i class="${i < st.count[0] ? 'on' : i === st.count[0] ? 'cur' : ''}"></i>`; dots += '</div>'; }
  v.innerHTML = `<div class="pcard glass" id="pcard">
    <div class="ptop"><div><div class="t">${esc(o.title)}</div><div class="s">${o.sub}</div></div>
      <button class="iconbtn" id="pClose" aria-label="닫기"><svg viewBox="0 0 24 24"><path d="M6 6l12 12M18 6L6 18"/></svg></button></div>
    <div class="pprog"><b style="width:${((cur + 1) / steps.length) * 100}%"></b></div>
    <div class="pbody"><div class="ptext"><div class="inner">
      <div class="kicker">${esc(st.kicker || o.mystery.name)}</div>
      <h2>${esc(st.title)}${st.count ? `<small>${st.count[0]} / ${st.count[1]}</small>` : ''}</h2>${dots}${body}
    </div></div>${showBeads ? `<div class="beads">${beadsSvg(st.bead != null ? st.bead : -1)}</div>` : ''}</div>
    <div class="phint"><span>‹ 이전</span><span>${cur === steps.length - 1 ? '터치하여 마침 ✓' : '다음 ›'}</span></div></div>`;
  // 아이폰 햅틱: iOS 26.5부터 코드로 누른 스위치는 햅틱이 나지 않으므로,
  // 누르는 영역 위에 투명한 <input type=checkbox switch>를 깔아 손가락이 스위치를 직접 누르게 한다.
  if (IS_IOS && data.haptics !== false) {
    const mk = () => { const i = document.createElement('input'); i.type = 'checkbox'; i.setAttribute('switch', ''); i.className = 'hapsw'; i.tabIndex = -1; i.setAttribute('aria-hidden', 'true'); return i; };
    const pt = $('.ptext', v), bd = $('.beads', v);
    // 스위치는 손가락 끌기를 가로채 스크롤을 막으므로, 스크롤이 필요한 긴 기도문 위에는 깔지 않는다.
    if (pt && pt.scrollHeight <= pt.clientHeight + 2) { const i = mk(); pt.appendChild(i); }
    if (bd) bd.appendChild(mk());
  }
  // 처음 한 번: 터치 구역 안내
  if (!data.tapHintSeen) {
    const card = $('#pcard'), r = card.getBoundingClientRect();
    const cut = Math.max(40, window.innerWidth * 0.3 - r.left);
    const ov = document.createElement('div');
    ov.className = 'taphint';
    ov.innerHTML = `<div class="tz l" style="width:${cut}px"><b>‹ 이전</b><span>왼쪽 누르기</span></div>
      <div class="tz r" style="left:${cut}px"><b>다음 ›</b><span>가운데·오른쪽 누르기</span></div>
      <div class="tmsg"><p>화면을 눌러 기도를 넘깁니다.<br>사용법은 설정 → 도움말에서 다시 볼 수 있어요.</p><button>알겠어요</button></div>`;
    ov.addEventListener('click', (e) => { e.stopPropagation(); data.tapHintSeen = true; save(); ov.remove(); });
    card.appendChild(ov);
  }
  v.onclick = (e) => {
    if (e.target.closest('.taphint')) return;
    if (e.target.closest('#pClose')) return o.close();
    if (!e.target.closest('#pcard')) return;
    if (tapX(e) < window.innerWidth * 0.3) { if (cur > 0) { haptic(); o.set(cur - 1); render(); } return; }
    if (cur < steps.length - 1) { haptic(); if (o.advance) o.advance(cur); o.set(cur + 1); return render(); }
    haptic(2);
    if (o.advance) o.advance(cur);
    o.finish();
  };
}

// ---------- 묵주기도 (9일기도와 별개로 언제든 바치는 묵주기도, 단 수 세기) ----------
function freeData() { return (data.free = data.free || { count: 0, intent: '', mys: null, session: null }); }
function startFree(mysId) {
  const f = freeData();
  f.session = { mys: mysId, step: 0, counted: [] }; save(); render();
}
function renderFree(v) {
  const f = freeData();
  if (ui.sub === 'run' && f.session) return renderFreeSession(v, f);
  setAccent();
  const todayMys = WEEK_MYS[new Date().getDay()], sel = f.mys || todayMys;
  let h = `<div class="head"><h1>묵주기도</h1></div>
    <div class="glass counter"><div><div class="cl">바친 단 수</div><div class="cn">${f.count}<small>단</small></div></div>
      <button class="pill glass" id="fReset"${f.count ? '' : ' disabled style="opacity:.4"'}>초기화</button></div>
    <div class="sect">신비</div>
    <div class="mysgrid">${MYSTERIES.map((m) => `<button class="glass mysbtn ${m.id === sel ? 'on' : ''}" data-mys="${m.id}" style="--mc:${isDark() ? m.color : ACCENT_LIGHT[m.id]}">
      <svg viewBox="0 0 24 24">${MYS_ICON[m.id]}</svg><b>${m.name}</b><span>${MYS_DAYS[m.id]}${m.id === todayMys ? ' · 오늘' : ''}</span></button>`).join('')}</div>
    <div class="sect">지향 <small>(선택)</small></div>
    <input class="glass fintent" id="fIntent" placeholder="예) 세계 평화를 위하여" maxlength="80" value="${esc(f.intent || '')}">`;
  if (f.session) {
    const fs = f.session, m = mysById(fs.mys), steps = buildFreeSteps(m), st = steps[Math.min(fs.step, steps.length - 1)];
    h += `<button class="pill primary glass wide" id="fCont">이어서 바치기<small>${esc(m.name)} · ${st.bead != null && st.bead >= 5 ? `${Math.floor((st.bead - 5) / 11) + 1}단` : esc(st.kicker || '')}</small></button>
      <button class="pill glass wide" id="fNew">${esc(mysById(sel).name)} 새로 시작</button>`;
  } else {
    h += `<button class="pill primary glass wide" id="fNew">${esc(mysById(sel).name)} 바치기</button>`;
  }
  v.innerHTML = h;
  alignUnit($('.cn', v)); document.fonts && document.fonts.ready.then(() => alignUnit($('.cn', v)));
  $('#fIntent', v).oninput = (e) => { f.intent = e.target.value; save(); };
  v.onclick = (e) => {
    const mb = e.target.closest('[data-mys]');
    if (mb) { f.mys = mb.dataset.mys === todayMys ? null : mb.dataset.mys; save(); const y = v.scrollTop; render(); v.scrollTop = y; return; }
    if (e.target.closest('#fCont')) { ui.sub = 'run'; return render(); }
    if (e.target.closest('#fNew')) { ui.sub = 'run'; return startFree(sel); }
    if (e.target.closest('#fReset')) {
      if (!f.count) return;
      const sh = modal(`<h3>단 수 초기화</h3><p class="note" style="font-size:15px;margin:0 4px">지금까지 센 <b>${f.count}단</b>을 0으로 되돌릴까요?<br>되돌린 뒤에는 다시 살릴 수 없습니다.</p>
        <div class="row"><button class="pill glass" id="rNo">취소</button><button class="pill primary glass danger" id="rYes">초기화</button></div>`);
      $('#rNo', sh).onclick = closeModal;
      $('#rYes', sh).onclick = () => { f.count = 0; save(); closeModal(); render(); toast('단 수를 초기화했습니다'); };
    }
  };
}
// 숫자와 '단'의 글자 밑선 맞추기: 숫자와 한글은 글꼴마다(아이폰은 서로 다른 글꼴로) 밑선 위치가 달라
// 캔버스로 실제 글자 아래 끝을 재서 '단'을 그만큼 올리거나 내린다.
function alignUnit(el) {
  if (!el || !el.isConnected) return;
  const sm = el.querySelector('small'); if (!sm) return;
  const cx = (alignUnit.c = alignUnit.c || document.createElement('canvas').getContext('2d'));
  const desc = (node, txt) => { const cs = getComputedStyle(node); cx.font = `${cs.fontWeight} ${cs.fontSize} ${cs.fontFamily}`; return cx.measureText(txt).actualBoundingBoxDescent; };
  sm.style.position = 'relative'; sm.style.top = '0px';
  const d = desc(sm, sm.textContent) - desc(el, el.firstChild.textContent);
  sm.style.top = `${-d.toFixed(2)}px`;
}
function renderFreeSession(v, f) {
  const fs = f.session, m = mysById(fs.mys), steps = buildFreeSteps(m);
  renderPrayer(v, {
    title: f.intent || '묵주기도', sub: `${m.name} · 바친 단 수 ${f.count}단`,
    steps, mystery: m, get: () => fs.step, set: (i) => { fs.step = i; save(); },
    advance: (i) => { // 한 단의 구원의 기도를 마치고 넘어갈 때 한 번만 센다
      const d = steps[i].endDecade;
      if (d != null && !fs.counted.includes(d)) { fs.counted.push(d); f.count++; save(); countDecades(1); }
    },
    close: () => { ui.sub = null; render(); },
    finish: () => { f.session = null; save(); ui.sub = null; ui.replaceNav = true; render(); toast(`묵주기도를 마쳤습니다 · 바친 단 수 ${f.count}단`); },
  });
}

// ---------- 도움말 ----------
const HELP = [
  ['1-add.jpg', '지향 추가', '지향 목록에서 ＋를 눌러 기도할 지향과 시작일을 정합니다. 시작일부터 54일(청원 27일 + 감사 27일) 동안 바칩니다. 9일기도는 한 번에 하나씩 바치므로 기간이 겹치는 지향은 추가할 수 없습니다.'],
  ['2-calendar.jpg', '달력 보기', '지향을 누르면 달력이 나옵니다. 녹색은 기도한 날, 빨간색은 빠진 날, 회색은 오늘과 앞으로의 날, ✝는 마지막 날입니다. 빨간 날을 누르면 그날 기도를 보충할 수 있습니다.'],
  ['3-tap.jpg', '기도 넘기기', '9일기도 탭에서 오늘의 기도를 바칩니다. 화면 왼쪽을 누르면 이전 기도, 가운데나 오른쪽을 누르면 다음 기도로 넘어갑니다. 긴 기도문은 위아래로 밀어서 읽습니다.'],
  ['4-beads.jpg', '묵주 위치', '묵주기도 차례에는 오른쪽에 묵주가 나옵니다. 아래 십자가에서 시작해 위로 올라가며, 지금 바치는 알이 크게 표시됩니다.'],
  ['5-finish.jpg', '기도 마치기', '마지막 성호경 화면을 누르면 그날 기도가 기록되고 달력으로 돌아가 녹색 불이 켜집니다. 도중에 닫아도 다음에 하던 곳부터 이어집니다.'],
  ['6-free.jpg', '묵주기도 탭', '9일기도와 따로, 언제든 평범한 묵주기도를 바칠 수 있습니다. 신비를 고르고 지향을 적은 뒤(선택) 시작하세요. 한 단을 마칠 때마다 바친 단 수가 하나씩 늘고, 초기화로 0부터 다시 셀 수 있습니다.'],
  [null, '설정', '화면 밝기(시스템·라이트·다크), 기도문 글자 크기, 글꼴, 묵주 재질, 넘길 때 진동을 고를 수 있습니다. 기록은 이 휴대폰에만 저장되니 가끔 백업을 받아 두세요. 바친 단 수와 설치 여부만 익명으로 합산되며, 설정에서 끌 수 있습니다.'],
];
function renderHelp(v) {
  let h = `<button class="back glass" id="bBack"><svg viewBox="0 0 24 24" width="20" height="20" fill="none" stroke="currentColor" stroke-width="2.4" stroke-linecap="round"><path d="M15 5l-7 7 7 7"/></svg>설정</button>
    <h1 style="margin-top:14px">도움말</h1>`;
  HELP.forEach(([img, title, text], i) => {
    h += `<div class="glass helpcard">${img ? `<img src="help/${isDark() ? img.replace('.jpg', '-dark.jpg') : img}?v=${APP_VERSION}" alt="${esc(title)}" loading="lazy">` : ''}<div class="ht"><b>${i + 1}. ${esc(title)}</b><p>${esc(text)}</p></div></div>`;
  });
  h += '<p class="note">설정에서 기록을 파일로 내보내 두면 휴대폰을 바꿔도 이어서 쓸 수 있습니다.</p>';
  v.innerHTML = h;
  v.onclick = (e) => { if (e.target.closest('#bBack')) { ui.sub = 'settings'; render(); } };
}

// ---------- 설정 / 기도문 편집 / 백업 ----------
function renderSettings(v) {
  let h = `<button class="back glass" id="bBack"><svg viewBox="0 0 24 24" width="20" height="20" fill="none" stroke="currentColor" stroke-width="2.4" stroke-linecap="round"><path d="M15 5l-7 7 7 7"/></svg>목록</button>
    <h1 style="margin-top:14px">설정</h1>
    <div class="sect">사용법</div>
    <button class="item glass" id="bHelp">도움말<em>그림으로 보는 사용법</em></button>
    <div class="sect">화면</div>
    <div class="glass seg" id="theme">${[['system', '시스템'], ['light', '라이트'], ['dark', '다크']].map(([k, l]) => `<button data-theme="${k}" class="${(data.theme || 'system') === k ? 'on' : ''}">${l}</button>`).join('')}</div>
    <div class="sect">기도문 글자 크기</div>
    <div class="glass seg" id="fsz">${FONT_SIZES.map(([k, l]) => `<button data-fsz="${k}" class="${(data.fsz || 'm') === k ? 'on' : ''}">${l}</button>`).join('')}</div>
    <div class="sect">글꼴</div>
    <div class="glass fonts">${FONTS.map(([k, l, d]) => `<button data-font="${k}" class="${(data.font || 'system') === k ? 'on' : ''}" style="font-family:${fontStack(k).replace(/"/g, '&quot;')}"><b>${l}</b><span>${d}</span><em>은총이 가득하신 마리아님, 기뻐하소서.</em></button>`).join('')}</div>
    <div class="sect">묵주</div>
    <div class="glass mats" id="mats">${Object.entries(BEAD_MATS).map(([k, m]) => `<button data-mat="${k}" class="${(data.bead || 'basic') === k ? 'on' : ''}">${swatchSvg(k)}<span>${m.l}</span></button>`).join('')}</div>
    <div class="sect">기도 화면</div>
    <button class="item glass" id="bHap">넘길 때 진동<em class="${data.haptics === false ? '' : 'ok'}">${data.haptics === false ? '끔' : '켬'}</em></button>
    <div class="sect">앱</div>
    <button class="item glass" id="bStat">익명 통계 보내기<em class="${data.stats === false ? '' : 'ok'}">${data.stats === false ? '끔' : '켬'}</em></button>
    <p class="note" style="margin:6px 6px 10px">바친 단 수와 설치 여부만 숫자로 보내 설치 페이지의 합계에 더합니다. 지향·날짜·기도 내용은 보내지 않습니다.</p>
    <button class="item glass" id="bUpd">업데이트 확인<em id="verLbl">현재 버전 ${esc(verLabel(APP_VERSION))}</em></button>
    <div class="sect">백업</div>
    <button class="item glass" id="bExp">기록 내보내기<em>파일로 저장</em></button>
    <button class="item glass" id="bImp">기록 가져오기<em>백업 파일 선택</em></button>
    <input type="file" id="fImp" accept="application/json,.json" hidden>
    <p class="note">기록은 이 휴대폰 안에만 저장됩니다. 가끔 내보내서 파일 앱, iCloud, 구글 드라이브 같은 곳에 보관하세요.</p>
`;
  h += `
    <div class="credits">
      <div class="sect" style="margin-left:0">기도문 출처 및 저작권</div>
      <p>청원·감사 기도, 각 단 묵상 기도, 꽃다발 봉헌, 신령성체의 기도, 마침 기도<br>『묵주기도로 드리는 9일기도』 ⓒ 아베마리아출판사 (2003)</p>
      <p>사도신경, 주님의 기도, 성모송, 영광송, 구원의 기도, 성모찬송<br>『가톨릭 기도서』 ⓒ 한국천주교중앙협의회</p>
      <p>글꼴: Pretendard, Noto Sans KR, Noto Serif KR, 나눔명조, 고운바탕 — SIL Open Font License 1.1</p>
      <p>이 앱은 개인의 기도 생활을 돕기 위해 만든 비영리 앱입니다. 광고·유료 기능이 없으며 수익을 얻지 않습니다. 기도문의 저작권은 각 저작권자에게 있습니다.</p>
    </div>`;
  v.innerHTML = h;
  v.onclick = (e) => {
    if (e.target.closest('#bBack')) { ui.sub = null; return render(); }
    if (e.target.closest('#bHelp')) { ui.sub = 'help'; render(); v.scrollTop = 0; return; }
    const tb = e.target.closest('[data-theme]'); if (tb) { data.theme = tb.dataset.theme === 'system' ? undefined : tb.dataset.theme; save(); applyTheme(); const y = v.scrollTop; render(); v.scrollTop = y; return; }
    const zb = e.target.closest('[data-fsz]'); if (zb) { data.fsz = zb.dataset.fsz === 'm' ? undefined : zb.dataset.fsz; save(); applyFont(); const y = v.scrollTop; render(); v.scrollTop = y; return; }
    const fb = e.target.closest('[data-font]'); if (fb) { data.font = fb.dataset.font === 'system' ? undefined : fb.dataset.font; save(); applyFont(); const y = v.scrollTop; render(); v.scrollTop = y; return; }
    const mb = e.target.closest('[data-mat]'); if (mb) { data.bead = mb.dataset.mat === 'basic' ? undefined : mb.dataset.mat; save(); const y = v.scrollTop; render(); v.scrollTop = y; return; }
    if (e.target.closest('#bHap')) { data.haptics = data.haptics === false; save(); if (data.haptics) haptic(); const y = v.scrollTop; render(); v.scrollTop = y; return; }
    if (e.target.closest('#bStat')) { data.stats = data.stats === false ? undefined : false; if (data.stats === false && data.stat) data.stat.dec = 0; save(); const y = v.scrollTop; render(); v.scrollTop = y; if (data.stats !== false) flushStats(); return; }
    if (e.target.closest('#bUpd')) return checkUpdate(true);
    if (e.target.closest('#bExp')) return exportData();
    if (e.target.closest('#bImp')) return $('#fImp').click();
  };
  $('#fImp').onchange = (e) => {
    const f = e.target.files[0]; if (!f) return;
    f.text().then((txt) => {
      const d = JSON.parse(txt);
      if (!d || !Array.isArray(d.intentions)) throw new Error('format');
      if (!confirm(`백업의 지향 ${d.intentions.length}개로 현재 기록을 바꿀까요?`)) return;
      data = { intentions: d.intentions, session: null, haptics: data.haptics, tapHintSeen: data.tapHintSeen, theme: data.theme, bead: data.bead, font: data.font, fsz: data.fsz, free: data.free, stat: data.stat, stats: data.stats }; save(); ui.sub = null; render(); toast('가져왔습니다');
    }).catch(() => toast('백업 파일을 읽지 못했습니다'));
  };
}
async function exportData() {
  const name = `novena-backup-${today()}.json`;
  const json = JSON.stringify({ intentions: data.intentions, exported: new Date().toISOString() }, null, 2);
  try {
    const file = new File([json], name, { type: 'application/json' });
    if (navigator.canShare && navigator.canShare({ files: [file] })) { await navigator.share({ files: [file] }); return; }
  } catch (e) { if (e && e.name === 'AbortError') return; }
  const a = document.createElement('a');
  a.href = URL.createObjectURL(new Blob([json], { type: 'application/json' })); a.download = name; a.click();
  setTimeout(() => URL.revokeObjectURL(a.href), 5000);
}

// 자정이 지나거나 앱으로 돌아오면 다시 그림
// ---------- 새 버전 확인 / 업데이트 ----------
function verLabel(v) { const m = /^(\d{4})(\d{2})(\d{2})(\d{2})(\d{2})/.exec(v || ''); return m ? `${m[1]}.${m[2]}.${m[3]} ${m[4]}:${m[5]}` : '개발판'; }
let newVer = null;
async function checkUpdate(manual) {
  if (!/^\d{12}/.test(APP_VERSION) || location.protocol !== 'https:') { if (manual) toast('개발판이라 확인할 수 없습니다'); return; }
  try {
    const r = await fetch(`version.json?t=${Date.now()}`, { cache: 'no-store' });
    const { version } = await r.json();
    if (version && version !== APP_VERSION) { newVer = version; showUpdateBar(); if (manual) applyUpdate(); }
    else if (manual) toast('최신 버전입니다');
  } catch (e) { if (manual) toast('인터넷 연결을 확인하세요'); }
}
function showUpdateBar() {
  if ($('#updbar')) return;
  const b = document.createElement('div');
  b.id = 'updbar'; b.className = 'glass';
  b.innerHTML = `<span>새 버전이 있습니다 <small>${esc(verLabel(newVer))}</small></span><button id="updGo">업데이트</button>`;
  document.body.appendChild(b);
  document.body.classList.add('has-upd');
  $('#updGo').onclick = applyUpdate;
}
async function applyUpdate() {
  toast('업데이트 중…');
  try {
    // 1) 브라우저가 잠시 들고 있는 옛 파일을 서버의 새 파일로 바꿔 둔다
    await Promise.all(['./', 'index.html', 'app.js', 'style.css', 'prayers.js', 'manifest.webmanifest', 'sw.js'].map((u) => fetch(u, { cache: 'reload' }).catch(() => {})));
    // 2) 새 서비스 워커가 자리 잡을 때까지 잠깐 기다린다 (최대 4초)
    const reg = navigator.serviceWorker && await navigator.serviceWorker.getRegistration();
    if (reg) {
      await reg.update().catch(() => {});
      const nw = reg.installing || reg.waiting;
      if (nw) await new Promise((ok) => { const t = setTimeout(ok, 4000); nw.addEventListener('statechange', () => { if (nw.state === 'activated') { clearTimeout(t); ok(); } }); });
    }
    // 3) 앱 파일 캐시 비우기 (글꼴은 남김)
    if (window.caches) { const ks = await caches.keys(); await Promise.all(ks.filter((k) => k !== 'fonts').map((k) => caches.delete(k))); }
  } catch (e) { /* 그래도 새로고침 */ }
  location.reload(); // 기도 진행 위치와 기록은 저장돼 있어 그대로 이어짐
}

document.addEventListener('visibilitychange', () => { if (document.hidden) return; if (!$('#modal').innerHTML) render(); checkUpdate(false); });
setTimeout(() => checkUpdate(false), 1500);
if ('serviceWorker' in navigator && location.protocol === 'https:') navigator.serviceWorker.register('sw.js').catch(() => {});
render();
