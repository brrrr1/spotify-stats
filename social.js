/* Music Tracker · parte social (discos, artistas, reseñas, diario, perfiles, listas) */
(()=>{
const MT=window.MT,S=MT.S,esc=MT.esc,$=s=>document.querySelector(s);
const nq=s=>String(s||'').normalize('NFD').replace(/[\u0300-\u036f]/g,'').toLowerCase().trim();
const NF=n=>Number(n||0).toLocaleString('es-ES');
const fDate=d=>{if(!d||d==='undefined')return'';const s=String(d);const dt=new Date(s.length===4?s+'-07-01':s.length===7?s+'-15':s.length===10?s+'T12:00:00':s);if(isNaN(dt))return'';return s.length===4?s:s.length===7?dt.toLocaleDateString('es-ES',{month:'long',year:'numeric'}):dt.toLocaleDateString('es-ES',{day:'numeric',month:'short',year:'numeric'})};
const today=()=>{const d=new Date();return`${d.getFullYear()}-${String(d.getMonth()+1).padStart(2,'0')}-${String(d.getDate()).padStart(2,'0')}`};
const stars=r=>r?'★'.repeat(Math.floor(r))+(r%1?'½':''):'';
const mmss=ms=>ms?`${Math.floor(ms/6e4)}:${String(Math.round(ms/1e3)%60).padStart(2,'0')}`:'';
const hm=ms=>{const m=Math.round(ms/6e4);return m>=60?`${Math.floor(m/60)} h ${m%60} min`:`${m} min`};
const cover=(mbid,size=250)=>`https://coverartarchive.org/release-group/${encodeURIComponent(mbid)}/front-${size}`;
const coverImg=(mbid,cls='cv',size=250)=>`<img class="${cls}" loading="lazy" alt="" src="${cover(mbid,size)}" onerror="this.replaceWith(Object.assign(document.createElement('span'),{className:'${cls} nocv'}))">`;
const SOCIAL=['discos','disco','perfil','lista','artista'];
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
 finally{if(SOCIAL.includes(S.view)||S.view==='inicio')MT.render()}
})();
async function setUser(u){if(!u){me=null;return}const {data}=await sb.from('profiles').select('*').eq('id',u.id).maybeSingle();me={u,p:data}}

/* ---------- MusicBrainz (1 petición por segundo, con reintentos) ---------- */
let last=0;const mbCache=new Map();
async function mb(path){
 if(mbCache.has(path))return mbCache.get(path);
 const w=Math.max(0,last+1100-Date.now());last=Date.now()+w;if(w)await new Promise(r=>setTimeout(r,w));
 let r;for(let i=0;i<4;i++){r=await fetch('https://musicbrainz.org/ws/2/'+path+(path.includes('?')?'&':'?')+'fmt=json');if(r.status!==503&&r.status!==429)break;await new Promise(z=>setTimeout(z,1500*(i+1)));last=Date.now()}
 if(!r.ok)throw new Error('MusicBrainz '+r.status);const j=await r.json();mbCache.set(path,j);return j;
}
const credit=ac=>(ac||[]).map(a=>a.name+(a.joinphrase||'')).join('');
const rgMap=g=>({mbid:g.id,title:g.title,artist:credit(g['artist-credit']),year:parseInt(g['first-release-date'])||null,date:g['first-release-date']||'',type:g['primary-type'],sec:g['secondary-types']||[]});
const searchAlbums=q=>mb('release-group?limit=24&query='+encodeURIComponent(q)).then(j=>(j['release-groups']||[]).filter(g=>['Album','EP','Single'].includes(g['primary-type'])).map(rgMap));
const searchArtists=q=>mb('artist?limit=8&query='+encodeURIComponent(q)).then(j=>(j.artists||[]).filter(a=>(a.score||0)>=60));
const TYPE={Album:'Álbum',EP:'EP',Single:'Single',Compilation:'Recopilatorio',Live:'Directo',Soundtrack:'Banda sonora',Remix:'Remixes',Mixtape:'Mixtape','Mixtape/Street':'Mixtape',Demo:'Maqueta',Person:'Artista',Group:'Grupo',Orchestra:'Orquesta',Choir:'Coro',Character:'Personaje'};
const tType=t=>TYPE[t]||t||'';
let dn;try{dn=new Intl.DisplayNames(['es'],{type:'region'})}catch(e){}
const country=c=>c?(c==='XW'?'Mundial':c==='XE'?'Europa':(dn?.of(c)||c)):'';

/* ---------- piezas ---------- */
const offCard=()=>`<div class="w pad"><div class="card empty"><h3>La parte social no está disponible</h3><p class="mut">${offWhy==='key'?'Falta la clave pública de la base de datos en <code>config.json</code>.':'No se pudo cargar la base de datos. Prueba a recargar la página.'}</p></div></div>`;
const loading=id=>`<div class="w pad" id="${id}"><p class="mut">Cargando…</p></div>`;
const albumCard=a=>`<a class="alb" href="#disco/${esc(a.mbid)}">${coverImg(a.mbid)}<b>${esc(a.title)}</b><span>${[a.artist,a.year,a.type&&a.type!=='Album'?tType(a.type):''].filter(Boolean).map(esc).join(' · ')}</span>${a.extra?`<i class="st">${a.extra}</i>`:a.rating?`<i class="st">${stars(+a.rating)}${a.liked?' <em>♥</em>':''}</i>`:a.liked?'<i class="st"><em>♥</em></i>':''}</a>`;
const userLink=p=>p?`<a class="usr" href="#perfil/${esc(p.username)}">${esc(p.display_name||p.username)}</a>`:'alguien';
const person=p=>`<li><a href="#perfil/${esc(p.username)}"><span class="avs">${esc((p.display_name||p.username||'?')[0].toUpperCase())}</span><div><b>${esc(p.display_name||p.username)}</b><div class="mut small">@${esc(p.username)}</div></div></a></li>`;
const logItem=(l,withUser,extra='')=>`<li class="log" data-id="${l.id||''}"><a href="#disco/${esc(l.mbid)}">${coverImg(l.mbid,'cvs',250)}</a><div><div class="lt">${withUser?userLink(l.profiles)+' · ':''}<a href="#disco/${esc(l.mbid)}"><b>${esc(l.title)}</b></a> <span class="mut">${esc(l.artist)}${l.year?' · '+l.year:''}</span></div><div class="st">${stars(+l.rating)}${l.liked?' <em>♥</em>':''} <span class="mut small">${fDate(l.listened_on)}</span></div>${l.review?`<p class="rv">${esc(l.review)}</p>`:''}</div>${extra}</li>`;
const histo=(vals,labels)=>{const mx=Math.max(1,...vals);return`<div class="hist">${vals.map((v,i)=>`<i style="height:${v/mx*100}%" title="${esc(labels[i])}: ${v}"></i>`).join('')}</div>`};
const ratingHist=rs=>{const d=[0.5,1,1.5,2,2.5,3,3.5,4,4.5,5].map(r=>rs.filter(x=>+x===r).length);return histo(d,d.map((_,i)=>stars((i+1)/2)))+'<div class="axis"><span>½</span><span>★★★★★</span></div>'};
function authCard(msg){return`<div class="w pad"><div class="card" style="max-width:460px;margin:0 auto"><h2 style="margin-bottom:6px">Únete a Music Tracker</h2><p class="mut">Puntúa y reseña discos, lleva tu diario de escuchas, haz listas y sigue a tus amigos.</p>${msg?`<p><b>${esc(msg)}</b></p>`:''}
 <div class="seg" style="margin-bottom:12px"><button data-auth="up" class="${authMode==='up'?'on':''}">Crear cuenta</button><button data-auth="in" class="${authMode==='in'?'on':''}">Entrar</button></div>
 <form id="authF" class="form">${authMode==='up'?'<label>Nombre de usuario<input type="text" name="username" required pattern="[a-z0-9_]{3,20}" maxlength="20" autocomplete="username" placeholder="ej. bruno_music"></label><span class="mut small">Minúsculas, números y _ (3 a 20).</span>':''}
 <label>Correo<input type="email" name="email" required autocomplete="email"></label><label>Contraseña<input type="password" name="password" required minlength="6" autocomplete="${authMode==='up'?'new-password':'current-password'}"></label>
 <button class="pri" type="submit">${authMode==='up'?'Crear cuenta':'Entrar'}</button><p class="status" id="authS"></p></form></div></div>`}
