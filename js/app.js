/* ================= ほぞん(localStorage) ================= */
const KEY='mojimons.v3';
function load(){try{return JSON.parse(localStorage.getItem(KEY))||{}}catch(e){return {}}}
const DEF=()=>({owned:[0,1,2,3,5,10],best:{},p:0,hist:[],daily:null,wallet:{coin:0,egg:0,pt:0},exp:0,mon:{},stats:{hi95:0,claims:0},secret:{unlocked:false,pending:false},lastScore:null,seen:false,set:{bgm:false,sfx:true,short:false,shake:true},mv:{},items:{nomi:1,sho:1,shizuku:1}});
const STORE_OK=(()=>{try{localStorage.setItem('__t','1');localStorage.removeItem('__t');return true}catch(e){return false}})();
const D0=load(),D=Object.assign(DEF(),D0);D.set=Object.assign(DEF().set,D0.set||{});D.stats=Object.assign(DEF().stats,D0.stats||{});D.secret=Object.assign(DEF().secret,D0.secret||{});
/* ⑩ ほぞんデータの けんしょう(こわれた データでも とまらない) */
(function sane(d){
  const num=v=>typeof v==='number'&&isFinite(v);
  d.owned=(Array.isArray(d.owned)?d.owned:[]).filter(i=>Number.isInteger(i)&&i>=0&&i<26);if(!d.owned.length)d.owned=DEF().owned;
  if(!Number.isInteger(d.p)||!d.owned.includes(d.p))d.p=d.owned[0];
  d.hist=(Array.isArray(d.hist)?d.hist:[]).filter(h=>h&&num(h.score)&&typeof h.ch==='string'&&Number.isInteger(h.mon)&&h.mon>=0&&h.mon<26&&num(h.t));
  if(typeof d.best!=='object'||!d.best)d.best={};if(typeof d.mon!=='object'||!d.mon)d.mon={};
  for(const k in d.mon){const m=d.mon[k];if(!m||!Number.isInteger(m.lv)||m.lv<1||m.lv>30||!num(m.xp)||m.xp<0)delete d.mon[k]}
  if(typeof d.wallet!=='object'||!d.wallet)d.wallet=DEF().wallet;d.wallet=Object.assign(DEF().wallet,d.wallet);
  if(!num(d.exp))d.exp=0;if(!d.daily||typeof d.daily!=='object'||!Array.isArray(d.daily.ms))d.daily=null;
  if(d.lastScore!=null&&!num(d.lastScore))d.lastScore=null;
  sanitizeMv(d);   // わざ・アイテム（ふるい セーブには ないので あとで ちゅうせん）
})(D);
const S={owned:new Set(D.owned),best:D.best,p:D.p,e:6,php:0,ehp:0,pmax:1,emax:1,pl:1,el:1,pw:1,pp:[0,0,0],rv:{p:false,e:false},busy:false,done:false,ev:null,
  hist:D.hist,daily:D.daily,wallet:D.wallet,exp:D.exp,mon:D.mon,stats:D.stats,secret:D.secret,lastScore:D.lastScore,seen:D.seen,set:D.set,mv:D.mv,items:D.items,cat:'hira',ch:'あ',lt:'mission'};
function save(){syncMoves();try{localStorage.setItem(KEY,JSON.stringify({owned:[...S.owned],best:S.best,p:S.p,hist:S.hist,daily:S.daily,wallet:S.wallet,exp:S.exp,mon:S.mon,stats:S.stats,secret:S.secret,lastScore:S.lastScore,seen:S.seen,set:S.set,mv:S.mv,items:S.items}))}catch(e){}}
window.addEventListener('pagehide',()=>save());document.addEventListener('visibilitychange',()=>{if(document.hidden)save()});
function resetAll(){try{localStorage.removeItem(KEY)}catch(e){}const d=DEF();Object.assign(S,{owned:new Set(d.owned),best:d.best,p:d.p,hist:d.hist,daily:null,wallet:d.wallet,exp:0,mon:d.mon,stats:d.stats,secret:d.secret,lastScore:null,seen:false,set:d.set,mv:{},items:d.items,ev:null});ensureDaily();save();applySet()}

/* ===== モンスターのつよさ・せいちょう ===== */
const hpOf=(i,l)=>30+12*(i+1)+5*(l-1),atOf=(i,l)=>4+3*(i+1)+2*(l-1);   // ランクの つよさ + せいちょう(Lvごとに HP+5 / こうげき+2)
const lvOf=i=>(S.mon[i]&&S.mon[i].lv)||1,xpOf=i=>(S.mon[i]&&S.mon[i].xp)||0,need=l=>20+10*l,LVMAX=30;
const enemyLv=e=>e===25?30:1+Math.floor(e/3);
function giveExp(i,amt){   // けいけんち かくとく → レベルアップの リストを かえす
  const m=S.mon[i]||(S.mon[i]={lv:1,xp:0}),ups=[];m.xp+=amt;
  while(m.lv<LVMAX&&m.xp>=need(m.lv)){m.xp-=need(m.lv);m.lv++;const k=LVL.indexOf(m.lv);ups.push({lv:m.lv,hp:5,atk:2,skill:k>0?MOVES[ensureMv(i).eq[k]].name:null})}
  if(m.lv>=LVMAX)m.xp=0;save();return ups;
}
/* ===== ④ オルジア かいほうシステム ===== */
const UNLOCK={dex:25,hi95:3,claims:5};
function secretConds(){const n=[...Array(25).keys()].filter(i=>S.owned.has(i)).length;return[
  {t:'ずかん 25たいを コンプリート',v:n+'/25',ok:n>=UNLOCK.dex},
  {t:'95てんいじょうを 3かい',v:Math.min(S.stats.hi95,UNLOCK.hi95)+'/'+UNLOCK.hi95,ok:S.stats.hi95>=UNLOCK.hi95},
  {t:'ミッションを '+UNLOCK.claims+'かい たっせい',v:Math.min(S.stats.claims,UNLOCK.claims)+'/'+UNLOCK.claims,ok:S.stats.claims>=UNLOCK.claims}]}
function checkUnlock(){if(S.secret.unlocked)return;if(secretConds().every(c=>c.ok)){S.secret.unlocked=true;S.secret.pending=true;save()}}
function maybeAwake(){if(!S.secret.pending||$('#birth').classList.contains('on'))return;S.secret.pending=false;save();showAwake()}

/* ================= デイリーミッション ================= */
const MPOOL=[
 {k:'eval',n:3,t:'もじを 3かい ひょうかする',r:['coin',30]},
 {k:'eval',n:5,t:'もじを 5かい ひょうかする',r:['coin',60]},
 {k:'hi70',n:1,t:'70てんいじょうを とる',r:['egg',1]},
 {k:'hi90',n:1,t:'90てんいじょうを とる',r:['pt',30]},
 {k:'new',n:1,t:'あたらしい モンスターを 1たい ゲットする',r:['egg',1]},
 {k:'win',n:1,t:'バトルに 1かい かつ',r:['coin',40]},
 {k:'win',n:2,t:'バトルに 2かい かつ',r:['pt',20]},
 {k:'chars',n:2,t:'ちがう もじを 2しゅるい れんしゅうする',r:['pt',15]}];
const RW={coin:'コイン',egg:'たまご',pt:'ずかんポイント'};
const today=()=>{const d=new Date();return d.getFullYear()+'-'+(d.getMonth()+1)+'-'+d.getDate()};
function ensureDaily(){
  if(S.daily&&S.daily.date===today()&&S.daily.prog&&Array.isArray(S.daily.claimed)&&S.daily.ms.length===3&&S.daily.ms.every(i=>MPOOL[i]))return;
  const pool=MPOOL.map((m,i)=>i).sort(()=>Math.random()-.5),pick=[],used={};
  for(const i of pool){if(!used[MPOOL[i].k]&&pick.length<3){used[MPOOL[i].k]=1;pick.push(i)}}
  S.daily={date:today(),ms:pick,prog:{eval:0,hi70:0,hi90:0,new:0,win:0,chars:[]},claimed:[]};save();
}
const mprog=m=>m.k==='chars'?S.daily.prog.chars.length:(S.daily.prog[m.k]||0);
function bump(k,v=1){ensureDaily();S.daily.prog[k]=(S.daily.prog[k]||0)+v;save()}
function addChar(c){ensureDaily();if(!S.daily.prog.chars.includes(c))S.daily.prog.chars.push(c);save()}
function claim(n){ensureDaily();const m=MPOOL[S.daily.ms[n]];if(!m||mprog(m)<m.n||S.daily.claimed.includes(n))return;
  S.daily.claimed.push(n);S.stats.claims++;checkUnlock();S.wallet[m.r[0]]=(S.wallet[m.r[0]]||0)+m.r[1];save();toast(RW[m.r[0]]+' +'+m.r[1]+' を もらった！');renderLog();home();maybeAwake()}



