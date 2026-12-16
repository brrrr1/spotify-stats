/* Music Tracker · parte social (discos, reseñas, diario, perfiles, listas) */
(()=>{
const MT=window.MT,S=MT.S,esc=MT.esc,$=s=>document.querySelector(s);
const nq=s=>String(s||'').normalize('NFD').replace(/[\u0300-\u036f]/g,'').toLowerCase().trim();
const fDate=d=>new Date(d+(String(d).length===10?'T12:00:00':'')).toLocaleDateString('es-ES',{day:'numeric',month:'short',year:'numeric'});
const today=()=>{const d=new Date();return`${d.getFullYear()}-${String(d.getMonth()+1).padStart(2,'0')}-${String(d.getDate()).padStart(2,'0')}`};
const stars=r=>r?'★'.repeat(Math.floor(r))+(r%1?'½':''):'';
const cover=(mbid,size=250)=>`https://coverartarchive.org/release-group/${encodeURIComponent(mbid)}/front-${size}`;
const coverImg=(mbid,cls='cv',size=250)=>`<img class="${cls}" loading="lazy" alt="" src="${cover(mbid,size)}" onerror="this.replaceWith(Object.assign(document.createElement('span'),{className:'${cls} nocv'}))">`;
let sb=null,me=null,off=false,offWhy='';
const ready=(async()=>{
 try{
  const c=await fetch('config.json',{cache:'no-store'}).then(r=>r.ok?r.json():{});
  if(!c.supabaseUrl||!c.supabaseKey){off=true;offWhy='key';return}
  if(!window.supabase){off=true;offWhy='lib';return}
  sb=window.supabase.createClient(c.supabaseUrl,c.supabaseKey,{auth:{persistSession:true,autoRefreshToken:true}});
  const {data}=await sb.auth.getSession();await setUser(data.session?.user);
  sb.auth.onAuthStateChange((ev,s)=>{if(ev==='SIGNED_IN'||ev==='SIGNED_OUT'||ev==='USER_UPDATED')setUser(s?.user).then(()=>MT.render())});
 }catch(e){off=true;offWhy='err'}
 finally{if(['discos','disco','perfil','lista'].includes(S.view))MT.render()}
})();
async function setUser(u){if(!u){me=null;return}const {data}=await sb.from('profiles').select('*').eq('id',u.id).maybeSingle();me={u,p:data}}

/* ---------- MusicBrainz (1 petición por segundo) ---------- */
let last=0;const mbCache=new Map();
async function mb(path){
 if(mbCache.has(path))return mbCache.get(path);
 const w=Math.max(0,last+1100-Date.now());last=Date.now()+w;if(w)await new Promise(r=>setTimeout(r,w));
 let r;for(let i=0;i<4;i++){r=await fetch('https://musicbrainz.org/ws/2/'+path+(path.includes('?')?'&':'?')+'fmt=json');if(r.status!==503&&r.status!==429)break;await new Promise(z=>setTimeout(z,1500*(i+1)));last=Date.now()}
 if(!r.ok)throw new Error('MusicBrainz '+r.status);const j=await r.json();mbCache.set(path,j);return j;
}
const credit=ac=>(ac||[]).map(a=>a.name+(a.joinphrase||'')).join('');
const searchAlbums=q=>mb('release-group?limit=24&query='+encodeURIComponent(q)).then(j=>(j['release-groups']||[]).filter(g=>['Album','EP','Single'].includes(g['primary-type'])).map(g=>({mbid:g.id,title:g.title,artist:credit(g['artist-credit']),year:parseInt(g['first-release-date'])||null,type:g['primary-type']})));

/* ---------- piezas ---------- */
const offCard=()=>`<div class="w pad"><div class="card empty"><h3>La parte social aún no está conectada</h3><p class="mut">${offWhy==='key'?'Falta la clave pública de la base de datos en <code>config.json</code>. En cuanto esté, aquí podrás buscar discos, puntuarlos, reseñarlos y seguir a tus amigos.':'No se pudo cargar la base de datos. Prueba a recargar la página.'}</p></div></div>`;
const loading=id=>`<div class="w pad" id="${id}"><p class="mut">Cargando…</p></div>`;
const albumCard=a=>`<a class="alb" href="#disco/${esc(a.mbid)}">${coverImg(a.mbid)}<b>${esc(a.title)}</b><span>${esc(a.artist)}${a.year?' · '+a.year:''}</span>${a.rating?`<i class="st">${stars(+a.rating)}${a.liked?' <em>♥</em>':''}</i>`:a.liked?'<i class="st"><em>♥</em></i>':''}</a>`;
const userLink=p=>p?`<a class="usr" href="#perfil/${esc(p.username)}">${esc(p.display_name||p.username)}</a>`:'alguien';
const logItem=(l,withUser)=>`<li class="log"><a href="#disco/${esc(l.mbid)}">${coverImg(l.mbid,'cvs',250)}</a><div><div class="lt">${withUser?userLink(l.profiles)+' · ':''}<a href="#disco/${esc(l.mbid)}"><b>${esc(l.title)}</b></a> <span class="mut">${esc(l.artist)}${l.year?' · '+l.year:''}</span></div><div class="st">${stars(+l.rating)}${l.liked?' <em>♥</em>':''} <span class="mut small">${fDate(l.listened_on)}</span></div>${l.review?`<p class="rv">${esc(l.review)}</p>`:''}</div></li>`;
function need(){if(off)return offCard();if(!sb)return loading('wait');if(!me)return authCard();return null}
function authCard(msg){return`<div class="w pad"><div class="card" style="max-width:460px;margin:0 auto"><h2 style="margin-bottom:6px">Únete a Music Tracker</h2><p class="mut">Puntúa y reseña discos, lleva tu diario de escuchas, haz listas y sigue a tus amigos.</p>${msg?`<p><b>${esc(msg)}</b></p>`:''}
 <div class="seg" style="margin-bottom:12px"><button data-auth="up" class="${authMode==='up'?'on':''}">Crear cuenta</button><button data-auth="in" class="${authMode==='in'?'on':''}">Entrar</button></div>
 <form id="authF" class="form">${authMode==='up'?'<label>Nombre de usuario<input type="text" name="username" required pattern="[a-z0-9_]{3,20}" maxlength="20" autocomplete="username" placeholder="ej. bruno_music"></label><span class="mut small">Minúsculas, números y _ (3 a 20).</span>':''}
 <label>Correo<input type="email" name="email" required autocomplete="email"></label><label>Contraseña<input type="password" name="password" required minlength="6" autocomplete="${authMode==='up'?'new-password':'current-password'}"></label>
 <button class="pri" type="submit">${authMode==='up'?'Crear cuenta':'Entrar'}</button><p class="status" id="authS"></p></form></div></div>`}
let authMode='up';

/* ---------- DISCOS ---------- */
let qTimer=0;
MT.VIEWS.discos=()=>{
 if(off)return offCard();if(!sb)return loading('wait');
 setTimeout(fillDiscos,0);
 const topAlb=S.plays.length?topAlbums():[];
 return`<div class="w pad"><h2>Discos</h2><p class="mut">Busca cualquier disco, puntúalo, reséñalo y añádelo a tu diario.</p>
 <input type="search" id="mbq" placeholder="Busca un disco o un artista…" value="${esc(S.mbq||'')}" autocomplete="off" aria-label="Buscar discos" style="max-width:560px;margin:10px 0 4px">
 ${topAlb.length?`<div class="chips">${topAlb.map(a=>`<button data-mbq="${esc(a.title+' '+a.artist)}">${esc(a.title)}</button>`).join('')}</div><p class="mut small" style="margin-top:-6px">Tus discos más escuchados: toca uno para buscarlo y reseñarlo.</p>`:''}
 <div id="mbres"></div>
 ${me?'<h3 style="margin-top:28px">De la gente que sigues</h3><ul class="logs" id="feedF"><li class="mut">Cargando…</li></ul>':''}
 <h3 style="margin-top:28px">Lo último en Music Tracker</h3><ul class="logs" id="feedA"><li class="mut">Cargando…</li></ul></div>`;
};
function topAlbums(){const m=new Map();for(const p of S.plays){if(p.pod||!p.album)continue;const k=p.artist+'\u0001'+p.album;m.set(k,(m.get(k)||0)+p.ms)}return[...m].sort((a,b)=>b[1]-a[1]).slice(0,8).map(([k])=>{const [artist,title]=k.split('\u0001');return{artist,title}})}
async function fillDiscos(){
 if(S.mbq)runSearch(S.mbq);
 const sel='id,mbid,title,artist,year,rating,liked,review,listened_on,user_id,profiles(username,display_name)';
 const {data:all}=await sb.from('logs').select(sel).order('created_at',{ascending:false}).limit(20);
 const fa=$('#feedA');if(fa)fa.innerHTML=(all||[]).map(l=>logItem(l,true)).join('')||'<li class="mut">Todavía nadie ha registrado nada. ¡Sé el primero!</li>';
 if(me){const {data:f}=await sb.from('follows').select('followee').eq('follower',me.u.id);const ids=(f||[]).map(x=>x.followee);const ff=$('#feedF');
  if(ff){if(!ids.length)ff.innerHTML='<li class="mut">Aún no sigues a nadie. Entra en el perfil de un amigo y pulsa Seguir.</li>';else{const {data}=await sb.from('logs').select(sel).in('user_id',ids).order('created_at',{ascending:false}).limit(20);ff.innerHTML=(data||[]).map(l=>logItem(l,true)).join('')||'<li class="mut">La gente que sigues aún no ha registrado discos.</li>'}}}
}
async function runSearch(q){
 const el=$('#mbres');if(!el)return;q=q.trim();if(q.length<2){el.innerHTML='';return}
 el.innerHTML='<p class="mut">Buscando…</p>';
 try{const r=await searchAlbums(q);if(S.mbq!==q&&$('#mbq')?.value.trim()!==q)return;el.innerHTML=r.length?`<div class="albs">${r.map(albumCard).join('')}</div>`:'<p class="mut">Nada encontrado. Prueba con el nombre del disco y del artista.</p>'}
 catch(e){el.innerHTML='<p class="mut">El catálogo de música no responde ahora mismo. Prueba de nuevo en unos segundos.</p>'}
}
document.addEventListener('input',e=>{if(e.target.id==='mbq'){S.mbq=e.target.value;clearTimeout(qTimer);qTimer=setTimeout(()=>runSearch(S.mbq),600)}});

/* ---------- FICHA DE DISCO ---------- */
MT.VIEWS.disco=()=>{if(off)return offCard();if(!sb)return loading('wait');const id=S.param;setTimeout(()=>fillDisco(id),0);return loading('dv')};
async function fillDisco(id){
 const el=$('#dv');if(!el)return;
 let g;try{g=await mb('release-group/'+encodeURIComponent(id)+'?inc=artist-credits+releases')}catch(e){el.innerHTML='<div class="card"><b>No encuentro este disco.</b> <a href="#discos">Volver a Discos</a></div>';return}
 const A={mbid:id,title:g.title,artist:credit(g['artist-credit']),year:parseInt(g['first-release-date'])||null,type:g['primary-type']};
 const [st,rv,mine]=await Promise.all([
  sb.from('album_stats').select('*').eq('mbid',id).maybeSingle().then(r=>r.data),
  sb.from('logs').select('id,rating,liked,review,listened_on,user_id,profiles(username,display_name),review_likes(user_id)').eq('mbid',id).not('review','is',null).neq('review','').order('created_at',{ascending:false}).limit(50).then(r=>r.data||[]),
  me?sb.from('logs').select('*').eq('mbid',id).eq('user_id',me.u.id).order('listened_on',{ascending:false}).then(r=>r.data||[]):[]]);
 const h=histFor(A);
 el.innerHTML=`<div class="dhead">${coverImg(id,'cvb',500)}<div><span class="mut small">${esc(A.type||'Disco')}${A.year?' · '+A.year:''}</span><h2>${esc(A.title)}</h2><p style="margin:6px 0 12px;font-weight:700">${esc(A.artist)}</p>
 <div class="dstats"><div><b>${st?.avg_rating?(+st.avg_rating).toLocaleString('es-ES',{maximumFractionDigits:1}):'—'}</b><span>${st?.avg_rating?stars(Math.round(st.avg_rating*2)/2):'sin notas'}</span></div><div><b>${st?.logs||0}</b><span>escuchas registradas</span></div><div><b>${st?.likes||0}</b><span>me gusta</span></div>${h?`<div><b>${h}</b><span>lo has escuchado tú</span></div>`:''}</div></div></div>
 ${me?logForm(A,mine):`<div class="card" style="margin:20px 0"><b>¿Lo has escuchado?</b> <span class="mut">Crea tu cuenta para puntuarlo, reseñarlo y añadirlo a tu diario.</span> <a class="btn pri" href="#perfil" style="margin-top:10px">Crear cuenta o entrar</a></div>`}
 ${mine.length?`<h3>Tus escuchas</h3><ul class="logs">${mine.map(l=>logItem({...l},false).replace('</li>',`<button class="mini-b" data-dellog="${l.id}">Borrar</button></li>`)).join('')}</ul>`:''}
 <h3>Reseñas</h3><ul class="logs">${rv.map(l=>{const n=(l.review_likes||[]).length,mineL=me&&(l.review_likes||[]).some(x=>x.user_id===me.u.id);return logItem({...l,...A,mbid:id},true).replace('</li>',`<button class="mini-b${mineL?' on':''}" data-rlike="${l.id}" ${me?'':'disabled'}>♥ ${n}</button></li>`)}).join('')||'<li class="mut">Aún no hay reseñas. Escribe la primera.</li>'}</ul>
 <div id="tracks"></div>
 <p style="margin-top:22px"><a class="btn" href="https://open.spotify.com/search/${encodeURIComponent(A.title+' '+A.artist)}">Buscar en Spotify</a> <a class="btn" href="https://musicbrainz.org/release-group/${esc(id)}">Ver en MusicBrainz</a></p>`;
 el.dataset.album=JSON.stringify(A);
 const rel=(g.releases||[]).slice().sort((a,b)=>String(a.date||'9').localeCompare(String(b.date||'9')))[0];
 if(rel){try{const r=await mb('release/'+rel.id+'?inc=recordings');const tr=(r.media||[]).flatMap(m=>m.tracks||[]);const t=$('#tracks');if(t&&tr.length)t.innerHTML=`<h3>Canciones</h3><ol class="tracks">${tr.map(x=>`<li><span>${esc(x.title)}</span><span class="mut">${x.length?Math.floor(x.length/6e4)+':'+String(Math.round(x.length/1e3)%60).padStart(2,'0'):''}</span></li>`).join('')}</ol>`}catch(e){}}
}
function histFor(A){if(!S.plays.length)return'';const t=nq(A.title),a=nq(A.artist);let ms=0;for(const p of S.plays){if(!p.pod&&nq(p.album)===t&&nq(p.artist)===a)ms+=p.ms}if(!ms)return'';const h=ms/36e5;return h>=1?(Math.round(h*10)/10).toLocaleString('es-ES')+' h':Math.round(ms/6e4)+' min'}
function logForm(A,mine){const l=mine[0];return`<form class="card form" id="logF" style="margin:20px 0"><h3 style="margin:0">Registrar escucha</h3>
 <div class="rate"><input type="range" name="rating" min="0" max="5" step="0.5" value="0" aria-label="Puntuación"><output id="rateO">Sin nota</output></div>
 <label class="chk"><input type="checkbox" name="liked"> Me gusta ♥</label>
 <label>Fecha<input type="date" name="listened_on" value="${today()}" max="${today()}"></label>
 <label>Reseña (opcional)<textarea name="review" maxlength="5000" rows="4" placeholder="¿Qué te ha parecido?"></textarea></label>
 <div style="display:flex;gap:10px;flex-wrap:wrap"><button class="pri" type="submit">Guardar en mi diario</button><button type="button" data-addlist>Añadir a una lista</button></div><p class="status" id="logS">${l?`Ya lo registraste el ${fDate(l.listened_on)}${l.rating?' con '+stars(+l.rating):''}. Puedes registrarlo de nuevo si lo vuelves a escuchar.`:''}</p></form>`}

/* ---------- PERFIL ---------- */
MT.VIEWS.perfil=()=>{
 if(off)return offCard();if(!sb)return loading('wait');
 const u=S.param;
 if(!u&&!me)return authCard();
 setTimeout(()=>fillPerfil(u||me.p?.username),0);return loading('pv');
};
async function fillPerfil(username){
 const el=$('#pv');if(!el)return;
 const {data:p}=await sb.from('profiles').select('*').eq('username',username).maybeSingle();
 if(!p){el.innerHTML='<div class="card"><b>No existe ese perfil.</b></div>';return}
 const own=me&&me.u.id===p.id;
 const [logs,fl1,fl2,isF,lists]=await Promise.all([
  sb.from('logs').select('*').eq('user_id',p.id).order('listened_on',{ascending:false}).order('created_at',{ascending:false}).limit(300).then(r=>r.data||[]),
  sb.from('follows').select('*',{count:'exact',head:true}).eq('followee',p.id).then(r=>r.count||0),
  sb.from('follows').select('*',{count:'exact',head:true}).eq('follower',p.id).then(r=>r.count||0),
  me&&!own?sb.from('follows').select('follower').eq('follower',me.u.id).eq('followee',p.id).maybeSingle().then(r=>!!r.data):false,
  sb.from('lists').select('id,title,description,list_items(count)').eq('user_id',p.id).order('created_at',{ascending:false}).then(r=>r.data||[])]);
 const y=new Date().getFullYear(),thisY=logs.filter(l=>String(l.listened_on).startsWith(y)).length,rated=logs.filter(l=>l.rating);
 const dist=[0.5,1,1.5,2,2.5,3,3.5,4,4.5,5].map(r=>rated.filter(l=>+l.rating===r).length),dmx=Math.max(1,...dist);
 const tab=S.ptab||'diario';
 const favs=logs.filter(l=>l.liked).slice(0,8);
 const byMonth=new Map();logs.forEach(l=>{const k=String(l.listened_on).slice(0,7);if(!byMonth.has(k))byMonth.set(k,[]);byMonth.get(k).push(l)});
 const diary=[...byMonth].map(([k,ls])=>`<h4 class="mon">${new Date(k+'-15').toLocaleDateString('es-ES',{month:'long',year:'numeric'})}</h4><ul class="logs">${ls.map(l=>logItem(l,false)).join('')}</ul>`).join('');
 el.innerHTML=`<div class="phead"><div class="av">${esc((p.display_name||p.username)[0].toUpperCase())}</div><div><h2>${esc(p.display_name||p.username)}</h2><p class="mut" style="margin:2px 0 6px">@${esc(p.username)}</p>${p.bio?`<p style="margin:0 0 8px">${esc(p.bio)}</p>`:''}
 <div class="pnums"><span><b>${logs.length}</b> discos</span><span><b>${thisY}</b> este año</span><span><b>${fl1}</b> seguidores</span><span><b>${fl2}</b> siguiendo</span></div>
 <div style="margin-top:12px;display:flex;gap:8px;flex-wrap:wrap">${own?'<button data-editp>Editar perfil</button><button data-share>Copiar enlace del perfil</button><button data-logout>Cerrar sesión</button>':me?`<button class="${isF?'':'pri'}" data-follow="${p.id}" data-on="${isF?1:0}">${isF?'Siguiendo':'Seguir'}</button>`:'<a class="btn pri" href="#perfil">Crea tu cuenta para seguir</a>'}</div></div></div>
 ${own?`<form class="card form" id="editP" hidden style="margin:16px 0"><label>Nombre<input type="text" name="display_name" maxlength="40" value="${esc(p.display_name||'')}"></label><label>Usuario<input type="text" name="username" pattern="[a-z0-9_]{3,20}" maxlength="20" value="${esc(p.username)}"></label><label>Bio<textarea name="bio" maxlength="300" rows="3">${esc(p.bio||'')}</textarea></label><button class="pri" type="submit">Guardar</button><p class="status" id="editS"></p></form>`:''}
 ${rated.length?`<div class="card" style="margin:18px 0"><h3 style="margin-bottom:8px">Sus notas</h3><div class="hist">${dist.map((v,i)=>`<i style="height:${v/dmx*100}%" title="${stars((i+1)/2)}: ${v}"></i>`).join('')}</div><div class="axis"><span>½</span><span>★★★★★</span></div><p class="mut small">Media: ${(rated.reduce((a,l)=>a+ +l.rating,0)/rated.length).toLocaleString('es-ES',{maximumFractionDigits:2})} en ${rated.length} discos puntuados.</p></div>`:''}
 ${favs.length?`<h3>Favoritos</h3><div class="albs">${favs.map(l=>albumCard(l)).join('')}</div>`:''}
 <div class="chips" style="margin-top:22px">${[['diario','Diario'],['resenas','Reseñas'],['listas','Listas']].map(([v,l])=>`<button data-ptab="${v}" class="${tab===v?'on':''}">${l}</button>`).join('')}</div>
 ${tab==='diario'?(diary||`<p class="mut">${own?'Tu diario está vacío. Busca un disco en <a href="#discos">Discos</a> y regístralo.':'Aún no ha registrado discos.'}</p>`):''}
 ${tab==='resenas'?`<ul class="logs">${logs.filter(l=>l.review).map(l=>logItem(l,false)).join('')||'<li class="mut">Sin reseñas todavía.</li>'}</ul>`:''}
 ${tab==='listas'?`${own?'<form class="card form" id="newL" style="margin-bottom:14px"><label>Nueva lista<input type="text" name="title" maxlength="120" required placeholder="Ej. Discos para conducir"></label><label>Descripción<input type="text" name="description" maxlength="1000"></label><button class="pri" type="submit">Crear lista</button></form>':''}<ul class="lists">${lists.map(l=>`<li><a href="#lista/${l.id}"><b>${esc(l.title)}</b><span class="mut">${l.list_items?.[0]?.count||0} discos${l.description?' · '+esc(l.description):''}</span></a></li>`).join('')||'<li class="mut">Sin listas.</li>'}</ul>`:''}`;
}

/* ---------- LISTA ---------- */
MT.VIEWS.lista=()=>{if(off)return offCard();if(!sb)return loading('wait');const id=S.param;setTimeout(()=>fillLista(id),0);return loading('lv')};
async function fillLista(id){
 const el=$('#lv');if(!el)return;
 const {data:l}=await sb.from('lists').select('*,profiles(username,display_name),list_items(*)').eq('id',id).maybeSingle();
 if(!l){el.innerHTML='<div class="card"><b>Esta lista no existe.</b></div>';return}
 const own=me&&me.u.id===l.user_id,items=(l.list_items||[]).sort((a,b)=>a.pos-b.pos);
 el.innerHTML=`<span class="mut small">Lista de ${userLink(l.profiles)}</span><h2>${esc(l.title)}</h2>${l.description?`<p class="mut">${esc(l.description)}</p>`:''}
 <ol class="litems">${items.map((it,i)=>`<li><span class="n">${i+1}</span><a href="#disco/${esc(it.mbid)}">${coverImg(it.mbid,'cvs')}</a><div><a href="#disco/${esc(it.mbid)}"><b>${esc(it.title)}</b></a><div class="mut">${esc(it.artist)}${it.year?' · '+it.year:''}</div></div>${own?`<button class="mini-b" data-rmitem="${esc(it.mbid)}" data-list="${l.id}">Quitar</button>`:''}</li>`).join('')||'<li class="mut">Lista vacía. Añade discos desde la ficha de cada disco.</li>'}</ol>
 ${own?`<p style="margin-top:20px"><button data-dellist="${l.id}">Borrar lista</button></p>`:''}`;
}

/* ---------- eventos ---------- */
const st=(id,t)=>{const e=$('#'+id);if(e)e.textContent=t};
document.addEventListener('input',e=>{if(e.target.name==='rating'&&e.target.form?.id==='logF'){const v=+e.target.value;$('#rateO').textContent=v?stars(v)+' ('+v.toLocaleString('es-ES')+')':'Sin nota'}});
document.addEventListener('submit',async e=>{
 const f=e.target;if(!['authF','logF','editP','newL'].includes(f.id))return;e.preventDefault();
 const d=Object.fromEntries(new FormData(f));
 if(f.id==='authF'){st('authS','Un momento…');
  const r=authMode==='up'?await sb.auth.signUp({email:d.email,password:d.password,options:{data:{username:(d.username||'').toLowerCase(),display_name:d.username}}}):await sb.auth.signInWithPassword({email:d.email,password:d.password});
  if(r.error)return st('authS',r.error.message.includes('Invalid login')?'Correo o contraseña incorrectos.':r.error.message.includes('registered')?'Ese correo ya tiene cuenta: pulsa Entrar.':'No se pudo: '+r.error.message);
  if(!r.data.session)return st('authS','Cuenta creada. Revisa tu correo para confirmarla y luego entra.');
  await setUser(r.data.user);MT.go('perfil');return}
 if(f.id==='logF'){const A=JSON.parse($('#dv').dataset.album);st('logS','Guardando…');
  const row={user_id:me.u.id,mbid:A.mbid,title:A.title,artist:A.artist,year:A.year,rating:+d.rating||null,liked:!!d.liked,review:(d.review||'').trim()||null,listened_on:d.listened_on||today()};
  const {error}=await sb.from('logs').insert(row);if(error)return st('logS','No se pudo guardar: '+error.message);fillDisco(A.mbid);return}
 if(f.id==='editP'){st('editS','Guardando…');const {error}=await sb.from('profiles').update({display_name:d.display_name||null,username:(d.username||'').toLowerCase(),bio:d.bio||null}).eq('id',me.u.id);if(error)return st('editS',/duplicate|unique/.test(error.message)?'Ese usuario ya existe.':'No se pudo: '+error.message);await setUser(me.u);MT.go('perfil/'+(d.username||'').toLowerCase());return}
 if(f.id==='newL'){const {data,error}=await sb.from('lists').insert({user_id:me.u.id,title:d.title,description:d.description||null}).select().single();if(!error)MT.go('lista/'+data.id);return}
});
document.addEventListener('click',async e=>{
 const t=e.target.closest('button,[data-mbq]');if(!t)return;const ds=t.dataset;
 if(ds.auth){authMode=ds.auth;return MT.render()}
 if(ds.mbq){S.mbq=ds.mbq;const i=$('#mbq');if(i)i.value=ds.mbq;return runSearch(ds.mbq)}
 if(ds.ptab){S.ptab=ds.ptab;return fillPerfil(S.param||me?.p?.username)}
 if('editp' in ds){const f=$('#editP');f.hidden=!f.hidden;return}
 if('share' in ds){const u=location.origin+location.pathname+'#perfil/'+me.p.username;try{await navigator.clipboard.writeText(u);t.textContent='Enlace copiado'}catch(x){t.textContent=u}return}
 if('logout' in ds){await sb.auth.signOut();me=null;return MT.go('perfil')}
 if(ds.follow){if(ds.on==='1')await sb.from('follows').delete().eq('follower',me.u.id).eq('followee',ds.follow);else await sb.from('follows').insert({follower:me.u.id,followee:ds.follow});return fillPerfil(S.param)}
 if(ds.dellog){if(!t.dataset.sure){t.dataset.sure=1;t.textContent='¿Seguro? Toca otra vez';return}await sb.from('logs').delete().eq('id',ds.dellog).eq('user_id',me.u.id);return fillDisco(S.param)}
 if(ds.rlike&&me){if(t.classList.contains('on'))await sb.from('review_likes').delete().eq('log_id',ds.rlike).eq('user_id',me.u.id);else await sb.from('review_likes').insert({log_id:+ds.rlike,user_id:me.u.id});return fillDisco(S.param)}
 if('addlist' in ds){const A=JSON.parse($('#dv').dataset.album);const {data:ls}=await sb.from('lists').select('id,title').eq('user_id',me.u.id).order('created_at',{ascending:false});
  const box=document.createElement('div');box.className='card';box.style.marginTop='12px';box.innerHTML=ls?.length?`<b>Añadir a:</b><div class="chips">${ls.map(l=>`<button data-tolist="${l.id}">${esc(l.title)}</button>`).join('')}</div>`:'<span class="mut">No tienes listas. Créalas en tu perfil, pestaña Listas.</span> <a href="#perfil">Ir a mi perfil</a>';t.closest('form').after(box);return}
 if(ds.tolist){const A=JSON.parse($('#dv').dataset.album);const {count}=await sb.from('list_items').select('*',{count:'exact',head:true}).eq('list_id',ds.tolist);const {error}=await sb.from('list_items').insert({list_id:+ds.tolist,pos:count||0,mbid:A.mbid,title:A.title,artist:A.artist,year:A.year});t.textContent=error?(/duplicate/.test(error.message)?'Ya estaba':'Error'):'Añadido ✓';return}
 if(ds.rmitem){await sb.from('list_items').delete().eq('list_id',ds.list).eq('mbid',ds.rmitem);return fillLista(ds.list)}
 if(ds.dellist){if(!t.dataset.sure){t.dataset.sure=1;t.textContent='¿Seguro? Toca otra vez';return}await sb.from('lists').delete().eq('id',ds.dellist);return MT.go('perfil')}
});
MT.social={ready,isOn:()=>!off,me:()=>me};
MT.route();
})();
