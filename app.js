const $ = (id) => document.getElementById(id);
const gcd = (a,b)=> b ? gcd(b, a % b) : Math.abs(a);
const lcm = (a,b)=> Math.abs(a*b)/gcd(a,b);

const state = {
  pattern: [4,5,6,3], bar: 16, bpm: 120, step: 0, playing: false,
  timer: null, audio: null, installPrompt: null
};

function parsePattern(text){
  const nums = String(text).split(/[+ ,;-]+/).map(x=>parseInt(x,10)).filter(n=>Number.isFinite(n)&&n>0&&n<=128);
  return nums.length ? nums : [4,5,6,3];
}
function patternLen(){return state.pattern.reduce((a,b)=>a+b,0)}
function totalCycle(){return lcm(patternLen(), state.bar)}
function accentPositions(){
  const out=[]; let p=0; for(const g of state.pattern){out.push(p); p+=g;} return out;
}
function ensureAudio(){
  if(!state.audio){ state.audio = new (window.AudioContext || window.webkitAudioContext)(); }
  if(state.audio.state === 'suspended') state.audio.resume();
}
function beep(freq=880, dur=.045, gain=.08){
  if(!state.audio) return;
  const ctx=state.audio, osc=ctx.createOscillator(), amp=ctx.createGain();
  osc.frequency.value=freq; osc.type='sine'; amp.gain.value=gain;
  osc.connect(amp); amp.connect(ctx.destination); osc.start(); osc.stop(ctx.currentTime+dur);
}
function clickForStep(){
  const barPos = state.step % state.bar;
  const riffPos = state.step % patternLen();
  if($('soundBar').checked && barPos===0) beep(520,.055,.09);
  else if($('soundBar').checked && barPos%4===0) beep(330,.035,.045);
  if($('soundRiff').checked && accentPositions().includes(riffPos)) beep(1180,.04,.07);
}
function advance(){
  state.step = (state.step + 1) % totalCycle();
  clickForStep(); render();
}
function start(){
  ensureAudio(); state.playing=true; $('playBtn').textContent='Stop';
  clearInterval(state.timer);
  const ms = 60000 / (state.bpm * 4); // sedicesimi
  state.timer=setInterval(advance, ms);
}
function stop(){state.playing=false; $('playBtn').textContent='Play'; clearInterval(state.timer);}
function updateFromInputs(){
  state.pattern=parsePattern($('patternInput').value);
  $('patternInput').value=state.pattern.join('+');
  state.bar=parseInt($('barInput').value,10)||16;
  state.bpm=Math.max(40,Math.min(260,parseInt($('bpmInput').value,10)||120));
  $('bpmInput').value=state.bpm;
  state.step = state.step % totalCycle();
  render();
  if(state.playing){ stop(); start(); }
}
function drawOrbit(canvas, compact=false){
  const ctx=canvas.getContext('2d'); const w=canvas.width,h=canvas.height; ctx.clearRect(0,0,w,h);
  const cx=w/2, cy=h/2; const base=Math.min(w,h);
  const outer=base*(compact?.34:.39), inner=base*(compact?.24:.29), riff=base*(compact?.15:.18);
  const cycle=totalCycle(), pLen=patternLen(); const step=state.step;
  ctx.lineWidth=2; ctx.strokeStyle='rgba(255,255,255,.12)';
  for(const r of [outer, inner, riff]){ctx.beginPath(); ctx.arc(cx,cy,r,0,Math.PI*2); ctx.stroke();}
  function pt(r, idx, mod){ const a=-Math.PI/2 + (idx/mod)*Math.PI*2; return [cx+Math.cos(a)*r, cy+Math.sin(a)*r, a]; }
  // bar ticks
  for(let i=0;i<state.bar;i++){
    const [x,y,a]=pt(outer,i,state.bar); const big=i%4===0;
    ctx.beginPath(); ctx.fillStyle= big ? '#12d6c5':'rgba(255,255,255,.45)'; ctx.arc(x,y,big?5:3,0,Math.PI*2); ctx.fill();
    if($('showNumbers').checked && big){ ctx.fillStyle='rgba(255,255,255,.75)'; ctx.font=`${compact?12:16}px system-ui`; ctx.textAlign='center'; ctx.textBaseline='middle'; const [tx,ty]=[cx+Math.cos(a)*(outer+22),cy+Math.sin(a)*(outer+22)]; ctx.fillText(String(i+1),tx,ty); }
  }
  // riff groups and accents
  const acc=accentPositions();
  for(let i=0;i<pLen;i++){
    const [x,y]=pt(inner,i,pLen); const isAcc=acc.includes(i);
    ctx.beginPath(); ctx.fillStyle=isAcc?'#ff4d8d':'rgba(255,255,255,.25)'; ctx.arc(x,y,isAcc?6:2.8,0,Math.PI*2); ctx.fill();
  }
  // group labels on riff
  let pos=0; ctx.font=`${compact?12:17}px system-ui`; ctx.textAlign='center'; ctx.textBaseline='middle';
  state.pattern.forEach((g,idx)=>{ const mid=pos+g/2; const [x,y]=pt(inner+compact?18:26,mid,pLen); ctx.fillStyle=['#9b5cff','#12d6c5','#ff4d8d','#ffd166','#7bdff2'][idx%5]; ctx.fillText(String(g),x,y); pos+=g; });
  // cycle points inner web
  ctx.strokeStyle='rgba(155,92,255,.3)'; ctx.lineWidth=1;
  ctx.beginPath(); for(let i=0;i<Math.min(cycle,96);i++){ const [x,y]=pt(riff,i,cycle); i?ctx.lineTo(x,y):ctx.moveTo(x,y);} ctx.closePath(); ctx.stroke();
  // active markers
  const [bx,by]=pt(outer,step%state.bar,state.bar); const [rx,ry]=pt(inner,step%pLen,pLen); const [cx2,cy2]=pt(riff,step%cycle,cycle);
  ctx.strokeStyle='rgba(255,255,255,.35)'; ctx.beginPath(); ctx.moveTo(bx,by); ctx.lineTo(rx,ry); ctx.lineTo(cx2,cy2); ctx.stroke();
  [[bx,by,'#12d6c5',10],[rx,ry,'#ff4d8d',10],[cx2,cy2,'#ffffff',7]].forEach(([x,y,c,r])=>{ctx.beginPath();ctx.fillStyle=c;ctx.arc(x,y,r,0,Math.PI*2);ctx.fill();});
  // center text
  ctx.fillStyle='#fff'; ctx.font=`800 ${compact?18:28}px system-ui`; ctx.textAlign='center'; ctx.fillText(state.pattern.join('+'),cx,cy-6);
  ctx.fillStyle='rgba(255,255,255,.62)'; ctx.font=`${compact?12:16}px system-ui`; ctx.fillText(`${cycle} sedicesimi`,cx,cy+compact?18:26);
}
function render(){
  drawOrbit($('orbitCanvas'), false); if($('heroCanvas')) drawOrbit($('heroCanvas'), true);
  const cycle=totalCycle(), p=patternLen(), bars=cycle/state.bar;
  $('summary').textContent=`Riff: ${p}/16 · battuta: ${state.bar}/16 · riallineamento dopo ${cycle} sedicesimi (${bars} battute da ${state.bar}/16).`;
  $('stepReadout').textContent=String(state.step+1).padStart(2,'0');
}

$('playBtn').addEventListener('click',()=> state.playing ? stop() : start());
$('stepBtn').addEventListener('click',()=>{ensureAudio(); advance();});
$('resetBtn').addEventListener('click',()=>{state.step=0; render();});
['patternInput','barInput','bpmInput','showNumbers'].forEach(id=>$(id).addEventListener('change',updateFromInputs));
$('patternInput').addEventListener('keydown',e=>{if(e.key==='Enter') updateFromInputs();});
document.querySelectorAll('[data-preset]').forEach(btn=>btn.addEventListener('click',()=>{$('patternInput').value=btn.dataset.preset;updateFromInputs();}));
window.addEventListener('beforeinstallprompt', e=>{ e.preventDefault(); state.installPrompt=e; $('installBtn').hidden=false; });
$('installBtn').addEventListener('click',async()=>{ if(!state.installPrompt) return; state.installPrompt.prompt(); await state.installPrompt.userChoice; state.installPrompt=null; $('installBtn').hidden=true; });
if('serviceWorker' in navigator && location.protocol !== 'file:'){ navigator.serviceWorker.register('sw.js').catch(()=>{}); }
render();
