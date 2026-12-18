/*
 * わざ システム
 * ------------------------------------------------------------
 * ・モンスターは「こうほわざ」を 5〜8こ もち、なかまに なったときに そこから 3つ ちゅうせんして そうびする
 * ・そうびの ルール（かたより ぼうし）
 *     ① ぞくせいいっち（モンスターと おなじ ぞくせい）の わざを 1つ いじょう
 *     ② おなじ ぞくせいの わざは 2つまで
 *     ③ つうじょうわざ（いりょく ×1・なんかいでも つかえる）を 1つ いじょう
 *     ④ おなじ わざは ダメ
 * ・そうびの スロットは いままでどおり Lv.1 / Lv.5 / Lv.10 で つかえるように なる（LVL）
 *   ならびは「つうじょうわざ → よわい じゅん」に そろえる
 * ・アイテム：わざのみ（1つ ひきなおし）/ わざのしょ（すきな こうほわざに）/ きおくのしずく（まえの わざを おもいだす）
 * ほぞんは S.mv（モンスターごと：ぞくせい・そうび・かこの わざ・こうほ）と S.items。
 */

/* ---------- わざの データ ---------- */
// ランク: 0=つうじょうわざ / 1=ちゅうくらい / 2=ひっさつ（いりょく・かいすうは いままでの SKP / USES を つかう）
const MV_TIER = [0, 1, 2].map(t => ({ pow: SKP[t], uses: USES[t], normal: t === 0 }));
const STAB = 1.2;   // ぞくせいいっち ボーナス

// みんなが おぼえられる わざ（ぞくせいごとに つうじょう・ちゅう・ひっさつ）
const MOVE_POOL = {
  fire:    ['ほのおタッチ', 'ねっぷうアタック', 'ばくえんボム'],
  water:   ['みずはね', 'しぶきショット', 'うずしおドライブ'],
  thunder: ['でんきタッチ', 'びりびりボール', 'らいめいスパーク'],
  wood:    ['はっぱはたき', 'つるしばり', 'もりのいぶき'],
  light:   ['ひかりタッチ', 'きらめきビーム', 'ほしふるひかり'],
  dark:    ['かげタッチ', 'やみのつぶて', 'よるのとばり'],
};

const MOVES = {};   // id → { id, name, el, tier, pow, uses, normal }
function addMove(id, name, el, tier) { MOVES[id] = Object.assign({ id, name, el, tier }, MV_TIER[tier]); }
SK.forEach((arr, i) => arr.forEach((name, k) => addMove('s' + i + '_' + k, name, ELM[i], k)));   // モンスター せんようの わざ（いままでの SK）
Object.keys(MOVE_POOL).forEach(el => MOVE_POOL[el].forEach((name, t) => addMove('c_' + el + '_' + t, name, el, t)));

/* ---------- こうほわざ（モンスターごとに きまった 5〜8こ） ---------- */
function seeded(n) { let s = (n * 7919 + 13) >>> 0; return () => ((s = (s * 1103515245 + 12345) >>> 0) / 4294967296); }
function moveCandidates(i) {
  const rnd = seeded(i + 1), own = ELM[i];
  const sig = [0, 1, 2].map(k => 's' + i + '_' + k);
  const total = 5 + (i % 4);                             // 5〜8こ
  const pool = Object.keys(MOVES).filter(id => id.startsWith('c_') && MOVES[id].el !== own)
    .map(id => [rnd(), id]).sort((a, b) => a[0] - b[0]).map(x => x[1]);
  const extra = [], cnt = {};
  for (const id of pool) {
    if (extra.length >= total - sig.length) break;
    const el = MOVES[id].el;
    if ((cnt[el] || 0) >= 2) continue;                   // こうほも かたよらないように
    cnt[el] = (cnt[el] || 0) + 1; extra.push(id);
  }
  return sig.concat(extra);
}

