"use strict";
const $=id=>document.getElementById(id);

// Read menu information directly from the editable product HTML blocks.
useCatalogue(document);
const menuSections = Array.from(document.querySelectorAll("#menuGrid > [data-category]"));
let menuCards = new Map(Array.from(document.querySelectorAll("#menuGrid article[data-id]"), card => [Number(card.dataset.id), card]));
const STATIC_MENU=MENU.slice(), staticCards=new Map(Array.from(menuCards,([id,card])=>[id,card.cloneNode(true)]));
const tr={
  "en": {
    "selectBranch": "Select your branch",
    "restaurant": "Indian restaurant",
    "locations": "Locations",
    "hero": "A taste of India.",
    "heroDesc": "From fragrant spices to comforting classics, find your favourite dish.",
    "explore": "Explore the menu ↗",
    "demo": "Design preview · Sample menu, prices and illustrative food photography.",
    "ourMenu": "Our menu",
    "chooseDish": "Choose what you’re craving.",
    "search": "Search dishes",
    "noResults": "No dishes match your search.",
    "tableLabel": "Table number",
    "waiter": "Call Waiter",
    "bill": "Request Bill",
    "ingredients": "Ingredients",
    "ourLocations": "Our locations",
    "unconfigured": "Restaurant details will be added here.",
    "openMaps": "Open in Maps",
    "pricePending": "Price to be confirmed"
  },
  "ar": {
    "selectBranch": "اختر الفرع",
    "restaurant": "مطعم هندي",
    "locations": "المواقع",
    "hero": "مذاق الهند.",
    "heroDesc": "من التوابل العطرة إلى الأطباق الكلاسيكية، اختر طبقك المفضل.",
    "explore": "استكشف القائمة ↗",
    "demo": "معاينة التصميم · قائمة وأسعار وصور توضيحية.",
    "ourMenu": "قائمة الطعام",
    "chooseDish": "اختر ما تشتهيه.",
    "search": "ابحث عن طبق",
    "noResults": "لا توجد أطباق مطابقة لبحثك.",
    "tableLabel": "رقم الطاولة",
    "waiter": "استدعاء النادل",
    "bill": "طلب الفاتورة",
    "ingredients": "المكونات",
    "ourLocations": "مواقعنا",
    "unconfigured": "ستتم إضافة تفاصيل المطعم هنا.",
    "openMaps": "فتح الخريطة",
    "pricePending": "السعر قيد التأكيد"
  }
};
let lang="en", category="all", current=null, actionModal=null, toastTimer, serviceBusy=false;
const T=k=>tr[lang][k]||k;
const branchSelect=$("branchSelect");
const branchIds=["sohar","muscat-hills"];
let branch=branchIds.includes(new URLSearchParams(location.search).get("branch"))?new URLSearchParams(location.search).get("branch"):"sohar";
let menuReady=!window.NamaskarBackend?.configured, loadVersion=0;
branchSelect.value=branch;
const branchInfo=(id=branch)=>CONFIG.locations.find(l=>l.id===id);
const available=p=>!!p&&p.branches?.includes(branch);
function branchLabels(){
 branchSelect.options[0].textContent=lang==="ar"?"صحار":"Sohar";
 branchSelect.options[1].textContent=lang==="ar"?"مسقط هيلز":"Muscat Hills";
}
function menuStatus(message){const el=$("liveMenuStatus");el.textContent=message;el.hidden=!message;}
function safeImage(v){v=String(v||"").trim();return /^(pictures\/[^<>]+|https:\/\/[^<>]+)$/i.test(v)?v:"";}
function buildLiveCard(row){
 const id=Number(row.product_id), card=staticCards.get(id)?.cloneNode(true)||document.createElement("article");
 if(!staticCards.has(id)){card.className="food-card compact-card";card.innerHTML='<button class="food-photo" data-action="details" type="button" hidden><img class="dish-image" loading="lazy" alt=""></button><div class="food-body"><button class="dish-name" data-action="details" type="button"><span class="name-en" lang="en"></span><span class="name-ar" lang="ar"></span></button><div class="dish-details"><p class="description-en"></p><p class="description-ar"></p><div class="dish-ingredients" hidden><ul class="ingredients-en"></ul><ul class="ingredients-ar"></ul></div></div><div class="food-bottom"><span class="food-price"><span class="price-value"></span> OMR</span></div></div>';}
 card.dataset.id=String(id);card.dataset.branches=branch;
 card.querySelector(".name-en").textContent=row.name;card.querySelector(".name-ar").textContent=row.arabic;
 card.querySelector(".price-value").textContent=Number(row.price).toFixed(3);
 const img=card.querySelector(".dish-image"),src=safeImage(row.image);if(src)img.src=src;else img.removeAttribute("src");
 img.addEventListener("error",()=>{card.querySelector(".food-photo").hidden=true;card.classList.remove("has-photo");});
 return card;
}
async function syncBranch(){
 const version=++loadVersion;
 if(!window.NamaskarBackend?.configured){MENU=STATIC_MENU.slice();menuReady=true;menuStatus("");applyLang();return;}
 menuReady=false;menuStatus(lang==="ar"?"جاري تحميل قائمة الفرع…":"Loading branch menu…");renderMenu();
 try{
  const [rows,settings]=await Promise.all([NamaskarBackend.api("namaskar_menu_items","branch=eq."+branch+"&available=eq.true&order=product_id.asc"),NamaskarBackend.api("namaskar_branches","id=eq."+branch)]);
  if(version!==loadVersion)return;
  if(!Array.isArray(rows)||!rows.length)throw Error("Menu unavailable");
  for(const section of menuSections)section.querySelector(".menu-group-grid").replaceChildren();
  for(const row of rows){const group=menuSections.find(s=>s.dataset.category===row.category);if(group)group.querySelector(".menu-group-grid").append(buildLiveCard(row));}
  useCatalogue(document);menuCards=new Map(Array.from(document.querySelectorAll("#menuGrid article[data-id]"),card=>[Number(card.dataset.id),card]));bindMenu();
  const info=branchInfo();if(info&&/^\d{8,15}$/.test(String(settings?.[0]?.whatsapp||"")))info.phone="+"+settings[0].whatsapp;
  menuReady=true;menuStatus("");applyLang();
 }catch(e){if(version!==loadVersion)return;menuReady=false;menuStatus(lang==="ar"?"تعذر تحميل القائمة المباشرة. يرجى تحديث الصفحة.":"Live menu unavailable. Please refresh.");renderMenu();}
}
branchSelect.addEventListener("change",()=>{
 const next=branchSelect.value;if(next===branch)return;
 branch=next;$("locationNumber").value="";current=null;category="all";closeModal();$("search").value="";branchLabels();applyLang();syncBranch();
});
const money=n=>Number(n).toFixed(3)+" "+CONFIG.currency;
const product=id=>MENU.find(p=>p.id===Number(id));
const localized=(p,k,ar)=>lang==="ar"?(p[ar]||p[k]):p[k];
const categoryLabel=p=>categoryFor(p)?.[lang]||"";
function E(tag,cls,value){const e=document.createElement(tag);if(cls)e.className=cls;if(value!==undefined)e.textContent=value;return e;}
function notify(s){$("toast").textContent=s;$("toast").classList.add("show");clearTimeout(toastTimer);toastTimer=setTimeout(()=>$("toast").classList.remove("show"),2300);}
function button(cls,text,handler,label){const b=E("button",cls,text);b.type="button";if(label)b.setAttribute("aria-label",label);b.addEventListener("click",handler);return b;}
function photo(p,cls){const img=E("img",cls);img.src=imageFor(p);img.alt=localized(p,"name","ar");img.loading="lazy";return img;}
function openModal(id){closeModal();actionModal=$(id);actionModal.hidden=false;document.body.style.overflow="hidden";actionModal.querySelector("button")?.focus();}
function closeModal(){if(actionModal)actionModal.hidden=true;actionModal=null;document.body.style.overflow="";}
document.querySelectorAll("[data-close]").forEach(b=>b.addEventListener("click",closeModal));
document.querySelectorAll(".modal").forEach(m=>m.addEventListener("click",e=>{if(e.target===m)closeModal();}));
document.addEventListener("keydown",e=>{if(e.key==="Escape")closeModal();});
function applyLang(){
 document.documentElement.lang=lang;document.documentElement.dir=lang==="ar"?"rtl":"ltr";
 document.querySelectorAll("[data-i18n]").forEach(e=>e.textContent=T(e.dataset.i18n));
 document.querySelectorAll("[data-ph]").forEach(e=>e.placeholder=T(e.dataset.ph));
 $("langToggle").textContent=lang==="en"?"العربية":"English";
 $("demoNotice").hidden=!CONFIG.demoMode;
 branchLabels();renderCategories();renderMenu();
}
function renderCategories(){const root=$("categoryNav");root.replaceChildren();for(const c of CATEGORIES){if(c.id!=="all"&&!MENU.some(p=>available(p)&&p.category===c.id))continue;const b=button("category-btn"+(category===c.id?" active":""),c[lang],()=>{category=c.id;renderCategories();renderMenu();});b.setAttribute("aria-pressed",String(c.id===category));root.append(b);}}
// Keep all products in HTML. Search and category filters only hide/show them.
function renderMenu(){
 const q=$("search").value.trim().toLocaleLowerCase();
 let visibleCount=0;
 for(const section of menuSections){
  let groupVisible=false;
  for(const card of section.querySelectorAll("article[data-id]")){
   const p=product(card.dataset.id);
   const match=available(p)&&(category==="all"||p.category===category)&&(!q||[p.name,p.ar,p.desc,p.descAr,categoryLabel(p)].join(" ").toLocaleLowerCase().includes(q));
   card.hidden=!match;
   if(!p)continue;
   if(match){groupVisible=true;visibleCount++;}
   const photoBtn=card.querySelector(".food-photo");
   const thumbnail=card.querySelector(".dish-image");
   photoBtn.hidden=!p.image;
   card.classList.toggle("has-photo",!!p.image);
   thumbnail.alt=localized(p,"name","ar");
   photoBtn.setAttribute("aria-label",localized(p,"name","ar"));
   const nameBtn=card.querySelector(".dish-name");
   nameBtn.setAttribute("title",lang==="ar"?"عرض تفاصيل المنتج":"View item details");
   const en=card.querySelector(".description-en"), ar=card.querySelector(".description-ar");
   en.hidden=lang!=="en"||!p.desc;
   ar.hidden=lang!=="ar"||!p.descAr;
   card.querySelector(".dish-details").hidden=!(lang==="ar"?p.descAr:p.desc);
  }
  section.hidden=!groupVisible;
 }
 $("emptySearch").hidden=visibleCount>0;
}

