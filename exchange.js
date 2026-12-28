/* فایل تبادل رمزدار و بررسی تغییرات (مرحله ۱-ب) */
(function(g){
const FORMAT=1, ITER=210000, LINKS=['parents','marriages','siblings'], ALL=['persons',...LINKS,'photos'];
const PRIVATE=['ncode','tel','mobile','email','addr','insta','telegram','whatsapp','eitaa'];
const enc=new TextEncoder(), dec=new TextDecoder();
const b64=u=>{let s='';for(let i=0;i<u.length;i+=32768)s+=String.fromCharCode(...u.subarray(i,i+32768));return btoa(s)};
const bin=s=>Uint8Array.from(atob(s),c=>c.charCodeAt(0));
async function key(pass,salt){const k=await crypto.subtle.importKey('raw',enc.encode(pass),'PBKDF2',false,['deriveKey']);
 return crypto.subtle.deriveKey({name:'PBKDF2',salt,iterations:ITER,hash:'SHA-256'},k,{name:'AES-GCM',length:256},false,['encrypt','decrypt'])}
function metaId(t,id){const m=t.data.meta.get(id);if(m)return m.value;const v=crypto.randomUUID();t.put('meta',{id,value:v});return v}
const clean=(r,priv)=>Object.fromEntries(Object.entries(r).filter(([k])=>priv||!PRIVATE.includes(k)));

/* ids=null یعنی همه؛ startId در پاسخ عضو همان شناسه فایل شروع است */
async function makeFile(t,pass,{ids=null,includePrivate=false,startId=null}={}){
 if(!pass||pass.length<6)throw Error('گذرواژه دست‌کم ۶ نویسه باشد');
 const set=ids&&new Set(ids), isStart=!startId;startId=startId||crypto.randomUUID();
 const inSet=(s,r)=>!set||(s==='persons'?set.has(r.id):s==='photos'?set.has(r.person):s==='parents'?set.has(r.child)&&set.has(r.parent):set.has(r.a)&&set.has(r.b));
 const records={};for(const s of ALL)records[s]=[...t.data[s].values()].filter(r=>inSet(s,r)).map(r=>clean(r,includePrivate));
 const info={app:'shajare',format:FORMAT,dataset:metaId(t,'dataset'),install:metaId(t,'install:'+t.db.name),startId,date:new Date().toISOString(),counts:Object.fromEntries(ALL.map(s=>[s,records[s].length]))};
 if(isStart)t.put('meta',{id:'start:'+startId,value:records}); /* نسخه مبنا برای تشخیص طرف تغییر */
 await t.save();
 const salt=crypto.getRandomValues(new Uint8Array(16)),iv=crypto.getRandomValues(new Uint8Array(12));
 const data=await crypto.subtle.encrypt({name:'AES-GCM',iv},await key(pass,salt),enc.encode(JSON.stringify({info,records})));
 return JSON.stringify({app:'shajare',format:FORMAT,salt:b64(salt),iv:b64(iv),data:b64(new Uint8Array(data))});
}
async function openFile(text,pass){
 let f;try{f=JSON.parse(text)}catch(e){throw Error('فایل تبادل معتبر نیست')}
 if(f.app!=='shajare')throw Error('فایل تبادل این برنامه نیست');
 if(f.format>FORMAT)throw Error('فایل با نسخه جدیدتر ساخته شده؛ برنامه را به‌روز کنید');
 try{const p=await crypto.subtle.decrypt({name:'AES-GCM',iv:bin(f.iv)},await key(pass,bin(f.salt)),bin(f.data));
  const o=JSON.parse(dec.decode(p));for(const s of ALL)if(o.records[s].length!==o.info.counts[s])throw 0;return o}
 catch(e){throw Error('گذرواژه نادرست است یا فایل خراب شده')}
}
/* فقط روی دستگاه خالی عضو */
async function importStart(t,text,pass){
 const o=await openFile(text,pass);if(t.data.persons.size)throw Error('این دستگاه خالی نیست');
 for(const s of ALL)for(const r of o.records[s]){t.data[s].set(r.id,r);t.dirty.add(s+'|'+r.id)}
 t.put('meta',{id:'dataset',value:o.info.dataset});t.put('meta',{id:'start',value:o.info.startId});await t.save();return o.info;
}
const body=r=>{const {rev,by,at,...x}=r;return x};
const stable=v=>JSON.stringify(v,(k,x)=>x&&typeof x==='object'&&!Array.isArray(x)?Object.fromEntries(Object.entries(x).sort()):x);
/* فیلدهای خصوصیِ نیامده در فایل، تغییر حساب نمی‌شوند */
const same=(mine,their)=>{const m=body(mine),h=body(their);for(const k of PRIVATE)if(!(k in h))delete m[k];return stable(m)===stable(h)};
const norm=s=>(s||'').replace(/ي/g,'ی').replace(/ك/g,'ک').replace(/[\s\u200c]/g,'');
/* فقط گزارش می‌دهد و چیزی را در داده‌ها تغییر نمی‌دهد */
async function analyze(t,text,pass){
 const o=await openFile(text,pass);
 if(o.info.dataset!==t.data.meta.get('dataset')?.value)throw Error('فایل مربوط به مجموعه دیگری است');
 const base=t.data.meta.get('start:'+o.info.startId)?.value, out=[];
 for(const s of ALL){const was=new Map((base?.[s]||[]).map(r=>[r.id,r]));
  for(const r of o.records[s]){const mine=t.data[s].get(r.id),b=was.get(r.id);let status;
   if(!mine){status='new';if(s==='persons'&&t.live(s).some(p=>norm(p.first)===norm(r.first)&&norm(p.last)===norm(r.last)&&(!p.born?.y||!r.born?.y||p.born.y===r.born.y)))status='duplicate';if(r.deleted)continue}
   else if(same(mine,r)||(b&&same(b,r)))status='same';
   else if(b&&same(mine,b))status=r.deleted?'delete':'changed';
   else status='conflict';
   out.push({store:s,id:r.id,status,mine,their:r})}}
 return {info:o.info,items:out};
}
g.Shajare.Exchange={makeFile,openFile,importStart,analyze,PRIVATE};
})(globalThis);