/* ================= エフェクトライブラリ(CSSアニメ) ================= */
const fx={
  el(p,cls,x,y,html,dur,vars){const e=document.createElement('div');e.className='fx '+cls;if(x!=null){e.style.left=typeof x==='string'?x:x+'px';e.style.top=y+'px'}
    if(html!=null)e.innerHTML=html;if(vars)for(const k in vars)e.style.setProperty(k,vars[k]);p.appendChild(e);setTimeout(()=>e.remove(),dur||1200);return e},
  shock(p,x,y,c){fx.el(p,'shock',x,y,null,700,{'--c':c||'#fff'})},                       // 衝撃波
  kira(p,x,y,n=6){for(let i=0;i<n;i++)fx.el(p,'kira',x,y,'✦',1000,{'--dx':(Math.random()*120-60)+'px','--dy':(Math.random()*120-70)+'px'})},   // キラキラ
  smoke(p,x,y,n=5){for(let i=0;i<n;i++)fx.el(p,'smoke',x+Math.random()*30-15,y+Math.random()*16-8,null,1000,{'--dx':(Math.random()*70-35)+'px'})},    // 煙
  flash(p,c){fx.el(p,'flashx',null,null,null,600,{'--c':c||'#fff'})},                    // フラッシュ
  shake(el){el.classList.remove('shk');void el.offsetWidth;el.classList.add('shk');setTimeout(()=>el.classList.remove('shk'),480)},   // 画面揺れ
  dmg(p,x,y,t,cls){x=Math.max(64,Math.min((p.clientWidth||378)-64,x));fx.el(p,'dmg '+(cls||''),x,y,t,1100)},                                // ダメージ数字
  burst(p,x,y,n=14){for(let i=0;i<n;i++){const a=Math.random()*6.283,r=50+Math.random()*80;fx.el(p,'pt',x,y,null,1000,{'--dx':Math.cos(a)*r+'px','--dy':Math.sin(a)*r+'px','--c':['#ffd45a','#fff','#8fd3ff','#ffb3d9'][i%4]})}},   // 光の粒
  confetti(p,n=36){const cs=['#E8772E','#3E8BD0','#4E9A5B','#E2A91B','#D6453D','#8E5BC9'];for(let i=0;i<n;i++)fx.el(p,'conf',Math.random()*100+'%',-14,null,3800,{'--c':cs[i%6],'--dx':(Math.random()*80-40)+'px','--d':Math.random()*.8+'s','--t':(1.8+Math.random()*1.2)+'s'})}  // 紙吹雪
};

/* ================= きょうつう ================= */
let tt;function toast(m){const t=$('#toast');t.textContent=m;t.classList.add('on');clearTimeout(tt);tt=setTimeout(()=>t.classList.remove('on'),1800)}
function go(n){if(S.busy&&!S.leave&&n!=='battle'&&$('#battle').classList.contains('on')){toast('バトルちゅうだよ！');return}
  $$('.scr').forEach(s=>s.classList.toggle('on',s.id===n));$$('#tabs button').forEach(b=>b.classList.toggle('on',b.dataset.t===n));({home:home,dex:dex,log:renderLog,settings:renderSettings,enemy:map}[n]||(()=>{}))();if(n!=='battle')maybeAwake()}
function badge(i){const t=T[ti(i)];return elTag(i)+'<b style="background:'+t[1]+'">'+t[0]+' '+star(i)+'</b>Lv.'+lvOf(i)}
function home(){ensureDaily();const i=S.p,t=T[ti(i)],l=lvOf(i);$('#himg').src=IMG[i];$('#hs').style.background=t[2];$('#hn').textContent=N[i];$('#hb').innerHTML=badge(i);
  $('#hhp').style.width=hpOf(i,l)/hpOf(MAXI,LVMAX)*100+'%';$('#hat').style.width=atOf(i,l)/atOf(MAXI,LVMAX)*100+'%';
  $('#hxp').style.width=(l>=LVMAX?100:xpOf(i)/need(l)*100)+'%';$('#hxl').textContent='Lv.'+l;$('#hxt').textContent=l>=LVMAX?'MAX':xpOf(i)+' / '+need(l)+' EXP';
  $('#cnt').textContent='あつめた '+S.owned.size+' / '+N.length;if(!$('#elmini').firstChild)$('#elmini').innerHTML=elDiagram(false)+'<b>あいしょう</b>';
  const dn=S.daily.ms.filter(m=>mprog(MPOOL[m])>=MPOOL[m].n).length;$('#mbtn').textContent='ミッション '+dn+'/3';
  $('#wal').innerHTML='<span><i class="ic coin"></i>'+(S.wallet.coin||0)+'</span><span><i class="ic egg"></i>'+(S.wallet.egg||0)+'</span><span><i class="ic pt">★</i>'+(S.wallet.pt||0)+'</span>'}

/* ================= ⑪ せってい・おと ================= */
const SND_VOL=3.5;   // おとの おおきさ（1＝もとの おおきさ。おおきく したいときは この かずを ふやす）
const Snd={c:null,t:null,i:0,ctx(){if(!this.c){const A=window.AudioContext||window.webkitAudioContext;if(A)try{this.c=new A();const m=this.c.createGain(),k=this.c.createDynamicsCompressor();m.gain.value=SND_VOL;k.threshold.value=-10;k.knee.value=6;k.ratio.value=8;m.connect(k);k.connect(this.c.destination);this.m=m}catch(e){}}if(this.c&&this.c.state==='suspended')this.c.resume();return this.c},
 tone(f,d,ty,v,at){const c=this.ctx();if(!c)return;const o=c.createOscillator(),g=c.createGain(),t=c.currentTime+(at||0);o.type=ty||'sine';o.frequency.setValueAtTime(f,t);g.gain.setValueAtTime(0,t);g.gain.linearRampToValueAtTime(v||.06,t+.01);g.gain.exponentialRampToValueAtTime(.0001,t+d);o.connect(g);g.connect(this.m||c.destination);o.start(t);o.stop(t+d+.02)},
 sfx(n){if(!S.set.sfx)return;const T=(f,d,ty,v,a)=>this.tone(f,d,ty,v,a);const m={tap:()=>T(880,.08,'sine',.04),hit:()=>{T(180,.15,'sawtooth',.07);T(90,.2,'square',.04,.03)},crit:()=>{T(220,.12,'sawtooth',.09);T(660,.2,'square',.06,.06);T(990,.25,'triangle',.06,.12)},miss:()=>T(300,.2,'sine',.05),win:()=>[523,659,784,1047].forEach((f,k)=>T(f,.25,'triangle',.07,k*.12)),lose:()=>[392,330,262].forEach((f,k)=>T(f,.3,'sine',.06,k*.2)),lvup:()=>[523,659,784,988,1319].forEach((f,k)=>T(f,.22,'square',.04,k*.09)),born:()=>[1047,1319,1568,2093].forEach((f,k)=>T(f,.3,'sine',.05,k*.1)),power:()=>{T(330,.3,'sawtooth',.05);T(660,.4,'triangle',.06,.1)},quiz:()=>{T(784,.12,'sine',.05);T(988,.18,'sine',.05,.1)},ok:()=>{T(784,.1,'sine',.06);T(1175,.2,'sine',.06,.1)},ng:()=>T(200,.25,'square',.04)};try{(m[n]||(()=>{}))()}catch(e){}},
 bgm(on){clearInterval(this.t);this.t=null;if(!on)return;const sc=[523,587,659,784,880,784,659,587];this.t=setInterval(()=>{if(S.set.bgm)this.tone(sc[this.i++%sc.length]/2,.5,'sine',.02)},450)}};
