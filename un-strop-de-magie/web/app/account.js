'use strict';
let pendingInvite=null,accessInfo=null,activeFamilyId='',accountLoadVersion=0;
const SIGN_IN='/signin-with-chatgpt?return_to=%2F';
const SIGN_OUT='/signout-with-chatgpt?return_to=%2F';
async function api(path,body){
  const headers={'X-Magie-Client':'family-v1'};if(activeFamilyId)headers['X-Magie-Family']=activeFamilyId;if(body!==undefined)headers['Content-Type']='application/json';
  let response;try{response=await fetch(path,{method:body===undefined?'GET':'POST',credentials:'same-origin',cache:'no-store',headers,body:body===undefined?undefined:JSON.stringify(body)});}catch{throw new Error('Nu am putut contacta aplicația. Verifică internetul și încearcă din nou.');}
  let value;try{value=await response.json();}catch{throw new Error('Sesiunea nu a putut fi verificată. Reîncarcă pagina sau conectează-te din nou.');}
  if(!response.ok){const error=new Error(value.error||'Operația nu a reușit.');error.status=response.status;error.code=value.code;throw error;}return value;
}
function showAccountGate(title,copy,content='',symbol='family'){
  appReady=false;state=emptyFamily();closeModal();document.getElementById('desktop-nav').innerHTML='';document.getElementById('mobile-nav').innerHTML='';document.querySelector('.header-end').hidden=true;
  document.getElementById('main').innerHTML=`<section class="account-card"><span class="account-symbol">${icon(symbol)}</span><h1>${esc(title)}</h1>${copy?`<p>${esc(copy)}</p>`:''}${content}</section>`;
}
function signOutButton(){return `<a class="btn btn-text" href="${SIGN_OUT}" target="_top">Schimbă contul</a>`;}
function rememberInvitation(){
  const match=location.hash.match(/^#invite\/([\da-f-]{36})\/([\da-f]{64})$/i);
  if(match){pendingInvite={id:match[1],token:match[2]};try{sessionStorage.setItem('magie-pending-invitation',JSON.stringify(pendingInvite));}catch{}history.replaceState(null,'','/');}
  else{try{pendingInvite=JSON.parse(sessionStorage.getItem('magie-pending-invitation')||'null');}catch{pendingInvite=null;}}
}
function clearInvitation(){pendingInvite=null;try{sessionStorage.removeItem('magie-pending-invitation');}catch{}}
function rememberFamily(id){activeFamilyId=id;try{sessionStorage.setItem('magie-active-family:'+authSession.userId,id);}catch{}}
function preferredFamily(){let saved='';try{saved=sessionStorage.getItem('magie-active-family:'+authSession.userId)||'';}catch{}return authSession.memberships.find(m=>m.family_id===saved)?.family_id||authSession.memberships[0]?.family_id||'';}
async function bootAccount(){
  const load=++accountLoadVersion;rememberInvitation();showAccountGate('Se verifică accesul…','','<p role="status">Un moment.</p>','lock');
  try{
    authSession=await api('/api/session');if(load!==accountLoadVersion)return;
    if(!authSession.authenticated){activeFamilyId='';showAccountGate(pendingInvite?'Ai o invitație în familie':'Cadouri în familie',pendingInvite?'Conectează-te cu adresa care a primit invitația.':'Un loc pentru listele de cadouri ale familiei.',`<div class="account-actions"><a class="btn btn-primary" href="${SIGN_IN}" target="_top">Intră în cont</a><a class="btn btn-secondary" href="${SIGN_IN}" target="_top">Creează cont</a></div><p class="field-help">Autentificare prin ChatGPT.</p>`);return;}
    if(authSession.legacyAccount){await api('/api/account/prepare',{});authSession=await api('/api/session');if(load!==accountLoadVersion)return;}
    if(!authSession.profile){showNameStep();return;}
    if(pendingInvite){await showReceivedInvitation(pendingInvite);return;}
    if(authSession.memberships.length){await enterFamily(preferredFamily(),false);return;}
    await showFamilies();
  }catch(error){if(load!==accountLoadVersion)return;showAccountGate('Conectarea nu a reușit',error.message,`<button class="btn btn-primary" data-action="retry-account">Încearcă din nou</button>${signOutButton()}`,'lock');}
}
function showNameStep(){
  showAccountGate('Cum te numești?','Acest nume va apărea în familie.',`<form id="onboarding-name-form"><div id="form-error" role="alert"></div><label class="form-field">Numele tău<input name="name" required maxlength="80" autocomplete="name" value="${esc(authSession.profile?.name||authSession.suggestedName||'')}" placeholder="Nume" autofocus></label><button class="btn btn-primary" type="submit">Continuă</button></form><p class="field-help">${esc(authSession.email)}</p>${signOutButton()}`);
}
async function submitName(form){try{await api('/api/account/profile',{name:String(new FormData(form).get('name')||'')});await bootAccount();}catch(error){formError(error.message);}}
async function enterFamily(id,fresh=true){
  if(writePending)return;const load=++accountLoadVersion;rememberFamily(id);
  try{const family=await api('/api/family');if(load!==accountLoadVersion)return;state=family;appReady=true;selectedMember='all';query='';myTab='active';occasionFilter='all';onlyAvailable=false;document.querySelector('.header-end').hidden=false;
    document.querySelector('[data-action="access"]').textContent=state.role==='owner'?'Acces familie':'Membri';renderFamilySwitcher();
    if(fresh||!location.hash){history.replaceState(null,'','#lista-mea');view='mine';}syncRoute();
  }catch(error){if(load!==accountLoadVersion)return;showAccountGate('Familia nu poate fi deschisă',error.message,`<button class="btn btn-primary" data-action="families">Familiile mele</button>${signOutButton()}`);}
}
function renderFamilySwitcher(){const el=document.getElementById('family-switcher');if(el)el.innerHTML=`${icon('family')}<span>${esc(state.family?.name||'Familia mea')}</span>${icon('chevron')}`;}
async function showFamilies(){
  try{authSession=await api('/api/session');if(!authSession.profile){showNameStep();return;}const received=await api('/api/invitations/received');
    const mine=authSession.memberships||[],invitations=received.invitations||[];
    showAccountGate(mine.length?'Familiile mele':invitations.length?'Ai o invitație':'Bine ai venit, '+authSession.profile.name,invitations.length?'Acceptă invitația pentru a intra în familie.':mine.length?'Alege familia.':'Creează o familie sau acceptă o invitație.',`
      ${invitations.length?`<div class="family-choice-list">${invitations.map(i=>`<article class="family-choice"><span class="choice-symbol">${icon('userplus')}</span><div><strong>${esc(i.family_name)}</strong><small>Invitație de la ${esc(i.inviter_name||'organizator')}</small></div><button class="btn btn-primary" data-action="received-invite" data-id="${esc(i.id)}">Acceptă invitația</button></article>`).join('')}</div>`:''}
      ${mine.length?`<div class="family-choice-list">${mine.map(f=>`<button class="family-choice family-choice-button" data-action="enter-family" data-id="${esc(f.family_id)}"><span class="choice-symbol">${icon('family')}</span><span><strong>${esc(f.name)}</strong><small>${f.role==='owner'?'Organizator':'Membru'}</small></span>${icon('chevron')}</button>`).join('')}</div>`:''}
      <button class="btn ${mine.length||invitations.length?'btn-secondary':'btn-primary'} account-create-family" data-action="create-family">${icon('plus')}Creează o familie</button>
      ${!invitations.length?`<div class="invitation-help"><p>Ai primit o invitație? Deschide linkul din e-mail sau verifică invitațiile acestei adrese.</p><button class="btn btn-text" data-action="families">Verifică invitațiile</button></div>`:''}
      <p class="field-help">${esc(authSession.email)}</p>${signOutButton()}`);
  }catch(error){showAccountGate('Familiile nu pot fi încărcate',error.message,`<button class="btn btn-primary" data-action="retry-account">Încearcă din nou</button>${signOutButton()}`);}
}
function showCreateFamily(){showAccountGate('Creează o familie','Dă-i un nume. Vei putea invita membrii după creare.',`<form id="family-create-form"><div id="form-error" role="alert"></div><label class="form-field">Numele familiei<input name="name" required maxlength="60" placeholder="De exemplu, Familia Popescu" autocomplete="off" autofocus></label><div class="account-actions"><button class="btn btn-primary" type="submit">Creează familia</button><button class="btn btn-text" type="button" data-action="families">Înapoi</button></div></form>`);}
async function submitFamily(form){try{const result=await api('/api/families/create',{name:String(new FormData(form).get('name')||'')});authSession=await api('/api/session');clearInvitation();await enterFamily(result.familyId,true);showToast('Familia ta este pregătită. Adaugă primul cadou sau invită un membru.');}catch(error){formError(error.message);}}
async function showReceivedInvitation(invitation){
  try{const detail=await api('/api/invitations/preview',invitation);pendingInvite=invitation;
    showAccountGate(detail.alreadyMember?'Faci deja parte din familie':detail.inviterName+' te invită',detail.familyName,`<div class="invitation-profile"><span class="choice-symbol">${icon('family')}</span><strong>${esc(authSession.profile.name)}</strong><span>Profilul tău va fi creat automat în familie.</span></div><div id="form-error" role="alert"></div><button class="btn btn-primary" data-action="accept-invitation">${detail.alreadyMember?'Deschide familia':'Acceptă invitația'}</button><button class="btn btn-text" data-action="dismiss-invitation">Mai târziu</button><p class="field-help">${esc(authSession.email)}</p>${signOutButton()}`);
  }catch(error){showAccountGate('Invitația nu poate fi acceptată',error.message,`${signOutButton()}<button class="btn btn-secondary" data-action="dismiss-invitation">Înapoi</button>`);}
}
async function acceptCurrentInvitation(button){if(!pendingInvite||button.disabled)return;button.disabled=true;try{const result=await api('/api/invitations/accept',pendingInvite);clearInvitation();authSession=await api('/api/session');await enterFamily(result.familyId,true);showToast('Bine ai venit în familie!');}catch(error){formError(error.message);button.disabled=false;}}
async function commitAction(action,fields={}){if(writePending)throw new Error('Se salvează deja o modificare.');writePending=true;try{state=await api('/api/family/action',{...fields,action,revision:state.revision});return state;}catch(error){if(error.status===409){try{state=await api('/api/family')}catch{}}if(error.status===401||error.code==='membership_required')bootAccount();throw error;}finally{writePending=false;}}
const invitationLabels={queued:'În așteptare',sent:'În așteptare',uncertain:'Trimitere neconfirmată',failed:'E-mail netrimis',revoked:'Anulată',accepted:'Acceptată',expired:'Expirată'};
function invitationDate(value){return new Intl.DateTimeFormat('ro-RO',{day:'numeric',month:'short',hour:'2-digit',minute:'2-digit',timeZone:'Europe/Bucharest'}).format(new Date(value));}
function cleanupAccessControls(){return `<div class="access-toolbar">${state.cleanupSummary?.members?'<button class="btn btn-text" data-action="family-cleanup-confirm">Șterge ceilalți membri</button>':''}${state.canUndoCleanup?'<button class="btn btn-secondary" data-action="family-cleanup-undo">Anulează ultima ștergere</button>':''}</div>`;}
async function openAccess(){
  if(state.role!=='owner'){openModal(`${modalHeader('Membrii familiei',state.family.name)}<div class="modal-body"><div class="access-list">${state.members.filter(m=>m.kind==='member').map(m=>`<div class="access-row"><strong>${esc(fullName(m))}</strong>${m.id===state.current?'<span>Tu</span>':''}</div>`).join('')}</div></div><div class="modal-footer"><button class="btn btn-secondary" data-action="families">Familiile mele</button><button class="btn btn-primary" data-action="close">Închide</button></div>`);return;}
  try{accessInfo=await api('/api/invitations');const waiting=accessInfo.invitations.filter(i=>['queued','sent','uncertain','failed'].includes(i.status));
    openModal(`${modalHeader('Acces familie',state.family.name)}<div class="modal-body"><div class="access-toolbar"><button class="btn btn-primary" data-action="invite">${icon('userplus')}Invită un membru</button><button class="btn btn-secondary" data-action="member-add">${icon('plus')}Adaugă listă</button></div><h3>Membri</h3><div class="access-list">${accessInfo.accounts.map(a=>`<div class="access-row"><div><strong>${esc(fullName(member(a.member_id)))}</strong><span>${esc(a.email)}</span></div>${a.role==='owner'?'<span class="access-status">Organizator</span>':`<button class="btn btn-text" data-action="account-revoke-confirm" data-id="${esc(a.user_id)}">Elimină accesul</button>`}</div>`).join('')}</div><h3>Invitații în așteptare</h3>${waiting.length?`<div class="access-list">${waiting.map(i=>`<div class="access-row"><div><strong>${esc(i.email)}</strong><span>${esc(invitationLabels[i.status]||i.status)}</span>${['queued','sent','uncertain'].includes(i.status)?`<small>Expiră ${esc(invitationDate(i.expiresAt))}</small>`:''}</div>${i.status==='uncertain'&&i.delivery==='email'?`<button class="btn btn-text" data-action="invite-retry" data-id="${esc(i.id)}">Reîncearcă trimiterea</button>`:''}${['queued','sent','uncertain'].includes(i.status)?`<button class="btn btn-text" data-action="invite-revoke" data-id="${esc(i.id)}">Anulează</button>`:''}</div>`).join('')}</div>`:'<p class="field-help">Nicio invitație în așteptare.</p>'}${cleanupAccessControls()}</div><div class="modal-footer"><button class="btn btn-secondary" data-action="access">Actualizează</button><button class="btn btn-primary" data-action="close">Închide</button></div>`,false);
  }catch(error){showToast(error.message);}
}
async function openInvite(){
  if(state.role!=='owner'){showToast('Doar organizatorul poate trimite invitații.');return;}
  try{accessInfo=await api('/api/invitations');openModal(`<form id="invite-form">${modalHeader('Invită un membru',state.family.name)}<div class="modal-body"><div id="form-error" role="alert"></div><label class="form-field">Adresa de e-mail<input name="email" type="email" required maxlength="254" autocomplete="email" placeholder="nume@exemplu.ro" autofocus></label><p class="field-help">Persoana invitată își va crea propriul profil. Invitația expiră în 3 zile.</p>${!accessInfo.mailReady?'<p class="field-help">Pregătim mesajul pentru a-l trimite din e-mailul tău.</p>':''}</div><div class="modal-footer"><button class="btn btn-secondary" type="button" data-action="access">Înapoi</button><button class="btn btn-primary" type="submit" ${!accessInfo.enabled?'disabled':''}>${accessInfo.mailReady?'Trimite invitația':'Continuă'}</button></div></form>`);}catch(error){showToast(error.message);}
}
async function submitInvite(form){
  const email=String(new FormData(form).get('email')).trim(),delivery=accessInfo.mailReady?'email':'manual',fingerprint=JSON.stringify([activeFamilyId,email,delivery]);
  if(form.dataset.fingerprint!==fingerprint){form.dataset.requestId=crypto.randomUUID();form.dataset.fingerprint=fingerprint;}
  try{const result=await api('/api/invitations/create',{email,delivery,requestId:form.dataset.requestId});
    if(delivery==='email'){await openAccess();showToast('Serviciul de e-mail a preluat invitația pentru expediere.');return;}
    const subject='Invitație · Un strop de magie',body=`Te invit în familia „${state.family.name}” din Un strop de magie.\n\n${result.url}\n\nConectează-te cu adresa ${email}, confirmă numele tău și acceptă invitația. Linkul expiră în 3 zile.`;
    const mailto=`mailto:${encodeURIComponent(email)}?subject=${encodeURIComponent(subject)}&body=${encodeURIComponent(body)}`;
    openModal(`${modalHeader('Invitația este pregătită')}<div class="modal-body"><p><strong>${esc(email)}</strong></p><p>Deschide mesajul și apasă Trimite în aplicația ta de e-mail.</p><a class="btn btn-primary" href="${esc(mailto)}">Deschide e-mailul</a><label class="form-field invite-link-field">Linkul invitației<input id="invite-link" readonly value="${esc(result.url)}"></label><button class="btn btn-secondary" data-action="copy-invite">${icon('copy')}Copiază linkul</button><p class="field-help">E-mailul nu a fost trimis automat.</p></div><div class="modal-footer"><button class="btn btn-primary" data-action="access">Gata</button></div>`);
  }catch(error){formError(error.message);}
}
async function copyInvite(){const input=document.getElementById('invite-link');if(!input)return;try{await navigator.clipboard.writeText(input.value);showToast('Linkul invitației a fost copiat.');}catch{input.focus();input.select();showToast('Selectează și copiază linkul din câmp.');}}
function openMemberForm(){openModal(`<form id="member-form">${modalHeader('Adaugă o listă','Pentru un copil sau o persoană pentru care alegi tu cadourile.')}<div class="modal-body"><div id="form-error" role="alert"></div><label class="form-field">Numele listei<input name="name" required maxlength="80" placeholder="De exemplu, Cadouri pentru Albert"></label><p class="field-help">Lista este administrată de tine și nu creează un cont.</p></div><div class="modal-footer"><button class="btn btn-secondary" type="button" data-action="access">Înapoi</button><button class="btn btn-primary" type="submit">Adaugă lista</button></div></form>`);}
async function submitMember(form){try{await commitAction('member-add',{name:String(new FormData(form).get('name')||'')});closeModal();render();showToast('Lista a fost adăugată.');}catch(error){formError(error.message);}}
function confirmAccountRevoke(id){const a=accessInfo?.accounts.find(a=>a.user_id===id&&a.role!=='owner');if(!a)return;openModal(`${modalHeader('Elimini accesul?')}<div class="modal-body"><p>${esc(a.email)} nu va mai putea deschide listele familiei. Cadourile existente rămân salvate.</p></div><div class="modal-footer"><button class="btn btn-secondary" data-action="access">Păstrează accesul</button><button class="btn btn-danger" data-action="account-revoke" data-id="${esc(id)}">Elimină accesul</button></div>`);}
function confirmFamilyCleanup(){
  if(state.role!=='owner'||!state.cleanupSummary?.members)return;
  const summary=state.cleanupSummary;
  openModal(`${modalHeader('Ștergi ceilalți membri?')}<div class="modal-body"><p>Rămâne doar <strong>${esc(fullName(me()))}</strong> (${esc(authSession.email)}), cu toate cadourile sale.</p><p>Se elimină ${summary.members} ${summary.members===1?'profil':'profiluri'} și ${summary.gifts} ${summary.gifts===1?'cadou':'cadouri'} ale acestora. Se anulează invitațiile și se elimină rezervările și grupurile Secret Santa.</p><p class="field-help">Poți anula ștergerea din Acces familie până la următoarea modificare în familie. Invitațiile anulate rămân anulate.</p><div id="form-error" role="alert"></div></div><div class="modal-footer"><button class="btn btn-secondary" data-action="access">Renunță</button><button class="btn btn-danger" data-action="family-cleanup">Șterge ceilalți membri</button></div>`);
}
async function performFamilyCleanup(action,button){
  if(writePending||state.role!=='owner')return;button.disabled=true;
  try{await commitAction(action);selectedMember='all';query='';closeModal();render();await openAccess();showToast(action==='family-cleanup'?'A rămas doar profilul tău.':'Ștergerea a fost anulată.');}
  catch(error){showToast(error.message);if(button.isConnected)button.disabled=false;}
}
function handleAccountAction(action,target){
  switch(action){
    case 'retry-account':bootAccount();return true;
    case 'families':if(!writePending){clearInvitation();showFamilies();}return true;
    case 'create-family':if(!writePending)showCreateFamily();return true;
    case 'enter-family':if(!writePending)enterFamily(target.dataset.id,true);return true;
    case 'received-invite':pendingInvite={id:target.dataset.id};acceptCurrentInvitation(target);return true;
    case 'dismiss-invitation':clearInvitation();showFamilies();return true;
    case 'accept-invitation':acceptCurrentInvitation(target);return true;
    case 'access':if(appReady)openAccess();return true;
    case 'member-add':if(appReady&&state.role==='owner')openMemberForm();return true;
    case 'family-cleanup-confirm':if(appReady&&!writePending)confirmFamilyCleanup();return true;
    case 'family-cleanup':case 'family-cleanup-undo':if(appReady)performFamilyCleanup(action,target);return true;
    case 'invite-retry':{const i=accessInfo?.invitations.find(i=>i.id===target.dataset.id&&i.status==='uncertain'&&i.delivery==='email');if(i){target.disabled=true;api('/api/invitations/create',{email:i.email,requestId:i.id,delivery:'email'}).then(openAccess).catch(e=>{showToast(e.message);target.disabled=false;});}return true;}
    case 'invite-revoke':if(appReady)api('/api/invitations/revoke',{id:target.dataset.id}).then(openAccess).catch(e=>showToast(e.message));return true;
    case 'account-revoke-confirm':confirmAccountRevoke(target.dataset.id);return true;
    case 'account-revoke':target.disabled=true;api('/api/accounts/revoke',{userId:target.dataset.id}).then(openAccess).catch(e=>{showToast(e.message);target.disabled=false;});return true;
    default:return false;
  }
}
setInterval(async()=>{if(!appReady||writePending||modal.open||document.hidden||['gift-search','wish-url'].includes(document.activeElement?.id))return;const familyId=activeFamilyId;try{const fresh=await api('/api/family');if(activeFamilyId===familyId&&appReady&&fresh.revision!==state.revision){state=fresh;render();}}catch(error){if(error.status===401||error.code==='membership_required')bootAccount();}},20000);
