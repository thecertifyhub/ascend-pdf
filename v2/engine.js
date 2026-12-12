const $=id=>document.getElementById(id);
const cl=(x)=>x<0?0:x>1?1:x;
const eo=t=>1-Math.pow(1-t,3);
const eio=t=>t<.5?4*t*t*t:1-Math.pow(-2*t+2,3)/2;
const back=t=>{const c=1.70158,c3=c+1;return 1+c3*Math.pow(t-1,3)+c*Math.pow(t-1,2)};
// background (same generator as the onboarding video)
let seed=7;const rnd=()=>((seed=(seed*16807)%2147483647)/2147483647);
const net=$('net');const N=26;const nodes=[];
for(let i=0;i<N;i++)nodes.push({x:rnd()*2100-90,y:rnd()*1260-90,ax:20+rnd()*40,ay:20+rnd()*40,f:.15+rnd()*.25,p:rnd()*6.28,r:rnd()<.25?14:4+rnd()*4});
const links=[];for(let i=0;i<N;i++){const d=nodes.map((n,j)=>[Math.hypot(n.x-nodes[i].x,n.y-nodes[i].y),j]).sort((a,b)=>a[0]-b[0]);for(const [dist,j] of d.slice(1,3))if(j>i&&dist<700)links.push([i,j])}
net.innerHTML=links.map(()=>'<line stroke="rgba(36,87,65,.22)" stroke-width="1.6"/>').join('')+nodes.map(n=>n.r>10?'<circle r="14" fill="rgba(255,255,255,.85)" stroke="rgba(36,87,65,.35)" stroke-width="3"/>':`<circle r="${n.r}" fill="rgba(36,87,65,.45)"/>`).join('');
const lineEls=[...net.querySelectorAll('line')],circEls=[...net.querySelectorAll('circle')];
const bk=$('bokeh');const boks=[];
for(let i=0;i<14;i++){const e=document.createElement('div');e.className='bokeh';const s=40+rnd()*110;e.style.width=e.style.height=s+'px';bk.appendChild(e);boks.push({e,x:rnd()*1920,y:rnd()*1080,f:.1+rnd()*.2,p:rnd()*6})}
function bg(T){
  nodes.forEach(n=>{n.cx=n.x+Math.sin(T*n.f+n.p)*n.ax;n.cy=n.y+Math.cos(T*n.f*.8+n.p)*n.ay});
  links.forEach(([a,b],i)=>{const l=lineEls[i];l.setAttribute('x1',nodes[a].cx.toFixed(1));l.setAttribute('y1',nodes[a].cy.toFixed(1));l.setAttribute('x2',nodes[b].cx.toFixed(1));l.setAttribute('y2',nodes[b].cy.toFixed(1))});
  circEls.forEach((c,i)=>{c.setAttribute('cx',nodes[i].cx.toFixed(1));c.setAttribute('cy',nodes[i].cy.toFixed(1))});
  boks.forEach(o=>{o.e.style.left=(o.x+Math.sin(T*o.f+o.p)*60).toFixed(1)+'px';o.e.style.top=(o.y+Math.cos(T*o.f+o.p)*40).toFixed(1)+'px'});
}
// scenes and elements
const SC=[...document.querySelectorAll('.scene')].map(el=>({el,a:+el.dataset.a,b:+el.dataset.b,ch:+el.dataset.ch,
  els:[...el.querySelectorAll('.el')].map(e=>({e,fx:e.dataset.fx,at:+e.dataset.at,d:+e.dataset.d,
     w0:parseFloat(e.style.width)||0,t0:parseFloat(e.style.top)||0,ds:e.dataset})),
  cam:(()=>{const c=el.querySelector('.cam');return c?{e:c,k:JSON.parse(c.dataset.keys)}:null})()}));