function bindMenu(){
 for(const [id,card] of menuCards){
  card.querySelectorAll('[data-action="details"]').forEach(btn=>btn.addEventListener("click",()=>openProduct(id)));
 }
}
bindMenu();
function openProduct(id){
 current=product(id);if(!available(current)||!menuReady)return;
 $("pmPhoto").hidden=!current.image;$("pmPhoto").replaceChildren(...(current.image?[photo(current)]:[]));$("pmName").textContent=localized(current,"name","ar");$("pmAr").textContent=lang==="ar"?current.name:current.ar;$("pmDesc").textContent=localized(current,"desc","descAr");
 $("pmDesc").hidden=!localized(current,"desc","descAr");const ing=localized(current,"ingredients","ingredientsAr")||[];$("pmIngredientsTitle").hidden=!ing.length;$("pmIng").hidden=!ing.length;$("pmIng").replaceChildren(...ing.map(s=>E("li","",s)));
 $("pmPrice").textContent=current.price==null?T("pricePending"):money(current.price);openModal("productModal");
}
// Location cards always have space for a real restaurant photo.
function renderLocations(){
 const root=$("locList");root.replaceChildren();
 for(const l of CONFIG.locations){
  const card=E("article","loc-card");
  const frame=E("div","loc-photo");
  const placeholder=E("span","loc-photo-placeholder",lang==="ar"?"صورة الفرع":"Location photo");
  frame.append(placeholder);
  if(l.photo){
   const im=E("img");
   im.alt=localized(l,"name","ar");
   im.hidden=true;
   im.addEventListener("load",()=>{im.hidden=false;placeholder.hidden=true;});
   im.addEventListener("error",()=>{im.hidden=true;placeholder.hidden=false;});
   frame.append(im);
   im.src=l.photo;
  }
  card.append(frame,E("h3","",localized(l,"name","ar")));
  const address=localized(l,"address","addressAr"),hours=localized(l,"hours","hoursAr");
  if(address){
   const row=E("p","loc-detail");
   row.append(E("strong","",lang==="ar"?"العنوان: ":"Address: "),document.createTextNode(address));
   card.append(row);
  }
  if(hours){
   const row=E("p","loc-detail");
   row.append(E("strong","",lang==="ar"?"ساعات العمل: ":"Opening hours: "),document.createTextNode(hours));
   card.append(row);
  }
  if(l.phone){
   const row=E("p","loc-detail");
   const a=E("a","loc-phone",l.phone);
   a.href="tel:"+l.phone.replace(/[^\d+]/g,"");
   a.dir="ltr";
   row.append(E("strong","",lang==="ar"?"الهاتف: ":"Phone: "),a);
   card.append(row);
  }
  if(!address&&!hours&&!l.phone&&!l.map)card.append(E("p","",T("unconfigured")));
  if(l.map&&/^https?:\/\//i.test(l.map)){
   const a=E("a","secondary-btn loc-map",T("openMaps"));
   a.href=l.map;a.target="_blank";a.rel="noopener";
   card.append(a);
  }
  root.append(card);
 }
 openModal("locModal");
}
$("locBtn").addEventListener("click",renderLocations);$("footerLoc").addEventListener("click",renderLocations);
$("langToggle").addEventListener("click",()=>{lang=lang==="en"?"ar":"en";applyLang();});
$("search").addEventListener("input",renderMenu);
function validTableNumber(value){return /^\d{1,3}$/.test(value)&&Number(value)>=1&&Number(value)<=100;}
async function serviceRequest(type){
 if(serviceBusy)return;
 const field=$("locationNumber"), value=field.value.trim();
 if(!validTableNumber(value)){
  field.setAttribute("aria-invalid","true");notify(lang==="ar"?"أدخل رقم طاولة من ١ إلى ١٠٠":"Enter a table number from 1 to 100.");field.focus();return;
 }
 field.removeAttribute("aria-invalid");
 if(!window.NamaskarBackend?.configured){notify(lang==="ar"?"الخدمة غير متاحة. يرجى التواصل مع الموظفين.":"Service is unavailable. Please ask staff directly.");return;}
 const requestBranch=branch;
 const controls=[$("waiterCall"),$("billRequest")];
 serviceBusy=true;controls.forEach(b=>b.disabled=true);
 try{
  const result=await NamaskarBackend.rpc("namaskar_request_service",{p_branch:requestBranch,p_table:Number(value),p_kind:type});
  notify(result==="duplicate"?(lang==="ar"?"تم إرسال الطلب بالفعل":"Request already active."):(lang==="ar"?"تم إرسال الطلب إلى الموظفين":"Request sent to branch staff."));
 }catch(e){notify(lang==="ar"?"تعذر الاتصال. يرجى المحاولة مجدداً":"Live request failed. Please try again or contact staff.");}
 finally{serviceBusy=false;controls.forEach(b=>b.disabled=false);}
}
$("locationNumber").addEventListener("input",e=>{e.target.value=e.target.value.replace(/[٠-٩]/g,c=>String(c.charCodeAt(0)-1632)).replace(/[۰-۹]/g,c=>String(c.charCodeAt(0)-1776)).replace(/[^0-9]/g,"").slice(0,3);e.target.removeAttribute("aria-invalid");});
$("waiterCall").addEventListener("click",()=>serviceRequest("waiter"));
$("billRequest").addEventListener("click",()=>serviceRequest("bill"));
applyLang();syncBranch();
if("serviceWorker" in navigator&&/^https?:$/.test(location.protocol))navigator.serviceWorker.register("sw.js",{updateViaCache:"none"}).then(r=>r.update()).catch(()=>{});
