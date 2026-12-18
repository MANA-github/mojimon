/* ================= 文字の評価(ここを本物のAIに差しかえる) =================
   evaluateHandwriting(image) -> Promise<{score:0〜100, comment:string, detail:{shape,balance,size,care}, warnings:string[]}>
   image : アップロードされた画像の HTMLImageElement
   ★将来は Google Cloud Vision API / OCR などを呼ぶ処理に置きかえるだけでOK。
     例) const res = await fetch('/api/evaluate', {method:'POST', body: formData});
         const {score, detail, warnings} = await res.json(); return {score, detail, warnings, comment: commentFor(score, detail)};
   いまは「はっきりさ・ばしょ・大きさ・ノイズ」から点数を出す かんたんな ぎじ評価（プロトタイプ版）。 */
const WARN={dark:'もっと あかるい ばしょで とってみよう！',small:'もじが ちいさいよ！ もうすこし ちかづいて、わくの なかに おおきく いれてね',blur:'ぼやけているよ！ てを とめて、ピントを あわせて とってみよう',cut:'もじが わくから はみでているよ！ ぜんぶ わくの なかに はいるように とろう'};
async function evaluateHandwriting(image){
  await new Promise(r=>setTimeout(r,S.set.short?400:1100));
  const n=96,c=document.createElement('canvas');c.width=c.height=n;
  const x=c.getContext('2d',{willReadFrequently:true});x.fillStyle='#fff';x.fillRect(0,0,n,n);
  const w=image.naturalWidth,h=image.naturalHeight,k=Math.min(n/w,n/h),rw=Math.round(w*k),rh=Math.round(h*k),rx=Math.round((n-rw)/2),ry=Math.round((n-rh)/2);
  x.drawImage(image,rx,ry,rw,rh);
  const d=x.getImageData(0,0,n,n).data,L=new Float32Array(n*n);let sum=0,hash=7,sumIn=0,cntIn=0;
  for(let i=0;i<n*n;i++){L[i]=.299*d[i*4]+.587*d[i*4+1]+.114*d[i*4+2];sum+=L[i];hash=(hash*31+(L[i]|0))%9973;const px=i%n,py=(i/n)|0;if(px>=rx&&px<rx+rw&&py>=ry&&py<ry+rh){sumIn+=L[i];cntIn++}}
  const mean=sum/(n*n),meanIn=sumIn/Math.max(1,cntIn);let v=0;for(let i=0;i<n*n;i++)v+=(L[i]-mean)**2;const sd=Math.sqrt(v/(n*n));
  const th=mean-Math.max(sd*.8,18),ink=new Uint8Array(n*n);let cnt=0,sx=0,sy=0,x0=n,x1=0,y0=n,y1=0,edgeInk=0;
  for(let i=0;i<n*n;i++)if(L[i]<th){ink[i]=1;cnt++;const px=i%n,py=(i/n)|0;sx+=px;sy+=py;x0=Math.min(x0,px);x1=Math.max(x1,px);y0=Math.min(y0,py);y1=Math.max(y1,py);
    if(px<=rx+1||px>=rx+rw-2||py<=ry+1||py>=ry+rh-2)edgeInk++}
  /* --- ② がぞうチェック(けいこく) --- */
  const warnings=[];
  if(meanIn<95)warnings.push(WARN.dark);
  const g=[];for(let y=0;y<n-1;y++)for(let xx=0;xx<n-1;xx++){const i=y*n+xx;g.push(Math.abs(L[i+1]-L[i])+Math.abs(L[i+n]-L[i]))}
  g.sort((a,b)=>a-b);const g98=g[Math.floor(g.length*.985)],ls=Array.from(L).sort((a,b)=>a-b),rng=ls[Math.floor(ls.length*.98)]-ls[Math.floor(ls.length*.02)],sharp=g98/Math.max(40,rng);
  const bb=cnt?(x1-x0+1)*(y1-y0+1)/(n*n):0;
  if(cnt>=n*n*.004){
    if(sharp<.34)warnings.push(WARN.blur);
    if(bb<.035||Math.min(w,h)<160)warnings.push(WARN.small);
    if(edgeInk>=40)warnings.push(WARN.cut);
  }
  if(cnt<n*n*.004){const s=Math.min(8,hash%9),dt={shape:s,balance:s,size:s,care:s};return{score:s,detail:dt,warnings:warnings.length?warnings:[WARN.small],why:['もじが よみとれなかったので、てんすうが ひくく なりました。あかるい ところで、おおきく とりなおしてね！'],comment:'もじが よみとれなかったよ。\nあかるい ところで とりなおしてね！'}}
  let lone=0;for(let y=1;y<n-1;y++)for(let xx=1;xx<n-1;xx++){const i=y*n+xx;if(ink[i]&&ink[i-1]+ink[i+1]+ink[i-n]+ink[i+n]<=1)lone++}
  const cl=(a,lo=0,hi=1)=>Math.max(lo,Math.min(hi,a));
  const ratio=cnt/(n*n),dist=Math.hypot(sx/cnt-n/2,sy/cnt-n/2)/(n*.3);
  const sContrast=cl(sd/55),sInk=1-cl(Math.abs(ratio-.13)/.13),sCenter=1-cl(dist),sBox=cl(1-Math.abs(bb-.4)/.4),sSmooth=1-cl(lone/cnt*6);
  const shape=cl(.5*sContrast+.5*sInk),balance=sCenter,size=sBox,care=cl(.7*sSmooth+.3*sContrast);
  const detail={shape:Math.round(shape*100),balance:Math.round(balance*100),size:Math.round(size*100),care:Math.round(care*100)};
  const score=Math.round(cl((.3*shape+.25*balance+.2*size+.25*care)*100+(hash%9)-4,0,100));
  /* ③ なぜ その てんすう？ を ぶんしょうで せつめい */
  const cx=sx/cnt-n/2,cy=sy/cnt-n/2,why=[];
  if(balance<.8){const hx=Math.abs(cx)>=Math.abs(cy);why.push('バランスが すこし '+(hx?(cx>0?'みぎ':'ひだり'):(cy>0?'した':'うえ'))+'に よっています。もうすこし まんなかに かいてみよう！')}
  if(size<.8)why.push(bb<.4?'もじが ちょっと ちいさめです。わくの なかで もうすこし おおきく かいてみよう！':'もじが おおきすぎます。わくの なかに おさまるように かいてみよう！');
  if(care<.8)why.push('せんが すこし ふるえて いたり、ざらざらして います。ゆっくり まっすぐ ひいてみよう！');
  if(shape<.8)why.push(ratio<.13?'せんが うすくて、おてほんと くらべにくいです。はっきり かいてみよう！':'せんが ふとくて つぶれぎみです。ほそめに ていねいに かいてみよう！');
  const bk=ITEMS.reduce((a,b)=>detail[b[0]]>detail[a[0]]?b:a)[1];
  why.push(why.length?bk+'は よくできて いるよ！':'どの こうもくも とても よくできて います！ おてほんみたいだよ！');
  return{score,detail,warnings,why:why.slice(0,4),comment:commentFor(score,detail)};
}
function commentFor(score,d){
  const w=d?ITEMS.reduce((a,b)=>d[b[0]]<d[a[0]]?b:a):null;
  if(score>=80)return 'とてもきれい！\nおてほんみたいなもじだね！';
  if(score>=50)return 'じょうず！\nつぎは'+(w?TIPW[w[0]]+'みよう！':'もっと ていねいに かいてみよう！');
  return 'ゆっくりていねいに\nかいてみよう！'+(w?'\n（'+w[1]+'を いしきして みてね）':'');
}
const rankFor=s=>s>=90?['S','おてほんランク','#D6453D']:s>=70?['A','かなりじょうずランク','#E8772E']:s>=40?['B','もうすこしランク','#3E8BD0']:['C','ていねいにランク','#4E9A5B'];