const XF=0.45; // crossfade
function fmtGen(ds,v){const d=+(ds.dec||0);let t=v.toFixed(d);let [i,f]=t.split('.');i=i.replace(/\B(?=(\d{3})+(?!\d))/g,ds.ts||'');return (ds.pre||'')+i+(f!==undefined?(ds.dsep||'.')+f:'')+(ds.suf||'')}
function fmtNum(fmt,v){return fmt.replace(/0(,000|\.00)?/,m=>m==='0.00'?v.toFixed(2):m==='0,000'?Math.round(v).toLocaleString('en-US'):String(Math.round(v)))}
function apply(o,T){
  const p=cl((T-o.at)/o.d),e=o.e,s=e.style;
  switch(o.fx){
    case 'up':s.opacity=cl(p*1.6);s.transform=`translateY(${(1-eo(p))*44}px)`;break;
    case 'fade':s.opacity=eo(p);break;
    case 'pop':s.opacity=cl(p*2.5);s.transform=`scale(${p<=0?.6:.6+.4*back(p)})`;break;
    case 'growx':{const fin=(+o.ds.base||o.w0)*(+o.ds.gw)/100;s.opacity=p>0?1:0;s.width=(fin*eio(p)).toFixed(1)+'px';break}
    case 'growy':{const h=(+o.ds.gw)*eio(p);s.opacity=p>0?1:0;s.height=h.toFixed(1)+'px';s.top=(o.t0-h).toFixed(1)+'px';break}
    case 'count':{s.opacity=cl(p*4);const v=+o.ds.frm+(+o.ds.to-(+o.ds.frm))*eo(p);e.textContent=o.ds.fmt?fmtNum(o.ds.fmt,v):fmtGen(o.ds,v);break}
    case 'draw':{s.opacity=p>0?1:0;const q=e.querySelector('.drawp');if(q)q.style.strokeDashoffset=((+o.ds.len)*(1-eio(p))).toFixed(1);break}
    case 'glow':{s.opacity=p<=0?0:(p<1?.35+.65*Math.sin(Math.PI*Math.min(1,p*1.3)):.85);s.transform=`scale(${1+.03*Math.sin(Math.PI*p)})`;break}
    case 'strike':s.opacity=p>0?1:0;s.transform=`scaleX(${eio(p)})`;break;
    case 'dimbox':s.opacity=eo(p);break;
    case 'scale':s.opacity=cl(p*2);s.transform=`scale(${.9+.1*eo(p)})`;break;
    case 'wipe':s.opacity=p>0?1:0;s.clipPath=`inset(0 ${((1-eio(p))*100).toFixed(2)}% 0 0)`;break;
    case 'radar':{s.opacity=1;const ats=o.ds.ats.split(',').map(Number),vals=o.ds.vals.split(',').map(Number),cx=+o.ds.cx,cy=+o.ds.cy,R=+o.ds.r;
      const pts=vals.map((v,i)=>{const q=eio(cl((T-ats[i])/.8)),r=R*v/10*q,an=(-90+72*i)*Math.PI/180;return [cx+r*Math.cos(an),cy+r*Math.sin(an),q]});
      const pg=e.querySelector('.rpoly');pg.setAttribute('points',pts.map(p=>p[0].toFixed(1)+','+p[1].toFixed(1)).join(' '));pg.style.opacity=cl((T-ats[0])/.3);
      e.querySelectorAll('.rdot').forEach((d,i)=>{d.setAttribute('cx',pts[i][0].toFixed(1));d.setAttribute('cy',pts[i][1].toFixed(1));d.style.opacity=pts[i][2]>0?1:0});break}
  }
  if(o.ds.out!==undefined){const q=cl((T-(+o.ds.out))/.45);if(q>0)s.opacity=(+s.opacity)*(1-q)}
  if(o.ds.dim!==undefined){const q=eo(cl((T-(+o.ds.dim))/.5));if(q>0)s.opacity=(+s.opacity)*(1-.62*q)}
}
const segs=[...document.querySelectorAll('.seg')];segs.forEach(g=>g.appendChild(document.createElement('i')));
const chEls=[0,1,2,3,4,5].map(c=>SC.filter(s=>s.ch===c).flatMap(s=>s.els.map(o=>o.at)));
function chap(T,cur){
  $('chap').style.opacity=cur<0?0:1;
  segs.forEach((g,i)=>{const ats=chEls[i];const f=ats.length?ats.reduce((a,at)=>a+eo(cl((T-at)/.5)),0)/ats.length:0;
    g.lastChild.style.width=(i<cur?100:i===cur?Math.max(4,f*100):0)+'%';g.className='seg'+(i<cur?' done':i===cur?' on':'')});
}
function seek(T,TB){
  bg(TB===undefined?T:TB);
  let cur=-1;
  SC.forEach(sc=>{const vis=T>=sc.a&&T<sc.b+XF;sc.el.style.display=vis?'block':'none';if(!vis)return;
    if(T<sc.b)cur=sc.ch;
    const fin=sc.a===0?1:eo(cl((T-sc.a)/XF)),fout=T<sc.b?1:1-cl((T-sc.b)/XF);
    sc.el.style.opacity=Math.min(fin,fout);sc.el.style.transform=T>=sc.b?`scale(${1-.03*cl((T-sc.b)/XF)})`:`translateY(${(1-fin)*30}px)`;
    sc.el.style.zIndex=T>=sc.b?1:2;
    sc.els.forEach(o=>apply(o,T));
    if(sc.cam){const K=sc.cam.k;let r=K[0].slice(1);for(let i=1;i<K.length;i++){if(T>=K[i][0]){const q=eio(cl((T-K[i][0])/1.1)),A=K[i-1].slice(1),B=K[i].slice(1);r=A.map((v,j)=>v+(B[j]-v)*q)}}
      const sc2=1920/r[2];sc.cam.e.style.transform=`translate(${(-r[0]*sc2).toFixed(2)}px,${(-r[1]*sc2).toFixed(2)}px) scale(${sc2.toFixed(4)})`}});
  chap(T,cur);
}
// intervals where anything other than the background moves (for frame reuse)
function busy(){const iv=[];SC.forEach((sc,k)=>{if(k>0)iv.push([sc.a,sc.a+XF]);iv.push([sc.b,sc.b+XF]);sc.els.forEach(o=>iv.push([o.at,o.at+o.d]))});
  SC.forEach(sc=>{sc.els.forEach(o=>{iv.push([o.at,o.at+.5]);if(o.fx==='radar')o.ds.ats.split(',').forEach(a=>iv.push([+a,+a+.8]));
    if(o.ds.out!==undefined)iv.push([+o.ds.out,+o.ds.out+.45]);if(o.ds.dim!==undefined)iv.push([+o.ds.dim,+o.ds.dim+.5])});
    if(sc.cam)sc.cam.k.forEach(k=>iv.push([k[0],k[0]+1.1]))});return iv}