function applySet(){document.body.classList.toggle('short',!!S.set.short);document.body.classList.toggle('noshake',!S.set.shake);Snd.bgm(!!S.set.bgm)}
const SETS=[['bgm','BGM','たのしい おんがくを ながすよ'],['sfx','こうかおん','こうげきや ファンファーレの おと'],['short','えんしゅつ たんしゅく','アニメを はやく するよ'],['shake','がめんゆれ','バトルで がめんが ゆれるよ']];
function renderSettings(){
  $('#sbody').innerHTML=(STORE_OK?'':'<div class="warn" style="margin-bottom:10px"><div>このブラウザでは きろくが ほぞんされません</div></div>')+SETS.map(a=>'<div class="srow"><div><b>'+a[1]+'</b><small>'+a[2]+'</small></div><button class="sw'+(S.set[a[0]]?' on':'')+'" role="switch" aria-checked="'+!!S.set[a[0]]+'" aria-label="'+a[1]+'" data-set="'+a[0]+'"><i></i></button></div>').join('')
   +'<button class="btn blue" id="aboutb2" style="margin:14px 0 0;width:100%">このゲームについて</button>'
   +'<div class="srow dng"><div><b>データリセット</b><small>れんしゅうの きろくや なかまを ぜんぶ けすよ</small></div><button class="btn run" id="rst1" style="padding:8px 14px;font-size:14px">けす</button></div>';
}

/* ================= ⑫ このゲームについて(はじめて ひらいたとき) ================= */
function showAbout(){$('#abi0').src=IMG[0];$('#abi1').src=IMG[10];$('#abi2').src=IMG[23];$('#about').hidden=false;$('#abgo').focus({preventScroll:true})}
function closeAbout(){$('#about').hidden=true;if(!S.seen){S.seen=true;save()}}

/* ================= ④ ひみつの モンスターが めざめた！ ================= */
function showAwake(){
  $('#awimg').src=IMG[25];$('#awake').hidden=false;Snd.sfx('born');
  setTimeout(()=>{const a=$('#awake');fx.confetti(a,50);fx.kira(a,190,300,14)},1900);
  $('#awgo').focus({preventScroll:true});
}

/* ================= ① れんしゅうもじ ================= */
function renderChars(){$$('#cseg button').forEach(b=>b.classList.toggle('on',b.dataset.c===S.cat));
  $('#clist').innerHTML=CH[S.cat].map(c=>'<button data-ch="'+c+'" class="'+(c===S.ch?'on':'')+'" aria-pressed="'+(c===S.ch)+'">'+c+'</button>').join('');$('#pch').textContent=S.ch}
$('#cseg').onclick=e=>{const b=e.target.closest('button');if(!b)return;S.cat=b.dataset.c;if(!CH[S.cat].includes(S.ch))S.ch=CH[S.cat][0];renderChars()};
$('#clist').onclick=e=>{const b=e.target.closest('button');if(!b)return;S.ch=b.dataset.ch;renderChars()};

/* ================= 写真 → 評価 ================= */
const OK=['image/jpeg','image/png','image/jpg'];
const showErr=t=>$('#err').textContent=t||'';
function resetResult(){S.ev=null;$('#result').hidden=true;$('#pv').hidden=true;$('#hatch').disabled=true}
function loadFile(f){
  showErr('');if(!f)return;
  if(!OK.includes(f.type)&&!/\.(jpe?g|png)$/i.test(f.name)){showErr('jpg か png の しゃしんを えらんでね');return}
  const url=URL.createObjectURL(f);runEval(url,()=>URL.revokeObjectURL(url));
}
function runEval(src,done){
  resetResult();const im=new Image(),ch=S.ch;
  im.onload=async()=>{
    $('#drop0').hidden=true;$('#prev').src=src;$('#prev').hidden=false;$('#busy').hidden=false;$('#res').textContent='';
    try{showResult(await evaluateHandwriting(im),ch)}catch(e){showErr('よみとれなかったよ。もういちど ためしてね')}
    $('#busy').hidden=true;done&&done();
  };
  im.onerror=()=>{showErr('がぞうを ひらけなかったよ。べつの しゃしんを えらんでね');done&&done()};
  im.src=src;
}
const barCol=v=>v>=80?'#4E9A5B':v>=50?'#E2A91B':'#E8772E';
const reasonOf=v=>v>=80?'よくできているよ！':v>=50?'あと すこしだよ':'もっと れんしゅうしよう';
/* ① かきなおし ひかく(まえの けっかと くらべる) */
const IMPV={shape:['かたちが おてほんに ちかづいたよ','かたちが すこし くずれたよ'],balance:['まえより ひだりみぎの バランスが よくなったよ','バランスが すこし くずれたよ'],size:['もじの おおきさが あんていしたよ','おおきさが ふあんていに なったよ'],care:['ていねいさが アップ！','ていねいさが すこし さがったよ']};
function compareHTML(prev,score,dt){
  const df=score-prev.score,cls=df>0?'up':df<0?'dn':'eq',head=df>0?'＋'+df+'点アップ！':df<0?'−'+(-df)+'点ダウン…':'おなじ てんすう！';let msg,pts='';
  if(prev.d){const g=ITEMS.map(a=>[a,dt[a[0]]-prev.d[a[0]]]);
    if(df>0){const b=g.reduce((a,c)=>c[1]>a[1]?c:a);msg=b[1]>=3?b[0][1]+'が よくなったよ！':'ぜんたいが すこしずつ よくなったよ！'}
    else{const w=g.reduce((a,c)=>c[1]<a[1]?c:a);msg=df<0?w[0][1]+'を もういちど いしきして みよう！':'つぎは '+ITEMS.reduce((a,b)=>dt[b[0]]<dt[a[0]]?b:a)[1]+'を いしきして みよう！'}
    const ch=g.filter(x=>Math.abs(x[1])>=3).sort((a,b)=>Math.abs(b[1])-Math.abs(a[1])).slice(0,3);
    pts='<div class="cmpp"><b>かいぜん ポイント</b>'+(ch.length?ch.map(x=>'<div class="'+(x[1]>0?'pg':'pn')+'">'+(x[1]>0?'＋':'−')+' '+IMPV[x[0][0]][x[1]>0?0:1]+'（'+(x[1]>0?'＋':'−')+Math.abs(x[1])+'）</div>').join(''):'<div class="pe">ぜんたいてきに おなじくらいだよ</div>')+'</div>';
  }else msg=df>0?'まえより じょうずに なったよ！':'もういちど ていねいに かいてみよう！';
  return '<div class="cmpr"><div><small>まえ</small><b>'+prev.score+'点</b></div><div class="arw">→</div><div><small>こんかい</small><b>'+score+'点</b></div></div><div class="cmpm '+cls+'">'+head+'</div><div class="cmpt">'+msg+'</div>'+pts;
}
function showResult(r,ch){
  const score=Math.max(0,Math.min(100,Math.round(r.score))),i=idxOf(score),rk=rankFor(score),dt=r.detail||{shape:score,balance:score,size:score,care:score};
  const prev=S.hist.slice().reverse().find(x=>x.ch===ch);       // おなじ もじの まえの きろく
  const rec={t:Date.now(),ch,score,mon:i,got:false,d:dt};S.hist.push(rec);if(S.hist.length>300)S.hist.shift();
  S.ev={score,i,ch,comment:r.comment,detail:dt,rec};S.lastScore=score;               // ⑤ ことばパワーの もと
  bump('eval');if(score>=70)bump('hi70');if(score>=90)bump('hi90');if(score>=95)S.stats.hi95++;addChar(ch);checkUnlock();save();
  $('#result').hidden=false;$('#rrk').textContent=rk[0]+'  '+rk[1];$('#rrk').style.background=rk[2];$('#rst').textContent=scoreStars(score);
  const wn=$('#warn');wn.hidden=!(r.warnings&&r.warnings.length);wn.innerHTML=(r.warnings||[]).map(t=>'<div>'+t+'</div>').join('');
  $('#dets').innerHTML=ITEMS.map(a=>'<div class="dr"><div class="dl"><b>'+a[1]+'</b><small>'+IDESC[a[0]]+'</small></div><div class="dm"><div class="bar"><i data-w="'+dt[a[0]]+'" style="width:0;background:'+barCol(dt[a[0]])+'"></i></div><small class="rs">'+reasonOf(dt[a[0]])+'</small></div><b class="dv">'+dt[a[0]]+'点</b></div>').join('');
  const why=r.why&&r.why.length?r.why:['てんすうは、4つの こうもくを あわせて きめました。'];
  $('#why').innerHTML='<b>なぜ この てんすう？</b><ul>'+why.map(t=>'<li>'+t+'</li>').join('')+'</ul>';
  const cm=$('#cmp');cm.hidden=!prev;if(prev)cm.innerHTML=compareHTML(prev,score,dt);
  requestAnimationFrame(()=>requestAnimationFrame(()=>$$('#dets i').forEach(b=>b.style.width=b.dataset.w+'%')));
  $('#tbub').textContent=r.comment;
  const el=$('#rsc'),t0=performance.now();(function tick(t){const p=Math.min(1,(t-t0)/700);el.textContent=Math.round(score*p);if(p<1)requestAnimationFrame(tick)})(t0);
  const pv=$('#pv');pv.hidden=false;pv.style.background=T[ti(i)][2];$('#pvi').src=IMG[i];$('#pvt').innerHTML='どんな なかまが うまれるかな？<br><span style="color:'+T[ti(i)][1]+'">'+T[ti(i)][0]+' '+scoreStars(score)+'</span>';
  $('#hatch').disabled=false;$('#res').textContent='「モンスターを うみだす！」を おしてね';
  setTimeout(()=>{$('#pbody').scrollTop=$('#result').offsetTop-8},60);
}
$('#ffile').onchange=e=>{loadFile(e.target.files[0]);e.target.value=''};
$('#fcam').onchange=e=>{loadFile(e.target.files[0]);e.target.value=''};
function sample(kind){   // テスト用サンプル。選んだ もじを かいた 画像を作る(けいこくの れいも ある)
  const c=document.createElement('canvas');c.width=c.height=300;const x=c.getContext('2d');let s=11;const rnd=()=>(s=(s*16807)%2147483647)/2147483647;
  x.fillStyle=kind==='bad'?'#e9e4d8':'#fff';x.fillRect(0,0,300,300);x.textAlign='center';x.textBaseline='middle';const f='"Noto Sans CJK JP","Hiragino Sans",sans-serif';
  if(kind==='good'||kind==='dark'||kind==='blur'){if(kind==='blur'&&'filter' in x)x.filter='blur(6px)';x.fillStyle='#111';x.font='900 190px '+f;x.fillText(S.ch,150,155);x.filter='none';if(kind==='dark'){x.fillStyle='rgba(20,20,30,.82)';x.fillRect(0,0,300,300)}}
  else if(kind==='mid'){x.fillStyle='#666';x.font='700 120px '+f;x.fillText(S.ch,205,205)}
  else if(kind==='tiny'){x.fillStyle='#111';x.font='900 22px '+f;x.fillText(S.ch,150,150)}
  else if(kind==='cut'){x.fillStyle='#111';x.font='900 250px '+f;x.fillText(S.ch,215,150)}
  else{x.strokeStyle='#8a8a8a';x.lineWidth=2;for(let k=0;k<70;k++){x.beginPath();const a=rnd()*300,b=rnd()*300;x.moveTo(a,b);x.lineTo(a+(rnd()-.5)*60,b+(rnd()-.5)*60);x.stroke()}
    x.fillStyle='#999';x.font='500 70px '+f;x.fillText(S.ch,70,80)}
  return c.toDataURL('image/png');
}
$$('[data-sample]').forEach(b=>b.onclick=()=>{showErr('');runEval(sample(b.dataset.sample))});