let authMode='up';
const guard=()=>off?offCard():!sb?loading('wait'):null;

/* ---------- INICIO: tu actividad ---------- */
const baseInicio=MT.VIEWS.inicio;
MT.VIEWS.inicio=()=>{const h=baseInicio();if(off||!sb)return h;setTimeout(fillHome,0);return h+'<div class="w" id="shome" style="padding-bottom:40px"></div>'};
async function fillHome(){
 const el=$('#shome');if(!el)return;
 if(!me){el.innerHTML=`<div class="card"><h3>Lleva tu diario de discos</h3><p class="mut">Puntúa y reseña lo que escuchas, haz listas y mira qué escuchan tus amigos.</p><a class="btn pri" href="#perfil">Crear cuenta</a> <a class="btn" href="#discos">Explorar discos</a></div>`;return}
 const {data:logs,count}=await sb.from('logs').select('*',{count:'exact'}).eq('user_id',me.u.id).order('listened_on',{ascending:false}).order('created_at',{ascending:false}).limit(12);
 if(!$('#shome'))return;
 const y=new Date().getFullYear();const {count:cy}=await sb.from('logs').select('*',{count:'exact',head:true}).eq('user_id',me.u.id).gte('listened_on',y+'-01-01');
 el.innerHTML=`<h2 style="margin-bottom:4px">Tu diario</h2><p class="mut">${NF(count)} discos registrados · ${NF(cy)} en ${y}. <a href="#perfil">Ver mi perfil</a></p>${logs?.length?`<div class="albs">${logs.map(l=>albumCard(l)).join('')}</div>`:'<p class="mut">Aún no has registrado nada. <a href="#discos">Busca un disco</a>.</p>'}`;
}