/* ---------- ルール チェック ---------- */
const MV_RULE_MSG = {
  dup: 'おなじ わざは ふたつ もてないよ',
  stab: 'ぞくせいいっちの わざが なくなっちゃうよ',
  same: 'おなじ ぞくせいの わざは 2つまでだよ',
  normal: 'つうじょうわざが なくなっちゃうよ',
};
// ルールに あわなければ りゆう（MV_RULE_MSG の キー）、あえば null
function moveRule(ids, el) {
  const ms = ids.map(id => MOVES[id]);
  if (ms.some(m => !m)) return 'dup';
  if (new Set(ids).size !== ids.length) return 'dup';
  if (!ms.some(m => m.el === el)) return 'stab';
  const c = {};
  for (const m of ms) if ((c[m.el] = (c[m.el] || 0) + 1) > 2) return 'same';
  if (!ms.some(m => m.normal)) return 'normal';
  return null;
}
// つうじょうわざ → よわい じゅん（スロット0 は かならず つうじょうわざ）
const sortEq = ids => ids.slice().sort((a, b) => (MOVES[b].normal - MOVES[a].normal) || (MOVES[a].tier - MOVES[b].tier));

// こうほから ルールに あう 3つを ちゅうせん
function drawMoves(cand, el) {
  const ok = [];
  for (let a = 0; a < cand.length; a++) for (let b = a + 1; b < cand.length; b++) for (let c = b + 1; c < cand.length; c++) {
    const set = [cand[a], cand[b], cand[c]];
    if (!moveRule(set, el)) ok.push(set);
  }
  const pick = ok.length ? ok[Math.floor(Math.random() * ok.length)] : cand.slice(0, 3);
  return sortEq(pick);
}

/* ---------- モンスターごとの わざデータ（S.mv） ---------- */
// S.mv[i] = { el: ぞくせい, eq: [そうび3つ], past: [いままでに おぼえた わざ], cand: [こうほ] }
function ensureMv(i) {
  if (!S.mv) S.mv = {};
  let m = S.mv[i];
  if (!m || !Array.isArray(m.cand) || !m.cand.length) m = S.mv[i] = { cand: moveCandidates(i), eq: null, past: [] };
  m.el = ELM[i];
  if (!Array.isArray(m.eq) || m.eq.length !== 3 || moveRule(m.eq, m.el)) m.eq = drawMoves(m.cand, m.el);
  if (!Array.isArray(m.past)) m.past = [];
  m.eq.forEach(id => { if (!m.past.includes(id)) m.past.push(id); });
  return m;
}
// なかまに なっている モンスター ぜんいんに わざを もたせる（save() の まえに よばれる）
function syncMoves() { if (typeof S === 'undefined') return; for (const i of S.owned) ensureMv(i); }

// ほぞんデータの けんしょう（こわれていたら つくりなおす。ふるい セーブには mv が ないので あとで ちゅうせん）
function sanitizeMv(d) {
  if (typeof d.mv !== 'object' || !d.mv || Array.isArray(d.mv)) d.mv = {};
  for (const k in d.mv) {
    const m = d.mv[k], i = +k;
    if (!m || typeof m !== 'object' || !Number.isInteger(i) || i < 0 || i >= N.length) { delete d.mv[k]; continue; }
    const known = a => (Array.isArray(a) ? a : []).filter(id => typeof id === 'string' && MOVES[id]);
    m.cand = known(m.cand); m.past = known(m.past); m.eq = known(m.eq);
    if (!m.cand.length) m.cand = moveCandidates(i);
    if (m.eq.length !== 3 || m.eq.some(id => !m.cand.includes(id))) m.eq = null;
  }
  const it = d.items && typeof d.items === 'object' ? d.items : {};
  d.items = {};
  for (const k of Object.keys(WITEMS)) d.items[k] = Number.isInteger(it[k]) && it[k] >= 0 ? it[k] : WITEMS[k].start;
}

// バトルで つかう わざ（じぶんは そうび、てきは せんようわざ）
function battleMove(side, k) {
  if (side === 'p') return MOVES[ensureMv(S.p).eq[k]];
  return MOVES['s' + S.e + '_' + k];
}