/* ================= ④ モンスター誕生 ================= */
let bt=[];const later=(f,ms)=>bt.push(setTimeout(f,ms));
$('#hatch').onclick=()=>{
  const ev=S.ev;if(!ev)return;const i=ev.i,nw=!S.owned.has(i);
  S.owned.add(i);S.best[i]=Math.max(S.best[i]||0,ev.score);if(i>S.p)S.p=i;      // 図鑑へ自動登録
  if(ev.rec)ev.rec.got=true;if(nw)bump('new');checkUnlock();save();Snd.sfx('born');
  showBirth(ev,nw);
  $('#hatch').disabled=true;S.ev=null;$('#res').innerHTML=nw?'<b style="color:#E8772E">'+N[i]+'</b> が ずかんに のったよ！':N[i]+'は もう なかまだよ！';
};
function showBirth(ev,nw){
  const i=ev.i,b=$('#birth');bt.forEach(clearTimeout);bt=[];
  $('#bchar').textContent=ev.ch;$('#bimg').src=IMG[i];$('#bsil').src=IMG[i];
  $('#bst').textContent=scoreStars(ev.score);$('#bn').textContent=N[i];$('#bs').innerHTML=elTag(i,true)+EL[ELM[i]][0]+'ぞくせい　スコア：'+ev.score;
  $('#bmsg').innerHTML=nw?N[i]+' が<br>なかまに なった！':N[i]+'は もう なかまだよ！';
  $('#tip').innerHTML='<h4>このもじの ポイント <big>「'+ev.ch+'」</big></h4><ul>'+(TIPS[ev.ch]||[]).map(t=>'<li>'+t+'</li>').join('')+'</ul>';
  $('#bparts').innerHTML=Array.from({length:18},(_,k)=>{const a=k/18*6.283+Math.random()*.3,r=80+Math.random()*70;return '<i class="bp" style="--dx:'+Math.round(Math.cos(a)*r)+'px;--dy:'+Math.round(Math.sin(a)*r)+'px;animation-delay:'+(.85+Math.random()*.25)+'s"></i>'}).join('');
  b.querySelectorAll('.sp,.fx').forEach(e=>e.remove());
  [[12,10],[84,8],[6,40],[90,36]].forEach((p,k)=>{const s=document.createElement('span');s.className='sp';s.textContent='★';s.style.cssText='left:'+p[0]+'%;top:'+p[1]+'%;animation-delay:'+k*.2+'s';b.appendChild(s)});
  b.classList.toggle('isnew',nw);b.classList.toggle('short',!!S.set.short);b.classList.add('on');b.scrollTop=0;
  const w=$('#bbt');w.classList.add('wait');
  later(()=>{if(nw){const r=$('.bwrap').getBoundingClientRect(),q=b.getBoundingClientRect();fx.confetti(b,46);fx.kira(b,r.left-q.left+r.width/2,r.top-q.top+r.height/2,12);fx.shock(b,r.left-q.left+r.width/2,r.top-q.top+r.height/2,'#fff')}},S.set.short?700:2150);
  later(()=>{w.classList.remove('wait');$('#bdex').focus({preventScroll:true})},S.set.short?1400:3600);
}
function closeBirth(){bt.forEach(clearTimeout);bt=[];$('#birth').classList.remove('on');maybeAwake()}
$('#bclose').onclick=()=>{closeBirth();$('#hatch').focus()};
$('#bdex').onclick=()=>{closeBirth();go('dex')};

/* ================= ずかん ================= */
/* ぞくせいの あいしょう図（ホームの みぎうえ ／ ポップアップ ／ ずかん で きょうつう）
   水→火→木→雷→水 の ぐるぐる（ひだりから とけいまわり）＋ 光⇔闇。マークは elBadge を そのまま つかう */
