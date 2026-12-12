'use strict';

const ICONS={
  family:'<path d="M16 21v-2a4 4 0 0 0-4-4H6a4 4 0 0 0-4 4v2m20 0v-2a4 4 0 0 0-3-3.87M15 3.13a4 4 0 0 1 0 7.75"/><circle cx="9" cy="7" r="4"/>',
  heart:'<path d="M20.8 4.6a5.5 5.5 0 0 0-7.8 0L12 5.7l-1.1-1.1a5.5 5.5 0 0 0-7.8 7.8L12 21l8.8-8.6a5.5 5.5 0 0 0 0-7.8Z"/>',
  gift:'<rect x="3" y="8" width="18" height="4" rx="1"/><path d="M5 12v9h14v-9M12 8v13"/><path d="M12 8H7.5A2.5 2.5 0 1 1 10 5.5Zm0 0h4.5A2.5 2.5 0 1 0 14 5.5Z"/>',
  shuffle:'<path d="m18 3 3 3-3 3m0 6 3 3-3 3M3 6h3c6 0 6 12 12 12h3M3 18h3c6 0 6-12 12-12h3"/>',
  lock:'<rect x="5" y="10" width="14" height="11" rx="2"/><path d="M8 10V7a4 4 0 0 1 8 0v3m-4 5v2"/>',
  plus:'<path d="M12 5v14M5 12h14"/>',
  userplus:'<path d="M16 21v-2a4 4 0 0 0-4-4H6a4 4 0 0 0-4 4v2m18-13v6m-3-3h6"/><circle cx="9" cy="7" r="4"/>',
  search:'<circle cx="10.8" cy="10.8" r="7.2"/><path d="m16.1 16.1 4.5 4.5"/>',
  chevron:'<path d="m9 5 7 7-7 7"/>',
  link:'<path d="m10 13 4-4m-6 7-1 1a4.25 4.25 0 0 1-6-6l4-4a4.25 4.25 0 0 1 6 0m2 1 1-1a4.25 4.25 0 0 1 6 6l-4 4a4.25 4.25 0 0 1-6 0" transform="translate(1 0)"/>',
  check:'<path d="m5 12 4 4L19 6"/>',
  edit:'<path d="m15 4 5 5M4 20l5-1L20 8a3.5 3.5 0 0 0-5-5L4 14Zm0 0 1-6 4 5"/>',
  archive:'<rect x="3" y="3" width="18" height="5" rx="1"/><path d="M5 8v13h14V8m-10 4h6"/>',
  restore:'<path d="M3 11a9 9 0 1 1 2.5 7M3 4v7h7"/>',
  x:'<path d="m6 6 12 12M6 18 18 6"/>',
  calendar:'<rect x="3" y="5" width="18" height="16" rx="2"/><path d="M16 3v4M8 3v4M3 11h18m-12 5h.01M12 16h.01M15 16h.01"/>',
  image:'<rect x="3" y="3" width="18" height="18" rx="2"/><circle cx="8" cy="8" r="1.5"/><path d="m21 15-6-6L3 21"/>',
  sparkle:'<path d="m12 3 2.7 6.3L21 12l-6.3 2.7L12 21l-2.7-6.3L3 12l6.3-2.7Z"/>',
  bag:'<path d="M5 7h14l2 14H3Zm3 1V6a4 4 0 0 1 8 0v2"/>',
  copy:'<rect x="8" y="8" width="13" height="13" rx="2"/><path d="M16 8V5a2 2 0 0 0-2-2H5a2 2 0 0 0-2 2v9a2 2 0 0 0 2 2h3"/>',
  globe:'<circle cx="12" cy="12" r="9"/><path d="M3 12h18M12 3a18 18 0 0 1 0 18 18 18 0 0 1 0-18Z"/>',
  book:'<path d="M12 5c-3-2-7-2-10-1v15c3-1 7-1 10 1 3-2 7-2 10-1V4c-3-1-7-1-10 1Zm0 0v15"/>'
};
const icon=name=>`<svg class="icon" viewBox="0 0 24 24" aria-hidden="true">${ICONS[name]||ICONS.gift}</svg>`;
const esc=value=>String(value??'').replace(/[&<>"']/g,ch=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[ch]));
const palette=[{bg:'#f3e5dc',fg:'#94664e'},{bg:'#e2ecdf',fg:'#5c7951'},{bg:'#e0eaf4',fg:'#5a7a98'},{bg:'#eae2f0',fg:'#8a6e9a'}];
const monthNames=['ianuarie','februarie','martie','aprilie','mai','iunie','iulie','august','septembrie','octombrie','noiembrie','decembrie'];
const emptyFamily=()=>({version:5,current:'',family:null,editableMemberIds:[],members:[],gifts:[],reservations:[],santaExchanges:[],revision:0,role:null});
let state=emptyFamily(),authSession=null,appReady=false,writePending=false;
let selectedSantaID=null;
let view='family',selectedMember='all',query='',onlyAvailable=false,sortOrder='newest',myTab='active',occasionFilter='all',uploadedImage='',importedImageUrl='',imageLoadVersion=0,toastTimer,linkPreviewTimer,linkPreviewController=null,linkPreviewPromise=null,linkPreviewToken=0;
const modal=document.getElementById('modal');
const member=id=>state.members.find(m=>m.id===id)||{id,name:'Un membru',color:0};
const me=()=>member(state.current);
const canEditMember=id=>id===state.current||(state.editableMemberIds||[]).includes(id);
function displayName(p){const duplicate=state.members.some(m=>m.id!==p.id&&normalize(m.name)===normalize(p.name));return duplicate&&p.familyName?`${p.name} ${p.familyName}`:p.nickname?`${p.name} (${p.nickname})`:p.name;}
const fullName=p=>p.fullName||(p.familyName?`${p.familyName} ${p.name}`:p.name);
const giftById=id=>state.gifts.find(g=>g.id===id);
const reservationFor=id=>state.reservations.find(r=>r.gift===id);
const money=value=>new Intl.NumberFormat('ro-RO',{maximumFractionDigits:2}).format(value)+' lei';
const activeGifts=id=>state.gifts.filter(g=>!g.archived&&(!id||g.owner===id));
const myReservations=()=>state.reservations.filter(r=>r.buyer===state.current&&giftById(r.gift));
const validURL=value=>{try{const u=new URL(value);return ['http:','https:'].includes(u.protocol)&&!u.username&&!u.password?u.href:'';}catch{return '';}};
const domain=value=>{try{return new URL(value).hostname.replace(/^www\./,'');}catch{return 'Magazin';}};
const displayImageURL=value=>/^\/assets\/[a-zA-Z0-9._-]+$/.test(value||'')||/^\/api\/images\/(?:(?:family|[\da-f-]{36})\/)?[\da-f-]{36}$/.test(value||'')?value:validURL(value||'');
const art=g=>g.image&&/^data:image\/(png|jpeg|webp|gif);base64,/.test(g.image)?g.image:displayImageURL(g.imageUrl)||'assets/product-placeholder.svg';

function avatar(p,size=''){const c=palette[p.color%palette.length]||palette[0];return `<span class="avatar ${size}" style="background:${c.bg};color:${c.fg}" aria-hidden="true">${esc(p.name.slice(0,1).toUpperCase()+(p.familyName&&state.members.some(m=>m.id!==p.id&&normalize(m.name)===normalize(p.name))?p.familyName.slice(0,1).toUpperCase():''))}</span>`;}
function showToast(message,extra=''){clearTimeout(toastTimer);const el=document.getElementById('toast');el.innerHTML=icon('check')+`<span>${esc(message)}</span>`+extra;el.classList.add('visible');toastTimer=setTimeout(()=>el.classList.remove('visible'),5200);}
function openModal(html,compact=true){modal.className=compact?'compact-modal':'';document.getElementById('modal-content').innerHTML=html;if(!modal.open)modal.showModal();modal.scrollTop=0;}
function closeModal(){cancelLinkPreview();modal.close();}
function modalHeader(title,description=''){return `<div class="modal-header"><div><h2 id="modal-title">${esc(title)}</h2>${description?`<p>${esc(description)}</p>`:''}</div><button class="icon-btn" type="button" data-action="close" aria-label="Închide fereastra">${icon('x')}</button></div>`;}
function emptyState(title,text='',button='',action=''){return `<div class="empty-state"><span class="empty-icon">${icon('gift')}</span><h2>${esc(title)}</h2>${text?`<p>${esc(text)}</p>`:''}${button?`<button class="btn btn-secondary" data-action="${esc(action)}">${esc(button)}</button>`:''}</div>`;}
function navHTML(){const items=[['mine','heart','Lista mea'],['family','family','Familia'],['reserved','gift','Rezervări'],['santa','shuffle','Secret Santa']];return items.map(([id,i,label])=>`<button class="nav-button ${view===id?'active':''}" data-action="navigate" data-view="${id}" ${view===id?'aria-current="page"':''}>${icon(i)}<span>${label}</span>${id==='reserved'&&myReservations().length?`<span class="count">${myReservations().length}</span>`:''}</button>`).join('');}
function addButton(owner=state.current){return `<button class="btn btn-primary" data-action="add" data-owner="${esc(owner)}" aria-label="Adaugă cadou">${icon('plus')}<span class="label-wide">Adaugă cadou</span><span class="label-short">Adaugă</span></button>`;}
function memberNavigation(){
  const people=state.members.filter(p=>p.kind==='member'),lists=state.members.filter(p=>p.kind==='list');
  const person=p=>`<button class="person-button ${selectedMember===p.id?'selected':''}" data-action="member" data-id="${esc(p.id)}" aria-label="Lista de cadouri: ${esc(fullName(p))}" aria-pressed="${selectedMember===p.id}">${avatar(p)}<span class="person-name">${esc(displayName(p))}${p.id===state.current?'<small>Tu</small>':''}</span><span class="person-count">${activeGifts(p.id).length}</span></button>`;
  return `<aside class="family-sidebar" aria-label="Membrii familiei"><div class="sidebar-heading"><h2>Familia</h2><span class="member-total">${people.length}</span></div><button class="person-button ${selectedMember==='all'?'selected':''}" data-action="member" data-id="all" aria-pressed="${selectedMember==='all'}">${icon('family')}<span>Toate cadourile</span><span class="person-count">${activeGifts().length}</span></button><div class="people-group"><h3>Membri</h3>${people.map(person).join('')}</div>${lists.length?`<div class="people-group managed-lists"><h3>Liste administrate</h3>${lists.map(person).join('')}</div>`:''}${state.role==='owner'?`<button class="btn btn-secondary sidebar-invite" data-action="invite">${icon('userplus')}Invită un membru</button>`:''}</aside>`;
}
function mobileMemberPicker(){return `<div class="mobile-family-tools"><label class="select-wrap member-picker"><select id="member-picker" aria-label="Lista unui membru"><option value="all" ${selectedMember==='all'?'selected':''}>Toate cadourile</option>${state.members.map(p=>`<option value="${esc(p.id)}" ${selectedMember===p.id?'selected':''}>${esc(fullName(p))}${p.kind==='list'?' · listă':''}</option>`).join('')}</select></label>${state.role==='owner'?`<button class="icon-btn" data-action="invite" aria-label="Invită un membru">${icon('userplus')}</button>`:''}</div>`;}
function listToolbar(family=true){return `<div class="list-toolbar"><label class="search-box">${icon('search')}<input id="gift-search" type="search" value="${esc(query)}" placeholder="Caută cadouri" aria-label="Caută cadouri"></label><div class="toolbar-controls">${family?`<label class="switch-label"><input id="only-available" type="checkbox" ${onlyAvailable?'checked':''}><span class="switch-track" aria-hidden="true"></span>Disponibile</label>`:''}<div class="select-wrap"><select id="gift-sort" aria-label="Ordonează cadourile"><option value="newest" ${sortOrder==='newest'?'selected':''}>Recente</option><option value="priceAsc" ${sortOrder==='priceAsc'?'selected':''}>Preț crescător</option><option value="priceDesc" ${sortOrder==='priceDesc'?'selected':''}>Preț descrescător</option></select></div></div></div>`;}
function familyPage(){const p=selectedMember==='all'?null:member(selectedMember);return `<div class="family-workspace">${memberNavigation()}<section class="collection" aria-labelledby="collection-title"><div class="list-heading"><div class="list-identity">${p?avatar(p,'lg'):''}<h1 id="collection-title">${p?esc(displayName(p)):'Toate cadourile'}<span id="result-count" class="result-count"></span></h1></div>${!p||canEditMember(p.id)?addButton(p?.id||state.current):''}</div>${mobileMemberPicker()}${listToolbar(true)}<div id="gift-grid" class="gift-grid"></div></section></div>`;}
function minePage(){const active=activeGifts(state.current).length,archived=state.gifts.filter(g=>g.owner===state.current&&g.archived).length;return `<section class="personal-list" aria-label="Lista mea"><div class="list-heading"><div class="list-identity">${avatar(me(),'lg')}<div><h1>Lista mea</h1><p class="list-owner">${esc(fullName(me()))}</p></div></div>${addButton()}</div><div class="tab-strip" role="tablist" aria-label="Cadourile mele"><button class="tab-button ${myTab==='active'?'active':''}" data-action="my-tab" data-tab="active" role="tab" aria-selected="${myTab==='active'}">Cadouri <span>${active}</span></button><button class="tab-button ${myTab==='archived'?'active':''}" data-action="my-tab" data-tab="archived" role="tab" aria-selected="${myTab==='archived'}">Arhivate <span>${archived}</span></button></div>${listToolbar(false)}<div id="gift-grid" class="gift-grid"></div></section>`;}
function reservationsPage(){const all=myReservations(),items=all.filter(r=>occasionFilter==='all'||r.occasion===occasionFilter),bought=items.filter(r=>r.status==='bought').length;const known=items.filter(r=>giftById(r.gift).price!==null&&giftById(r.gift).price!=='');const total=known.reduce((sum,r)=>sum+Number(giftById(r.gift).price),0);const occasions=[...new Set(all.map(r=>r.occasion))];return `<section class="reservations-page" aria-label="Rezervările mele"><div class="list-heading"><h1>Rezervări <span class="result-count">${items.length}</span></h1>${all.length?`<div class="select-wrap"><select id="reservation-occasion" aria-label="Ocazia rezervărilor"><option value="all">Toate ocaziile</option>${occasions.map(o=>`<option value="${esc(o)}" ${occasionFilter===o?'selected':''}>${esc(o)}</option>`).join('')}</select></div>`:''}</div>${items.length?`<div class="reservation-layout"><div class="reservation-list">${items.map(reservationCard).join('')}</div><aside class="reservation-summary"><h2>Rezumat</h2><div class="summary-row"><span>Rezervate</span><strong>${items.length}</strong></div><div class="summary-row"><span>Cumpărate</span><strong>${bought}</strong></div><div class="summary-total"><span>Total estimativ</span><strong>${known.length?money(total):'—'}</strong></div><p>Rezervarea nu cumpără produsul.</p></aside></div>`:emptyState('Nicio rezervare.','','Vezi cadourile','family')}</section>`;}
function cardImagePlaceholder(title='cadou'){
  return `<span class="gift-placeholder" role="img" aria-label="Imagine indisponibilă pentru ${esc(title)}">${icon('image')}<span aria-hidden="true">Fără imagine</span></span>`;
}
function cardPhoto(g){
  const src=art(g);
  if(/(?:^|\/)product-placeholder\.svg(?:[?#]|$)/.test(src))return cardImagePlaceholder(g.title);
  return `<img referrerpolicy="no-referrer" class="gift-image ${g.image||g.imageUrl?'product-image':''}" src="${esc(src)}" alt="${esc(g.title)}" loading="lazy">`;
}
function giftCard(g){
  const p=member(g.owner),own=canEditMember(g.owner),res=own?null:reservationFor(g.id),url=validURL(g.url);const price=g.price===null||g.price===''?'Vezi prețul':money(Number(g.price));
  let action;if(g.archived)action=`<button class="btn btn-soft" data-action="restore" data-id="${esc(g.id)}">${icon('restore')}Restabilește</button>`;
  else if(own)action=`<button class="btn btn-soft" data-action="edit" data-id="${esc(g.id)}">${icon('edit')}Editează</button><button class="icon-btn" data-action="archive" data-id="${esc(g.id)}" aria-label="Arhivează ${esc(g.title)}" title="Arhivează">${icon('archive')}</button>`;
  else if(!res)action=`<button class="btn btn-soft" data-action="reserve" data-id="${esc(g.id)}" aria-label="Rezervă ${esc(g.title)}">${icon('gift')}Rezervă</button>`;
  else if(res.buyer===state.current)action=`<button class="btn btn-soft" data-action="navigate" data-view="reserved">${icon('check')}Rezervat de tine</button>`;
  else action=`<span class="reserved-button">${icon('lock')}Rezervat</span>`;
  const owner=view==='family'&&selectedMember==='all'?`<div class="gift-owner" title="${esc(fullName(p))}">${avatar(p,'sm')}<span class="owner-wide">${esc(displayName(p))}</span><span class="owner-short">${esc(p.name==='Alexandru'&&p.familyName?`Alex. ${p.familyName}`:displayName(p))}</span></div>`:'';
  return `<article class="gift-card"><div class="gift-image-wrap"><button class="gift-image-button" data-action="detail" data-id="${esc(g.id)}" aria-label="Detalii: ${esc(g.title)}">${cardPhoto(g)}</button></div><div class="gift-content"><h2 class="gift-title"><button data-action="detail" data-id="${esc(g.id)}">${esc(g.title)}</button></h2>${owner}<div class="gift-meta">${url?`<a class="store-link" href="${esc(url)}" target="_blank" rel="noopener noreferrer" aria-label="${esc(g.title)} în magazin, filă nouă">${esc(domain(url))}</a>`:'<span></span>'}<span class="gift-price">${esc(price)}</span></div><div class="gift-action">${action}</div></div></article>`;
}
function reservationCard(r){const g=giftById(r.gift),p=member(g.owner);return `<article class="reservation-card ${r.status==='bought'?'bought':''}"><button class="reservation-image-button" data-action="detail" data-id="${esc(g.id)}" aria-label="Detalii: ${esc(g.title)}"><img referrerpolicy="no-referrer" class="reservation-image ${g.image||g.imageUrl?'product-image':''}" src="${esc(art(g))}" alt=""></button><div class="reservation-info"><div class="reservation-person">${avatar(p,'sm')}${esc(displayName(p))}${r.status==='bought'?`<span class="bought-state">${icon('check')}Cumpărat</span>`:''}</div><h2>${esc(g.title)}</h2><p class="res-occasion">${esc(r.occasion)}${g.archived?' · Arhivat':''}</p><div class="reservation-actions"><a class="btn btn-secondary" href="${esc(validURL(g.url)||'#')}" target="_blank" rel="noopener noreferrer">${icon('link')}Magazin</a><button class="btn btn-soft" data-action="bought" data-id="${esc(r.id)}">${icon(r.status==='bought'?'restore':'check')}${r.status==='bought'?'Marchează necumpărat':'Am cumpărat'}</button><button class="cancel-link" data-action="cancel" data-id="${esc(r.id)}">Renunță</button></div></div></article>`;}
function renderGrid(){
  const el=document.getElementById('gift-grid');if(!el)return;
  const matches=g=>!query||normalize(g.title+' '+g.note+' '+fullName(member(g.owner))+' '+(member(g.owner).nickname||'')).includes(normalize(query));
  let gifts=view==='mine'?state.gifts.filter(g=>g.owner===state.current&&g.archived===(myTab==='archived')&&matches(g)):activeGifts().filter(g=>(selectedMember==='all'||g.owner===selectedMember)&&(!onlyAvailable||g.owner===state.current||!reservationFor(g.id))&&matches(g));
  gifts.sort((a,b)=>sortOrder==='priceAsc'?(a.price??Infinity)-(b.price??Infinity):sortOrder==='priceDesc'?(b.price??-1)-(a.price??-1):b.created-a.created);
  if(gifts.length)el.innerHTML=gifts.map(giftCard).join('');
  else if(query||onlyAvailable&&view==='family')el.innerHTML=emptyState('Niciun rezultat.','','Resetează filtrele','clear-filters');
  else if(view==='mine'&&myTab==='active')el.innerHTML=emptyState('Primul tău cadou','Adaugă un link către ceva ce ți-ar plăcea.','Adaugă primul cadou','add');else el.innerHTML=emptyState(view==='mine'&&myTab==='archived'?'Niciun cadou arhivat.':'Lista este goală.');
  const counter=document.getElementById('result-count');if(counter){counter.textContent=gifts.length;counter.setAttribute('aria-label',`${gifts.length} cadouri`);}
}
function normalize(v){return v.toLocaleLowerCase('ro').normalize('NFD').replace(/[\u0300-\u036f]/g,'');}
function render(){document.getElementById('desktop-nav').innerHTML=navHTML();document.getElementById('mobile-nav').innerHTML=navHTML();document.getElementById('profile-button').innerHTML=avatar(me())+`<span class="profile-name">${esc(displayName(me()))}</span>`;document.getElementById('profile-button').setAttribute('aria-label',`Profilul tău: ${displayName(me())}`);document.getElementById('main').innerHTML=`<div class="page ${view}">${view==='mine'?minePage():view==='reserved'?reservationsPage():view==='santa'?santaPage():familyPage()}</div>`;renderGrid();renderFamilySwitcher();document.title=(view==='mine'?'Lista mea':view==='reserved'?'Rezervări':view==='santa'?'Secret Santa':'Familia')+' · Un strop de magie';}

function navigate(next){if(next==='santa'){navigateSanta();return}selectedSantaID=null;closeModal();if(view!==next)query='';view=['family','mine','reserved'].includes(next)?next:'family';const hashes={family:'familia',mine:'lista-mea',reserved:'rezervari'};const hash='#'+hashes[view];if(location.hash!==hash)history.pushState(null,'',hash);render();window.scrollTo({top:0,behavior:'instant'});document.getElementById('main').focus({preventScroll:true});}

// Secret Santa keeps the existing browser state and custom family members.
function validSantaDate(value){
  if(!/^\d{4}-\d{2}-\d{2}$/.test(value))return false;
  const date=new Date(value+'T12:00:00Z');
  return Number.isFinite(date.getTime())&&date.toISOString().slice(0,10)===value;
}
function santaDate(value){return new Intl.DateTimeFormat('ro-RO',{day:'numeric',month:'long',year:'numeric',timeZone:'UTC'}).format(new Date(value+'T12:00:00Z'));}
function santaName(p){return [p.nickname?`${p.name} (${p.nickname})`:p.name,p.familyName].filter(Boolean).join(' ');}
function visibleSantaExchanges(){return state.santaExchanges.filter(e=>e.createdBy===state.current||e.participants.includes(state.current));}
function santaExchange(id){return visibleSantaExchanges().find(e=>e.id===id);}
function santaRecipient(e){return e?.participants.includes(state.current)?state.members.find(p=>p.id===e.assignments?.[state.current]):null;}
function buildSantaExchange({name,date,budget,participants}){
  const cleanName=String(name||'').trim();
  if(!cleanName||cleanName.length>60)throw Error('Completează un nume de maximum 60 de caractere.');
  if(!validSantaDate(date))throw Error('Alege o dată validă pentru cadouri.');
  if(budget!==null&&(!Number.isFinite(budget)||budget<1||budget>1_000_000))throw Error('Bugetul trebuie să fie între 1 și 1.000.000 lei.');
  if(!Array.isArray(participants)||participants.length<3||new Set(participants).size!==participants.length||participants.some(id=>!state.members.some(p=>p.id===id)))throw Error('Alege cel puțin 3 membri diferiți ai familiei.');
  return {id:crypto.randomUUID(),name:cleanName,date,budget,participants:[...participants],createdBy:state.current,assignments:null};
}
function santaCreateButton(){return `<button class="btn btn-primary" data-action="santa-create">${icon('plus')}Creează grup</button>`;}
function santaPage(){
  const exchange=santaExchange(selectedSantaID);
  return exchange?santaDetailPage(exchange):santaGroupsPage();
}
function santaGroupsPage(){
  const groups=visibleSantaExchanges();
  return `<section class="santa-page" aria-labelledby="santa-title"><div class="list-heading"><h1 id="santa-title">Secret Santa</h1>${santaCreateButton()}</div>${groups.length?`<div class="santa-groups">${groups.map(e=>`<button class="santa-group" data-action="santa-open" data-id="${esc(e.id)}"><span class="santa-symbol">${icon('shuffle')}</span><span class="santa-group-copy"><strong>${esc(e.name)}</strong><span>${esc(santaDate(e.date))} · ${e.participants.length} participanți${e.budget!==null?' · '+esc(money(e.budget))+' / persoană':''}</span></span><span class="santa-state">${e.assignments?'Nume extrase':'Pregătit pentru extragere'}</span></button>`).join('')}</div>`:`<div class="santa-empty"><span class="santa-symbol">${icon('shuffle')}</span><h2>Primul Secret Santa</h2><p>Alege participanții, bugetul și data.</p>${santaCreateButton()}</div>`}<p class="santa-local-note">Fiecare participant vede doar numele extras de el.</p></section>`;
}
function santaDetailPage(e){
  const drawn=!!e.assignments,participates=e.participants.includes(state.current),organizer=e.createdBy===state.current;
  const title=drawn?(participates?'Surpriza ta e pregătită':'Numele au fost extrase'):'Totul e pregătit';
  const action=drawn?(participates?`<button class="btn btn-primary" data-action="santa-reveal" data-id="${esc(e.id)}">Dezvăluie numele</button>`:'<p>Fiecare participant își poate vedea numele extras.</p>'):(organizer?`<p>Fiecare oferă și primește un singur cadou.</p><button class="btn btn-primary" data-action="santa-draw" data-id="${esc(e.id)}">${icon('shuffle')}Extrage numele</button>`:'<p>Organizatorul va extrage numele.</p>');
  return `<section class="santa-page santa-detail" aria-labelledby="santa-title"><div class="list-heading"><h1 id="santa-title">${esc(e.name)}</h1><button class="btn btn-secondary" data-action="santa-all">Toate grupurile</button></div><div class="santa-facts"><span>${icon('calendar')}${esc(santaDate(e.date))}</span>${e.budget!==null?`<span>${icon('gift')}${esc(money(e.budget))} / persoană</span>`:''}<span>${icon('family')}${e.participants.length} participanți</span></div><div class="santa-detail-layout"><div class="santa-reveal-card"><span class="santa-symbol">${icon(drawn?'gift':'shuffle')}</span><h2>${title}</h2>${action}</div><aside class="santa-participants" aria-labelledby="santa-people-title"><h2 id="santa-people-title">Participanți <span>${e.participants.length}</span></h2>${e.participants.map(id=>{const p=state.members.find(m=>m.id===id);return p?`<div class="santa-person">${avatar(p)}<span>${esc(santaName(p))}</span>${id===e.createdBy?'<small>Organizator</small>':id===state.current?'<small>Tu</small>':''}</div>`:'';}).join('')}</aside></div><p class="santa-local-note">Fiecare participant vede doar numele extras de el.</p></section>`;
}
function navigateSanta(id=null){
  closeModal();view='santa';selectedSantaID=id;query='';
  const hash='#secret-santa'+(id?'/'+encodeURIComponent(id):'');
  if(location.hash!==hash)history.pushState(null,'',hash);
  render();window.scrollTo({top:0,behavior:'instant'});document.getElementById('main').focus({preventScroll:true});
}
function openSantaEditor(){
  const year=new Date().getFullYear();
  openModal(`<form id="santa-form" novalidate>${modalHeader('Grup nou de Secret Santa')}<div class="modal-body"><div id="form-error" role="alert"></div><div class="santa-form-layout"><div class="form-fields"><label class="form-field">Numele grupului<input name="name" id="santa-name" value="Crăciun ${year}" required maxlength="60" autocomplete="off"></label><label class="form-field">Data cadourilor<input name="date" type="date" value="${year}-12-25" required></label><label class="form-field">Buget / persoană <small>(lei, opțional)</small><input name="budget" inputmode="decimal" placeholder="De exemplu, 150" autocomplete="off"></label><p class="santa-form-help">Numele se extrag după crearea grupului.</p></div><fieldset class="santa-selection"><legend>Participanți</legend><div class="santa-selection-tools"><span id="santa-count" aria-live="polite">${state.members.filter(p=>p.kind==='member').length} selectați</span><button type="button" class="btn btn-text" data-action="santa-select-all">Deselectează tot</button></div><div class="santa-checkbox-list">${state.members.filter(p=>p.kind==='member').map(p=>`<label class="santa-person-choice">${avatar(p)}<span>${esc(santaName(p))}</span><input type="checkbox" name="participant" value="${esc(p.id)}" aria-label="${esc(fullName(p))}" checked></label>`).join('')}</div><p class="santa-form-help">Minimum 3 membri care au acceptat invitația.</p></fieldset></div></div><div class="modal-footer"><button type="button" class="btn btn-secondary" data-action="close">Renunță</button><button type="submit" id="santa-create-submit" class="btn btn-primary">Creează grup</button></div></form>`,false);
  updateSantaSelection();
}
function updateSantaSelection(){
  const form=document.getElementById('santa-form');if(!form)return;
  const boxes=[...form.querySelectorAll('[name="participant"]')],count=boxes.filter(el=>el.checked).length;
  document.getElementById('santa-count').textContent=count+' selectați';
  document.getElementById('santa-create-submit').disabled=count<3||!form.elements.name.value.trim();
  form.querySelector('[data-action="santa-select-all"]').textContent=count===boxes.length?'Deselectează tot':'Selectează tot';
}
async function saveSantaExchange(form){
  const data=new FormData(form),raw=String(data.get('budget')||'').trim();
  try{const before=new Set(state.santaExchanges.map(e=>e.id));await commitAction('santa-create',{name:String(data.get('name')||''),date:String(data.get('date')||''),budget:raw?Number(raw.replace(',','.')):null,participants:data.getAll('participant')});const e=state.santaExchanges.find(e=>!before.has(e.id));navigateSanta(e?.id||null);showToast('Grupul a fost creat.');}catch(error){formError(error.message);}
}
async function drawSanta(id){try{await commitAction('santa-draw',{id});render();showToast('Numele au fost extrase.');}catch(error){showToast(error.message);}}
async function revealSanta(id){try{const result=await api('/api/santa/reveal',{id});const e=santaExchange(id);if(e){e.assignments={[state.current]:result.recipient};openSantaReveal(id);delete e.assignments[state.current];}}catch(error){showToast(error.message);}}
function openSantaReveal(id){
  const e=santaExchange(id),p=santaRecipient(e);if(!p)return;
  openModal(`${modalHeader('Numele extras',e.name)}<div class="modal-body santa-reveal-person">${avatar(p,'lg')}<p>Pregătești un cadou pentru</p><h3>${esc(santaName(p))}</h3>${e.budget!==null?`<span class="santa-reveal-budget">${esc(money(e.budget))} / persoană</span>`:''}</div><div class="modal-footer"><button class="btn btn-primary" data-action="santa-wishlist" data-id="${esc(p.id)}">Vezi lista de dorințe</button></div>`);
}

function cancelLinkPreview(){clearTimeout(linkPreviewTimer);linkPreviewController?.abort();linkPreviewController=null;linkPreviewPromise=null;linkPreviewToken++;}
function normalizeGiftURL(value){let url=String(value||'').trim();const markdown=url.match(/^\[[^\]]*\]\((https?:\/\/[^)]+)\)$/i);if(markdown)url=markdown[1];url=url.replace(/^<(https?:\/\/[^>]+)>$/i,'$1');if(/^www\./i.test(url))url='https://'+url;return validURL(url);}
function linkStatus(message,kind='idle'){const el=document.getElementById('link-preview-status');if(!el)return;el.className='link-preview-status '+kind;el.textContent=message;}
function loadProductImage(src,signal){
  return new Promise((resolve,reject)=>{
    const image=new Image();let finished=false;
    const finish=(ok,aborted=false)=>{if(finished)return;finished=true;clearTimeout(timer);signal?.removeEventListener('abort',abort);image.onload=null;image.onerror=null;if(!ok)image.src='';if(aborted)reject(new DOMException('Aborted','AbortError'));else resolve(ok);};
    const abort=()=>finish(false,true);
    const timer=setTimeout(()=>finish(false),6500);
    image.referrerPolicy='no-referrer';
    image.onload=()=>finish(image.naturalWidth>0);image.onerror=()=>finish(false);
    signal?.addEventListener('abort',abort,{once:true});
    if(signal?.aborted){abort();return;}image.src=src;
  });
}
function setGiftPreview(src,imported=false){
  const preview=document.getElementById('image-preview');if(!preview)return;
  delete preview.dataset.fallback;preview.src=src;preview.classList.toggle('imported-image',imported);
}
function clearAutoPreview(form){
  if(form.dataset.autoImage&&form.dataset.userImage!=='true'&&!uploadedImage){importedImageUrl='';delete form.dataset.autoImage;setGiftPreview('assets/product-placeholder.svg');}
  if(form.dataset.autoTitle&&form.elements.title.value===form.dataset.autoTitle)form.elements.title.value='';
  if(form.dataset.autoPrice&&form.elements.price.value===form.dataset.autoPrice)form.elements.price.value='';
  delete form.dataset.autoTitle;delete form.dataset.autoPrice;
}
async function importWishLink(force=false){
  clearTimeout(linkPreviewTimer);const form=document.getElementById('wish-form');if(!form)return;const field=form.elements.url;const url=normalizeGiftURL(field.value);
  if(!url){if(force)linkStatus('Lipește un link complet către produs, care începe cu https://.','error');return;}
  if(!force&&form.dataset.previewUrl===url){if(linkPreviewPromise)await linkPreviewPromise;return;}
  field.value=url;linkPreviewController?.abort();const controller=new AbortController();linkPreviewController=controller;const token=++linkPreviewToken;
  form.dataset.previewUrl=url;const button=form.querySelector('[data-action="preview-link"]');button.disabled=true;
  linkStatus('Se preiau titlul și imaginea…','loading');
  const task=(async()=>{try{
    const response=await fetch('/api/link-preview',{method:'POST',headers:{'Content-Type':'application/json','X-Magie-Client':'family-v1','X-Magie-Family':activeFamilyId},body:JSON.stringify({url}),signal:controller.signal});
    const data=await response.json();if(!response.ok)throw new Error(data.error||'Nu am putut prelua detaliile. Completează-le manual.');
    if(token!==linkPreviewToken||!form.isConnected||normalizeGiftURL(field.value)!==url)return;
    const title=form.elements.title;if(data.title&&(!title.value.trim()||title.value===form.dataset.autoTitle)){title.value=data.title.slice(0,90);form.dataset.autoTitle=title.value;}
    const price=form.elements.price;if(data.price!==null&&data.price!==undefined&&(!price.value||price.value===form.dataset.autoPrice)){price.value=String(data.price);form.dataset.autoPrice=price.value;}
    const image=displayImageURL(data.imageUrl);let imageReady=false;
    if(image&&!uploadedImage&&form.dataset.userImage!=='true'){
      imageReady=await loadProductImage(image,controller.signal);
      if(token!==linkPreviewToken||!form.isConnected||normalizeGiftURL(field.value)!==url)return;
      if(imageReady&&!uploadedImage&&form.dataset.userImage!=='true'){importedImageUrl=image;form.dataset.autoImage=image;setGiftPreview(image,true);}
    }
    const source=String(data.source||'magazin');
    if(uploadedImage||form.dataset.userImage==='true')linkStatus(`Detalii preluate · ${source}. Fotografia aleasă de tine este păstrată.`,'success');
    else if(imageReady)linkStatus(data.title?`Titlu și imagine preluate · ${source}`:'Imagine preluată. Completează titlul mai jos.','success');
    else linkStatus(data.title?`Titlu preluat · ${source}. Imaginea nu este disponibilă; poți încărca o fotografie.`:'Nu am găsit imaginea produsului. Poți încărca o fotografie.','error');
  }catch(error){if(error.name==='AbortError'||token!==linkPreviewToken||!form.isConnected)return;linkStatus(error.message||'Nu am putut prelua detaliile. Completează titlul și imaginea manual.','error');}
  finally{if(token===linkPreviewToken&&form.isConnected){button.disabled=false;if(linkPreviewController===controller)linkPreviewController=null;}}})();
  linkPreviewPromise=task;try{await task;}finally{if(linkPreviewPromise===task)linkPreviewPromise=null;}
}
function openWish(id='',ownerId=state.current){
  const g=id?giftById(id):null;if(g&&!canEditMember(g.owner)||!g&&!canEditMember(ownerId))return;cancelLinkPreview();uploadedImage=g?.image||'';importedImageUrl=g?.imageUrl||'';imageLoadVersion++;const price=g?.price??'';
  openModal(`<form id="wish-form" data-id="${esc(id)}" data-owner="${esc(g?.owner||ownerId)}" novalidate>${modalHeader(g?'Editează cadoul':'Adaugă cadou','Lipește un link pentru completare automată.')}<div class="modal-body"><div id="form-error" role="alert"></div><div class="link-import-box"><label class="form-field" for="wish-url">Link</label><div class="link-import-row"><input id="wish-url" name="url" type="url" required maxlength="2000" placeholder="https://magazin.ro/produs" value="${esc(g?.url||'')}" autofocus><button class="btn btn-secondary" type="button" data-action="preview-link">${icon('link')}Preia</button></div><p id="link-preview-status" class="link-preview-status" role="status" aria-live="polite">${g?'':'Preluăm automat titlul și imaginea, dacă sunt disponibile.'}</p></div><div class="form-layout"><div class="form-side"><label class="upload-box" for="wish-image"><img referrerpolicy="no-referrer" id="image-preview" class="${g?.imageUrl?'imported-image':''}" src="${esc(g?art(g):'assets/product-placeholder.svg')}" alt="Previzualizarea imaginii cadoului"><span class="upload-hint">${icon('image')}Schimbă imaginea</span><input id="wish-image" type="file" accept="image/png,image/jpeg,image/webp,image/gif" hidden></label><p class="upload-note">Imagine opțională · max. 1 MB</p></div><div class="form-fields"><label class="form-field">Titlu<input name="title" required maxlength="90" placeholder="Titlul cadoului" value="${esc(g?.title||'')}"></label><label class="form-field">Preț în lei <small>(opțional)</small><input name="price" type="number" min="0" max="1000000" step="0.01" inputmode="decimal" placeholder="De exemplu, 150" value="${esc(price)}"></label><label class="form-field">Notiță <small>(opțional)</small><textarea name="note" maxlength="500" rows="3" placeholder="Mărime, culoare sau alte detalii">${esc(g?.note||'')}</textarea></label></div></div></div><div class="modal-footer"><button class="btn btn-secondary" type="button" data-action="close">Renunță</button><button class="btn btn-primary" type="submit">${icon(g?'check':'plus')}${g?'Salvează':'Adaugă cadoul'}</button></div></form>`,false);
  if(g){const form=document.getElementById('wish-form');form.dataset.previewUrl=validURL(g.url)||'';if(g.imageUrl&&!g.image)form.dataset.autoImage=g.imageUrl;}
}

function formError(message){const el=document.getElementById('form-error');if(el){el.className='form-error';el.textContent=message;el.scrollIntoView({block:'nearest'});}else showToast(message);}
async function saveWish(form){
  const submit=form.querySelector('[type="submit"]');const previousLabel=submit.innerHTML;submit.disabled=true;submit.textContent='Se salvează…';
  try{
    clearTimeout(linkPreviewTimer);const normalized=normalizeGiftURL(form.elements.url.value);if(normalized){form.elements.url.value=normalized;if(form.dataset.previewUrl!==normalized)await importWishLink();else if(linkPreviewPromise)await linkPreviewPromise;}
    if(!form.isConnected)return;
    if(!form.reportValidity())return;
    const data=new FormData(form);const title=String(data.get('title')).trim(),url=validURL(String(data.get('url')).trim()),rawPrice=String(data.get('price')),price=rawPrice===''?null:Number(rawPrice),note=String(data.get('note')).trim();
    if(!title||!url)return formError('Adaugă un titlu și un link valid, care începe cu http:// sau https://.');
    if(price!==null&&(!Number.isFinite(price)||price<0||price>1000000))return formError('Verifică prețul introdus.');
    const id=form.dataset.id,owner=form.dataset.owner||state.current;let g=id?giftById(id):null;if(id&&(!g||!canEditMember(g.owner))||!id&&!canEditMember(owner))return;
    const duplicate=!id&&state.gifts.find(item=>item.owner===owner&&String(item.url||'').replace(/\/$/,'')===url.replace(/\/$/,''));
    if(duplicate)g=duplicate;
    await commitAction('gift-save',{id:g?.id||'',owner,gift:{title,url,price:duplicate&&price===null?g.price:price,note:duplicate&&!note?g.note:note,image:uploadedImage||(!importedImageUrl&&duplicate?g.image:''),imageUrl:importedImageUrl||(!uploadedImage&&duplicate?g.imageUrl:'')}});
    closeModal();myTab='active';if(owner===state.current)navigate('mine');else{selectedMember=owner;navigate('family');}
    showToast(duplicate?'Dorința era deja în listă. Detaliile au fost actualizate.':g?'Dorința a fost actualizată.':'Cadou adăugat.');
  }catch(error){formError(error.message);
  }finally{if(form.isConnected){submit.disabled=false;submit.innerHTML=previousLabel;}}
}

function openReserve(id){const g=giftById(id);if(!g||g.archived||g.owner===state.current)return;if(reservationFor(id)){showToast('Această dorință tocmai a fost rezervată.');render();return;}const p=member(g.owner);openModal(`<form id="reserve-form" data-id="${esc(id)}">${modalHeader('Rezervă cadoul')}<div class="modal-body"><div class="reserve-preview"><img referrerpolicy="no-referrer" src="${esc(art(g))}" alt=""><div><strong>${esc(g.title)}</strong><p>Pentru ${esc(displayName(p))}${g.price!==null?' · '+esc(money(g.price)):''}</p></div></div><div class="form-fields"><label class="form-field">Ocazie<div class="select-wrap"><select name="occasion" id="reserve-occasion"><option value="Crăciun 2026">Crăciun 2026</option><option value="Ziua de naștere · ${esc(displayName(p))}">Ziua de naștere · ${esc(fullName(p))}${p.nickname?` (${esc(p.nickname)})`:''}</option><option value="O surpriză fără ocazie">O surpriză fără ocazie</option><option value="custom">Altă ocazie</option></select></div></label><label class="form-field" id="custom-occasion-field" hidden>Numele ocaziei<input name="customOccasion" maxlength="70" placeholder="De exemplu, aniversarea familiei"></label></div><p class="privacy-callout">${icon('lock')}<span>Rezervarea nu este vizibilă pentru ${esc(displayName(p))}.</span></p></div><div class="modal-footer"><button class="btn btn-secondary" type="button" data-action="close">Renunță</button><button class="btn btn-primary" type="submit">${icon('gift')}Rezervă</button></div></form>`);}
async function saveReservation(form){const g=giftById(form.dataset.id);if(!g||g.archived||g.owner===state.current)return;const data=new FormData(form);let occasion=String(data.get('occasion'));if(occasion==='custom')occasion=String(data.get('customOccasion')).trim();try{await commitAction('reserve',{id:g.id,occasion});closeModal();render();showToast('Cadoul a fost rezervat.');}catch(error){formError(error.message);}}
function openDetail(id){const g=giftById(id);if(!g)return;const own=canEditMember(g.owner),res=own?null:reservationFor(id),p=member(g.owner);let action;if(own)action=`<button class="btn btn-primary" data-action="edit" data-id="${esc(g.id)}">${icon('edit')}Editează</button>`;else if(!res&&!g.archived)action=`<button class="btn btn-primary" data-action="reserve" data-id="${esc(g.id)}">${icon('gift')}Rezervă</button>`;else if(res?.buyer===state.current)action=`<button class="btn btn-primary" data-action="navigate" data-view="reserved">${icon('check')}Vezi rezervarea</button>`;else action=`<span class="reserved-button">${icon('lock')}${g.archived?'Dorință arhivată':'Rezervat'}</span>`;openModal(`${modalHeader(g.title)}<div class="modal-body"><img referrerpolicy="no-referrer" class="detail-image ${g.image||g.imageUrl?'product-image':''}" src="${esc(art(g))}" alt="${esc(g.title)}"><p class="detail-owner">${avatar(p)}${esc(fullName(p))}</p>${g.note?`<p class="detail-copy">${esc(g.note)}</p>`:''}<div class="detail-meta"><strong>${g.price===null?'Fără preț indicat':esc(money(g.price))}</strong><a class="store-link" href="${esc(validURL(g.url))}" target="_blank" rel="noopener noreferrer">${icon('link')}Vezi în magazin</a></div></div><div class="modal-footer">${action}</div>`);}
async function archiveGift(id){try{await commitAction('gift-archive',{id});render();showToast('Dorința a fost arhivată.',`<button class="inline-link" style="color:#fff" data-action="restore" data-id="${esc(id)}">Anulează</button>`);}catch(error){showToast(error.message);}}
async function restoreGift(id){try{await commitAction('gift-restore',{id});if(view==='mine')myTab='active';render();showToast('Dorința este din nou pe lista ta.');}catch(error){showToast(error.message);}}
async function bought(id){const r=state.reservations.find(r=>r.id===id&&r.buyer===state.current);if(!r)return;try{await commitAction('reservation-status',{id,status:r.status==='bought'?'reserved':'bought'});render();showToast('Rezervarea a fost actualizată.');}catch(error){showToast(error.message);}}
function confirmCancel(id){const r=state.reservations.find(r=>r.id===id&&r.buyer===state.current);if(!r)return;const g=giftById(r.gift);openModal(`${modalHeader('Renunți la această rezervare?')}<div class="modal-body"><p class="confirm-text">„${esc(g.title)}” va putea fi rezervat de altcineva. ${r.status==='bought'?'Cadoul era marcat ca fiind cumpărat. ':''}Destinatarul nu va fi anunțat.</p></div><div class="modal-footer"><button class="btn btn-secondary" data-action="close">Păstrează rezervarea</button><button class="btn btn-danger" data-action="confirm-cancel" data-id="${esc(id)}">Renunță la cadou</button></div>`);}
async function cancelReservation(id){try{await commitAction('reservation-cancel',{id});closeModal();render();showToast('Rezervarea a fost anulată.');}catch(error){showToast(error.message);}}
function openProfile(){const p=me();openModal(`<form id="profile-form">${modalHeader('Profil',authSession?.email||'')}<div class="modal-body"><div class="profile-edit-header">${avatar(p,'lg')}<div><strong>${esc(fullName(p))}</strong><p>${esc(p.role||'Membru al familiei')}</p></div></div><div id="form-error" role="alert"></div><div class="form-fields"><label class="form-field">Numele tău<input name="name" value="${esc(p.name)}" required maxlength="80" autocomplete="name"></label><label class="form-field">Ziua de naștere <small>(opțional)</small><div class="date-fields"><input name="day" type="number" min="1" max="31" placeholder="Zi" aria-label="Ziua nașterii" value="${esc(p.day)}"><div class="select-wrap"><select name="month" aria-label="Luna nașterii"><option value="">Luna</option>${monthNames.map((m,i)=>`<option value="${i+1}" ${Number(p.month)===i+1?'selected':''}>${esc(m)}</option>`).join('')}</select></div></div><small class="field-help">E suficientă ziua și luna, fără anul nașterii.</small></label></div></div><div class="modal-footer"><button class="btn btn-secondary" type="button" data-action="close">Renunță</button><button class="btn btn-text" type="button" data-action="families">Familiile mele</button><a class="btn btn-text" href="/signout-with-chatgpt?return_to=%2F" target="_top">Deconectare</a><button class="btn btn-primary" type="submit">Salvează profilul</button></div></form>`);}
async function saveProfile(form){const data=new FormData(form);try{await commitAction('profile',{name:String(data.get('name')||''),day:String(data.get('day')||''),month:String(data.get('month')||'')});closeModal();render();showToast('Profilul tău a fost actualizat.');}catch(error){formError(error.message);}}
function openOccasions(){const birthdays=state.members.filter(p=>p.day&&p.month).sort((a,b)=>Number(a.month)*31+Number(a.day)-(Number(b.month)*31+Number(b.day)));openModal(`${modalHeader('Ocazii')}<div class="modal-body"><div class="occasion-list"><article class="occasion-item"><div class="calendar-tile"><small>DEC</small><strong>25</strong></div><div><h3>Crăciun în familie</h3><p>25 decembrie 2026 · Pentru toți cei dragi</p></div></article>${birthdays.map(p=>`<article class="occasion-item"><div class="calendar-tile"><small>${esc(monthNames[Number(p.month)-1].slice(0,3).toUpperCase())}</small><strong>${esc(p.day)}</strong></div><div><h3>Ziua de naștere · ${esc(displayName(p))}</h3><p>${esc(p.day)} ${esc(monthNames[Number(p.month)-1])} · Se repetă în fiecare an</p></div></article>`).join('')}</div><p class="prototype-note">Poți adăuga ziua ta de naștere din profil. Ocazia pentru un cadou se alege la rezervare.</p></div><div class="modal-footer"><button class="btn btn-secondary" data-action="profile">Editează profilul meu</button><button class="btn btn-primary" data-action="close">Am înțeles</button></div>`);}
document.addEventListener('click',event=>{const target=event.target.closest('[data-action]');if(!target)return;const action=target.dataset.action,id=target.dataset.id;if(handleAccountAction(action,target))return;if(!appReady||writePending)return;switch(action){case 'navigate':navigate(target.dataset.view);break;case 'santa-create':openSantaEditor();break;case 'santa-open':navigateSanta(id);break;case 'santa-all':navigateSanta();break;case 'santa-draw':drawSanta(id);break;case 'santa-reveal':revealSanta(id);break;case 'santa-select-all':{const boxes=[...document.querySelectorAll('#santa-form [name=participant]')],check=!boxes.every(el=>el.checked);boxes.forEach(el=>el.checked=check);updateSantaSelection();break;}case 'santa-wishlist':if(state.members.some(p=>p.id===id)){selectedMember=id;query='';onlyAvailable=false;navigate('family');}break;case 'family':selectedMember='all';query='';navigate('family');break;case 'close':closeModal();break;case 'add':openWish('',target.dataset.owner||state.current);break;case 'preview-link':importWishLink(true);break;case 'edit':openWish(id);break;case 'detail':openDetail(id);break;case 'reserve':openReserve(id);break;case 'archive':archiveGift(id);break;case 'restore':restoreGift(id);break;case 'member':selectedMember=id;query='';onlyAvailable=false;render();break;case 'my-tab':myTab=target.dataset.tab;render();break;case 'bought':bought(id);break;case 'cancel':confirmCancel(id);break;case 'confirm-cancel':cancelReservation(id);break;case 'invite':openInvite();break;case 'copy-invite':copyInvite();break;case 'profile':openProfile();break;case 'occasions':openOccasions();break;case 'clear-filters':selectedMember='all';query='';onlyAvailable=false;sortOrder='newest';render();break;}});
document.addEventListener('input',event=>{if(event.target.id==='santa-name'){updateSantaSelection();return;}if(event.target.id==='gift-search'){query=event.target.value;renderGrid();}else if(event.target.id==='wish-url'){cancelLinkPreview();const form=document.getElementById('wish-form');if(form){clearAutoPreview(form);delete form.dataset.previewUrl;form.querySelector('[data-action="preview-link"]').disabled=false;}linkStatus('Se pregătește preluarea detaliilor…');linkPreviewTimer=setTimeout(()=>importWishLink(),550);}});
document.addEventListener('change',event=>{const el=event.target;if(el.name==='participant'&&el.closest('#santa-form')){updateSantaSelection();return;}if(el.id==='member-picker'){selectedMember=el.value;query='';onlyAvailable=false;render();}else if(el.id==='only-available'){onlyAvailable=el.checked;renderGrid();}else if(el.id==='gift-sort'){sortOrder=el.value;renderGrid();}else if(el.id==='reservation-occasion'){occasionFilter=el.value;render();}else if(el.id==='reserve-occasion'){const custom=el.value==='custom';document.getElementById('custom-occasion-field').hidden=!custom;document.querySelector('[name="customOccasion"]').required=custom;}else if(el.id==='wish-image'){const file=el.files?.[0];if(!file)return;if(!['image/png','image/jpeg','image/webp','image/gif'].includes(file.type))return formError('Alege o imagine JPG, PNG, GIF sau WebP.');if(file.size>1024*1024)return formError('Alege o imagine mai mică de 1 MB.');const version=++imageLoadVersion;const reader=new FileReader();reader.onload=()=>{if(version!==imageLoadVersion||!document.getElementById('image-preview'))return;uploadedImage=String(reader.result);importedImageUrl='';setGiftPreview(uploadedImage,true);};reader.onerror=()=>formError('Imaginea nu a putut fi citită. Încearcă alta.');document.getElementById('wish-form').dataset.userImage='true';reader.readAsDataURL(file);}});
document.addEventListener('submit',async event=>{const form=event.target;const accountForms=['onboarding-name-form','family-create-form','invite-form','member-form'];if(!['wish-form','reserve-form','profile-form','santa-form',...accountForms].includes(form.id))return;event.preventDefault();if(form.dataset.submitting==='true')return;if(!form.reportValidity())return;form.dataset.submitting='true';const submit=form.querySelector('[type="submit"]');const original=submit?.innerHTML;if(submit)submit.disabled=true;try{if(form.id==='onboarding-name-form')await submitName(form);else if(form.id==='family-create-form')await submitFamily(form);else if(form.id==='invite-form')await submitInvite(form);else if(form.id==='member-form')await submitMember(form);else if(form.id==='santa-form')await saveSantaExchange(form);else if(form.id==='wish-form')await saveWish(form);else if(form.id==='reserve-form')await saveReservation(form);else await saveProfile(form);}finally{delete form.dataset.submitting;if(submit?.isConnected){submit.disabled=false;submit.innerHTML=original;}}});
modal.addEventListener('close',cancelLinkPreview);
modal.addEventListener('click',event=>{if(event.target===modal){const rect=modal.getBoundingClientRect();if(event.clientX<rect.left||event.clientX>rect.right||event.clientY<rect.top||event.clientY>rect.bottom)closeModal();}});
document.addEventListener('error',event=>{
  const image=event.target;if(!(image instanceof HTMLImageElement)||image.dataset.fallback)return;
  image.dataset.fallback='true';
  if(image.classList.contains('gift-image')){const button=image.closest('.gift-image-button');if(button){button.innerHTML=cardImagePlaceholder(image.alt);return;}}
  image.src='assets/product-placeholder.svg';
},true);
function syncRoute(){const map={'#familia':'family','#lista-mea':'mine','#rezervari':'reserved'};const match=location.hash.match(/^#secret-santa(?:\/([^/]+))?$/);selectedSantaID=null;if(match){view='santa';try{selectedSantaID=match[1]?decodeURIComponent(match[1]):null;}catch{selectedSantaID=null;}}else view=map[location.hash]||'family';closeModal();if(appReady)render();}
window.addEventListener('hashchange',syncRoute);window.addEventListener('popstate',syncRoute);
document.addEventListener('DOMContentLoaded',()=>bootAccount());
