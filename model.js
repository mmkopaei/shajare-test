/* شجره‌نامه من ـ مدل داده (مرحله ۱-الف) */
(function(g){
const VERSION=1, STORES=['persons','parents','marriages','siblings','photos','meta'];
const uuid=()=>crypto.randomUUID(), now=()=>new Date().toISOString();
const LIFE={a:'زنده',d:'درگذشته',s:'شهید',u:'نامشخص'}, MARRIAGE={c:'فعلی',d:'طلاق',w:'پایان با فوت',u:'نامشخص'};
const PTYPE={bio:'زیستی',legal:'قانونی',adopt:'فرزندخواندگی',guard:'سرپرستی'};
const req=r=>new Promise((ok,no)=>{r.onsuccess=()=>ok(r.result);r.onerror=()=>no(r.error)});

class Tree{
 static async open(name='shajare',by='admin'){
  const o=indexedDB.open(name,VERSION);
  o.onupgradeneeded=()=>STORES.forEach(s=>{if(!o.result.objectStoreNames.contains(s))o.result.createObjectStore(s,{keyPath:'id'})});
  const t=new Tree();t.db=await req(o);t.by=by;await t.load();return t;
 }
 async load(){this.data={};for(const s of STORES){const all=await req(this.db.transaction(s).objectStore(s).getAll());this.data[s]=new Map(all.map(r=>[r.id,r]))}this.dirty=new Set()}
 put(store,rec){const old=this.data[store].get(rec.id);const r={...old,...rec,id:rec.id||uuid()};r.rev=(old?.rev||0)+1;r.by=this.by;r.at=now();this.data[store].set(r.id,r);this.dirty.add(store+'|'+r.id);return r}
 /* همه تغییرات یک‌جا و اتمی ذخیره می‌شود */
 async save(){if(!this.dirty.size)return;const items=[...this.dirty].map(k=>k.split('|'));
  const tx=this.db.transaction([...new Set(items.map(i=>i[0]))],'readwrite');
  for(const [s,id] of items)tx.objectStore(s).put(this.data[s].get(id));
  await new Promise((ok,no)=>{tx.oncomplete=ok;tx.onabort=tx.onerror=()=>no(tx.error)});this.dirty.clear()}

 person(id){const p=this.data.persons.get(id);return p&&!p.deleted?p:null}
 live(store){return [...this.data[store].values()].filter(r=>!r.deleted)}
 addPerson(f){if(!f.first?.trim())throw Error('نام لازم است');return this.put('persons',{last:'',sex:'m',life:'a',...f,id:undefined}).id}
 update(id,f){return this.put('persons',{...f,id})}
 remove(id){this.put('persons',{id,deleted:now()})}
 restore(id){this.put('persons',{id,deleted:null})}
 need(...ids){for(const i of ids)if(!this.person(i))throw Error('شخص پیدا نشد')}

 parentsOf(c){return this.live('parents').filter(l=>l.child===c&&this.person(l.parent))}
 childrenOf(p){return this.live('parents').filter(l=>l.parent===p&&this.person(l.child)).map(l=>l.child)}
 parent(c,role){const l=this.parentsOf(c).filter(x=>x.role===role);return (l.find(x=>x.type==='bio')||l[0])?.parent}
 bio(c,role){return this.parentsOf(c).find(x=>x.role===role&&x.type==='bio')?.parent}
 isAncestor(a,of,seen=new Set()){return this.parentsOf(of).some(l=>l.parent===a||(!seen.has(l.parent)&&seen.add(l.parent)&&this.isAncestor(a,l.parent,seen)))}
 setParent(child,parent,type='bio'){this.need(child,parent);
  const role=this.person(parent).sex==='m'?'father':'mother';
  if(child===parent||this.isAncestor(child,parent))throw Error('رابطه حلقه‌ای ممکن نیست');
  if(this.parentsOf(child).some(l=>l.parent===parent))throw Error('این رابطه قبلاً ثبت شده');
  if(type==='bio'&&this.bio(child,role))throw Error('والد زیستی قبلاً ثبت شده');
  this.put('parents',{child,parent,role,type});
  const other=this.parent(child,role==='father'?'mother':'father');
  if(type==='bio'&&other&&this.bio(child,role==='father'?'mother':'father')&&!this.marriagesOf(other).some(m=>m.a===parent||m.b===parent))this.marry(parent,other)}

 marriagesOf(p){return this.live('marriages').filter(m=>(m.a===p||m.b===p)&&this.person(m.a)&&this.person(m.b))}
 marry(a,b,f={}){this.need(a,b);if(a===b)throw Error('نامعتبر');
  if(this.marriagesOf(a).some(m=>(m.a===b||m.b===b)&&m.status==='c'))throw Error('ازدواج فعلی ثبت شده است');
  const dead=[a,b].some(i=>'ds'.includes(this.person(i).life));
  return this.put('marriages',{a,b,status:dead?'w':'c',...f,id:undefined}).id}
 setMarriage(id,f){this.put('marriages',{...f,id})}

 /* kind: f تنی ، p ناتنی از پدر ، m ناتنی از مادر */
 declareSibling(a,b,kind='f'){this.need(a,b);this.put('siblings',{a,b,kind})}
 sibling(a,b){if(a===b)return null;
  const [fa,fb,ma,mb]=[this.parent(a,'father'),this.parent(b,'father'),this.parent(a,'mother'),this.parent(b,'mother')];
  const sf=fa&&fa===fb, sm=ma&&ma===mb, df=fa&&fb&&fa!==fb, dm=ma&&mb&&ma!==mb;
  if(df&&dm)return null;
  if(sf||sm){const viaBio=(sf&&this.bio(a,'father')===fa&&this.bio(b,'father')===fa)||(sm&&this.bio(a,'mother')===ma&&this.bio(b,'mother')===ma);
   if(!viaBio)return 'k'; /* از راه فرزندخواندگی یا سرپرستی */
   if(sf&&sm)return 'f';if(df)return 'm';if(dm)return 'p'}
  const l=this.live('siblings').find(s=>(s.a===a&&s.b===b)||(s.a===b&&s.b===a));
  if(df)return 'm';if(dm)return sf||l?'p':null;
  return l?l.kind:sf||sm?'f':null}
 siblingsOf(id){return this.byAge(this.live('persons').map(p=>p.id).filter(x=>this.sibling(id,x)))}

 /* سید: فقط خط پدری زیستی، رو به بالا و پایین */
 sayyidSet(){const seen=new Set(this.live('persons').filter(p=>p.sayyid).map(p=>p.id)),st=[...seen];
  while(st.length){const i=st.pop(),p=this.person(i);
   const near=[this.bio(i,'father'),...(p.sex==='m'?this.childrenOf(i).filter(c=>this.bio(c,'father')===i):[]),...this.siblingsOf(i).filter(x=>'fp'.includes(this.sibling(i,x)))];
   for(const n of near)if(n&&!seen.has(n)){seen.add(n);st.push(n)}}
  return seen}
 /* پسوند: undefined یعنی ارثی از پدر؛ رشته خالی یعنی حذف شده */
 suffix(id,n=0){const p=this.person(id);if(p.sfx!==undefined&&p.sfx!==null)return p.sfx;const f=this.parent(id,'father');return f&&n<60?this.suffix(f,n+1):''}
 fullName(id,say=this.sayyidSet()){const p=this.person(id);let n=p.first;
  if(say.has(id)&&!/(^|\s)(سید|سیده|سادات)(\s|$)/.test(n))n=p.sex==='m'?'سید '+n:p.title==='before'?'سیده '+n:n+' سادات';
  const l=p.last||'',x=this.suffix(id);return (n+' '+l+(x&&!l.includes(x)?' '+x:'')).trim()}
 /* تاریخ شمسی {y,m?,d?}؛ افراد بدون تاریخ آخر */
 byAge(ids){const k=i=>{const b=this.person(i).born;return b?.y?b.y*10000+(b.m||0)*100+(b.d||0):1e12};return [...ids].sort((a,b)=>k(a)-k(b))}
}
g.Shajare={Tree,LIFE,MARRIAGE,PTYPE,VERSION};
})(globalThis);