const ELARC={water:'#1F6CB8',fire:'#C93A12',wood:'#2E7D3A',thunder:'#E2B300',light:'#E2A91B',dark:'#5A3A96'};
let elUid=0;
function elDiagram(big){
  const u='ea'+(elUid++),R=36,ring=['water','fire','wood','thunder'],ang=[180,270,0,90],gap=big?26:30,
    pt=a=>[50+R*Math.cos(a*Math.PI/180),50+R*Math.sin(a*Math.PI/180)],f=n=>n.toFixed(1),
    mk=c=>'<marker id="'+u+c.slice(1)+'" viewBox="0 0 10 10" refX="6" refY="5" markerWidth="4" markerHeight="4" orient="auto-start-reverse"><path d="M0 0L10 5L0 10z" fill="'+c+'"/></marker>',
    used=[...new Set(Object.values(ELARC))];
  let svg='<svg class="elsv" viewBox="0 0 100 100" aria-hidden="true"><defs>'+used.map(mk).join('')+'</defs>';
  ring.forEach((k,j)=>{const a=pt(ang[j]+gap),b=pt(ang[j]+90-gap),c=ELARC[k];
    svg+='<path d="M'+f(a[0])+' '+f(a[1])+'A'+R+' '+R+' 0 0 1 '+f(b[0])+' '+f(b[1])+'" fill="none" stroke="'+c+'" stroke-width="'+(big?4:5)+'" stroke-linecap="round" marker-end="url(#'+u+c.slice(1)+')"/>'});
  svg+='</svg>';
  const pos=ring.map((k,j)=>{const p=pt(ang[j]);return '<span class="eln" style="left:'+f(p[0])+'%;top:'+f(p[1])+'%">'+elBadge(k)+'</span>'}).join('');
  const ld='<div class="elld">'+elBadge('light')+'<svg viewBox="0 0 40 12" aria-hidden="true"><defs>'+mk(ELARC.light).replace('id="'+u,'id="'+u+'l')+mk(ELARC.dark).replace('id="'+u,'id="'+u+'d')+'</defs><line x1="7" y1="6" x2="33" y2="6" stroke="'+ELARC.dark+'" stroke-width="3" marker-start="url(#'+u+'l'+ELARC.light.slice(1)+')" marker-end="url(#'+u+'d'+ELARC.dark.slice(1)+')"/></svg>'+elBadge('dark')+'</div>';
  return '<div class="eldg'+(big?' eldg-l':'')+'"><div class="elring">'+svg+pos+'</div>'+ld+'</div>'}
const elNote=()=>'<p>やじるしの さきの あいてに つよい！ ダメージ '+ELX.strong+'ばい（ぎゃくだと '+ELX.weak+'ばい）<br>光と 闇は おたがいに つよい！<br>わざと モンスターの ぞくせいが おなじだと「属性一致」で '+STAB+'ばい！</p>';
function showElPop(){$('#elpopb').innerHTML=elDiagram(true)+elNote();$('#elpop').hidden=false;$('#elpx').focus({preventScroll:true})}
/* ぞくせいの あいしょう表（ずかんの いちばん うえ） */
function elChart(){
  return '<details class="elc"><summary>ぞくせいの あいしょう</summary>'+elDiagram(true)+elNote()+'</details>'}
function dex(){$('#dc').textContent=S.owned.size+' / '+N.length;let h=elChart();T.forEach((t,k)=>{h+='<div class="tier" style="background:'+t[2]+'"><div class="th" style="background:'+t[1]+'"><span>'+t[0]+' '+'★'.repeat(Math.min(5,k+1))+'</span><span>'+t[3]+'</span></div><div class="g">';for(let i=k*5;i<Math.min(k*5+5,N.length);i++){const o=S.owned.has(i);h+='<button class="c'+(o?'':' lock')+'" data-i="'+i+'" style="background:#ffffffb0" aria-label="'+(i+1)+' '+(o?N[i]:'まだ であっていない')+'"><img src="'+IMG[i]+'" alt="">'+(o?elTag(i):'')+(i+1)+'</button>'}h+='</div></div>'});$('#dl').innerHTML=h}
function sheet(i){
  const o=S.owned.has(i),t=T[ti(i)],d=DEX[i],ab=AB_T[AB[i]],lv=lvOf(i),s=$('#sheet');s.classList.add('on');
  let h='<button class="sx" id="sx" aria-label="とじる">×</button>'
   +'<div class="sh1"><img src="'+IMG[i]+'" alt="" style="background:'+t[2]+(o?'':';filter:brightness(0);opacity:.3')+'"><div style="flex:1"><div style="font-weight:900;font-size:22px;color:var(--brown)">'+(o?N[i]:'？？？？')+'</div><div class="sbg">'+badge(i)+'</div><div style="font-size:12px;font-weight:700">No.'+(i+1)+(S.best[i]!=null?' ／ さいこうスコア '+S.best[i]:'')+'</div></div></div>';
  if(o){
    h+='<div class="sst"><span>HP<b>'+hpOf(i,lv)+'</b></span><span>こうげき<b>'+atOf(i,lv)+'</b></span><span>ランク<b style="font-size:14px;color:'+t[1]+'">'+t[0]+'</b></span></div>'
     +'<div class="xpbox sxp"><div class="xpl"><b>Lv.'+lv+'</b><span>'+(lv>=LVMAX?'MAX':xpOf(i)+' / '+need(lv)+' EXP')+'</span></div><div class="bar"><i style="width:'+(lv>=LVMAX?100:xpOf(i)/need(lv)*100)+'%;background:#3E8BD0"></i></div></div>'
     +'<p class="sdesc">'+d[0]+'</p>'
     +(()=>{const k=ELM[i],e=EL[k],nm=x=>EL[x][0]+'（'+EL[x][1]+'）',st=ELS[k],wk=elWeak(k),mutual=st.length===1&&wk.length===1&&st[0]===wk[0];return '<div class="sel" style="background:'+e[3]+'"><b style="color:'+e[2]+'">'+e[0]+'ぞくせい（'+e[1]+'）</b>'+(mutual?nm(st[0])+'と おたがいに つよい！（あたえる ダメージも うける ダメージも '+ELX.strong+'ばい）':'とくい：'+(st.map(nm).join('・')||'なし')+'　にがて：'+(wk.map(nm).join('・')||'なし'))+'</div>'})()
     +'<div class="sab"><b>とくせい「'+ab[0]+'」</b>'+ab[1]+'</div>'
     +movesSheetHTML(i);   // わざ（moves.js）
  }else if(i===25){
    h+='<p class="sdesc"><b>うらボス「オルジア」</b><br>ひみつの じょうけんを ぜんぶ みたすと、めざめるよ！<br>'+secretConds().map(c=>(c.ok?'✔ ':'・ ')+c.t+'（'+c.v+'）').join('<br>')+(S.secret.unlocked?'<br><b>めざめた！ ぼうけんの マップで たたかおう！</b>':'')+'</p>';
  }else h+='<p class="sdesc">まだ であって いないよ。すきな もじを かくと あえるかも！（'+(i*4)+'〜'+(i*4+3)+'てん）</p>';
  h+='<div class="skv"><div>すきな もじ<b>'+d[1]+'</b></div><div>せいそくち<b style="font-size:13px">'+d[2]+'</b></div></div>'+(o?'<button class="btn gold" id="mate">あいぼうに する</button>':'');
  s.innerHTML=h;$('#sx').onclick=()=>s.classList.remove('on');
  const m=$('#mate');if(m)m.onclick=()=>{S.p=i;save();s.classList.remove('on');go('home')}
}

