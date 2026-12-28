async function runExchangeTests(){
 const {Tree,Exchange:X}=Shajare,n='shajare-x-'+Date.now(),names=[n+'a',n+'m'],res=[],pass='123456-test';
 const ok=(t,v)=>res.push([t,!!v]);const fails=async f=>{try{await f();return false}catch(e){return true}};
 const A=await Tree.open(names[0]),M=await Tree.open(names[1],'member');
 const dad=A.addPerson({first:'علی',last:'نمونه',ncode:'0000000000',tel:'09000000000'}),son=A.addPerson({first:'رضا',last:'نمونه'}),old=A.addPerson({first:'سینا',last:'نمونه'});A.setParent(son,dad);
 const start=await X.makeFile(A,pass);
 ok('فایل رمزدار است',!start.includes('علی'));
 ok('گذرواژه نادرست رد می‌شود',await fails(()=>X.openFile(start,'wrong-pass')));
 ok('فایل دستکاری‌شده رد می‌شود',await fails(()=>{const f=JSON.parse(start);f.data=(f.data[0]==='A'?'B':'A')+f.data.slice(1);return X.openFile(JSON.stringify(f),pass)}));
 const info=await X.importStart(M,start,pass);
 ok('دریافت فایل شروع',M.live('persons').length===3&&M.parent(son,'father')===dad);
 ok('کد ملی و تلفن فرستاده نمی‌شود',!M.person(dad).ncode&&!M.person(dad).tel);
 M.update(dad,{life:'d'});M.update(son,{first:'محمدرضا'});M.remove(old);
 const kid=M.addPerson({first:'نیما',last:'نمونه'});M.setParent(kid,son);
 const dup=M.addPerson({first:'مینا',last:'نمونه'});
 A.update(son,{first:'امیررضا'});A.addPerson({first:'مینا',last:'نمونه'});await A.save();await M.save();
 const reply=await X.makeFile(M,pass,{startId:info.startId});
 const count=A.data.persons.size,r=await X.analyze(A,reply,pass),st=i=>r.items.find(x=>x.id===i)?.status;
 ok('تغییر از طرف عضو',st(dad)==='changed');
 ok('تغییر از هر دو طرف: تعارض',st(son)==='conflict');
 ok('حذف فقط پیشنهاد می‌شود',st(old)==='delete'&&!!A.person(old));
 ok('شخص تازه',st(kid)==='new');
 ok('احتمال تکراری',st(dup)==='duplicate');
 ok('رابطه تازه',r.items.some(x=>x.store==='parents'&&x.status==='new'));
 ok('بررسی فایل چیزی را تغییر نمی‌دهد',A.data.persons.size===count&&A.person(dad).life==='a');
 const r0=await X.analyze(A,start,pass);
 ok('برگشت همان فایل شروع تغییری ندارد',r0.items.every(x=>x.status==='same'));
 A.db.close();M.db.close();names.forEach(x=>indexedDB.deleteDatabase(x));return res;
}