/* ---------- DISCOS ---------- */
let qTimer=0;
MT.VIEWS.discos=()=>{
 const g=guard();if(g)return g;
 setTimeout(fillDiscos,0);
 const topAlb=S.plays.length?topAlbums():[];
 return`<div class="w pad"><h2>Discos</h2><p class="mut">Busca cualquier disco o artista, puntúalo, reséñalo y añádelo a tu diario. También puedes buscar a tus amigos.</p>
 <input type="search" id="mbq" placeholder="Disco, artista o persona…" value="${esc(S.mbq||'')}" autocomplete="off" aria-label="Buscar" style="max-width:560px;margin:10px 0 4px">
 ${topAlb.length?`<div class="chips">${topAlb.map(a=>`<button data-mbq="${esc(a.title+' '+a.artist)}">${esc(a.title)}</button>`).join('')}</div><p class="mut small" style="margin-top:-6px">Tus discos más escuchados: toca uno para buscarlo.</p>`:''}
 <div id="mbres"></div>
 <div id="comm"></div>
 ${me?'<h3 style="margin-top:28px">De la gente que sigues</h3><ul class="logs" id="feedF"><li class="mut">Cargando…</li></ul>':''}
 <h3 style="margin-top:28px">Lo último en Music Tracker</h3><ul class="logs" id="feedA"><li class="mut">Cargando…</li></ul></div>`;
};
function topAlbums(){const m=new Map();for(const p of S.plays){if(p.pod||!p.album)continue;const k=p.artist+'\u0001'+p.album;m.set(k,(m.get(k)||0)+p.ms)}return[...m].sort((a,b)=>b[1]-a[1]).slice(0,10).map(([k])=>{const [artist,title]=k.split('\u0001');return{artist,title}})}
const SEL='id,mbid,title,artist,year,rating,liked,review,listened_on,user_id,profiles!logs_user_id_fkey(username,display_name)';
async function fillDiscos(){
 if(S.mbq)runSearch(S.mbq);
 const [all,users,logsN,revN,pop,best]=await Promise.all([
  sb.from('logs').select(SEL).order('created_at',{ascending:false}).limit(20).then(r=>r.data||[]),
  sb.from('profiles').select('*',{count:'exact',head:true}).then(r=>r.count||0),
  sb.from('logs').select('*',{count:'exact',head:true}).then(r=>r.count||0),
  sb.from('logs').select('*',{count:'exact',head:true}).not('review','is',null).neq('review','').then(r=>r.count||0),
  sb.from('album_rank').select('*').order('logs',{ascending:false}).order('avg_rating',{ascending:false,nullsFirst:false}).limit(12).then(r=>r.data||[]),
  sb.from('album_rank').select('*').gt('ratings',0).order('avg_rating',{ascending:false}).order('ratings',{ascending:false}).limit(12).then(r=>r.data||[])]);
 const c=$('#comm');if(c)c.innerHTML=`<div class="kpis small-k"><div><b>${NF(users)}</b><span>personas</span></div><div><b>${NF(logsN)}</b><span>escuchas registradas</span></div><div><b>${NF(revN)}</b><span>reseñas</span></div></div>
 ${pop.length?`<h3>Lo más registrado</h3><div class="albs">${pop.map(a=>albumCard({...a,extra:`${NF(a.logs)} ${a.logs==1?'escucha':'escuchas'}${a.avg_rating?' · '+(+a.avg_rating).toLocaleString('es-ES',{maximumFractionDigits:1})+' ★':''}`})).join('')}</div>`:''}
 ${best.filter(a=>a.avg_rating).length?`<h3 style="margin-top:26px">Mejor valorados</h3><div class="albs">${best.filter(a=>a.avg_rating).map(a=>albumCard({...a,extra:`${(+a.avg_rating).toLocaleString('es-ES',{maximumFractionDigits:2})} ★ · ${NF(a.ratings)} ${a.ratings==1?'nota':'notas'}`})).join('')}</div>`:''}`;
 const fa=$('#feedA');if(fa)fa.innerHTML=all.map(l=>logItem(l,true)).join('')||'<li class="mut">Todavía nadie ha registrado nada. ¡Sé el primero!</li>';
 if(me){const {data:f}=await sb.from('follows').select('followee').eq('follower',me.u.id);const ids=(f||[]).map(x=>x.followee);const ff=$('#feedF');
  if(ff){if(!ids.length)ff.innerHTML='<li class="mut">Aún no sigues a nadie. Busca a tus amigos por su nombre arriba y pulsa Seguir en su perfil.</li>';else{const {data}=await sb.from('logs').select(SEL).in('user_id',ids).order('created_at',{ascending:false}).limit(20);ff.innerHTML=(data||[]).map(l=>logItem(l,true)).join('')||'<li class="mut">La gente que sigues aún no ha registrado discos.</li>'}}}
}
async function runSearch(q){
 const el=$('#mbres');if(!el)return;q=q.trim();if(q.length<2){el.innerHTML='';return}
 el.innerHTML='<p class="mut">Buscando…</p>';
 const safe=q.replace(/[,()%*\\]/g,' ').trim();
 const people=sb?(await sb.from('profiles').select('username,display_name').or(`username.ilike.%${safe}%,display_name.ilike.%${safe}%`).limit(8)).data||[]:[];
 let albs=[],arts=[],err='';
 try{albs=await searchAlbums(q);arts=await searchArtists(q)}catch(e){err='El catálogo de música no responde ahora mismo. Prueba de nuevo en unos segundos.'}
 if(($('#mbq')?.value||'').trim()!==q)return;
 el.innerHTML=(people.length?`<h3 style="margin-top:18px">Personas</h3><ul class="people">${people.map(person).join('')}</ul>`:'')
  +(arts.length?`<h3 style="margin-top:18px">Artistas</h3><ul class="people">${arts.map(a=>`<li><a href="#artista/${esc(a.id)}"><span class="avs art">${esc(a.name[0])}</span><div><b>${esc(a.name)}</b><div class="mut small">${[tType(a.type),country(a.country),a['life-span']?.begin?.slice(0,4),a.disambiguation].filter(Boolean).map(esc).join(' · ')}</div></div></a></li>`).join('')}</ul>`:'')
  +(albs.length?`<h3 style="margin-top:18px">Discos</h3><div class="albs">${albs.map(albumCard).join('')}</div>`:'')
  +(!people.length&&!arts.length&&!albs.length?`<p class="mut">${err||'Nada encontrado. Prueba con el nombre del disco y del artista.'}</p>`:err?`<p class="mut">${err}</p>`:'');
}
document.addEventListener('input',e=>{if(e.target.id==='mbq'){S.mbq=e.target.value;clearTimeout(qTimer);qTimer=setTimeout(()=>runSearch(S.mbq),650)}});

/* ---------- ARTISTA ---------- */
MT.VIEWS.artista=()=>{const g=guard();if(g)return g;const id=S.param;setTimeout(()=>fillArtist(id),0);return loading('av')};
async function fillArtist(id){
 const el=$('#av');if(!el)return;
 let a,rgs;try{a=await mb('artist/'+encodeURIComponent(id)+'?inc=genres+url-rels+aliases');rgs=await mb('release-group?artist='+encodeURIComponent(id)+'&limit=100')}catch(e){el.innerHTML='<div class="card"><b>No encuentro este artista.</b> Puede que el catálogo esté ocupado: prueba a recargar.</div>';return}
 const list=(rgs['release-groups']||[]).map(rgMap).sort((x,y)=>String(y.date).localeCompare(String(x.date)));
 const groups=[['Álbumes',x=>x.type==='Album'&&!x.sec.length],['EPs',x=>x.type==='EP'],['Singles',x=>x.type==='Single'],['Directos, recopilatorios y otros',x=>x.type==='Album'&&x.sec.length||!['Album','EP','Single'].includes(x.type)]];
 const st=list.length?(await sb.from('album_rank').select('*').in('mbid',list.map(x=>x.mbid))).data||[]:[];const sm=new Map(st.map(s=>[s.mbid,s]));
 const deco=x=>{const s=sm.get(x.mbid);return{...x,artist:'',extra:s?`${s.avg_rating?(+s.avg_rating).toLocaleString('es-ES',{maximumFractionDigits:1})+' ★ · ':''}${NF(s.logs)} ${s.logs==1?'escucha':'escuchas'}`:''}};
 const ls=a['life-span']||{},links=(a.relations||[]).filter(r=>r.url&&['official homepage','wikipedia','wikidata','youtube','bandcamp','social network','streaming','free streaming','soundcloud'].includes(r.type)).slice(0,10);
 const NICE={'open.spotify.com':'Spotify','deezer.com':'Deezer','music.apple.com':'Apple Music','itunes.apple.com':'Apple Music','youtube.com':'YouTube','music.youtube.com':'YouTube Music','twitter.com':'X (Twitter)','x.com':'X','instagram.com':'Instagram','facebook.com':'Facebook','soundcloud.com':'SoundCloud','tiktok.com':'TikTok','tidal.com':'Tidal','wikidata.org':'Wikidata','pandora.com':'Pandora','music.amazon.com':'Amazon Music','genius.com':'Genius','discogs.com':'Discogs'};
 const linkName=r=>{try{const h=new URL(r.url.resource).hostname.replace(/^www\./,'');return r.type==='official homepage'?'Web oficial':/wikipedia/.test(h)?'Wikipedia':/bandcamp/.test(h)?'Bandcamp':/amazon/.test(h)?'Amazon Music':/napster/.test(h)?'Napster':NICE[h]||h}catch(e){return r.type}};
 const hp=S.plays.length?S.plays.filter(p=>!p.pod&&nq(p.artist)===nq(a.name)):[];const hms=hp.reduce((s,p)=>s+p.ms,0);
 const liveA=S.live?['short_term','medium_term','long_term'].map(r=>[r,S.live.A[r].findIndex(x=>nq(x.name)===nq(a.name))]).filter(x=>x[1]>=0):[];
 el.innerHTML=`<div class="phead"><div class="av art">${esc(a.name[0])}</div><div><span class="mut small">${esc(tType(a.type)||'Artista')}${a.disambiguation?' · '+esc(a.disambiguation):''}</span><h2>${esc(a.name)}</h2>
 <p class="mut" style="margin:4px 0 0">${[country(a.country)||a.area?.name,ls.begin?(a.type==='Person'?'Nació en ':'Desde ')+fDate(ls.begin):'',ls.ended?(a.type==='Person'?'Murió en ':'Hasta ')+fDate(ls.end):''].filter(Boolean).map(esc).join(' · ')}</p></div></div>
 ${(a.genres||[]).length?`<div class="chips">${a.genres.sort((x,y)=>y.count-x.count).slice(0,10).map(g=>`<span class="tag">${esc(g.name)}</span>`).join('')}</div>`:''}
 <div class="dstats" style="margin:14px 0">${[[list.filter(groups[0][1]).length,'álbumes'],[list.filter(groups[1][1]).length,'EPs'],[list.filter(groups[2][1]).length,'singles'],[st.reduce((s,x)=>s+x.logs,0),'escuchas en Music Tracker'],...(hms?[[hm(hms),'lo has escuchado tú']]:[])].map(([b,s])=>`<div><b>${typeof b==='number'?NF(b):b}</b><span>${s}</span></div>`).join('')}</div>
 ${liveA.length?`<p class="card small" style="margin:0 0 14px">En tu Spotify: ${liveA.map(([r,i])=>`nº ${i+1} en ${r==='short_term'?'4 semanas':r==='medium_term'?'6 meses':'un año'}`).join(' · ')}.</p>`:''}
 ${links.length?`<div class="chips">${links.map(r=>`<a class="btn" href="${esc(r.url.resource)}">${esc(linkName(r))}</a>`).join('')}</div>`:''}
 ${groups.map(([t,f])=>{const xs=list.filter(f);return xs.length?`<h3 style="margin-top:24px">${t} <span class="mut small">${xs.length}</span></h3><div class="albs">${xs.map(x=>albumCard(deco(x))).join('')}</div>`:''}).join('')}
 ${list.length>=100?'<p class="mut small">Mostrando los 100 primeros lanzamientos.</p>':''}
 <p style="margin-top:22px"><a class="btn" href="https://open.spotify.com/search/${encodeURIComponent(a.name)}">Buscar en Spotify</a> <a class="btn" href="https://musicbrainz.org/artist/${esc(id)}">Ver en MusicBrainz</a></p>`;
}