/* ================= きろく(ミッション・グラフ・れきし) ================= */
const fmt=t=>{const d=new Date(t),z=n=>(n<10?'0':'')+n;return (d.getMonth()+1)+'/'+d.getDate()+' '+z(d.getHours())+':'+z(d.getMinutes())};
function renderLog(){
  ensureDaily();$$('#lseg button').forEach(b=>b.classList.toggle('on',b.dataset.lt===S.lt));
  $('#lw').textContent=S.hist.length+'かい';
  $('#lbody').innerHTML=S.lt==='mission'?missionHTML():S.lt==='graph'?graphHTML():histHTML();
}
function missionHTML(){
  const w=S.wallet,rw=(r)=>'<i class="ic '+(r[0]==='pt'?'pt">★':r[0]+'">')+'</i> '+RW[r[0]]+(r[0]==='pt'?' +':' ×')+r[1];
  let h='<div class="wal" style="margin:0 0 10px"><span><i class="ic coin"></i>'+(w.coin||0)+'</span><span><i class="ic egg"></i>'+(w.egg||0)+'</span><span><i class="ic pt">★</i>'+(w.pt||0)+'</span></div><div style="font-weight:900;font-size:15px;margin:0 0 8px;color:var(--brown)">きょうの ミッション</div>';
  S.daily.ms.forEach((mi,n)=>{const m=MPOOL[mi],p=Math.min(m.n,mprog(m)),ok=p>=m.n,cl=S.daily.claimed.includes(n);
    h+='<div class="mis'+(ok?' done':'')+'"><div class="mt">'+m.t+'</div><div class="mrow"><div class="bar"><i style="width:'+p/m.n*100+'%;background:'+(ok?'#E2A91B':'#3E8BD0')+'"></i></div><small>'+p+' / '+m.n+'</small></div><div class="mrw"><span>ごほうび：'+rw(m.r)+'</span>'
     +(cl?'<span style="color:#4E9A5B;font-weight:900">うけとった！</span>':'<button class="btn '+(ok?'gold':'run')+'" data-claim="'+n+'" '+(ok?'':'disabled')+'>うけとる</button>')+'</div></div>'});
  return h+'<div class="hint" style="margin:6px 0 0">ミッションは まいにち あたらしく なるよ</div>';
}
function graphHTML(){
  const h=S.hist;if(!h.length)return '<div class="empty">まだ きろくが ないよ。<br>もじを かいて ひょうかして みよう！</div>';
  const sc=h.map(x=>x.score),mx=Math.max(...sc),avg=Math.round(sc.reduce((a,b)=>a+b,0)/sc.length),rec=sc.slice(-10);
  const W=330,H=180,l=30,r=14,tp=18,bt2=28,iw=W-l-r,ih=H-tp-bt2,X=i=>l+(rec.length===1?iw/2:iw*i/(rec.length-1)),Y=v=>tp+ih*(1-v/100);
  let g='';[0,50,100].forEach(v=>g+='<line x1="'+l+'" x2="'+(W-r)+'" y1="'+Y(v)+'" y2="'+Y(v)+'" stroke="#E9DFC8" stroke-width="2"/><text x="'+(l-6)+'" y="'+(Y(v)+4)+'" text-anchor="end" font-size="11" font-weight="700" fill="#8a7a62">'+v+'</text>');
  g+='<polyline points="'+rec.map((v,i)=>X(i)+','+Y(v)).join(' ')+'" fill="none" stroke="#E8772E" stroke-width="4" stroke-linecap="round" stroke-linejoin="round"/>';
  rec.forEach((v,i)=>{g+='<circle cx="'+X(i)+'" cy="'+Y(v)+'" r="5.5" fill="#fff" stroke="#E8772E" stroke-width="3"/><text x="'+X(i)+'" y="'+(Y(v)-10)+'" text-anchor="middle" font-size="11" font-weight="900" fill="#6B4426">'+v+'</text><text x="'+X(i)+'" y="'+(H-8)+'" text-anchor="middle" font-size="10" font-weight="700" fill="#8a7a62">'+(h.length-rec.length+i+1)+'</text>'});
  const last=rec[rec.length-1],prev=rec.length>1?rec[rec.length-2]:null;
  return '<div class="stt"><div>さいこうてん<b>'+mx+'</b></div><div>へいきんてん<b>'+avg+'</b></div><div>れんしゅう<b>'+h.length+'</b></div></div>'
   +'<div class="gbox"><div style="font-weight:900;font-size:14px;color:var(--brown);margin:2px 4px 4px">さいきん '+rec.length+'かいの すいい</div><svg viewBox="0 0 '+W+' '+H+'" role="img" aria-label="さいきんの てんすうの グラフ">'+g+'</svg></div>'
   +'<div class="hint" style="margin-top:10px">'+(prev==null?'つづけて れんしゅうして みよう！':last>prev?'まえより '+(last-prev)+'てん あがったよ！すごい！':last<prev?'いまは ちょっと おやすみ。つぎも がんばろう！':'まえと おなじ てんすう。あんていしてるね！')+'</div>';
}
function histHTML(){
  const h=S.hist.slice().reverse().slice(0,40);if(!h.length)return '<div class="empty">まだ きろくが ないよ。</div>';
  return h.map(x=>'<div class="hi"><div class="hc">'+x.ch+'</div><div class="hm">'+fmt(x.t)+'<br><span style="color:var(--brown)">'+(x.got?N[x.mon]+' を ゲット':'うみだして いないよ')+'</span></div>'+(x.got?'<img src="'+IMG[x.mon]+'" alt="">':'')+'<div class="hs">'+x.score+'<span style="font-size:12px">点</span></div></div>').join('')
   +'<button class="clr" id="clr">きろくを けす</button>';
}

/* ================= 敵選択 ================= */
const E=[[1,76,300],[6,236,310],[11,118,196],[16,248,158],[21,170,84]];
function map(){const m=$('#map');m.querySelectorAll('.pin').forEach(p=>p.remove());
  const list=E.concat(S.secret.unlocked?[[25,185,236,true]]:[]);
  list.forEach(e=>{const b=document.createElement('button');b.className='pin'+(e[3]?' boss':'');b.style.left=e[1]+'px';b.style.top=e[2]+'px';b.setAttribute('aria-label',(e[3]?'うらボス ':'')+N[e[0]]+'とたたかう');
    b.innerHTML='<img src="'+IMG[e[0]]+'" alt="">'+elTag(e[0])+'<em>'+(e[3]?'うらボス':'Lv.'+enemyLv(e[0]))+'</em>';b.onclick=()=>fight(e[0]);m.appendChild(b)})}

/* ================= バトル ================= */
const say=t=>$('#msg').textContent=t;
const arena=()=>$('#arena');
const W=ms=>wait(S.set.short?Math.round(ms*.45):ms);
function upd(){$('#eh').style.width=S.ehp/S.emax*100+'%';$('#ph').style.width=S.php/S.pmax*100+'%'}   // CSS transition で 0.8秒かけて減る
function ctr(el){const a=arena().getBoundingClientRect(),r=el.getBoundingClientRect();return[r.left-a.left+r.width/2,r.top-a.top+r.height/2]}
function resetBattle(){$('#pm').className='mon p';$('#em').className='mon e';arena().className='arena';$('#afx').innerHTML='';$('#endw').innerHTML='';$('#atk').textContent='こうげき！';$('#run').disabled=false;$('#wz').disabled=false;$('#skills').hidden=true;$('#pwchip').hidden=true;$('#power').hidden=true;$('#quiz').hidden=true}
const powerOf=s=>s==null?1:s>=90?1.5:s>=80?1.3:s>=70?1.1:1;   // ⑤ ことばパワー