/* ---------- アイテム ---------- */
const WITEMS = {
  nomi:    { name: 'わざのみ',       desc: 'わざを 1つ ひきなおす',             price: 30, start: 1 },
  sho:     { name: 'わざのしょ',     desc: 'すきな こうほわざに かえる',         price: 80, start: 1 },
  shizuku: { name: 'きおくのしずく', desc: 'まえに おぼえた わざを おもいだす', price: 50, start: 1 },
};

// スロット slot を id に かえる（ルール チェックつき）。かえたら true
function setMove(i, slot, id) {
  const m = ensureMv(i), next = m.eq.slice(); next[slot] = id;
  if (moveRule(next, m.el)) return false;
  m.eq = sortEq(next);
  if (!m.past.includes(id)) m.past.push(id);
  return true;
}
// スロット slot に いれられる わざ と だめな りゆう
function slotOptions(i, slot, list) {
  const m = ensureMv(i);
  return list.filter(id => id !== m.eq[slot]).map(id => {
    const next = m.eq.slice(); next[slot] = id;
    return { id, why: m.eq.includes(id) ? 'dup' : moveRule(next, m.el) };
  });
}

/* ---------- 図鑑の わざ らん ---------- */
const WZ = { i: -1, item: null, slot: null, msg: '' };
const mvTag = (id, el) => {
  const mv = MOVES[id];
  return elBadge(mv.el) + '<b>' + mv.name + '</b>' + (mv.el === el ? '<em class="stab">属性一致</em>' : '');
};
const mvInfo = mv => 'いりょく ×' + mv.pow + (mv.normal ? '・なんかいでも' : '・' + mv.uses + 'かい');

function movesSheetHTML(i) {
  const m = ensureMv(i), lv = lvOf(i);
  if (WZ.i !== i) Object.assign(WZ, { i, item: null, slot: null, msg: '' });
  let h = '<div class="wz"><div class="wzh">そうびしている わざ <small>（' + m.eq.length + ' / 3）</small></div>';
  h += m.eq.map((id, k) => {
    const mv = MOVES[id], open = lv >= LVL[k], pick = WZ.item && WZ.slot == null;
    return '<div class="wzr' + (open ? '' : ' lock') + (WZ.slot === k ? ' sel' : '') + '">'
      + '<div class="wzn">' + mvTag(id, m.el) + '</div><div class="wzi">' + mvInfo(mv) + (open ? '' : '・Lv.' + LVL[k] + 'で つかえる') + '</div>'
      + (pick ? '<button class="wzb" data-wz="slot" data-k="' + k + '">これを かえる</button>' : '') + '</div>';
  }).join('');

  // アイテム
  h += '<div class="wzh">わざを かえる アイテム <small>コイン ' + (S.wallet.coin || 0) + '</small></div><div class="wzit">';
  for (const k in WITEMS) {
    const it = WITEMS[k], n = S.items[k] || 0;
    h += '<div class="wzc' + (WZ.item === k ? ' on' : '') + '"><b>' + it.name + '</b><small>' + it.desc + '</small><span>×' + n + '</span>'
      + '<button class="wzb" data-wz="use" data-it="' + k + '"' + (n ? '' : ' disabled') + '>' + (WZ.item === k ? 'やめる' : 'つかう') + '</button>'
      + '<button class="wzb sub" data-wz="buy" data-it="' + k + '"' + ((S.wallet.coin || 0) >= it.price ? '' : ' disabled') + '>コイン' + it.price + 'で こうかん</button></div>';
  }
  h += '</div>';

  // アイテムを つかう ながれ
  if (WZ.item) {
    const it = WITEMS[WZ.item];
    if (WZ.slot == null) h += '<div class="wzq">「' + it.name + '」で かえる わざを えらんでね（うえの「これを かえる」）</div>';
    else {
      const list = WZ.item === 'sho' ? m.cand : m.past;
      const opts = slotOptions(i, WZ.slot, list);
      h += '<div class="wzq">「' + MOVES[m.eq[WZ.slot]].name + '」を どれに する？</div>';
      h += opts.length ? '<div class="wzo">' + opts.map(o => '<button class="wzop" data-wz="pick" data-id="' + o.id + '"' + (o.why ? ' disabled' : '') + '>'
        + '<span>' + mvTag(o.id, m.el) + '</span><small>' + (o.why ? MV_RULE_MSG[o.why] : mvInfo(MOVES[o.id])) + '</small></button>').join('') + '</div>'
        : '<div class="wzq">' + (WZ.item === 'shizuku' ? 'まだ ほかに おぼえた わざが ないよ' : 'えらべる わざが ないよ') + '</div>';
    }
  }
  if (WZ.msg) h += '<div class="wzmsg">' + WZ.msg + '</div>';

  // こうほ・かこの わざ
  h += '<div class="wzh">こうほの わざ <small>（' + m.cand.length + 'こ）</small></div><div class="wzl">'
    + m.cand.map(id => '<span class="' + (m.eq.includes(id) ? 'on' : '') + '">' + elBadge(MOVES[id].el) + MOVES[id].name + '</span>').join('') + '</div>';
  const old = m.past.filter(id => !m.eq.includes(id));
  if (old.length) h += '<div class="wzh">まえに おぼえた わざ</div><div class="wzl">' + old.map(id => '<span>' + elBadge(MOVES[id].el) + MOVES[id].name + '</span>').join('') + '</div>';
  return h + '<p class="wzrule">わざの ルール：ぞくせいいっちを 1つ いじょう・おなじ ぞくせいは 2つまで・つうじょうわざを 1つ いじょう・おなじ わざは ダメ</p></div>';
}