/* ---------- FICHA DE DISCO ---------- */
MT.VIEWS.disco=()=>{const g=guard();if(g)return g;const id=S.param;setTimeout(()=>fillDisco(id),0);return loading('dv')};
async function fillDisco(id){
 const el=$('#dv');if(!el)return;
 let g;try{g=await mb('release-group/'+encodeURIComponent(id)+'?inc=artist-credits+releases+genres+ratings')}catch(e){el.innerHTML='<div class="card"><b>No encuentro este disco.</b> Puede que el catálogo esté ocupado: prueba a recargar. <a href="#discos">Volver a Discos</a></div>';return}
 const A=rgMap(g);const arts=(g['artist-credit']||[]).filter(c=>c.artist).map(c=>({id:c.artist.id,name:c.name}));
 let ids=[];if(me){const {data:f}=await sb.from('follows').select('followee').eq('follower',me.u.id);ids=(f||[]).map(x=>x.followee)}
 const [st,rv,mine,allR,fr]=await Promise.all([
  sb.from('album_stats').select('*').eq('mbid',id).maybeSingle().then(r=>r.data),
  sb.from('logs').select('id,rating,liked,review,listened_on,user_id,profiles!logs_user_id_fkey(username,display_name),review_likes(user_id)').eq('mbid',id).not('review','is',null).neq('review','').order('created_at',{ascending:false}).limit(50).then(r=>r.data||[]),
  me?sb.from('logs').select('*').eq('mbid',id).eq('user_id',me.u.id).order('listened_on',{ascending:false}).then(r=>r.data||[]):[],
  sb.from('logs').select('rating').eq('mbid',id).not('rating','is',null).limit(1000).then(r=>(r.data||[]).map(x=>x.rating)),
  ids.length?sb.from('logs').select('rating,liked,listened_on,profiles!logs_user_id_fkey(username,display_name)').eq('mbid',id).in('user_id',ids).order('listened_on',{ascending:false}).limit(30).then(r=>r.data||[]):[]]);
 const h=histFor(A),rel=(g.releases||[]).slice().sort((a,b)=>(a.status==='Official'?0:1)-(b.status==='Official'?0:1)||String(a.date||'9').localeCompare(String(b.date||'9')))[0];
 const mbR=g.rating&&g.rating.value?`${(+g.rating.value).toLocaleString('es-ES',{maximumFractionDigits:1})} ★ (${g.rating['votes-count']} votos)`:'';
 el.innerHTML=`<div class="dhead">${coverImg(id,'cvb',500)}<div><span class="mut small">${esc([tType(A.type),...A.sec.map(tType)].join(' · ')||'Disco')}${A.date?' · '+fDate(A.date):''}</span><h2>${esc(A.title)}</h2><p style="margin:6px 0 12px;font-weight:700">${arts.length?arts.map(a=>`<a href="#artista/${esc(a.id)}">${esc(a.name)}</a>`).join(', '):esc(A.artist)}</p>
 <div class="dstats"><div><b>${st?.avg_rating?(+st.avg_rating).toLocaleString('es-ES',{maximumFractionDigits:1}):'—'}</b><span>${st?.avg_rating?stars(Math.round(st.avg_rating*2)/2)+' · '+NF(st.ratings)+' notas':'sin notas aún'}</span></div><div><b>${NF(st?.logs)}</b><span>escuchas registradas</span></div><div><b>${NF(st?.likes)}</b><span>me gusta</span></div><div><b>${NF(st?.reviews)}</b><span>reseñas</span></div>${h?`<div><b>${h}</b><span>lo has escuchado tú</span></div>`:''}</div></div></div>
 <div id="dinfo" class="dinfo"></div>
 ${(g.genres||[]).length?`<div class="chips">${g.genres.sort((x,y)=>y.count-x.count).slice(0,8).map(x=>`<span class="tag">${esc(x.name)}</span>`).join('')}</div>`:''}
 ${me?logForm(A,mine):`<div class="card" style="margin:20px 0"><b>¿Lo has escuchado?</b> <span class="mut">Crea tu cuenta para puntuarlo, reseñarlo y añadirlo a tu diario.</span> <a class="btn pri" href="#perfil" style="margin-top:10px">Crear cuenta o entrar</a></div>`}
 ${mine.length?`<h3>Tus escuchas</h3><ul class="logs">${mine.map(l=>logItem(l,false,`<div class="acts2"><button class="mini-b" data-editlog="${l.id}">Editar</button><button class="mini-b" data-dellog="${l.id}">Borrar</button></div>`)).join('')}</ul>`:''}
 ${fr.length?`<h3>Tus amigos</h3><ul class="people">${fr.map(l=>`<li><a href="#perfil/${esc(l.profiles?.username)}"><span class="avs">${esc((l.profiles?.display_name||l.profiles?.username||'?')[0].toUpperCase())}</span><div><b>${esc(l.profiles?.display_name||l.profiles?.username)}</b><div class="st">${stars(+l.rating)}${l.liked?' <em>♥</em>':''} <span class="mut small">${fDate(l.listened_on)}</span></div></div></a></li>`).join('')}</ul>`:''}
 ${allR.length>1?`<div class="card" style="margin:18px 0"><h3 style="margin-bottom:8px">Notas de la comunidad</h3>${ratingHist(allR)}</div>`:''}
 <h3>Reseñas</h3><ul class="logs">${rv.map(l=>{const n=(l.review_likes||[]).length,mineL=me&&(l.review_likes||[]).some(x=>x.user_id===me.u.id);return logItem({...l,...A,mbid:id},true,`<button class="mini-b${mineL?' on':''}" data-rlike="${l.id}" ${me?'':'disabled'}>♥ ${n}</button>`)}).join('')||'<li class="mut">Aún no hay reseñas. Escribe la primera.</li>'}</ul>
 <div id="tracks"></div><div id="more"></div>
 <p style="margin-top:22px"><a class="btn" href="https://open.spotify.com/search/${encodeURIComponent(A.title+' '+A.artist)}">Buscar en Spotify</a> <a class="btn" href="https://musicbrainz.org/release-group/${esc(id)}">Ver en MusicBrainz</a></p>`;
 el.dataset.album=JSON.stringify(A);
 if(mine.length)el.dataset.mine=JSON.stringify(mine);
 if(rel){try{const r=await mb('release/'+rel.id+'?inc=recordings+labels');const tr=(r.media||[]).flatMap((m,mi)=>(m.tracks||[]).map(t=>({...t,disc:mi+1,discs:r.media.length})));const tot=tr.reduce((s,t)=>s+(t.length||0),0);
  const lab=(r['label-info']||[]).filter(x=>x.label).map(x=>x.label.name+(x['catalog-number']?' ('+x['catalog-number']+')':''));
  const di=$('#dinfo');if(di)di.innerHTML=[[tr.length?NF(tr.length):'','canciones'],[tot?hm(tot):'','de duración'],[lab.join(', '),lab.length>1?'sellos':'sello'],[country(r.country),'primera edición'],[NF((g.releases||[]).length),'ediciones'],[mbR,'nota en MusicBrainz']].filter(x=>x[0]).map(([b,s])=>`<div><b>${esc(b)}</b><span>${s}</span></div>`).join('');
  const t=$('#tracks');if(t&&tr.length)t.innerHTML=`<h3>Canciones</h3><ol class="tracks">${tr.map(x=>`<li><span>${x.discs>1?`<span class="mut small">${x.disc}·</span> `:''}${esc(x.title)}${histTrack(A,x.title)}</span><span class="mut">${mmss(x.length)}</span></li>`).join('')}</ol>`}catch(e){}}
 if(arts[0]){try{const j=await mb('release-group?artist='+arts[0].id+'&type=album|ep&limit=40');const xs=(j['release-groups']||[]).map(rgMap).filter(x=>x.mbid!==id&&!x.sec.length).sort((a,b)=>String(b.date).localeCompare(String(a.date))).slice(0,12);const m=$('#more');if(m&&xs.length)m.innerHTML=`<h3>Más de ${esc(arts[0].name)}</h3><div class="albs">${xs.map(x=>albumCard({...x,artist:''})).join('')}</div><p><a href="#artista/${esc(arts[0].id)}">Ver toda su discografía</a></p>`}catch(e){}}
}
function histFor(A){if(!S.plays.length)return'';const t=nq(A.title),a=nq(A.artist);let ms=0;for(const p of S.plays){if(!p.pod&&nq(p.album)===t&&nq(p.artist)===a)ms+=p.ms}if(!ms)return'';return hm(ms)}
let trCache=null;
function histTrack(A,title){if(!S.plays.length)return'';if(!trCache||trCache.k!==A.mbid){const a=nq(A.artist),m=new Map();for(const p of S.plays){if(!p.pod&&nq(p.artist)===a&&p.ms>=3e4){const k=nq(p.track);m.set(k,(m.get(k)||0)+1)}}trCache={k:A.mbid,m}}const n=trCache.m.get(nq(title));return n?` <span class="mut small">· la has puesto ${NF(n)} ${n==1?'vez':'veces'}</span>`:''}
function logForm(A,mine){const l=mine[0];return`<form class="card form" id="logF" style="margin:20px 0"><h3 style="margin:0" id="logH">Registrar escucha</h3>
 <div class="rate"><input type="range" name="rating" min="0" max="5" step="0.5" value="0" aria-label="Puntuación"><output id="rateO">Sin nota</output></div>
 <label class="chk"><input type="checkbox" name="liked"> Me gusta ♥</label>
 <label>Fecha<input type="date" name="listened_on" value="${today()}" max="${today()}"></label>
 <label>Reseña (opcional)<textarea name="review" maxlength="5000" rows="4" placeholder="¿Qué te ha parecido?"></textarea></label>
 <div style="display:flex;gap:10px;flex-wrap:wrap"><button class="pri" type="submit" id="logB">Guardar en mi diario</button><button type="button" data-addlist>Añadir a una lista</button></div><p class="status" id="logS">${l?`Ya lo registraste el ${fDate(l.listened_on)}${l.rating?' con '+stars(+l.rating):''}. Si lo vuelves a escuchar, regístralo otra vez; si quieres cambiar la nota, pulsa Editar abajo.`:''}</p></form>`}