/* ⑩ バトル開始演出(約2秒) */
async function intro(e){
  const o=$('#intro');o.className='intro on';o.innerHTML='<img class="ii" src="'+IMG[e]+'" alt=""><div class="it"></div><div class="ic"></div>';
  await W(350);o.querySelector('.it').textContent=N[e]+' が あらわれた！';await W(250);
  const c=o.querySelector('.ic');for(const n of[3,2,1]){c.innerHTML='<span>'+n+'</span>';Snd.sfx('tap');await W(280)}
  c.className='ic go';c.innerHTML='<span>BATTLE START！</span>';Snd.sfx('quiz');await W(480);
  o.classList.add('out');await W(180);o.className='intro';o.innerHTML='';
}
/* ④ ことばパワー はつどう！(ぜんがめん) */
async function powerBanner(){
  const o=$('#power');o.hidden=false;
  const letters=[...'ことばパワー発動！'.replace('発動','はつどう')].map((c,k)=>'<span style="animation-delay:'+(.2+k*.08)+'s">'+c+'</span>').join('');
  o.innerHTML='<div class="prays"></div><div class="peq">＝＝＝＝＝＝＝＝</div><div class="pwt">'+letters+'</div><div class="pws">ひょうかてん<br><b id="pwn">0</b><i>てん</i></div><div class="pwm">こうげきりょく<br><b>×'+S.pw+'</b></div><div class="peq">＝＝＝＝＝＝＝＝</div><div class="pfl"></div>';
  const c=$('#pwchip');c.hidden=false;c.textContent='ことばパワー ×'+S.pw;Snd.sfx('power');
  const t0=performance.now(),tg=S.lastScore;(function tick(t){const p=Math.min(1,(t-t0)/900),el=$('#pwn');if(!el)return;el.textContent=Math.round(tg*p);if(p<1)requestAnimationFrame(tick)})(t0);
  for(let k=0;k<7;k++)setTimeout(()=>{if(o.hidden)return;fx.kira(o,40+Math.random()*300,80+Math.random()*420,6);if(k%2===0)fx.shock(o,190,300,'#FFE27A')},k*320);
  await W(2500);o.hidden=true;
}
async function fight(e){
  S.e=e;S.el=enemyLv(e);S.pl=lvOf(S.p);S.pmax=hpOf(S.p,S.pl);S.emax=hpOf(e,S.el);S.php=S.pmax;S.ehp=S.emax;S.pw=powerOf(S.lastScore);S.pp=[0,1,2].map(k=>battleMove('p',k).uses);S.rv={p:false,e:false};
  S.busy=true;S.done=false;resetBattle();
  $('#eimg').src=IMG[e];$('#pimg').src=IMG[S.p];$('#en').innerHTML=elTag(e)+N[e];$('#el').textContent='Lv.'+S.el;$('#pn').innerHTML=elTag(S.p)+N[S.p];$('#pl').textContent='Lv.'+S.pl;upd();say('');
  go('battle');$$('#tabs button').forEach(b=>b.classList.toggle('on',b.dataset.t==='enemy'));
  await intro(e);
  if(S.pw>1)await powerBanner();
  const m=elMul(ELM[S.p],ELM[e]),mh=m>1&&elMul(ELM[e],ELM[S.p])>1?EL[ELM[e]][0]+'ぞくせいとは おたがいに じゃくてん！ きをつけて！ ':m>1?EL[ELM[e]][0]+'ぞくせいには つよいぞ！ ':m<1?EL[ELM[e]][0]+'ぞくせいは ちょっと にがて… ':'';
  say(N[e]+'が あらわれた！ '+mh+(S.pw>1?'':S.lastScore==null?'もじを かくと ことばパワーが もらえるよ！':'ことばパワーは 70てんいじょうで はつどう！'));S.busy=false;
}
/* ⑥⑧ とくせい・わざ */
function pickEnemySkill(){const l=S.el,r=Math.random();if(l<5)return 0;if(l<10)return r<.7?0:1;return r<.5?0:r<.8?1:2}
function renderSkills(){$('#skills').innerHTML=[0,1,2].map(k=>{const mv=battleMove('p',k),ok=S.pl>=LVL[k],dis=!ok||(!mv.normal&&S.pp[k]<=0),st=mv.el===ELM[S.p],em=elMul(mv.el,ELM[S.e]);return '<button class="sk'+(ok?'':' lock')+'" data-sk="'+k+'" '+(dis?'disabled':'')+'><b>'+elBadge(mv.el)+mv.name+'</b><span>'+(ok?'いりょく ×'+mv.pow+(st?'・属性一致':'')+(em>1?'・ばつぐん':em<1?'・いまひとつ':'')+(mv.normal?'':'　のこり '+S.pp[k]):'Lv.'+LVL[k]+'で つかえる')+'</span></button>'}).join('')}
/* ⑨ がくしゅうバトル(ていかくりつ) */
function maybeQuiz(){return new Promise(res=>{
  if(Math.random()>=.15&&!(window.DBG&&DBG.on&&DBG.flags.quiz)){res(1);return}   // DBG: クイズを かならず だす
  const keys=Object.keys(QZ),ch=(QZ[S.ch]&&Math.random()<.5)?S.ch:keys[Math.floor(Math.random()*keys.length)],ans=QZ[ch];
  const opts=[ans,ans+1,ans>1?ans-1:ans+2].sort(()=>Math.random()-.5),q=$('#quiz');
  q.hidden=false;q.innerHTML='<div class="qc"><div class="qh">がくしゅうチャンス！</div><div class="qq">「'+ch+'」は なんかく？</div>'+opts.map((o,k)=>'<button class="btn qb" data-a="'+o+'">'+'①②③'[k]+' '+o+'かく</button>').join('')+'<div class="qr" id="qr"></div></div>';
  Snd.sfx('quiz');
  q.onclick=async e=>{const b=e.target.closest('.qb');if(!b)return;q.onclick=null;const ok=+b.dataset.a===ans;
    q.querySelectorAll('.qb').forEach(x=>{x.disabled=true;if(+x.dataset.a===ans)x.classList.add('ok')});if(!ok)b.classList.add('ng');
    if(ok){S.pw=Math.min(2.5,Math.round((S.pw+.2)*10)/10);const c=$('#pwchip');c.hidden=false;c.textContent='ことばパワー ×'+S.pw}
    $('#qr').textContent=ok?'せいかい！ ことばパワーが あがった！ こうげきアップ！':'ざんねん！ せいかいは '+ans+'かく。ふつうの こうげき！';Snd.sfx(ok?'ok':'ng');
    await wait(S.set.short?600:1200);q.hidden=true;res(ok?1.3:1)};
})}
/* ⑪⑫⑭⑮ こうげき(自分=右上へ / 敵=左下へ とびだす) + とくせい */
async function attack(side,k,bonus){
  const pl=side==='p',iA=pl?S.p:S.e,iF=pl?S.e:S.p,lvA=pl?S.pl:S.el,aA=AB[iA],aF=AB[iF],A=$(pl?'#pm':'#em'),F=$(pl?'#em':'#pm'),ar=arena(),L=$('#afx'),nm=N[iA];
  const r=Math.random(),missP=.05+(aF==='dodge'?.15:0),critP=.10+(aA==='crit'?.15:0);let kind=r<missP?'miss':r<missP+critP?'crit':'hit';
  if(window.DBG&&DBG.on)kind=DBG.kind(pl,kind);   // DBG: ミスなし など
  const mv=battleMove(side,k);say(nm+'の '+mv.name+'！');A.classList.add(pl?'lunge-p':'lunge-e');await W(270);
  const[x,y]=ctr(F);
  if(kind==='miss'){Snd.sfx('miss');F.classList.add(pl?'dodge-e':'dodge-p');fx.dmg(L,x,y-30,'ミス！','miss');A.classList.add('tilt');say('ミス！ こうげきが あたらなかった…')}
  else{
    const st=mv.el===ELM[iA],em=elMul(mv.el,ELM[iF]);
    let atk=atOf(iA,lvA)*mv.pow*(aA==='atk'?1.1:1)*(0.8+Math.random()*0.4);   // ① きほんいりょく（わざ・とくせい・ぶれ）
    if(st)atk*=STAB;                                                          // ② 属性一致 ×1.2
    atk*=em;                                                                  // ③ 属性相性 ×1.5 / ×0.7
    if(pl)atk*=S.pw*(bonus||1);                                               // ④ ことばパワー（クイズの ボーナスも ここ）
    let d=Math.max(3,Math.round(atk));if(kind==='crit')d=Math.round(d*1.8);  // ⑤ クリティカル
    if(aF==='guard')d=Math.max(2,Math.round(d*.8));                          // （ぼうぎょがわの とくせい）
    if(window.DBG&&DBG.on)d=DBG.dmg(pl,d);   // DBG: いちげき / むてき
    fx.shock(L,x,y,pl?'#FFB347':'#B58CE8');fx.kira(L,x,y,6+k*4);if(k)fx.shock(L,x,y,k>1?'#FF5A4F':'#FFD54A');
    if(kind==='crit'){Snd.sfx('crit');fx.flash(L,'#FFF3B0');fx.shake(ar);fx.shock(L,x,y,'#FF5A4F');fx.el(L,'ctext',null,null,'クリティカル！',1200)}else Snd.sfx('hit');
    F.classList.add(pl?'hit-e':'hit-p');fx.dmg(L,x,y-30,d+'!',(pl?'':'foe ')+(kind==='crit'?'crit':''));
    if(pl)S.ehp=Math.max(0,S.ehp-d);else S.php=Math.max(0,S.php-d);
    let rev=false;const dead=pl?S.ehp<=0:S.php<=0,key=pl?'e':'p';
    if(dead&&aF==='revive'&&!S.rv[key]){S.rv[key]=true;rev=true;if(pl)S.ehp=Math.ceil(S.emax*.5);else S.php=Math.ceil(S.pmax*.5)}
    if(st)fx.el(L,'eltx stab',x,y-104,'属性一致！',1200);
    if(em!==1)fx.el(L,'eltx '+(em>1?'up':'dn'),x,y-78,em>1?'ばつぐんだ！':'いまひとつ…',1200);
    upd();say(nm+'の '+mv.name+'！ '+(st?'属性一致！ ':'')+(em>1?'ばつぐんだ！ ':em<1?'いまひとつ… ':'')+(kind==='crit'?'クリティカル！ ':'')+d+'ダメージ！');
    if(rev){await W(500);fx.dmg(L,x,y-30,'ふっかつ！','heal');fx.kira(L,x,y,12);say(N[iF]+'は ふっかつのひかりで ふっかつした！')}
  }
  await W(340);A.classList.remove(pl?'lunge-p':'lunge-e');await W(560);
  F.classList.remove('hit-e','hit-p','dodge-e','dodge-p');A.classList.remove('tilt');
  if(aA==='regen'&&(pl?S.php:S.ehp)>0){const mx=pl?S.pmax:S.emax,hl=Math.max(1,Math.round(mx*.06)),[ax,ay]=ctr(A);
    if(pl)S.php=Math.min(S.pmax,S.php+hl);else S.ehp=Math.min(S.emax,S.ehp+hl);upd();fx.dmg(L,ax,ay-40,'+'+hl,'heal');say(nm+'は じこさいせいで HPが '+hl+' かいふく！');await W(500)}
}
function endBanner(kind,title,sub,extra){$('#endw').innerHTML='<div class="endt '+kind+'"><div class="et">'+title+'</div><div class="es">'+sub+'</div>'+(extra||'')+'</div>'}
/* ⑥ レベルアップ(ぜんがめん) */
function showLevelUp(i,u){return new Promise(res=>{
  const o=$('#lvfull');
  o.innerHTML='<div class="prays"></div><img class="lvimg" src="'+IMG[i]+'" alt=""><div class="lvt">レベルアップ！</div><div class="lvm"><b>'+N[i]+'</b> は<br>Lv.'+u.lv+'に なった！</div><div class="lvst"><span>HP <b>＋'+u.hp+'</b></span><span>こうげき <b>＋'+u.atk+'</b></span></div>'+(u.skill?'<div class="lvsk">あたらしい わざ<br><b>'+u.skill+'</b><br>を おぼえた！</div>':'')+'<button class="btn gold" id="lvgo">つぎへ</button>';
  o.hidden=false;Snd.sfx('lvup');fx.confetti(o,40);fx.kira(o,190,230,16);
  let fin=false;const done=()=>{if(fin)return;fin=true;o.hidden=true;res()};$('#lvgo').onclick=done;setTimeout(done,S.set.short?1800:4200);
})}
/* ⑦⑰ 勝利 + けいけんち + レベルアップ */
async function win(){
  const E1=$('#em'),[x,y]=ctr(E1),L=$('#afx');say('かった！');Snd.sfx('win');E1.classList.add('vanish');
  fx.burst(L,x,y,24);fx.kira(L,x,y,12);fx.confetti(L,44);await W(950);
  const i=S.p,gain=Math.round(10+(S.e+1)*2.5+S.el*2),l0=lvOf(i),x0=xpOf(i),ups=giveExp(i,gain);bump('win');save();
  const xp=(pct,anim)=>{const b=$('#xpi');if(!b)return;b.style.transition=anim?'width .7s ease-out':'none';b.style.width=pct+'%'};
  endBanner('win','かった！','けいけんちを かくとく！\n+'+gain+' EXP','<div class="xp"><small id="xpl">Lv.'+l0+'</small><div class="bar"><i id="xpi" style="width:'+x0/need(l0)*100+'%"></i></div><small id="xpt"></small></div><div id="lvu"></div>');
  say('かった！ けいけんちを かくとく！ +'+gain+' EXP');fx.kira(L,190,150,10);
  await W(300);
  let cur=l0;
  for(const u of ups){xp(100,true);await W(750);
    $('#xpl').textContent='Lv.'+u.lv;$('#pl').textContent='Lv.'+u.lv;xp(0,false);cur=u.lv;
    say(N[i]+'は Lv.'+u.lv+'になった！ HP +'+u.hp+' こうげき +'+u.atk);await showLevelUp(i,u);await W(200)}
  xp(cur>=LVMAX?100:xpOf(i)/need(cur)*100,true);$('#xpt').textContent=cur>=LVMAX?'MAX':xpOf(i)+'/'+need(cur);
  if(S.e===25&&!S.owned.has(25)){S.owned.add(25);S.best[25]=100;save();await W(500);$('#lvu').innerHTML='<div class="lvu boss"><div class="lvh">うらボスを たおした！</div><div>オルジアが なかまに なった！</div></div>';fx.confetti(L,50);Snd.sfx('born')}
  S.done=true;S.busy=false;$('#atk').textContent='もどる';$('#run').disabled=true;$('#wz').disabled=true;
}
/* ⑱ 敗北 */
async function lose(){
  $('#pm').classList.add('sit');arena().classList.add('dark');say('まけちゃった……');Snd.sfx('lose');await W(900);
  endBanner('lose','まけちゃった……','もっと きれいに もじを かいて\nつよい なかまを つくろう！');
  S.done=true;S.busy=false;$('#atk').textContent='もどる';$('#run').disabled=true;$('#wz').disabled=true;
}
async function playerTurn(k){
  if(S.busy||S.done)return;S.busy=true;$('#skills').hidden=true;if(k&&!battleMove('p',k).normal)S.pp[k]--;
  const bonus=await maybeQuiz();
  await attack('p',k,bonus);if(S.ehp<=0){await win();return}
  await W(200);await attack('e',pickEnemySkill(),1);if(S.php<=0){await lose();return}
  say(N[S.p]+'は どうする？');S.busy=false;
}
$('#atk').onclick=()=>{if(S.done){go('enemy');return}playerTurn(0)};
$('#wz').onclick=()=>{if(S.busy||S.done)return;const s=$('#skills');if(s.hidden){renderSkills();s.hidden=false}else s.hidden=true};
$('#skills').onclick=e=>{const b=e.target.closest('.sk');if(b&&!b.disabled)playerTurn(+b.dataset.sk)};
/* ⑯ にげる */
$('#run').onclick=async()=>{
  if(S.busy||S.done)return;S.busy=true;$('#skills').hidden=true;const P=$('#pm'),[x,y]=ctr(P),L=$('#afx');say('にげだした！');
  fx.smoke(L,x,y+40,6);P.classList.add('runp');await W(450);fx.smoke(L,x-60,y+40,4);await W(450);
  arena().classList.add('fadeout');await W(450);say('うまく にげきれた！');await W(650);
  arena().classList.remove('fadeout');S.leave=true;go('enemy');S.leave=false;toast('うまく にげきれた！');S.busy=false;
};

