/* اتاق فرار فوتبالی: ۲ تا ۴ نفره، آنلاین، با گفتگوی صوتی */
(function(){
"use strict";
const nav=document.getElementById("mainNav"),main=document.querySelector("main");
if(!nav||!main)return;
const mk=(tag,cls,text)=>{const e=document.createElement(tag);if(cls)e.className=cls;if(text!==undefined)e.textContent=text;return e;};
const btn=(text,fn,cls)=>{const b=mk("button",cls||"btn",text);b.type="button";b.onclick=fn;return b;};

const css=mk("style");
css.textContent=`.es-row{display:flex;gap:8px;flex-wrap:wrap;justify-content:center;margin:10px 0}
.es-mic{float:left;font-size:22px;background:var(--panel2);border:1px solid var(--border);border-radius:50%;width:46px;height:46px}
.es-mic.on{background:var(--green)}.es-room{width:100%;border-radius:12px;display:block}
.es-room g[data-i]{cursor:pointer}.es-room text{pointer-events:none}`;
document.head.appendChild(css);

const tab=mk("button","","🚪 اتاق فرار فوتبالی");tab.dataset.page="escapePage";nav.appendChild(tab);
const page=mk("section","page hidden");page.id="escapePage";
const panel=mk("div","panel"),mic=btn("🔇",toggleMic,"es-mic"),msg=mk("div","status"),box=mk("div");
panel.append(mic,mk("h2","","🚪 اتاق فرار فوتبالی"),msg,box);page.appendChild(panel);main.appendChild(page);

const ROOMS=[
 {name:"رختکن",wall:"#1d3b2a",code:"5724",order:"جام، پیراهن، توپ، تابلو",clues:["برزیل چند بار قهرمان جام جهانی مردان شده است؟","شماره‌ی پیراهن معروف کریستیانو رونالدو چند است؟","با چندمین کارت زرد در یک بازی، بازیکن اخراج می‌شود؟","انگلیس در فینال ۱۹۶۶ چند گل زد؟"]},
 {name:"اتاق افتخارات",wall:"#2b2a4a",code:"5852",order:"جام، پیراهن، توپ، تابلو",clues:["هر تیم فوتسال چند بازیکن در زمین دارد؟","رقم آخرِ سال اولین حضور ایران در جام جهانی؟","رقم آخرِ سالی که رونالدینیو توپ طلا گرفت؟","وقت اضافه چند نیمه دارد؟"]}
];
let peer=null,me="",size=2,leader=null,isHost=false,members=[],room=0,started=0,stream=null;
const conns=new Map(),calls=new Map(),audios=new Map();
const norm=s=>s.trim().replace(/ي/g,"ی").replace(/ك/g,"ک").replace(/\s+/g," ").toLowerCase();
const pid=n=>"ffesc-"+[...norm(n)].map(c=>c.codePointAt(0).toString(16)).join("-");
const say=(t,cls)=>{msg.className="status "+(cls||"");msg.textContent=t;};

function loadLib(){
 if(window.Peer)return Promise.resolve();
 return new Promise((ok,no)=>{const s=mk("script");s.src="https://cdnjs.cloudflare.com/ajax/libs/peerjs/1.5.4/peerjs.min.js";s.onload=ok;s.onerror=()=>{s.remove();no();};document.head.appendChild(s);});
}
/* مرحله ۱: تعداد و اسم خودت */
function home(){
 box.innerHTML="";let pick=size;
 const row=mk("div","es-row");
 [2,3,4].forEach(n=>{const b=btn(n.toLocaleString("fa-IR")+" نفره",()=>{pick=n;[...row.children].forEach(x=>x.className="btn secondary");b.className="btn";},n===pick?"btn":"btn secondary");row.appendChild(b);});
 const input=mk("input");input.maxLength=20;input.placeholder="اسم خودت (رفیقت با این پیدایت می‌کند)";
 box.append(mk("div","muted","۱) تعداد بازیکنان را بزن"),row,input,btn("ادامه",async()=>{
  const name=input.value.trim();if(name.length<2){say("اسم را کامل بنویس.","error");return;}
  size=pick;say("در حال اتصال...");
  try{await loadLib();}catch{say("اتصال برقرار نشد. اینترنت را بررسی کن.","error");return;}
  if(peer)peer.destroy();
  peer=new window.Peer(pid(name));
  peer.on("open",()=>{me=name;say("آنلاین شدی: "+name,"success");search();});
  peer.on("connection",wire);
  peer.on("call",c=>{c.answer();c.on("stream",s=>{let a=audios.get(c.peer);if(!a){a=new Audio();audios.set(c.peer,a);}a.srcObject=s;a.play().catch(()=>say("برای شنیدن صدا یک بار روی صفحه بزن.","error"));});});
  peer.on("error",e=>say(e.type==="unavailable-id"?"این اسم الان آنلاین است؛ اسم دیگری بنویس.":e.type==="peer-unavailable"?"این اسم آنلاین نیست.":"خطای اتصال: "+e.type,"error"));
 }));
}
/* مرحله ۲: جستجو و درخواست */
function search(){
 box.innerHTML="";
 const input=mk("input");input.placeholder="جستجوی اسم رفیقت";
 box.append(mk("div","muted","۲) اسم دقیق رفیقت را جستجو کن. او هم باید این بخش را باز و اسمش را ثبت کرده باشد. یا منتظر درخواست بمان."),input,btn("🔍 جستجو",()=>{
  const name=input.value.trim();if(!name||norm(name)===norm(me))return;
  say("در حال جستجو...");
  const c=peer.connect(pid(name),{reliable:true,metadata:{name:me}});
  wire(c);
  c.on("open",()=>{say("پیدا شد: "+name,"success");const b=btn("📨 درخواست به "+name,()=>{isHost=true;if(!members.length)members=[me];c.send({t:"invite",from:me,size});b.disabled=true;b.textContent="منتظر قبول کردن...";});box.appendChild(b);});
 }));
}
function wire(c){
 c.on("data",d=>{
  if(d.t==="invite"&&!leader&&!isHost){
   const row=mk("div","es-row");
   row.append(mk("div","",d.from+" تو را به بازی "+d.size+" نفره دعوت کرد"),btn("✅ قبول",()=>{leader=c;size=d.size;c.send({t:"ok",name:me});row.remove();}),btn("❌ رد",()=>row.remove(),"btn secondary"));
   box.prepend(row);
  }else if(d.t==="ok"&&isHost){
   if(members.length>=size){c.send({t:"full"});return;}
   conns.set(c.peer,c);if(!members.includes(d.name))members.push(d.name);share();
  }else if(d.t==="full")say("ظرفیت بازی پر است.","error");
  else if(d.t==="lobby"&&c===leader){members=d.members;size=d.size;lobby();callAll();}
  else if(d.t==="state"&&c===leader){room=d.room;started=d.started;draw();}
  else if(d.t==="code"&&isHost)check(d.code);
 });
 c.on("close",()=>{if(c===leader||conns.delete(c.peer))say("ارتباط یک بازیکن قطع شد.","error");});
}
const send=d=>conns.forEach(c=>c.open&&c.send(d));
function share(){send({t:"lobby",members,size});lobby();callAll();}
function lobby(){
 if(started)return;
 box.innerHTML="";
 box.append(mk("div","score-box","بازیکنان "+members.length+" از "+size+": "+members.join("، ")));
 if(!isHost){box.append(mk("div","muted","منتظر شروع بازی توسط سرگروه باش."));return;}
 const start=btn("▶️ شروع",()=>{room=0;started=Date.now();send({t:"state",room,started});draw();});
 start.disabled=members.length<size;box.appendChild(start);
 if(members.length<size){const holder=box;const b=btn("➕ دعوت نفر بعدی",()=>{const kept=[...holder.childNodes];search();box.append(...kept.slice(0,1));},"btn secondary");box.appendChild(b);}
}
/* مرحله ۳: اتاق */
function draw(){
 box.innerHTML="";
 if(room>=ROOMS.length){box.append(mk("div","score-box","🏆 فرار کردید! زمان: "+Math.round((Date.now()-started)/1000)+" ثانیه"));return;}
 const r=ROOMS[room];
 const wrap=mk("div");
 wrap.innerHTML=`<svg class="es-room" viewBox="0 0 360 280" xmlns="http://www.w3.org/2000/svg">
<rect width="360" height="200" fill="${r.wall}"/><rect y="200" width="360" height="80" fill="#5a3d25"/>
<path d="M0 200H360M60 200L20 280M180 200V280M300 200L340 280" stroke="#3d2817" fill="none"/>
<circle cx="180" cy="14" r="8" fill="#ffd166"/><path d="M180 18L110 200H250Z" fill="#fff" opacity=".06"/>
<rect x="142" y="78" width="76" height="122" fill="#7a4a22" stroke="#d9a35f" stroke-width="3"/><circle cx="206" cy="142" r="5" fill="#ffd166"/><text x="180" y="112" font-size="22" text-anchor="middle">🔒</text>
<g data-i="0"><rect x="14" y="120" width="80" height="90" fill="#8b5a2b"/><text x="54" y="112" font-size="48" text-anchor="middle">🏆</text></g>
<g data-i="1"><path d="M262 70L285 58Q300 70 315 58L338 70L328 92L318 88V140H282V88L272 92Z" fill="#d62828"/><text x="300" y="112" font-size="22" fill="#fff" text-anchor="middle">?</text></g>
<g data-i="2"><circle cx="85" cy="238" r="30" fill="transparent"/><text x="85" y="252" font-size="42" text-anchor="middle">⚽</text></g>
<g data-i="3"><rect x="24" y="24" width="92" height="46" rx="4" fill="#000" stroke="#19c46a"/><text x="70" y="54" font-size="20" fill="#19c46a" text-anchor="middle">? : ?</text></g>
</svg>`;
 const clue=mk("div","clue","روی وسایل اتاق بزنید تا سرنخ‌ها را ببینید. ترتیب رمز: "+r.order);
 wrap.querySelectorAll("g[data-i]").forEach(g=>g.onclick=()=>{clue.textContent=r.clues[g.dataset.i];});
 const input=mk("input");input.inputMode="numeric";input.maxLength=4;input.placeholder="رمز ۴ رقمی در";
 box.append(mk("h3","","اتاق "+(room+1)+": "+r.name),wrap,clue,input,btn("🔑 باز کردن در",()=>{
  const code=input.value.replace(/[۰-۹]/g,d=>"۰۱۲۳۴۵۶۷۸۹".indexOf(d));
  if(code!==r.code)say("رمز اشتباه است.","error");
  if(isHost)check(code);else if(leader)leader.send({t:"code",code});
 }));
}
function check(code){
 if(!ROOMS[room]||code!==ROOMS[room].code)return;
 room++;send({t:"state",room,started});say("در باز شد! 🎉","success");draw();
}
/* بلندگو */
function callAll(){
 if(!stream||!peer)return;
 members.filter(n=>n!==me).forEach(n=>{const id=pid(n);if(!calls.has(id))calls.set(id,peer.call(id,stream));});
}
async function toggleMic(){
 if(stream){stream.getTracks().forEach(t=>t.stop());stream=null;calls.forEach(c=>c&&c.close());calls.clear();mic.textContent="🔇";mic.classList.remove("on");return;}
 if(members.length<2){say("اول رفیقت باید درخواست را قبول کند.","error");return;}
 try{stream=await navigator.mediaDevices.getUserMedia({audio:true});}catch{say("اجازه‌ی میکروفون داده نشد.","error");return;}
 mic.textContent="🔊";mic.classList.add("on");callAll();
}
home();
})();