function useItemAt(i, slot) {
  const m = ensureMv(i), item = WZ.item;
  if (item === 'nomi') {   // わざのみ：ルールに あう こうほから ランダム
    const ok = slotOptions(i, slot, m.cand).filter(o => !o.why);
    if (!ok.length) { WZ.msg = 'この わざは ひきなおせないよ（ルールに あう こうほが ない）'; WZ.slot = null; return; }
    const before = MOVES[m.eq[slot]].name, id = ok[Math.floor(Math.random() * ok.length)].id;
    setMove(i, slot, id); S.items.nomi--;
    Object.assign(WZ, { item: null, slot: null, msg: '🌰 「' + before + '」が 「' + MOVES[id].name + '」に なった！' });
    Snd.sfx('lvup'); save();
  } else WZ.slot = slot;   // わざのしょ・きおくのしずく は つぎに えらぶ
}

document.addEventListener('click', e => {
  const b = e.target.closest('[data-wz]'); if (!b || b.disabled) return;
  const i = WZ.i, act = b.dataset.wz;
  if (act === 'use') { const it = b.dataset.it; Object.assign(WZ, { item: WZ.item === it ? null : it, slot: null, msg: '' }); }
  else if (act === 'buy') {
    const it = WITEMS[b.dataset.it];
    if ((S.wallet.coin || 0) < it.price) return;
    S.wallet.coin -= it.price; S.items[b.dataset.it]++; WZ.msg = it.name + ' を 1こ こうかんしたよ'; save();
  }
  else if (act === 'slot') useItemAt(i, +b.dataset.k);
  else if (act === 'pick') {
    const id = b.dataset.id, before = MOVES[ensureMv(i).eq[WZ.slot]].name, item = WZ.item;
    if (!setMove(i, WZ.slot, id)) return;
    S.items[item]--;
    Object.assign(WZ, { item: null, slot: null, msg: (item === 'sho' ? '📘 ' : '💧 ') + '「' + before + '」を 「' + MOVES[id].name + '」に かえたよ！' });
    Snd.sfx('lvup'); save();
  }
  const sc = $('#sheet').scrollTop; sheet(i); $('#sheet').scrollTop = sc;
});
