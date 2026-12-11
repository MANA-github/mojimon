/*
 * デバッグモード（開発用）
 * ------------------------------------------------------------
 * ON にする方法（どれか）
 *   1. URL の後ろに ?debug を付けて開く（例: index.html?debug）
 *   2. 「せってい」画面のタイトルを 5回 続けてタップ（もう一度 5回で OFF）
 * ON のあいだは画面の右下に 🐞 ボタンが出て、押すとデバッグパネルが開きます。
 * 本番で外すときは index.html の <script src="js/debug.js"> を消すだけで OK
 * （app.js 側は window.DBG が無ければ何もしません）。
 */
(function () {
  const DKEY = 'mojimons.debug';
  const lsGet = k => { try { return localStorage.getItem(k); } catch (e) { return null; } };
  const lsSet = (k, v) => { try { v == null ? localStorage.removeItem(k) : localStorage.setItem(k, v); } catch (e) {} };
  const saved = (() => { try { return JSON.parse(lsGet(DKEY)) || {}; } catch (e) { return {}; } })();

  const DBG = window.DBG = {
    on: /[?&]debug\b/.test(location.search) || !!saved.on,
    flags: Object.assign({ oneHit: false, god: false, noMiss: false, crit: false, quiz: false, fixScore: null }, saved.flags || {}),
    // app.js から呼ばれる：攻撃の当たり方
    kind(pl, kind) {
      if (pl && this.flags.crit) return 'crit';
      if (pl && (this.flags.noMiss || this.flags.oneHit) && kind === 'miss') return 'hit';
      return kind;
    },
    // app.js から呼ばれる：ダメージ
    dmg(pl, d) {
      if (pl && this.flags.oneHit) return Math.max(d, 9999);
      if (!pl && this.flags.god) return 0;
      return d;
    },
  };
  const persist = () => lsSet(DKEY, JSON.stringify({ on: DBG.on, flags: DBG.flags }));

  /* ---------- 採点を固定する（evaluateHandwriting を上書き） ---------- */
  const realEval = evaluateHandwriting;
  evaluateHandwriting = async function (image) {
    const f = DBG.flags.fixScore;
    if (!DBG.on || f == null) return realEval(image);
    await wait(200);
    const s = Math.max(0, Math.min(100, f)), dt = { shape: s, balance: s, size: s, care: s };
    return { score: s, detail: dt, warnings: [], why: ['🐞 デバッグ：てんすうを ' + s + 'てんに こていしています'], comment: commentFor(s, dt) };
  };

  /* ---------- 見た目 ---------- */
  const css = document.createElement('style');
  css.textContent = `
  #dbgBtn{position:absolute;right:12px;bottom:70px;z-index:60;width:44px;height:44px;border-radius:50%;border:2px solid #fff;background:#222;color:#fff;font-size:22px;box-shadow:0 3px 0 rgba(0,0,0,.25);cursor:pointer}
  #dbg{position:absolute;inset:0;z-index:61;background:#15171c;color:#e8eaee;font:12px/1.5 system-ui,"Yu Gothic UI",sans-serif;display:flex;flex-direction:column}
  #dbg[hidden]{display:none}
  #dbg .dh{display:flex;align-items:center;gap:8px;padding:12px 14px;background:#0d0e12;border-bottom:1px solid #2a2e37}
  #dbg .dh b{flex:1;font-size:15px}
  #dbg .db{flex:1;overflow-y:auto;padding:10px 12px 20px}
  #dbg section{background:#1d2027;border:1px solid #2a2e37;border-radius:10px;padding:8px 10px;margin-bottom:10px}
  #dbg h4{margin:0 0 6px;font-size:12px;color:#8fb4ff;letter-spacing:.05em}
  #dbg .r{display:flex;flex-wrap:wrap;gap:6px;align-items:center;margin:4px 0}
  #dbg button{font:inherit;background:#2b3040;color:#e8eaee;border:1px solid #3a4052;border-radius:6px;padding:5px 9px;cursor:pointer}
  #dbg button:hover{border-color:#8fb4ff}
  #dbg button.warn{background:#4a2026;border-color:#7a3038}
  #dbg select,#dbg input[type=number]{font:inherit;background:#0d0e12;color:#e8eaee;border:1px solid #3a4052;border-radius:6px;padding:4px 6px}
  #dbg input[type=number]{width:64px}
  #dbg label.t{display:flex;align-items:center;gap:6px;background:#252a35;border-radius:6px;padding:4px 8px;cursor:pointer}
  #dbg .st{font-family:ui-monospace,Consolas,monospace;font-size:11px;color:#b9c0cc;white-space:pre-wrap;word-break:break-all}
  #dbg textarea{width:100%;height:120px;background:#0d0e12;color:#b9c0cc;border:1px solid #3a4052;border-radius:6px;font:11px ui-monospace,Consolas,monospace}
  #dbg .on{color:#7ee08a}`;
  document.head.appendChild(css);

  const phone = document.querySelector('.phone');
  const btn = document.createElement('button');
  btn.id = 'dbgBtn'; btn.textContent = '🐞'; btn.setAttribute('aria-label', 'デバッグパネル');
  const panel = document.createElement('div');
  panel.id = 'dbg'; panel.hidden = true;
  phone.append(btn, panel);

  const monOpts = sel => N.map((n, i) => `<option value="${i}"${i === sel ? ' selected' : ''}>${i + 1} ${n}（${EL[ELM[i]][0]}）</option>`).join('');
  const tog = (k, label) => `<label class="t"><input type="checkbox" data-flag="${k}"${(k === 'fixScore' ? DBG.flags[k] != null : DBG.flags[k]) ? ' checked' : ''}>${label}</label>`;

  function render() {
    const p = S.p, m = S.mon[p] || { lv: 1, xp: 0 };
    const owned = [...S.owned].sort((a, b) => a - b);
    panel.innerHTML = `
    <div class="dh"><b>🐞 デバッグモード</b><button data-d="close">とじる</button></div>
    <div class="db">
      <section><h4>じょうたい</h4><div class="st">あいぼう: ${N[p]}（No.${p + 1} / ${EL[ELM[p]][0]}） Lv.${m.lv} EXP ${m.xp}
もっている: ${owned.length}/26 [${owned.map(i => i + 1).join(',')}]
さいごの てんすう: ${S.lastScore ?? '-'}（ことばパワー ×${powerOf(S.lastScore)}）
コイン ${S.wallet.coin || 0} / たまご ${S.wallet.egg || 0} / ずかんpt ${S.wallet.pt || 0}
95点いじょう ${S.stats.hi95}かい / ミッション ${S.stats.claims}かい / オルジア ${S.secret.unlocked ? '<span class="on">かいほうずみ</span>' : 'みかいほう'}
れきし ${S.hist.length}けん</div></section>

      <section><h4>モンスター</h4>
        <div class="r"><button data-d="allMon">ぜんぶ ゲット（オルジアのぞく）</button><button data-d="orjia">オルジアも ゲット</button><button class="warn" data-d="resetMon">さいしょの 6たいに もどす</button></div>
        <div class="r">あいぼう <select id="dP">${monOpts(p)}</select><button data-d="setP">きりかえ</button></div>
        <div class="r">あいぼうの Lv <input type="number" id="dLv" min="1" max="${LVMAX}" value="${m.lv}"><button data-d="setLv">せってい</button><button data-d="exp">EXP +100（レベルアップ演出）</button><button data-d="lvAll">ぜんいん Lv.${LVMAX}</button></div>
      </section>

      <section><h4>さいてん</h4>
        <div class="r">${tog('fixScore', 'てんすうを こてい')}<input type="number" id="dFix" min="0" max="100" value="${DBG.flags.fixScore ?? 100}"> てん
          <span style="color:#8a92a3">→ うまれる: ${N[idxOf(DBG.flags.fixScore ?? 100)]}</span></div>
        <div class="r">ことばパワー用の さいごの てんすう <input type="number" id="dLast" min="0" max="100" value="${S.lastScore ?? 90}"><button data-d="setLast">せってい</button></div>
      </section>

      <section><h4>バトル</h4>
        <div class="r">${tog('oneHit', 'いちげきで かつ')}${tog('god', 'むてき')}${tog('noMiss', 'ミスしない')}${tog('crit', 'いつも クリティカル')}${tog('quiz', 'クイズを かならず だす')}</div>
        <div class="r">あいて <select id="dE">${monOpts(S.e || 0)}</select><button data-d="fight">たたかう</button></div>
      </section>

      <section><h4>えんしゅつ</h4>
        <div class="r"><select id="dB">${monOpts(p)}</select><button data-d="birth">たんじょう</button><button data-d="birthNew">たんじょう（NEW!）</button></div>
        <div class="r"><button data-d="awake">オルジア めざめ</button><button data-d="about">あそびかた</button></div>
      </section>

      <section><h4>ミッション・おかね</h4>
        <div class="r"><button data-d="misDone">きょうの ミッションを ぜんぶ たっせい</button><button data-d="misNew">ミッションを ひきなおす</button></div>
        <div class="r"><button data-d="money">コイン・たまご・pt +100</button><button data-d="witems">わざアイテム +3</button><button data-d="redraw">あいぼうの わざを ひきなおす</button><button data-d="unlock">オルジアの じょうけんを みたす</button></div>
      </section>

      <section><h4>データ</h4>
        <textarea id="dJson" spellcheck="false">${JSON.stringify(JSON.parse(lsGet('mojimons.v3') || '{}'), null, 1).replace(/</g, '&lt;')}</textarea>
        <div class="r"><button data-d="copy">コピー</button><button data-d="import">この JSON を よみこむ</button><button class="warn" data-d="reset">ぜんぶ けす</button><button class="warn" data-d="off">デバッグモードを OFF</button></div>
      </section>
    </div>`;
  }

  const refreshAll = () => { save(); home(); if ($('#dex').classList.contains('on')) dex(); if ($('#log').classList.contains('on')) renderLog(); if ($('#enemy').classList.contains('on')) map(); };
  const close = () => { panel.hidden = true; };
  const confirm2 = (b, msg) => { if (b.dataset.s) return true; b.dataset.s = 1; b.textContent = msg; return false; };

  const A = {
    close,
    allMon() { for (let i = 0; i < 25; i++) S.owned.add(i); toast('25たい ゲット！'); },
    orjia() { S.owned.add(25); S.secret.unlocked = true; S.secret.pending = false; toast('オルジア ゲット！'); },
    resetMon(b) { if (!confirm2(b, 'ほんとうに もどす？')) return false; S.owned = new Set(DEF().owned); S.p = S.owned.has(S.p) ? S.p : 0; S.mon = {}; toast('もどしたよ'); },
    setP() { const i = +$('#dP').value; S.owned.add(i); S.p = i; toast(N[i] + ' が あいぼうに'); },
    setLv() { const lv = Math.max(1, Math.min(LVMAX, Math.round(+$('#dLv').value || 1))); S.mon[S.p] = { lv, xp: 0 }; toast('Lv.' + lv + ' に したよ'); },
    async exp() { close(); const ups = giveExp(S.p, 100); for (const u of ups) await showLevelUp(S.p, u); if (!ups.length) toast('EXP +100'); refreshAll(); return false; },
    lvAll() { for (const i of S.owned) S.mon[i] = { lv: LVMAX, xp: 0 }; toast('ぜんいん Lv.' + LVMAX); },
    setLast() { S.lastScore = Math.max(0, Math.min(100, Math.round(+$('#dLast').value || 0))); toast('さいごの てんすう ' + S.lastScore); },
    fight() { close(); fight(+$('#dE').value); return false; },
    birth() { close(); const i = +$('#dB').value; showBirth({ i, ch: S.ch, score: Math.min(100, i * 4 + 2) }, false); return false; },
    birthNew() { close(); const i = +$('#dB').value; showBirth({ i, ch: S.ch, score: Math.min(100, i * 4 + 2) }, true); return false; },
    awake() { close(); showAwake(); return false; },
    about() { close(); showAbout(); return false; },
    misDone() { ensureDaily(); S.daily.ms.forEach(mi => { const m = MPOOL[mi]; if (m.k === 'chars') { const cs = CH.hira.slice(0, m.n); cs.forEach(c => { if (!S.daily.prog.chars.includes(c)) S.daily.prog.chars.push(c); }); } else S.daily.prog[m.k] = Math.max(S.daily.prog[m.k] || 0, m.n); }); toast('ミッション たっせい！ きろくで うけとってね'); },
    misNew() { S.daily = null; ensureDaily(); toast('ミッションを ひきなおしたよ'); },
    witems() { Object.keys(WITEMS).forEach(k => S.items[k] = (S.items[k] || 0) + 3); toast('わざアイテム +3 ずつ'); },
    redraw() { const m = ensureMv(S.p); m.eq = drawMoves(m.cand, m.el); m.eq.forEach(id => { if (!m.past.includes(id)) m.past.push(id); }); toast(N[S.p] + '：' + m.eq.map(id => MOVES[id].name).join(' / ')); },
    money() { ['coin', 'egg', 'pt'].forEach(k => S.wallet[k] = (S.wallet[k] || 0) + 100); toast('+100 ずつ'); },
    unlock() { for (let i = 0; i < 25; i++) S.owned.add(i); S.stats.hi95 = Math.max(S.stats.hi95, UNLOCK.hi95); S.stats.claims = Math.max(S.stats.claims, UNLOCK.claims); checkUnlock(); close(); refreshAll(); maybeAwake(); return false; },
    copy() { const t = $('#dJson'); t.select(); (navigator.clipboard ? navigator.clipboard.writeText(t.value) : Promise.reject()).then(() => toast('コピーしたよ'), () => { document.execCommand('copy'); toast('コピーしたよ'); }); return false; },
    import(b) {
      let d; try { d = JSON.parse($('#dJson').value); } catch (e) { toast('JSON が おかしいよ'); return false; }
      if (!confirm2(b, 'よみこんで さいよみこみ？')) return false;
      save = () => {};   // ページを とじるときの じどうほぞんで 上書きされないように
      lsSet('mojimons.v3', JSON.stringify(d)); location.reload(); return false;
    },
    reset(b) { if (!confirm2(b, 'ほんとうに けす？')) return false; close(); resetAll(); home(); toast('データを けしたよ'); return false; },
    off() { DBG.on = false; persist(); close(); applyOn(); toast('デバッグモード OFF'); return false; },
  };

  panel.addEventListener('click', async e => {
    const b = e.target.closest('[data-d]'); if (!b) return;
    const r = await A[b.dataset.d](b);
    if (r !== false) { refreshAll(); render(); }
  });
  panel.addEventListener('change', e => {
    const f = e.target.dataset.flag;
    if (f) DBG.flags[f] = f === 'fixScore' ? (e.target.checked ? +$('#dFix').value : null) : e.target.checked;
    if (e.target.id === 'dFix' && DBG.flags.fixScore != null) DBG.flags.fixScore = +e.target.value;
    persist(); if (f === 'fixScore' || e.target.id === 'dFix') render();
  });
  btn.onclick = () => { render(); panel.hidden = false; };

  // 「せってい」タイトルを 5回 タップで ON/OFF
  let taps = 0, tapT;
  document.addEventListener('click', e => {
    if (!e.target.closest('#settings .ttl')) return;
    clearTimeout(tapT); tapT = setTimeout(() => taps = 0, 1500);
    if (++taps >= 5) { taps = 0; DBG.on = !DBG.on; persist(); applyOn(); toast('デバッグモード ' + (DBG.on ? 'ON' : 'OFF')); }
  });

  function applyOn() { btn.hidden = !DBG.on; if (!DBG.on) panel.hidden = true; }
  applyOn();
})();