/* ---------- PERFIL ---------- */
MT.VIEWS.perfil=()=>{const g=guard();if(g)return g;const u=S.param;if(!u&&!me)return authCard();setTimeout(()=>fillPerfil(u||me.p?.username),0);return loading('pv')};
async function fillPerfil(username){
 const el=$('#pv');if(!el)return;
 const {data:p}=await sb.from('profiles').select('*').eq('username',username).maybeSingle();
 if(!p){el.innerHTML='<div class="card"><b>No existe ese perfil.</b></div>';return}
 const own=me&&me.u.id===p.id;
 const [logs,fl1,fl2,isF,lists,fers,fing]=await Promise.all([
  sb.from('logs').select('*,review_likes(count)').eq('user_id',p.id).order('listened_on',{ascending:false}).order('created_at',{ascending:false}).limit(1000).then(r=>r.data||[]),
  sb.from('follows').select('*',{count:'exact',head:true}).eq('followee',p.id).then(r=>r.count||0),
  sb.from('follows').select('*',{count:'exact',head:true}).eq('follower',p.id).then(r=>r.count||0),
  me&&!own?sb.from('follows').select('follower').eq('follower',me.u.id).eq('followee',p.id).maybeSingle().then(r=>!!r.data):false,
  sb.from('lists').select('id,title,description,list_items(count)').eq('user_id',p.id).order('created_at',{ascending:false}).then(r=>r.data||[]),
  sb.from('follows').select('p:profiles!follows_follower_fkey(username,display_name)').eq('followee',p.id).limit(200).then(r=>(r.data||[]).map(x=>x.p).filter(Boolean)),
  sb.from('follows').select('p:profiles!follows_followee_fkey(username,display_name)').eq('follower',p.id).limit(200).then(r=>(r.data||[]).map(x=>x.p).filter(Boolean))]);
 const y=new Date().getFullYear(),thisY=logs.filter(l=>String(l.listened_on).startsWith(y)).length,rated=logs.filter(l=>l.rating),revs=logs.filter(l=>l.review);
 const likesR=logs.reduce((s,l)=>s+(l.review_likes?.[0]?.count||0),0),uniq=new Set(logs.map(l=>l.mbid)).size;
 const avg=rated.length?rated.reduce((a,l)=>a+ +l.rating,0)/rated.length:0;
 const tab=S.ptab||'diario';
 const favs=logs.filter(l=>l.liked);const favU=[...new Map(favs.map(l=>[l.mbid,l])).values()].slice(0,12);
 const byMonth=new Map();logs.forEach(l=>{const k=String(l.listened_on).slice(0,7);if(!byMonth.has(k))byMonth.set(k,[]);byMonth.get(k).push(l)});
 const ac=new Map();logs.forEach(l=>{const o=ac.get(l.artist)||{n:0,r:0,c:0};o.n++;if(l.rating){o.r+=+l.rating;o.c++}ac.set(l.artist,o)});const topArt=[...ac].sort((a,b)=>b[1].n-a[1].n).slice(0,10);
 const dec=new Map();logs.forEach(l=>{if(l.year){const d=Math.floor(l.year/10)*10;dec.set(d,(dec.get(d)||0)+1)}});const decs=[...dec].sort((a,b)=>a[0]-b[0]);
 const yrs=new Map();logs.forEach(l=>{const k=String(l.listened_on).slice(0,4);yrs.set(k,(yrs.get(k)||0)+1)});const yl=[...yrs].sort();
 const rows=(arr,fmt)=>{const mx=Math.max(1,...arr.map(x=>x[1]));return`<div class="rows">${arr.map(([l,v,x])=>`<div class="row"><span>${esc(l)}</span><div class="b"><i style="width:${v/mx*100}%"></i></div><span class="x">${esc(x??String(v))}</span></div>`).join('')}</div>`};
 const diary=[...byMonth].map(([k,ls])=>`<h4 class="mon">${fDate(k)}</h4><ul class="logs">${ls.map(l=>logItem(l,false)).join('')}</ul>`).join('');
 el.innerHTML=`<div class="phead"><div class="av">${esc((p.display_name||p.username)[0].toUpperCase())}</div><div><h2>${esc(p.display_name||p.username)}</h2><p class="mut" style="margin:2px 0 6px">@${esc(p.username)}${p.created_at?' · desde '+fDate(String(p.created_at).slice(0,10)):''}</p>${p.bio?`<p style="margin:0 0 8px">${esc(p.bio)}</p>`:''}
 <div class="pnums"><span><b>${NF(logs.length)}</b> escuchas</span><span><b>${NF(uniq)}</b> discos distintos</span><span><b>${NF(thisY)}</b> en ${y}</span><button class="lnk" data-ptab="gente"><b>${NF(fl1)}</b> seguidores</button><button class="lnk" data-ptab="gente"><b>${NF(fl2)}</b> siguiendo</button></div>
 <div style="margin-top:12px;display:flex;gap:8px;flex-wrap:wrap">${own?'<button data-editp>Editar perfil</button><button data-share>Copiar enlace del perfil</button><button data-logout>Cerrar sesión</button>':me?`<button class="${isF?'':'pri'}" data-follow="${p.id}" data-on="${isF?1:0}">${isF?'Siguiendo':'Seguir'}</button>`:'<a class="btn pri" href="#perfil">Crea tu cuenta para seguir</a>'}</div></div></div>
 ${own?`<form class="card form" id="editP" hidden style="margin:16px 0"><label>Nombre<input type="text" name="display_name" maxlength="40" value="${esc(p.display_name||'')}"></label><label>Usuario<input type="text" name="username" pattern="[a-z0-9_]{3,20}" maxlength="20" value="${esc(p.username)}"></label><label>Bio<textarea name="bio" maxlength="300" rows="3">${esc(p.bio||'')}</textarea></label><button class="pri" type="submit">Guardar</button><p class="status" id="editS"></p></form>`:''}
 <div class="kpis small-k"><div><b>${avg?avg.toLocaleString('es-ES',{maximumFractionDigits:2}):'—'}</b><span>nota media (${NF(rated.length)} notas)</span></div><div><b>${NF(revs.length)}</b><span>reseñas</span></div><div><b>${NF(favs.length)}</b><span>me gusta</span></div><div><b>${NF(likesR)}</b><span>♥ recibidos en reseñas</span></div><div><b>${NF(lists.length)}</b><span>listas</span></div></div>
 ${favU.length?`<h3>Favoritos</h3><div class="albs">${favU.map(l=>albumCard(l)).join('')}</div>`:''}
 <div class="chips" style="margin-top:22px">${[['diario','Diario'],['resenas','Reseñas'],['stats','Estadísticas'],['listas','Listas'],['gente','Gente']].map(([v,l])=>`<button data-ptab="${v}" class="${tab===v?'on':''}">${l}</button>`).join('')}</div>
 ${tab==='diario'?(diary||`<p class="mut">${own?'Tu diario está vacío. Busca un disco en <a href="#discos">Discos</a> y regístralo.':'Aún no ha registrado discos.'}</p>`):''}
 ${tab==='resenas'?`<ul class="logs">${revs.map(l=>logItem(l,false,`<span class="mut small">♥ ${l.review_likes?.[0]?.count||0}</span>`)).join('')||'<li class="mut">Sin reseñas todavía.</li>'}</ul>`:''}
 ${tab==='stats'?(logs.length?`<div class="two" style="margin-top:8px">${rated.length?`<div class="card"><h3>Sus notas</h3>${ratingHist(rated.map(l=>l.rating))}<p class="mut small">Media ${avg.toLocaleString('es-ES',{maximumFractionDigits:2})}. ${rated.filter(l=>+l.rating===5).length} discos de 5 estrellas.</p></div>`:''}
  <div class="card"><h3>Artistas que más registra</h3>${rows(topArt.map(([a,o])=>[a,o.n,o.c?`${o.n} · ${(o.r/o.c).toLocaleString('es-ES',{maximumFractionDigits:1})}★`:String(o.n)]))}</div>
  ${decs.length?`<div class="card"><h3>Por década del disco</h3>${rows(decs.map(([d,n])=>[`Años ${String(d).slice(2)}${d<2000?'':''}`,n]))}</div>`:''}
  <div class="card"><h3>Escuchas registradas por año</h3>${rows(yl.map(([k,n])=>[k,n]))}</div></div>`:'<p class="mut">Sin datos todavía.</p>'):''}
 ${tab==='listas'?`${own?'<form class="card form" id="newL" style="margin-bottom:14px"><label>Nueva lista<input type="text" name="title" maxlength="120" required placeholder="Ej. Discos para conducir"></label><label>Descripción<input type="text" name="description" maxlength="1000"></label><button class="pri" type="submit">Crear lista</button></form>':''}<ul class="lists">${lists.map(l=>`<li><a href="#lista/${l.id}"><b>${esc(l.title)}</b><span class="mut">${l.list_items?.[0]?.count||0} discos${l.description?' · '+esc(l.description):''}</span></a></li>`).join('')||'<li class="mut">Sin listas.</li>'}</ul>`:''}
 ${tab==='gente'?`<div class="two"><div><h3>Seguidores (${NF(fl1)})</h3><ul class="people">${fers.map(person).join('')||'<li class="mut">Nadie todavía.</li>'}</ul></div><div><h3>Siguiendo (${NF(fl2)})</h3><ul class="people">${fing.map(person).join('')||'<li class="mut">Nadie todavía.</li>'}</ul></div></div>`:''}`;
}

