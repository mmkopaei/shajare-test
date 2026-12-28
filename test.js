async function runTests(){
 const {Tree}=Shajare,name='shajare-test-'+Date.now(),t=await Tree.open(name),res=[];
 const ok=(title,v)=>res.push([title,!!v]);const fails=f=>{try{f();return false}catch(e){return true}};
 const P=(first,sex,o={})=>t.addPerson({first,sex,last:'نمونه',...o});
 const gf=P('حسن','m',{life:'d',sfx:'تهرانی'}),dad=P('علی','m',{sayyid:true}),mom=P('مریم','f'),ex=P('زهرا','f');
 const me=P('رضا','m',{born:{y:1360}}),sis=P('سارا','f',{born:{y:1355,m:2}}),half=P('نگار','f'),ad=P('امید','m'),mk=P('کیان','m');
 t.setParent(dad,gf);
 for(const c of [me,sis]){t.setParent(c,dad);t.setParent(c,mom)}
 t.setParent(half,dad);t.setParent(half,ex);
 t.setParent(ad,mom,'adopt');
 t.setParent(mk,sis);
 const m1=t.marriagesOf(dad).find(m=>m.a===ex||m.b===ex).id;t.setMarriage(m1,{status:'d'});
 ok('دو ازدواج پدر و یک طلاق',t.marriagesOf(dad).length===2);
 ok('ازدواج دوباره پس از طلاق، رکورد تازه',(t.marry(dad,ex),t.marriagesOf(ex).length===2));
 ok('خواهر تنی',t.sibling(me,sis)==='f');
 ok('ناتنی از پدر',t.sibling(me,half)==='p');
 ok('فرزندخوانده',t.sibling(me,ad)==='k');
 ok('ترتیب سنی',t.siblingsOf(me)[0]===sis);
 ok('سید رو به بالا و پایین',t.fullName(gf).startsWith('سید ')&&t.fullName(me).startsWith('سید ')&&t.fullName(sis).includes('سادات'));
 ok('سید از مادر منتقل نمی‌شود',!t.sayyidSet().has(mk));
 ok('پسوند ارثی',t.fullName(me).endsWith('تهرانی'));
 t.update(dad,{sfx:''});ok('حذف پسوند در یک شاخه',!t.fullName(me).includes('تهرانی')&&t.fullName(gf).includes('تهرانی'));
 ok('جلوگیری از حلقه',fails(()=>t.setParent(gf,me)));
 ok('فقط یک پدر زیستی',fails(()=>t.setParent(me,gf)));
 t.remove(sis);ok('حذف قابل بازگشت (حذف)',!t.siblingsOf(me).includes(sis));
 t.restore(sis);ok('حذف قابل بازگشت (بازیابی)',t.sibling(me,sis)==='f');
 await t.save();t.db.close();const u=await Tree.open(name);
 ok('ذخیره و خواندن دوباره',u.live('persons').length===9&&u.sibling(me,half)==='p'&&u.marriagesOf(dad).length===3);
 u.db.close();indexedDB.deleteDatabase(name);return res;
}