/* ================= クリック処理 ================= */
document.addEventListener('click',e=>{
  if(e.target.closest('.btn,.back,.ib,.c,.pin,.tabs button,.sw,#elmini'))Snd.sfx('tap');
  const g=e.target.closest('[data-go]');if(g){if(g.dataset.lt)S.lt=g.dataset.lt;go(g.dataset.go);return}
  const c=e.target.closest('.c');if(c){sheet(+c.dataset.i);return}
  const lt=e.target.closest('#lseg [data-lt]');if(lt){S.lt=lt.dataset.lt;renderLog();return}
  const cl=e.target.closest('[data-claim]');if(cl&&!cl.disabled){claim(+cl.dataset.claim);return}
  const sw=e.target.closest('[data-set]');if(sw){const k=sw.dataset.set;S.set[k]=!S.set[k];save();applySet();renderSettings();return}
  if(e.target.id==='aboutb'||e.target.id==='aboutb2'){showAbout();return}
  if(e.target.id==='abgo'){closeAbout();return}
  if(e.target.closest('#elmini')){showElPop();return}
  if(e.target.id==='elpx'||e.target.id==='elpop'){$('#elpop').hidden=true;return}
  if(e.target.id==='awgo'){$('#awake').hidden=true;go('enemy');return}
  if(e.target.id==='rst1'){if(e.target.dataset.s){resetAll();renderSettings();home();toast('データを けしたよ');showAbout()}else{e.target.dataset.s=1;e.target.textContent='ほんとうに けす？'}return}
  if(e.target.id==='clr'){if(e.target.dataset.s){S.hist=[];save();renderLog()}else{e.target.dataset.s=1;e.target.textContent='ほんとうに けす？ もういちど おしてね'}}
});
document.addEventListener('pointerdown',()=>{if(S.set.bgm&&!Snd.t)Snd.bgm(true)},{once:true});
syncMoves();ensureDaily();applySet();renderChars();map();home();save();
if(!S.seen)showAbout();
