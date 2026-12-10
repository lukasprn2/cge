'use strict';
/* Carnet Santé – démonstration front-end. Les données sont fictives et restent en mémoire
   (aucun stockage navigateur de données de santé). En production : API + authentification serveur. */
const $ = s => document.querySelector(s);
const esc = s => String(s).replace(/[&<>"']/g, c => ({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c]));
const DEMO = {email:'marie.dupont@exemple.fr', pwd:'Demo-Sante2026!', code:'123456'};
const USER = {nom:'Marie Dupont', naiss:'12/03/1986'};
const RESULTS = [
 {id:1,titre:'Bilan sanguin complet',date:'2026-11-28',type:'Biologie',med:'Dr Lefèvre, médecin traitant',vals:[
  ['Hémoglobine','13,4','g/dL','12,0 – 16,0',0],['Glycémie à jeun','1,12','g/L','0,70 – 1,10',1],['Cholestérol LDL','1,05','g/L','< 1,30',0],['Créatinine','8,1','mg/L','5,0 – 9,0',0],['TSH','2,3','mUI/L','0,4 – 4,0',0]]},
 {id:2,titre:'Radiographie thoracique',date:'2026-10-14',type:'Imagerie',med:'Dr Martin, radiologue',vals:[['Conclusion','Poumons clairs, pas d’anomalie','','',0]]},
 {id:3,titre:'Analyse d’urine',date:'2026-09-02',type:'Biologie',med:'Laboratoire Bio-Paris',vals:[['Protéines','Négatif','','Négatif',0],['Leucocytes','Négatif','','Négatif',0],['pH','6,0','','5,0 – 7,5',0]]},
 {id:4,titre:'Électrocardiogramme',date:'2026-06-20',type:'Cardiologie',med:'Dr Benali, cardiologue',vals:[['Rythme','Sinusal, 68 bpm','','60 – 100',0],['Conclusion','Normal','','',0]]}];
let grants = [
 {id:1,nom:'Dr Lefèvre (médecin traitant)',scope:'Tous les résultats',exp:'2027-12-31'},
 {id:2,nom:'Paul Dupont (proche de confiance)',scope:'Résultats biologie uniquement',exp:'2027-01-15'}];
let consents = {recherche:false, rappels:true, partage:false};
let log = [], S = {authed:false, step:'login', tries:0, lockUntil:0, mask:false, idle:0};
const now = () => new Date().toLocaleString('fr-FR');
const audit = (a) => log.unshift({t:now(), a});
const fmt = d => new Date(d).toLocaleDateString('fr-FR',{day:'numeric',month:'long',year:'numeric'});
const toast = m => {const t=$('#toast');t.textContent=m;t.classList.add('show');setTimeout(()=>t.classList.remove('show'),2800)};
const main = () => $('#main');

/* ---------- Connexion sécurisée ---------- */
function score(p){let s=0;if(p.length>=12)s++;if(/[a-z]/.test(p)&&/[A-Z]/.test(p))s++;if(/\d/.test(p))s++;if(/[^\w]/.test(p))s++;return s}
function login(){
 main().innerHTML=`<div class="auth"><section class="auth-hero"><div class="logo"><i>+</i>Carnet Santé</div>
 <div><h1>Vos résultats, entre vos mains uniquement.</h1><p style="margin:1rem 0 2rem;color:#b8d3d7">Consultez vos analyses et examens en toute confidentialité. Vous décidez qui peut les voir, et pour combien de temps.</p>
 <ul class="pledges"><li><b>Chiffrement de bout en bout</b> des données en transit (TLS 1.3) et au repos (AES-256).</li>
 <li><b>Hébergement certifié HDS</b>, en France, conformément à l’article L.1111-8 du Code de la santé publique.</li>
 <li><b>Double authentification</b> obligatoire et déconnexion automatique après inactivité.</li>
 <li><b>Journal d’accès</b> : chaque consultation de votre dossier est tracée et visible.</li></ul></div>
 <p class="small" style="color:#8fb4ba">Données de santé traitées sur la base de votre consentement et de l’article 9 du RGPD.</p></section>
 <section class="auth-form" aria-labelledby="lt">${S.step==='login'?`
 <h2 id="lt">Connexion</h2><p class="muted">Accédez à votre espace patient.</p>
 <form id="f" novalidate><label for="em">Adresse e-mail</label><input id="em" type="email" autocomplete="username" required>
 <label for="pw">Mot de passe</label><input id="pw" type="password" autocomplete="current-password" required>
 <div class="meter" aria-hidden="true"><span id="m"></span></div><p class="small muted" id="mt">12 caractères minimum, majuscules, chiffres et symbole.</p>
 <p class="err" id="e" role="alert"></p><button class="btn" style="width:100%">Se connecter</button></form>
 <div class="demo"><b>Compte de démonstration</b><br>${DEMO.email}<br>Mot de passe : ${DEMO.pwd}<br>Code à 6 chiffres : ${DEMO.code}</div>`:`
 <h2 id="lt">Vérification en deux étapes</h2><p class="muted">Saisissez le code à 6 chiffres envoyé par SMS ou généré par votre application d’authentification.</p>
 <form id="f2" novalidate><label for="cd">Code de vérification</label><input id="cd" class="code" inputmode="numeric" maxlength="6" autocomplete="one-time-code" type="text">
 <p class="err" id="e" role="alert"></p><button class="btn" style="width:100%">Vérifier</button></form>
 <p style="margin-top:1rem"><button class="btn ghost sm" id="back">Retour</button></p>`}</section></div>`;
 const e=$('#e');
 if(S.step==='login'){
  $('#pw').addEventListener('input',ev=>{const s=score(ev.target.value),m=$('#m');m.style.width=s*25+'%';m.style.background=['#c4420f','#c4420f','#d9a300','#6aa84f','#1d7a4b'][s]});
  $('#f').addEventListener('submit',ev=>{ev.preventDefault();
   if(Date.now()<S.lockUntil){e.textContent='Trop de tentatives. Réessayez dans '+Math.ceil((S.lockUntil-Date.now())/1000)+' s.';return}
   if($('#em').value.trim().toLowerCase()===DEMO.email&&$('#pw').value===DEMO.pwd){S.tries=0;S.step='2fa';audit('Mot de passe validé');login()}
   else{S.tries++;audit('Tentative de connexion échouée');
    if(S.tries>=3){S.lockUntil=Date.now()+30000;S.tries=0;e.textContent='Compte verrouillé 30 secondes après 3 échecs.'}
    else e.textContent='Identifiants incorrects. Vérifiez votre e-mail et votre mot de passe.'}});
 }else{
  $('#back').onclick=()=>{S.step='login';login()};
  $('#f2').addEventListener('submit',ev=>{ev.preventDefault();
   if($('#cd').value===DEMO.code){S.authed=true;S.step='login';audit('Connexion réussie (2FA validée)');startIdle();go()}
   else{e.textContent='Code incorrect. Vérifiez le code et réessayez.';audit('Code 2FA incorrect')}});
 }
}

/* ---------- Session et inactivité ---------- */
const IDLE=5*60;let tick;
function startIdle(){S.idle=IDLE;clearInterval(tick);
 ['click','keydown','mousemove','touchstart'].forEach(x=>document.addEventListener(x,()=>{if(S.authed&&S.idle>0)S.idle=IDLE},{passive:true}));
 tick=setInterval(()=>{if(!S.authed)return;S.idle--;const t=$('#timer');if(t)t.textContent='Déconnexion auto dans '+Math.floor(S.idle/60)+':'+String(S.idle%60).padStart(2,'0');
  if(S.idle===30)toast('Session inactive : déconnexion dans 30 s.');if(S.idle<=0)logout('Session expirée pour votre sécurité.')},1000)}
function logout(msg){audit('Déconnexion');S.authed=false;S.mask=false;location.hash='';login();if(msg)toast(msg)}

/* ---------- Application ---------- */
const NAV=[['resultats','Mes résultats'],['acces','Qui a accès ?'],['journal','Journal d’accès'],['donnees','Mes données (RGPD)'],['securite','Sécurité et responsabilités']];
function shell(page,html){
 main().innerHTML=`<div class="shell"><nav class="side" aria-label="Navigation principale"><div class="logo"><i>+</i>Carnet Santé</div>
 ${NAV.map(([k,l])=>`<a href="#${k}" ${k===page?'aria-current="page"':''}>${l}</a>`).join('')}
 <div class="who"><b>${esc(USER.nom)}</b><div class="timer" id="timer"></div><button class="btn ghost sm" id="out" style="color:#cfe3e6;border-color:#4fc3cc">Se déconnecter</button></div></nav>
 <div class="content">${html}</div></div>`;
 $('#out').onclick=()=>logout('Vous êtes déconnecté.');
}
function go(){
 if(!S.authed){login();return}
 const [p,id]=(location.hash.slice(1)||'resultats').split('/');
 ({resultats:()=>id?detail(+id):liste(),acces,journal,donnees,securite}[p]||liste)();
 $('#main').focus({preventScroll:true});
}
function liste(){
 const f=S.f||'Tous',types=['Tous',...new Set(RESULTS.map(r=>r.type))];
 shell('resultats',`<header class="head"><h2>Bonjour, ${esc(USER.nom.split(' ')[0])}</h2><p class="muted">Vos ${RESULTS.length} derniers résultats. Seuls vous et les personnes autorisées pouvez les consulter.</p></header>
 <div class="row" style="margin-bottom:1rem"><label for="ft" class="small" style="margin:0">Filtrer par type</label><select id="ft" style="max-width:220px">${types.map(t=>`<option ${t===f?'selected':''}>${esc(t)}</option>`).join('')}</select></div>
 ${RESULTS.filter(r=>f==='Tous'||r.type===f).map(r=>{const a=r.vals.some(v=>v[4]);return`<button class="res" data-id="${r.id}"><span><b>${esc(r.titre)}</b><br><span class="small muted">${fmt(r.date)} · ${esc(r.med)}</span></span><span class="tag ${a?'warn':'ok'}">${a?'À discuter avec votre médecin':'Dans les normes'}</span></button>`}).join('')}`);
 $('#ft').onchange=e=>{S.f=e.target.value;liste()};
 document.querySelectorAll('.res').forEach(b=>b.onclick=()=>location.hash='resultats/'+b.dataset.id);
}
function detail(id){
 const r=RESULTS.find(x=>x.id===id);if(!r)return liste();audit('Consultation : '+r.titre);
 shell('resultats',`<p><a href="#resultats">← Retour aux résultats</a></p><header class="head" style="margin-top:1rem"><h2>${esc(r.titre)}</h2><p class="muted">${fmt(r.date)} · ${esc(r.med)}</p></header>
 <div class="banner warn" ${r.vals.some(v=>v[4])?'':'hidden'}>Une valeur sort des normes. Ce n’est pas un diagnostic : parlez-en à votre médecin.</div>
 <div class="card ${S.mask?'mask':''}" id="tb"><div class="row" style="margin-bottom:.6rem"><h3>Résultats détaillés</h3><span><button class="btn ghost sm" id="mk">${S.mask?'Afficher':'Masquer'} les valeurs</button> <button class="btn sm" id="dl">Télécharger</button></span></div>
 <div class="scroll"><table><thead><tr><th>Analyse</th><th>Résultat</th><th>Unité</th><th>Référence</th></tr></thead><tbody>
 ${r.vals.map(v=>`<tr><td>${esc(v[0])}</td><td class="v ${v[4]?'warn':''}"><span>${esc(v[1])}</span></td><td>${esc(v[2])}</td><td class="muted">${esc(v[3])}</td></tr>`).join('')}</tbody></table></div></div>
 <p class="small muted">Astuce : masquez les valeurs si quelqu’un peut voir votre écran.</p>`);
 $('#mk').onclick=()=>{S.mask=!S.mask;detail(id)};
 $('#dl').onclick=()=>{audit('Téléchargement : '+r.titre);dl(r.titre+'.json',r);toast('Téléchargement enregistré dans le journal d’accès.')};
}
function dl(name,obj){const a=document.createElement('a');a.href=URL.createObjectURL(new Blob([JSON.stringify(obj,null,2)],{type:'application/json'}));a.download=name.replace(/\W+/g,'_');a.click();setTimeout(()=>URL.revokeObjectURL(a.href),500)}
function acces(){
 shell('acces',`<header class="head"><h2>Qui a accès à mon dossier ?</h2><p class="muted">Vous gardez le contrôle : chaque autorisation est limitée, datée et révocable à tout moment.</p></header>
 ${grants.length?grants.map(g=>`<div class="card row"><span><b>${esc(g.nom)}</b><br><span class="small muted">${esc(g.scope)} · jusqu’au ${fmt(g.exp)}</span></span><button class="btn danger sm" data-r="${g.id}">Retirer l’accès</button></div>`).join(''):'<div class="card">Personne n’a accès à votre dossier. Ajoutez un professionnel ou un proche ci-dessous.</div>'}
 <div class="card"><h3>Autoriser une personne</h3><form id="g" novalidate><label for="gn">Nom et fonction</label><input id="gn" type="text" maxlength="60" placeholder="Dr Durand, cardiologue">
 <label for="gs">Ce qu’elle peut voir</label><select id="gs"><option>Tous les résultats</option><option>Résultats biologie uniquement</option><option>Résultats imagerie uniquement</option></select>
 <label for="gd">Durée de l’accès</label><select id="gd"><option value="7">7 jours</option><option value="30">30 jours</option><option value="365">1 an</option></select>
 <p class="err" id="e" role="alert"></p><button class="btn">Autoriser l’accès</button></form></div>`);
 document.querySelectorAll('[data-r]').forEach(b=>b.onclick=()=>{const g=grants.find(x=>x.id==b.dataset.r);grants=grants.filter(x=>x!==g);audit('Accès retiré : '+g.nom);toast('Accès retiré.');acces()});
 $('#g').onsubmit=e=>{e.preventDefault();const n=$('#gn').value.trim();if(n.length<3){$('#e').textContent='Indiquez le nom de la personne à autoriser.';return}
  const d=new Date(Date.now()+$('#gd').value*864e5).toISOString().slice(0,10);
  grants.push({id:Date.now(),nom:n,scope:$('#gs').value,exp:d});audit('Accès accordé : '+n+' ('+$('#gs').value+')');toast('Accès accordé.');acces()};
}
function journal(){
 shell('journal',`<header class="head"><h2>Journal d’accès</h2><p class="muted">Toutes les actions sur votre dossier sont tracées. Si vous ne reconnaissez pas une action, contactez-nous.</p></header>
 <div class="card scroll"><table><thead><tr><th>Date</th><th>Action</th></tr></thead><tbody>${log.map(l=>`<tr><td>${esc(l.t)}</td><td>${esc(l.a)}</td></tr>`).join('')}</tbody></table></div>`);
}
function donnees(){
 const sw=(k,t,d)=>`<label class="switch" style="margin:0;font-weight:400"><span><b>${t}</b><br><span class="small muted">${d}</span></span><input type="checkbox" data-c="${k}" ${consents[k]?'checked':''}></label>`;
 shell('donnees',`<header class="head"><h2>Mes données et mes droits</h2><p class="muted">Le RGPD vous donne la maîtrise de vos données de santé.</p></header>
 <div class="card"><h3>Mes consentements</h3>${sw('rappels','Rappels par e-mail','Vous prévient qu’un nouveau résultat est disponible (sans en indiquer le contenu).')}${sw('recherche','Recherche médicale anonymisée','Autorise l’usage de données anonymisées. Désactivé par défaut.')}${sw('partage','Partage avec des partenaires','Jamais activé sans votre accord explicite.')}<p class="small muted" style="margin-top:.8rem">Vous pouvez retirer un consentement à tout moment, aussi simplement que vous l’avez donné.</p></div>
 <div class="grid2"><div class="card"><h3>Droit d’accès et portabilité</h3><p class="small muted" style="margin:.4rem 0 1rem">Recevez une copie de vos données dans un format lisible (art. 15 et 20).</p><button class="btn" id="ex">Exporter mes données</button></div>
 <div class="card"><h3>Droit à l’effacement</h3><p class="small muted" style="margin:.4rem 0 1rem">Demandez la suppression de votre compte. Les données médicales soumises à conservation légale sont archivées de façon restreinte (art. 17).</p><button class="btn danger" id="er">Demander l’effacement</button></div></div>
 <div class="card"><h3>Rectification, limitation, opposition</h3><p class="small muted">Écrivez à notre délégué à la protection des données : <b>dpo@carnet-sante.example</b>. Réponse sous un mois. Vous pouvez aussi saisir la CNIL (cnil.fr).</p></div>`);
 document.querySelectorAll('[data-c]').forEach(c=>c.onchange=()=>{consents[c.dataset.c]=c.checked;audit('Consentement « '+c.dataset.c+' » : '+(c.checked?'donné':'retiré'));toast('Préférence enregistrée.')});
 $('#ex').onclick=()=>{audit('Export complet des données');dl('mes-donnees.json',{patient:USER,resultats:RESULTS,autorisations:grants,consentements:consents,journal:log});toast('Export généré.')};
 $('#er').onclick=confirmErase;
}
function confirmErase(){
 const m=document.createElement('div');m.className='modal';m.innerHTML=`<div class="card" role="dialog" aria-modal="true" aria-labelledby="mt2"><h3 id="mt2">Confirmer la demande d’effacement ?</h3><p class="small muted" style="margin:.6rem 0 1rem">Votre compte sera fermé sous 30 jours. Cette action ne peut pas être annulée après ce délai.</p><div class="row"><button class="btn ghost" id="n">Annuler</button><button class="btn danger" id="y">Oui, effacer mon compte</button></div></div>`;
 document.body.appendChild(m);$('#n').focus();$('#n').onclick=()=>m.remove();
 $('#y').onclick=()=>{audit('Demande d’effacement enregistrée');m.remove();toast('Demande enregistrée. Confirmation envoyée par e-mail.')};
}
function securite(){
 shell('securite',`<header class="head"><h2>Sécurité et responsabilités</h2><p class="muted">Ce que nous faisons pour protéger vos données, et ce qui se passe en cas de problème.</p></header>
 <details open><summary>Comment vos données sont protégées</summary><p>Chiffrement TLS 1.3 en transit et AES-256 au repos, clés gérées séparément. Mots de passe hachés (Argon2id). Authentification à deux facteurs obligatoire, verrouillage après 3 échecs, déconnexion après 5 minutes d’inactivité. Hébergement HDS en France, sauvegardes chiffrées, tests d’intrusion annuels.</p></details>
 <details><summary>Qui peut voir mes résultats ?</summary><p>Vous, et uniquement les personnes que vous autorisez, pour une durée limitée. Les équipes techniques n’ont pas accès aux contenus médicaux. Les accès exceptionnels sont tracés et justifiés (principe du moindre privilège).</p></details>
 <details><summary>Base légale et conservation</summary><p>Les données de santé sont des données sensibles (art. 9 RGPD). Elles sont traitées avec votre consentement explicite et pour la finalité de consultation. Durée de conservation : 20 ans à compter du dernier passage, conformément au Code de la santé publique. Aucune donnée n’est vendue ni utilisée à des fins publicitaires.</p></details>
 <details><summary>Que se passe-t-il en cas de fuite de données ?</summary><p>Nous notifions la CNIL dans les 72 heures (art. 33 RGPD). Si le risque pour vos droits est élevé, nous vous prévenons sans retard injustifié, en précisant la nature de la violation, les données concernées et les mesures à prendre (art. 34). Nous informons aussi l’ANS via le portail des incidents de santé. Une analyse d’impact (AIPD) et un registre des violations sont tenus à jour.</p></details>
 <details><summary>Qui est responsable ?</summary><p>L’éditeur du service est responsable de traitement : il répond de la sécurité des données et de leur conformité. L’hébergeur HDS est sous-traitant (art. 28) et engage sa propre responsabilité contractuelle. Vous pouvez demander réparation de tout dommage matériel ou moral résultant d’une violation (art. 82 RGPD), devant la CNIL ou les tribunaux. Vous restez responsable de la confidentialité de vos identifiants.</p></details>
 <details><summary>Vos bons réflexes</summary><p>Ne partagez jamais votre code de vérification. Utilisez un mot de passe unique. Déconnectez-vous sur un appareil partagé. Vérifiez régulièrement votre journal d’accès.</p></details>
 <p class="small muted" style="margin-top:1.2rem">Ces résultats sont une aide à la consultation et ne remplacent pas l’avis d’un médecin. Urgence : appelez le 15 ou le 112.</p>`);
}
window.addEventListener('hashchange',go);
document.addEventListener('visibilitychange',()=>{if(document.hidden&&S.authed)S.mask=true});
go();