/* ---------- LISTA ---------- */
MT.VIEWS.lista=()=>{const g=guard();if(g)return g;const id=S.param;setTimeout(()=>fillLista(id),0);return loading('lv')};
async function fillLista(id){
 const el=$('#lv');if(!el)return;
 const {data:l}=await sb.from('lists').select('*,profiles(username,display_name),list_items(*)').eq('id',id).maybeSingle();
 if(!l){el.innerHTML='<div class="card"><b>Esta lista no existe.</b></div>';return}
 const own=me&&me.u.id===l.user_id,items=(l.list_items||[]).sort((a,b)=>a.pos-b.pos);
 const st=items.length?(await sb.from('album_rank').select('*').in('mbid',items.map(i=>i.mbid))).data||[]:[];const sm=new Map(st.map(s=>[s.mbid,s]));
 el.innerHTML=`<span class="mut small">Lista de ${userLink(l.profiles)} · ${items.length} discos${l.created_at?' · creada el '+fDate(String(l.created_at).slice(0,10)):''}</span><h2>${esc(l.title)}</h2>${l.description?`<p class="mut">${esc(l.description)}</p>`:''}
 <ol class="litems">${items.map((it,i)=>{const s=sm.get(it.mbid);return`<li><span class="n">${i+1}</span><a href="#disco/${esc(it.mbid)}">${coverImg(it.mbid,'cvs')}</a><div><a href="#disco/${esc(it.mbid)}"><b>${esc(it.title)}</b></a><div class="mut">${esc(it.artist)}${it.year?' · '+it.year:''}${s?.avg_rating?' · '+(+s.avg_rating).toLocaleString('es-ES',{maximumFractionDigits:1})+' ★':''}</div></div>${own?`<div class="acts2">${i>0?`<button class="mini-b" data-mvitem="${esc(it.mbid)}" data-dir="-1" data-list="${l.id}" aria-label="Subir">▲</button>`:''}${i<items.length-1?`<button class="mini-b" data-mvitem="${esc(it.mbid)}" data-dir="1" data-list="${l.id}" aria-label="Bajar">▼</button>`:''}<button class="mini-b" data-rmitem="${esc(it.mbid)}" data-list="${l.id}">Quitar</button></div>`:''}</li>`}).join('')||'<li class="mut">Lista vacía. Añade discos desde la ficha de cada disco.</li>'}</ol>
 <p style="margin-top:20px">${own?`<button data-dellist="${l.id}">Borrar lista</button> `:''}<button data-copy="${esc(location.origin+location.pathname+'#lista/'+l.id)}">Copiar enlace</button></p>`;
 el.dataset.items=JSON.stringify(items.map(i=>({mbid:i.mbid,pos:i.pos})));
}