// shrink text that does not fit its box (long names, French)
function fitAll(){document.querySelectorAll('.scene').forEach(x=>x.style.display='block');
  document.querySelectorAll('.fit').forEach(e=>{let fs=parseFloat(getComputedStyle(e).fontSize),min=+(e.dataset.min||16),k=0;
    const over=()=>e.scrollHeight>e.clientHeight+2||e.scrollWidth>e.clientWidth+2;
    while(over()&&fs>min&&k<60){fs-=1;e.style.fontSize=fs+'px';k++}});
  document.querySelectorAll('.scene').forEach(x=>x.style.display='none')}
fitAll();
// PDF: every element in its final state, scene by scene
function finalState(i){document.body.classList.add('print');SC.forEach((sc,k)=>{sc.el.style.display=k===i?'block':'none';sc.el.style.opacity=1;sc.el.style.transform='none'});
  const sc=SC[i];sc.els.forEach(o=>{const T=Math.max(...sc.els.map(x=>x.at+x.d))+5;apply(o,T);if(o.ds.out!==undefined){o.e.style.opacity=0}});
  if(sc.cam){const K=sc.cam.k,r=K[K.length-1].slice(1),s2=1920/r[2];sc.cam.e.style.transform=`translate(${-r[0]*s2}px,${-r[1]*s2}px) scale(${s2})`}
  chap(1e9,sc.ch);bg(0)}