/* ---------- eventos ---------- */
const stt=(id,t)=>{const e=$('#'+id);if(e)e.textContent=t};
const setRate=v=>{const o=$('#rateO');if(o)o.textContent=v?stars(v)+' ('+v.toLocaleString('es-ES')+')':'Sin nota'};
document.addEventListener('input',e=>{if(e.target.name==='rating'&&e.target.form?.id==='logF')setRate(+e.target.value)});
document.addEventListener('submit',async e=>{
 const f=e.target;if(!['authF','logF','editP','newL'].includes(f.id))return;e.preventDefault();
 const d=Object.fromEntries(new FormData(f));
 if(f.id==='authF'){stt('authS','Un momento…');
  const r=authMode==='up'?await sb.auth.signUp({email:d.email,password:d.password,options:{data:{username:(d.username||'').toLowerCase(),display_name:d.username}}}):await sb.auth.signInWithPassword({email:d.email,password:d.password});
  if(r.error)return stt('authS',/Invalid login/i.test(r.error.message)?'Correo o contraseña incorrectos.':/registered|already/i.test(r.error.message)?'Ese correo ya tiene cuenta: pulsa Entrar.':/rate limit/i.test(r.error.message)?'Demasiados intentos. Espera un poco.':'No se pudo: '+r.error.message);
  if(!r.data.session)return stt('authS','Cuenta creada. Revisa tu correo para confirmarla y luego entra.');
  await setUser(r.data.user);MT.go('perfil');return}
 if(f.id==='logF'){const A=JSON.parse($('#dv').dataset.album);stt('logS','Guardando…');
  const row={rating:+d.rating||null,liked:!!d.liked,review:(d.review||'').trim()||null,listened_on:d.listened_on||today()};
  const {error}=f.dataset.edit?await sb.from('logs').update(row).eq('id',f.dataset.edit).eq('user_id',me.u.id):await sb.from('logs').insert({...row,user_id:me.u.id,mbid:A.mbid,title:A.title,artist:A.artist,year:A.year});
  if(error)return stt('logS','No se pudo guardar: '+error.message);fillDisco(A.mbid);return}
 if(f.id==='editP'){stt('editS','Guardando…');const {error}=await sb.from('profiles').update({display_name:d.display_name||null,username:(d.username||'').toLowerCase(),bio:d.bio||null}).eq('id',me.u.id);if(error)return stt('editS',/duplicate|unique/.test(error.message)?'Ese usuario ya existe.':/check/.test(error.message)?'Usuario no válido: minúsculas, números y _ (3 a 20).':'No se pudo: '+error.message);await setUser(me.u);MT.go('perfil/'+(d.username||'').toLowerCase());return}
 if(f.id==='newL'){const {data,error}=await sb.from('lists').insert({user_id:me.u.id,title:d.title,description:d.description||null}).select().single();if(!error)MT.go('lista/'+data.id);return}
});
document.addEventListener('click',async e=>{
 const t=e.target.closest('button,[data-mbq]');if(!t)return;const ds=t.dataset;
 if(ds.auth){authMode=ds.auth;return MT.render()}
 if(ds.mbq){S.mbq=ds.mbq;const i=$('#mbq');if(i)i.value=ds.mbq;return runSearch(ds.mbq)}
 if(ds.ptab){S.ptab=ds.ptab;return fillPerfil(S.param||me?.p?.username)}
 if('editp' in ds){const f=$('#editP');f.hidden=!f.hidden;return}
 if('share' in ds){const u=location.origin+location.pathname+'#perfil/'+me.p.username;try{await navigator.clipboard.writeText(u);t.textContent='Enlace copiado'}catch(x){t.textContent=u}return}
 if(ds.copy){try{await navigator.clipboard.writeText(ds.copy);t.textContent='Enlace copiado'}catch(x){t.textContent=ds.copy}return}
 if('logout' in ds){await sb.auth.signOut();me=null;return MT.go('perfil')}
 if(ds.follow){t.disabled=true;if(ds.on==='1')await sb.from('follows').delete().eq('follower',me.u.id).eq('followee',ds.follow);else await sb.from('follows').insert({follower:me.u.id,followee:ds.follow});return fillPerfil(S.param||me.p.username)}
 if(ds.editlog){const l=JSON.parse($('#dv').dataset.mine||'[]').find(x=>String(x.id)===ds.editlog);const f=$('#logF');if(!l||!f)return;f.dataset.edit=l.id;f.rating.value=l.rating||0;setRate(+l.rating||0);f.liked.checked=!!l.liked;f.listened_on.value=l.listened_on;f.review.value=l.review||'';$('#logH').textContent='Editar escucha del '+fDate(l.listened_on);$('#logB').textContent='Guardar cambios';f.scrollIntoView({behavior:'smooth',block:'center'});return}
 if(ds.dellog){if(!t.dataset.sure){t.dataset.sure=1;t.textContent='¿Seguro? Toca otra vez';return}await sb.from('logs').delete().eq('id',ds.dellog).eq('user_id',me.u.id);return fillDisco(S.param)}
 if(ds.rlike&&me){t.disabled=true;if(t.classList.contains('on'))await sb.from('review_likes').delete().eq('log_id',ds.rlike).eq('user_id',me.u.id);else await sb.from('review_likes').insert({log_id:+ds.rlike,user_id:me.u.id});return fillDisco(S.param)}
 if('addlist' in ds){const A=JSON.parse($('#dv').dataset.album);const {data:ls}=await sb.from('lists').select('id,title').eq('user_id',me.u.id).order('created_at',{ascending:false});
  document.querySelector('#addbox')?.remove();const box=document.createElement('div');box.id='addbox';box.className='card';box.style.marginTop='12px';box.innerHTML=ls?.length?`<b>Añadir «${esc(A.title)}» a:</b><div class="chips">${ls.map(l=>`<button data-tolist="${l.id}">${esc(l.title)}</button>`).join('')}</div>`:'<span class="mut">No tienes listas. Créalas en tu perfil, pestaña Listas.</span> <a href="#perfil">Ir a mi perfil</a>';t.closest('form').after(box);return}
 if(ds.tolist){const A=JSON.parse($('#dv').dataset.album);const {count}=await sb.from('list_items').select('*',{count:'exact',head:true}).eq('list_id',ds.tolist);const {error}=await sb.from('list_items').insert({list_id:+ds.tolist,pos:count||0,mbid:A.mbid,title:A.title,artist:A.artist,year:A.year});t.textContent=error?(/duplicate/.test(error.message)?'Ya estaba':'Error'):'Añadido ✓';return}
 if(ds.rmitem){await sb.from('list_items').delete().eq('list_id',ds.list).eq('mbid',ds.rmitem);return fillLista(ds.list)}
 if(ds.mvitem){const it=JSON.parse($('#lv').dataset.items||'[]');const i=it.findIndex(x=>x.mbid===ds.mvitem),j=i+(+ds.dir);if(i<0||j<0||j>=it.length)return;t.disabled=true;
  await Promise.all([sb.from('list_items').update({pos:j}).eq('list_id',ds.list).eq('mbid',it[i].mbid),sb.from('list_items').update({pos:i}).eq('list_id',ds.list).eq('mbid',it[j].mbid)]);
  if(it.some((x,k)=>x.pos!==k))await Promise.all(it.map((x,k)=>k===i||k===j?null:sb.from('list_items').update({pos:k}).eq('list_id',ds.list).eq('mbid',x.mbid)).filter(Boolean));return fillLista(ds.list)}
 if(ds.dellist){if(!t.dataset.sure){t.dataset.sure=1;t.textContent='¿Seguro? Toca otra vez';return}await sb.from('lists').delete().eq('id',ds.dellist);return MT.go('perfil')}
});
MT.social={ready,isOn:()=>!off,me:()=>me};
MT.route();
})();
