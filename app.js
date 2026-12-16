{
/* ===== utilidades ===== */
const $=s=>document.querySelector(s);
const esc=s=>String(s??'').replace(/[&<>"']/g,c=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c]));
const nf=new Intl.NumberFormat('es-ES',{useGrouping:'always',maximumFractionDigits:0});
const N=n=>nf.format(Math.round(n));
const P1=n=>(Math.round(n*10)/10).toLocaleString('es-ES');
const fH=ms=>{const h=ms/36e5;return h>=10?N(h)+' h':h>=1?P1(h)+' h':Math.max(1,Math.round(ms/6e4))+' min'};
const fD=t=>new Date(t).toLocaleDateString('es-ES',{day:'numeric',month:'long',year:'numeric'});
const fM=t=>new Date(t).toLocaleDateString('es-ES',{month:'long',year:'numeric'});
const mLab=(m,o={month:'short',year:'numeric'})=>new Date(Math.floor(m/12),m%12,1).toLocaleDateString('es-ES',o);
const pct=(a,b)=>b?Math.round(a/b*100)+' %':'—';
const dk=t=>{const d=new Date(t);return d.getFullYear()*1e4+(d.getMonth()+1)*100+d.getDate()};
const k2d=k=>new Date(Math.floor(k/1e4),Math.floor(k/100)%100-1,k%100);
const DOW=['Lunes','Martes','Miércoles','Jueves','Viernes','Sábado','Domingo'];
const plural=d=>d.toLowerCase().replace(/o$/,'os');
const ago=t=>{const m=Math.round((Date.now()-t)/6e4);return m<60?`hace ${Math.max(1,m)} min`:m<1440?`hace ${Math.round(m/60)} h`:`hace ${Math.round(m/1440)} d`};
const SEP='\u0001';
const sum=(a,f)=>a.reduce((s,x)=>s+f(x),0);
const nq=s=>String(s).normalize('NFD').replace(/[\u0300-\u036f]/g,'').toLowerCase();
const ls={get:k=>{try{return localStorage.getItem(k)}catch(e){return null}},set:(k,v)=>{try{localStorage.setItem(k,v)}catch(e){}},del:k=>{try{localStorage.removeItem(k)}catch(e){}}};
const ss={get:k=>{try{return sessionStorage.getItem(k)}catch(e){return null}},set:(k,v)=>{try{sessionStorage.setItem(k,v)}catch(e){}}};

const S={plays:[],src:null,year:'all',type:'artist',metric:'ms',range:'short_term',topSrc:null,live:null,liveErr:'',loading:false,q:'',view:'inicio'};
const hasH=()=>S.plays.length>0, hasL=()=>!!S.live;

/* ===== lectura del historial ===== */
function plat(s){s=String(s||'').toLowerCase();if(!s)return'';if(/ios|iphone|ipad/.test(s))return'iPhone / iPad';if(/android/.test(s))return/tv/.test(s)?'TV':'Android';if(/windows/.test(s))return'Windows';if(/os ?x|mac/.test(s))return'Mac';if(/linux/.test(s))return'Linux';if(/web/.test(s))return'Web';if(/cast|sonos|partner|tv|speaker|alexa|echo|playstation|xbox|car/.test(s))return'TV, altavoces y otros';return'Otros'}
function norm(o){
 if(!o||typeof o!=='object')return null;
 if('ts' in o){
  const ms=+o.ms_played||0,tr=o.master_metadata_track_name,pod=!tr&&!!(o.episode_name||o.episode_show_name);
  if(!tr&&!pod)return null;
  return{t:Date.parse(o.ts)-ms,ms,track:pod?o.episode_name:tr,artist:pod?o.episode_show_name:o.master_metadata_album_artist_name,album:pod?'':o.master_metadata_album_album_name||'',pod,skip:o.skipped===true||o.reason_end==='fwdbtn',ex:1,shuf:!!o.shuffle,off:!!o.offline,plat:plat(o.platform),cc:o.conn_country||''};
 }
 if('endTime' in o){
  const ms=+o.msPlayed||0,pod='podcastName' in o;
  return{t:Date.parse(String(o.endTime).replace(' ','T')+'Z')-ms,ms,track:pod?o.episodeName:o.trackName,artist:pod?o.podcastName:o.artistName,album:'',pod,skip:ms<3e4,ex:0,shuf:false,off:false,plat:'',cc:''};
 }
 return null;
}
function parseText(txt,out){let j;try{j=JSON.parse(txt)}catch(e){return 0}if(!Array.isArray(j))return 0;let c=0;for(const o of j){const p=norm(o);if(p&&p.t&&!isNaN(p.t)){out.push(p);c++}}return c}
function loadZipLib(){return window.JSZip?Promise.resolve():new Promise((ok,ko)=>{const s=document.createElement('script');s.src='https://cdnjs.cloudflare.com/ajax/libs/jszip/3.10.1/jszip.min.js';s.onload=ok;s.onerror=()=>ko(new Error('no se pudo cargar el lector de ZIP'));document.head.appendChild(s)})}
let status='';
const setStatus=t=>{status=t;const e=$('#status');if(e)e.textContent=t};
async function readFiles(files){
 const out=[];let n=0;
 try{
  for(const f of files){
   if(/\.zip$/i.test(f.name)){
    setStatus('Abriendo '+f.name+'…');await loadZipLib();
    const z=await JSZip.loadAsync(f);
    for(const [name,e] of Object.entries(z.files)){
     if(e.dir||!/\.json$/i.test(name)||!/stream|history|audio/i.test(name)||/video/i.test(name))continue;
     setStatus('Leyendo '+name.split('/').pop()+'…');
     if(parseText(await e.async('string'),out))n++;
    }
   }else if(/\.json$/i.test(f.name)){setStatus('Leyendo '+f.name+'…');if(parseText(await f.text(),out))n++}
  }
 }catch(e){setStatus('No he podido leer el archivo: '+e.message);return}
 if(!out.length){setStatus('No encontré reproducciones. Usa los archivos Streaming_History… o StreamingHistory… del ZIP de Spotify.');return}
 const seen=new Set(),u=[];for(const p of out){const k=p.t+SEP+p.track+SEP+p.ms;if(!seen.has(k)){seen.add(k);u.push(p)}}
 u.sort((a,b)=>a.t-b.t);
 S.plays=u;S.src='file';S.year='all';S.topSrc='hist';
 setStatus('Listo: '+N(u.length)+' reproducciones. Guardando…');
 const ok=await DB.set('plays',u);
 setStatus('Listo: '+N(u.length)+' reproducciones de '+n+' archivo'+(n>1?'s':'')+'. '+(ok?'Guardadas en este navegador.':'No se pudieron guardar: tendrás que subirlas de nuevo la próxima vez.'));
 go('inicio');
}

/* ===== datos de ejemplo (solo si los pides) ===== */
function demo(){
 let s=20261216;const r=()=>(s=s*16807%2147483647)/2147483647;
 const A=['Luna Verde','Los Satélites','Marea Alta','Kora Vale','Neón Sur','Bruma','Celeste Ruiz','Faro Norte','Polar Club','Ícaro','Mar de Fondo','Velvet Ghosts','Sierra Nova','Los Domingos','Atlas Kid','Hojarasca','Nora Blu','Distrito 7','Cometa','Las Ondas','Kilómetro 0','Ola Fría','Rubí','Saturno Bar'];
 const W=['Noches','Fuego','Calma','Ciudad','Verano','Ruido','Lento','Azul','Domingo','Marea','Eco','Luz','Hielo','Norte','Volver','Brillo','Sal','Niebla','Ritmo','Papel','Oro','Sur','Vértigo','Cristal'];
 const end=new Date();end.setHours(0,0,0,0);const days=3*365,start=end.getTime()-days*864e5;
 const art=A.map((n,i)=>({n,w:1/Math.pow(i+1,1.05),st:i<8?0:Math.floor(r()*days*.8),pk:Math.floor(r()*days),songs:Array.from({length:6+Math.floor(r()*10)},(_,j)=>({t:W[Math.floor(r()*W.length)]+(r()<.5?' '+W[Math.floor(r()*W.length)].toLowerCase():''),a:j<5?'Primer disco':'Segundo disco',d:150e3+r()*110e3}))}));
 const HR=[2,1,.6,.3,.2,.2,.6,2,4,4,3.5,3,3.5,3,3,3.2,3.6,4,4.4,4.8,5,5,4.2,3],HS=HR.reduce((a,b)=>a+b);
 const PL=['iPhone / iPad','iPhone / iPad','iPhone / iPad','Windows','Mac','Web','TV, altavoces y otros'],out=[];
 for(let d=0;d<days;d++){
  const day=start+d*864e5,wd=new Date(day).getDay(),cnt=r()<.06?0:Math.floor((14+r()*40)*(wd===0||wd===6?1.25:1));
  const act=art.filter(a=>a.st<=d),ws=act.map(a=>a.w*(1+2.5*Math.exp(-Math.abs(d-a.pk)/60))),tot=ws.reduce((x,y)=>x+y);
  let h=0;{let x=r()*HS;while(x>HR[h]&&h<23){x-=HR[h];h++}}
  let t=day+h*36e5+Math.floor(r()*36e5);
  for(let c=0;c<cnt;c++){
   let x=r()*tot,i=0;while(x>ws[i]&&i<ws.length-1){x-=ws[i];i++}
   const a=act[i],sg=a.songs[Math.min(a.songs.length-1,Math.floor(Math.pow(r(),1.8)*a.songs.length))],sk=r()<.17,ms=sk?4e3+r()*35e3:sg.d;
   out.push({t,ms,track:sg.t,artist:a.n,album:sg.a,pod:false,skip:sk,ex:1,shuf:r()<.42,off:r()<.07,plat:PL[Math.floor(r()*PL.length)],cc:r()<.9?'ES':r()<.6?'DE':'PT'});
   t+=ms+(r()<.12?36e5*(1+r()*4):2e3);
  }
 }
 return out.sort((a,b)=>a.t-b.t);
}

/* ===== agregados ===== */
function agg(P,kf){const m=new Map();for(const p of P){const k=kf(p);if(!k)continue;let a=m.get(k);if(!a){a={k,ms:0,n:0,all:0,sk:0,first:p.t,last:p.t,p};m.set(k,a)}a.ms+=p.ms;a.all++;if(p.ms>=3e4)a.n++;if(p.skip)a.sk++;if(p.t<a.first)a.first=p.t;if(p.t>a.last)a.last=p.t}return[...m.values()]}
const KF={artist:p=>!p.pod&&p.artist,track:p=>!p.pod&&p.artist+SEP+p.track,album:p=>!p.pod&&p.album&&p.artist+SEP+p.album,pod:p=>p.pod&&p.artist};
const top=(arr,k='ms',n=20)=>arr.slice().sort((a,b)=>b[k]-a[k]).slice(0,n);
const view=()=>S.year==='all'?S.plays:S.plays.filter(p=>new Date(p.t).getFullYear()===+S.year);
const music=P=>P.filter(p=>!p.pod);

/* ===== piezas comunes ===== */
const kpis=K=>`<div class="kpis">${K.map(([b,s])=>`<div><b>${b}</b><span>${esc(s)}</span></div>`).join('')}</div>`;
const yearsBar=()=>{const y=[...new Set(S.plays.map(p=>new Date(p.t).getFullYear()))].sort();return y.length>1?`<div class="chips">${['all',...y].map(v=>`<button data-y="${v}" class="${String(S.year)===String(v)?'on':''}">${v==='all'?'Todo':v}</button>`).join('')}</div>`:''};
const rows=(data,fmt=v=>fH(v))=>{const mx=Math.max(1,...data.map(d=>d[1]));return data.length?`<div class="rows">${data.map(([l,v,x])=>`<div class="row"><span>${esc(l)}</span><div class="b"><i style="width:${v/mx*100}%"></i></div><span class="x">${esc(x??fmt(v))}</span></div>`).join('')}</div>`:'<p class="mut">Tu exportación no trae este dato.</p>'};
const barsHTML=(arr,lab,capId)=>{const mx=Math.max(1,...arr.map(b=>b[1]));return`<div class="bars" data-cap="${capId}">${arr.map(([k,v,t])=>`<i data-t="${esc(t)}" style="height:${v/mx*100}%" title="${esc(t)}"></i>`).join('')}</div><div class="axis"><span>${esc(lab[0])}</span><span>${esc(lab[1])}</span></div>`};
const artists=t=>(t.artists||[]).map(a=>a.name).join(', ');
const img=o=>esc((o.images||o.album?.images||[]).slice(-1)[0]?.url||'');
const emptyHist=(what)=>`<div class="w pad"><div class="card empty"><h3>${esc(what)} necesita tu historial completo</h3><p class="mut">Spotify solo da por la API tus tops y tus últimas 50 canciones. Con tu historial completo (lo pides gratis en tu cuenta de Spotify) salen horas, hábitos y récords de todos tus años.</p><button class="pri" data-act="import">Importar mi historial</button> <a class="btn" href="#cuenta">Cómo conseguirlo</a></div></div>`;
const emptyAll=()=>`<div class="w pad"><div class="card empty"><h3>Aún no hay nada que mostrar</h3><p class="mut">Conecta tu Spotify o importa tu historial para empezar.</p><button class="pri" data-act="login">Conectar con Spotify</button> <button data-act="import">Importar historial</button></div></div>`;

/* ===== INICIO ===== */
function rInicio(){
 let h='';
 if(S.loading&&!hasL()&&!hasH())h+=`<header class="hero"><div class="w"><span class="tag">Music Tracker</span><h1>Cargando tu Spotify…</h1><p class="sub">Un momento.</p></div></header>`;
 else if(hasL())h+=liveHero();
 else if(hasH())h+=histBlock(true);
 else h+=onboard();
 if(S.liveErr)h+=`<div class="w pad" style="padding-bottom:0"><div class="card"><b>No he podido leer tu Spotify.</b> <span class="mut">${esc(S.liveErr)}</span> <a href="#cuenta">Ver cuenta</a></div></div>`;
 if(hasL())h+=nowRecent();
 if(hasL()&&hasH())h+=histBlock(false);
 if(hasL()&&!hasH())h+=`<div class="w" style="padding-bottom:40px"><div class="card"><h3>Ve más allá de las últimas 4 semanas</h3><p class="mut">Importa tu historial completo y verás tus horas totales, hábitos, rachas, fichas de cada artista y curiosidades de todos tus años.</p><button class="pri" data-act="import">Importar mi historial</button> <a class="btn" href="#cuenta">Cómo conseguirlo</a></div></div>`;
 return h;
}
function onboard(){
 return`<header class="hero"><div class="w"><span class="tag">Music Tracker</span><h1>Tu música, contada con datos</h1><p class="sub">Conecta tu Spotify para ver tus tops al momento, o importa tu historial completo para ver horas, hábitos y récords de todos tus años.</p><div class="acts"><button class="dark" data-act="login">Conectar con Spotify</button><button class="dark" data-act="import" style="background:transparent;color:var(--blk);box-shadow:inset 0 0 0 2px var(--blk)">Importar historial</button><a href="#" class="link" data-act="demo">Ver un ejemplo</a></div></div></header>
 <div class="w pad"><div class="feat"><div><b>En directo</b><span class="mut">Tu top de 4 semanas, 6 meses y un año, lo que suena ahora y tus últimas canciones.</span></div><div><b>Historial completo</b><span class="mut">Horas totales, mapa de calor, rachas, sesiones, saltos y una ficha para cada artista, álbum y canción.</span></div><div><b>Discos y reseñas</b><span class="mut">Puntúa y reseña discos, lleva tu diario de escuchas, haz listas y sigue a tus amigos. <a href="#discos">Empezar</a></span></div></div></div>`;
}
function liveHero(){
 const L=S.live,A=L.A.short_term,T=L.T.short_term,LA=L.A.long_term,lid=new Set(LA.map(a=>a.id)),mid=new Set(L.A.medium_term.map(a=>a.id));
 const yrs=L.T.long_term.map(t=>parseInt(t.album?.release_date)).filter(y=>y>1900);
 let dec='—';if(yrs.length){const c=new Map();yrs.forEach(y=>{const d=Math.floor(y/10)*10;c.set(d,(c.get(d)||0)+1)});dec='Los '+String([...c].reduce((a,b)=>b[1]>a[1]?b:a)[0]).slice(2)}
 const ra=new Set(L.recent.map(x=>x.track?.artists?.[0]?.id));
 const hr=Array(24).fill(0);L.recent.forEach(x=>hr[new Date(x.played_at).getHours()]++);
 const lib=L.lib||{},K=[...(lib.tracks!=null?[[N(lib.tracks),'canciones guardadas']]:[]),...(lib.albums!=null?[[N(lib.albums),'álbumes guardados']]:[]),...(lib.artists!=null?[[N(lib.artists),'artistas que sigues']]:[]),...(lib.plTotal!=null?[[N(lib.plTotal),'playlists']]:[]),[N(A.filter(a=>mid.has(a.id)&&lid.has(a.id)).length),'artistas que nunca faltan'],[N(A.filter(a=>!lid.has(a.id)).length),'artistas nuevos en tu radar'],[esc(dec),'tu década (top del año)'],[N(ra.size),'artistas en tus últimas 50'],[T.length?pct(T.filter(t=>t.explicit).length,T.length):'—','canciones explícitas en tu top']];
 return`<header class="hero"><div class="w"><span class="tag">Hola, ${esc(L.me.display_name||L.me.id)} · tu Spotify ahora</span><h1>${A[0]?`Tu nº 1 ahora mismo es ${esc(A[0].name)}`:'Aún no tienes top este mes'}</h1><p class="sub">${T[0]?`Tu canción de las últimas 4 semanas es «${esc(T[0].name)}» de ${esc(artists(T[0]))}.`:''}${LA[0]?` En el último año manda ${esc(LA[0].name)}.`:''}</p><div class="acts"><a class="btn dark" href="#top">Ver mis tops</a></div>${kpis(K)}<h3 style="font-size:17px;margin-bottom:8px">Tus últimas 50 canciones, por hora</h3>${barsHTML(hr.map((v,k)=>[k,v,`${k}:00 · ${v} canciones`]),['0:00','23:00'],'capL')}<div class="cap" id="capL">Toca una barra.</div></div></header>`;
}
const mmss=ms=>`${Math.floor(ms/6e4)}:${String(Math.floor(ms/1e3)%60).padStart(2,'0')}`;
const devType=t=>({computer:'ordenador',smartphone:'móvil',speaker:'altavoz',tv:'tele',tablet:'tablet',castvideo:'Chromecast',castaudio:'altavoz',automobile:'coche',gameconsole:'consola'}[String(t).toLowerCase()]||String(t||'').toLowerCase());
const hasScope=s=>(tok.get()?.s||'').split(' ').includes(s);
function nowRecent(){
 const L=S.live,P=L.player,n=(P&&P.item)||L.now?.item;let now='';
 if(n){const prog=P?.progress_ms??L.now?.progress_ms,dur=n.duration_ms||1,playing=P?P.is_playing:L.now?.is_playing;
  now=`<div class="card now" style="margin-bottom:18px"><img alt="" src="${esc(n.album?.images?.[1]?.url||n.album?.images?.[0]?.url||'')}"><div style="flex:1"><div class="mut small">${playing?'Sonando ahora':'En pausa'}${P?.device?` en ${esc(P.device.name)} (${esc(devType(P.device.type))}${P.device.volume_percent!=null?`, volumen ${P.device.volume_percent} %`:''})`:''}${P?.shuffle_state?' · aleatorio':''}${P&&P.repeat_state&&P.repeat_state!=='off'?' · repetición':''}</div><b>${esc(n.name)}</b><div class="mut">${esc(artists(n))}${n.album?.name?' · '+esc(n.album.name):''}</div>${prog!=null?`<div class="prog"><i style="width:${Math.min(100,prog/dur*100)}%"></i></div><div class="mut small">${mmss(prog)} / ${mmss(dur)}</div>`:''}</div></div>`}
 const ctx=x=>x.context?({playlist:'desde una playlist',album:'desde el álbum',artist:'desde el artista',collection:'desde tus me gusta',show:'desde un podcast'}[x.context.type]||''):'';
 const li=x=>`<li><a href="${esc(x.track.external_urls?.spotify||'#')}"><span class="n small">${esc(ago(Date.parse(x.played_at)))}</span><img alt="" src="${img(x.track)}"><div><div class="t">${esc(x.track.name)}</div><div class="s">${esc(artists(x.track))}${ctx(x)?' · '+ctx(x):''}</div></div><span class="v small">${new Date(x.played_at).toLocaleTimeString('es-ES',{hour:'2-digit',minute:'2-digit'})}</span></a></li>`;
 const R=L.recent,lib=L.lib||{};
 const pls=(lib.pl||[]).slice(0,24).map(p=>`<a class="alb" href="${esc(p.external_urls?.spotify||'#')}"><img class="cv" loading="lazy" alt="" src="${esc(p.images?.[0]?.url||'')}"><b>${esc(p.name)}</b><span>${p.tracks?.total??p.items?.total??'?'} canciones · ${p.owner?.id===L.me.id?'tuya':'de '+esc(p.owner?.display_name||p.owner?.id||'')}</span></a>`).join('');
 const scopeMsg=!hasScope('user-library-read')?`<div class="card" style="margin-top:24px"><b>Hay más datos de tu Spotify disponibles.</b> <span class="mut">Vuelve a conectar para ver tu biblioteca, tus playlists y en qué dispositivo suena.</span> <button class="pri" data-act="login" style="margin-top:10px">Reconectar con Spotify</button></div>`:'';
 return`<div class="w pad">${now}<h2 style="margin-bottom:12px">Lo último que has escuchado</h2><ol class="rank img recent">${R.slice(0,10).map(li).join('')||'<li><span></span><span></span><div class="mut">Nada reciente.</div><span></span></li>'}</ol>${R.length>10?`<details><summary>Ver las ${R.length} últimas</summary><ol class="rank img recent" style="margin-top:8px">${R.slice(10).map(li).join('')}</ol></details>`:''}
 ${pls?`<h2 style="margin:30px 0 4px">Tus playlists</h2><p class="mut small">${N(lib.plTotal||lib.pl.length)} en total.</p><div class="albs">${pls}</div>`:''}${scopeMsg}</div>`;
}
function histBlock(isHero){
 const P=view(),M=music(P),ms=sum(M,p=>p.ms),arts=agg(M,KF.artist),trks=agg(M,KF.track),albs=agg(M,KF.album);
 const ta=top(arts,'ms',1)[0],tt=top(trks,'n',1)[0],days=new Set(M.map(p=>dk(p.t)));
 const mm=new Map();for(const p of M){const d=new Date(p.t),k=d.getFullYear()*12+d.getMonth();mm.set(k,(mm.get(k)||0)+p.ms)}
 const ks=[...mm.keys()],bars=[];if(ks.length){for(let k=Math.min(...ks);k<=Math.max(...ks);k++)bars.push([k,mm.get(k)||0,`${mLab(k,{month:'long',year:'numeric'})}: ${fH(mm.get(k)||0)}`])}
 const best=bars.reduce((a,b)=>b[1]>a[1]?b:a,[0,0,'']);
 const range=M.length?`${new Date(M[0].t).getFullYear()}–${new Date(M[M.length-1].t).getFullYear()}`:'';
 const K=[[N(sum(M,p=>p.ms>=3e4?1:0)),'reproducciones'],[N(trks.length),'canciones distintas'],[N(arts.length),'artistas distintos'],[N(albs.length),'álbumes'],[N(days.size),'días con música'],[fH(days.size?ms/days.size:0),'al día (cuando escuchas)']];
 const head=`<span class="tag">${S.src==='demo'?'Datos de ejemplo':'Tu historial completo'}${range?' · '+range:''}</span>`;
 const body=M.length?`<h${isHero?1:2}>${S.year==='all'?'Has escuchado':'En '+S.year+' escuchaste'} ${N(ms/36e5)} horas de música</h${isHero?1:2}><p class="sub">${P1(ms/864e5)} días seguidos sin parar. Tu nº 1 es ${esc(ta?.k||'—')} (${ta?fH(ta.ms):''}) y tu canción más puesta, «${esc(tt?.p.track||'—')}».</p>${yearsBar()}${kpis(K)}${bars.length?barsHTML(bars,[mLab(bars[0][0]),mLab(bars[bars.length-1][0])],'capH')+`<div class="cap" id="capH">Mes récord: ${esc(mLab(best[0],{month:'long',year:'numeric'}))} con ${fH(best[1])}. Toca una barra.</div>`:''}`:`<h2>Sin escuchas en este periodo</h2>${yearsBar()}`;
 return isHero?`<header class="hero"><div class="w">${head}${body}</div></header>`:`<section class="band"><div class="w">${head.replace('class="tag"','class="tag" style="background:var(--ink);color:var(--bg);display:inline-block;border-radius:999px;padding:4px 12px;font-size:13px;font-weight:700;margin-bottom:12px"')}${body.replace('class="sub"','class="sub mut" style="margin:10px 0 0;font-weight:600"')}</div></section>`;
}

/* ===== TOP ===== */
function rTop(){
 if(!hasH()&&!hasL())return emptyAll();
 if(S.topSrc==='hist'&&!hasH()||!S.topSrc)S.topSrc=hasH()?'hist':'live';
 if(S.topSrc==='live'&&!hasL())S.topSrc='hist';
 let h=`<div class="w pad"><h2>Tus tops</h2>`;
 if(hasH()&&hasL())h+=`<div class="seg"><button data-ts="hist" class="${S.topSrc==='hist'?'on':''}">Historial completo</button><button data-ts="live" class="${S.topSrc==='live'?'on':''}">Spotify ahora</button></div>`;
 if(S.topSrc==='hist'){
  h+=`${yearsBar()}<div class="chips">${[['artist','Artistas'],['track','Canciones'],['album','Álbumes'],['pod','Podcasts']].map(([v,l])=>`<button data-type="${v}" class="${S.type===v?'on':''}">${l}</button>`).join('')}</div>
  <div class="chips">${[['ms','Por tiempo'],['n','Por reproducciones']].map(([v,l])=>`<button data-met="${v}" class="${S.metric===v?'on':''}">${l}</button>`).join('')}</div>
  <input type="search" id="q" placeholder="Buscar en todo tu historial…" value="${esc(S.q)}" autocomplete="off" aria-label="Buscar" style="max-width:460px">
  <p class="mut small" style="margin:8px 0 12px">Toca una fila para ver su ficha. Una reproducción cuenta desde 30 segundos.</p><ol class="rank" id="rank">${rankHTML()}</ol>`;
 }else{
  const L=S.live,A=L.A[S.range],T=L.T[S.range],cmp={short_term:'medium_term',medium_term:'long_term'}[S.range];
  const pos=arr=>new Map(arr.map((x,i)=>[x.id,i])),pa=cmp?pos(L.A[cmp]):null,pt=cmp?pos(L.T[cmp]):null;
  const mv=(m,id,i)=>{if(!m)return'';if(!m.has(id))return'<em class="mv nw">nuevo</em>';const d=m.get(id)-i;return d>0?`<em class="mv up">▲${d}</em>`:d<0?`<em class="mv dn">▼${-d}</em>`:'<em class="mv">=</em>'};
  const al=new Map();T.forEach((t,i)=>{const a=t.album;if(!a?.id)return;const o=al.get(a.id)||{a,sc:0,n:0};o.sc+=50-i;o.n++;al.set(a.id,o)});const AL=[...al.values()].sort((x,y)=>y.sc-x.sc).slice(0,25);
  const yr=t=>parseInt(t.album?.release_date||t.release_date)||'';
  const none='<li><span></span><span></span><div class="mut">Sin datos aún</div><span></span></li>';
  h+=`<div class="chips">${[['short_term','4 semanas'],['medium_term','6 meses'],['long_term','Un año']].map(([v,l])=>`<button data-range="${v}" class="${S.range===v?'on':''}">${l}</button>`).join('')}</div>${cmp?`<p class="mut small" style="margin-top:-4px">Las flechas comparan con tu top de ${cmp==='medium_term'?'6 meses':'un año'}.</p>`:''}
  <div class="three"><div><h3 style="margin-bottom:10px">Artistas</h3><ol class="rank img">${A.map((a,i)=>`<li><a href="${esc(a.external_urls?.spotify||'#')}"><span class="n">${i+1}</span><img alt="" loading="lazy" src="${img(a)}"><div><div class="t">${esc(a.name)}</div><div class="s">${esc((a.genres||[]).slice(0,3).join(', '))}</div></div><span class="v">${mv(pa,a.id,i)}</span></a></li>`).join('')||none}</ol></div>
  <div><h3 style="margin-bottom:10px">Canciones</h3><ol class="rank img">${T.map((t,i)=>`<li><a href="${esc(t.external_urls?.spotify||'#')}"><span class="n">${i+1}</span><img alt="" loading="lazy" src="${img(t)}"><div><div class="t">${esc(t.name)}${t.explicit?' <em class="ex">E</em>':''}</div><div class="s">${esc(artists(t))} · ${esc(t.album?.name||'')}${yr(t)?' ('+yr(t)+')':''}</div></div><span class="v small">${mv(pt,t.id,i)}<small>${mmss(t.duration_ms)}</small></span></a></li>`).join('')||none}</ol></div>
  <div><h3 style="margin-bottom:10px">Álbumes de tu top</h3><ol class="rank img">${AL.map((o,i)=>`<li><a href="${esc(o.a.external_urls?.spotify||'#')}"><span class="n">${i+1}</span><img alt="" loading="lazy" src="${img(o.a)}"><div><div class="t">${esc(o.a.name)}</div><div class="s">${esc(artists(o.a))}${yr(o.a)?' · '+yr(o.a):''} · ${o.n} ${o.n>1?'canciones':'canción'} en tu top</div></div><span></span></a></li>`).join('')||none}</ol></div></div>`;
 }
 return h+'</div>';
}
function rankHTML(){
 let a=agg(view(),KF[S.type]);const q=nq(S.q||'').trim();if(q)a=a.filter(x=>nq(x.k).includes(q));
 const t=top(a,S.metric,q?80:30),mx=Math.max(1,...t.map(x=>x[S.metric]));
 if(!t.length)return`<li><span></span><div class="mut">${q?'Nada coincide con tu búsqueda.':'Nada por aquí en este periodo.'}</div><span></span></li>`;
 return t.map((x,i)=>{
  const [n1,n2]=S.type==='artist'||S.type==='pod'?[x.k,`Desde ${fM(x.first)}`]:[x.k.split(SEP)[1],x.k.split(SEP)[0]];
  const main=S.metric==='ms'?fH(x.ms):N(x.n)+' rep.',sec=S.metric==='ms'?N(x.n)+' rep.':fH(x.ms);
  return`<li data-t="${S.type}" data-k="${esc(x.k)}"><span class="bg" style="width:${x[S.metric]/mx*100}%"></span><span class="n">${i+1}</span><div><div class="t">${esc(n1)}</div><div class="s">${esc(n2)}</div></div><div class="v">${esc(main)}<small>${esc(sec)}</small></div></li>`}).join('');
}

/* ===== HÁBITOS ===== */
function rHab(){
 if(!hasH())return emptyHist('Hábitos');
 const M=music(view()),g=Array.from({length:7},()=>Array(24).fill(0));
 for(const p of M){const d=new Date(p.t);g[(d.getDay()+6)%7][d.getHours()]+=p.ms}
 const mx=Math.max(1,...g.flat());
 let heat='<span></span>'+Array.from({length:24},(_,i)=>`<span class="hl">${i%3?'':i}</span>`).join('');
 g.forEach((r,i)=>{heat+=`<span>${DOW[i].slice(0,3)}</span>`+r.map((v,j)=>`<i title="${DOW[i]} ${j}:00 · ${esc(fH(v))}" style="background:color-mix(in srgb,var(--gd) ${Math.round(v/mx*100)}%,var(--line))"></i>`).join('')});
 const dt=g.map(r=>r.reduce((a,b)=>a+b,0)),hr=Array.from({length:24},(_,j)=>g.reduce((a,r)=>a+r[j],0));
 const ph=hr.indexOf(Math.max(...hr)),pd=dt.indexOf(Math.max(...dt)),ex=M.filter(p=>p.ex),tot=M.length;
 const sk=sum(M,p=>p.skip?1:0);
 const how=ex.length?[['Saltadas',sk,pct(sk,tot)],['En aleatorio',sum(ex,p=>p.shuf?1:0),pct(sum(ex,p=>p.shuf?1:0),ex.length)],['Sin conexión',sum(ex,p=>p.off?1:0),pct(sum(ex,p=>p.off?1:0),ex.length)]]:[['Saltadas (aprox.)',sk,pct(sk,tot)]];
 let dn;try{dn=new Intl.DisplayNames(['es'],{type:'region'})}catch(e){}
 return`<div class="w pad"><h2>${M.length?`Tu momento: los ${plural(DOW[pd])} a las ${ph}:00`:'Cuándo escuchas'}</h2><p class="mut">Tiempo de escucha por día y hora (hora de este dispositivo).</p>${yearsBar()}
 <div class="card" style="margin:10px 0 22px"><div class="heat">${heat}</div></div>
 <div class="two"><div class="card"><h3>Por día de la semana</h3>${rows(DOW.map((d,i)=>[d,dt[i]]))}</div>
 <div class="card"><h3>Cómo escuchas</h3>${rows(how)}</div>
 <div class="card"><h3>Dispositivos</h3>${rows(top(agg(M.filter(p=>p.plat),p=>p.plat),'ms',7).map(x=>[x.k,x.ms]))}</div>
 <div class="card"><h3>Desde dónde</h3>${rows(top(agg(M.filter(p=>p.cc),p=>p.cc),'ms',8).map(x=>[dn?dn.of(x.k)||x.k:x.k,x.ms]))}</div></div></div>`;
}

/* ===== CURIOSIDADES ===== */
function rCur(){
 if(!hasH()&&!hasL())return emptyAll();
 let h='<div class="w pad"><h2>Curiosidades</h2><p class="mut">Récords, manías y datos raros de lo que escuchas.</p>';
 if(hasH())h+=yearsBar()+`<div class="cur">${histCur(view())}</div>`;
 if(hasL())h+=`<h3 style="margin-top:30px">De tu Spotify ahora</h3><div class="cur">${liveCur()}</div>`;
 if(hasH()){
  const a=agg(music(S.plays),KF.artist).filter(x=>x.n>=5),y=new Map();for(const x of a){const k=new Date(x.first).getFullYear();y.set(k,(y.get(k)||0)+1)}
  h+=`<h3 style="margin-top:30px">Descubrimientos</h3><p class="mut small">Artistas nuevos cada año (con 5 reproducciones o más). El primer año sale inflado: todo parece nuevo.</p><div class="two" style="margin-top:12px"><div class="card">${rows([...y].sort((a,b)=>a[0]-b[0]).map(([k,v])=>[String(k),v,N(v)]))}</div><div class="card"><h3>Cuándo conociste a tus favoritos</h3><ol class="rank">${top(a,'ms',10).map((x,i)=>`<li data-t="artist" data-k="${esc(x.k)}"><span class="n">${i+1}</span><div><div class="t">${esc(x.k)}</div><div class="s">${esc(fD(x.first))} · «${esc(x.p.track)}»</div></div><div class="v">${esc(fH(x.ms))}</div></li>`).join('')}</ol></div></div>`;
 }else h+=`<div class="card" style="margin-top:24px"><b>Hay muchas más.</b> <span class="mut">Con tu historial completo salen tu día récord, rachas, maratones, la canción que siempre saltas y más.</span> <button class="pri" data-act="import" style="margin-top:10px">Importar mi historial</button></div>`;
 return h+'</div>';
}
function histCur(P){
 const M=music(P),C=[];if(!M.length)return'';
 const add=(k,v,d)=>C.push(`<div><span>${esc(k)}</span><b>${esc(v)}</b><p>${esc(d)}</p></div>`);
 const f=M[0];add('Tu primera canción registrada',`«${f.track}»`,`De ${f.artist}, el ${fD(f.t)}.`);
 const dm=new Map(),loop=new Map();for(const p of M){const k=dk(p.t);dm.set(k,(dm.get(k)||0)+p.ms);if(p.ms>=3e4){const lk=k+SEP+p.artist+SEP+p.track;loop.set(lk,(loop.get(lk)||0)+1)}}
 const [bd,bv]=[...dm].reduce((a,b)=>b[1]>a[1]?b:a),bdTop=top(agg(M.filter(p=>dk(p.t)===bd),KF.track),'n',1)[0];
 add('Tu día récord',fH(bv),`El ${fD(k2d(bd))}. Lo que más sonó: «${bdTop?bdTop.k.split(SEP)[1]:'—'}».`);
 const [lk,lv]=[...loop].reduce((a,b)=>b[1]>a[1]?b:a,['',0]);if(lv>2){const [d,a,t]=lk.split(SEP);add('Modo bucle',`${lv} veces en un día`,`«${t}» de ${a}, el ${fD(k2d(+d))}.`)}
 const ds=[...dm.keys()].map(k=>k2d(k).getTime()).sort((a,b)=>a-b);let best=1,cur=1,be=ds[0],bs=ds[0];
 for(let i=1;i<ds.length;i++){if(Math.round((ds[i]-ds[i-1])/864e5)===1){cur++;if(cur>best){best=cur;be=ds[i];bs=ds[i-cur+1]}}else cur=1}
 add('Racha más larga',`${N(best)} días seguidos`,`Del ${fD(bs)} al ${fD(be)}, sin fallar un día.`);
 let s0=M[0].t,se=M[0].t+M[0].ms,bss=[s0,se];for(const p of M){if(p.t-se>18e5)s0=p.t;se=Math.max(se,p.t+p.ms);if(se-s0>bss[1]-bss[0])bss=[s0,se]}
 add('Maratón',fH(bss[1]-bss[0])+' sin parar',`Tu sesión más larga (pausas de menos de 30 min) empezó el ${fD(bss[0])}.`);
 const tot=sum(M,p=>p.ms);add('Índice de búho',pct(sum(M,p=>new Date(p.t).getHours()<6?p.ms:0),tot),'De tu música suena entre las 00:00 y las 06:00.');
 const arts=agg(M,KF.artist);add('Fidelidad al top 10',pct(sum(top(arts,'ms',10),x=>x.ms),tot),`De tu tiempo es para solo 10 de tus ${N(arts.length)} artistas.`);
 const trk=agg(M,KF.track),sk=trk.filter(x=>x.all>=8).sort((a,b)=>b.sk/b.all-a.sk/a.all)[0];
 if(sk&&sk.sk)add('La que siempre saltas',`«${sk.k.split(SEP)[1]}»`,`De ${sk.k.split(SEP)[0]}: la saltaste ${sk.sk} de ${sk.all} veces.`);
 const ym=new Map();for(const p of M){if(p.ms<3e4)continue;const k=p.artist+SEP+p.track;let s=ym.get(k);if(!s)ym.set(k,s=new Set());const d=new Date(p.t);s.add(d.getFullYear()*12+d.getMonth())}
 const fv=[...ym].sort((a,b)=>b[1].size-a[1].size)[0];if(fv&&fv[1].size>2)add('Tu canción de siempre',`«${fv[0].split(SEP)[1]}»`,`De ${fv[0].split(SEP)[0]}: ha sonado en ${fv[1].size} meses distintos.`);
 const last=M[M.length-1].t,og=trk.filter(x=>x.n>=12&&last-x.last>365*864e5).sort((a,b)=>b.n-a.n)[0];
 if(og)add('Canción olvidada',`«${og.k.split(SEP)[1]}»`,`La pusiste ${og.n} veces y no suena desde ${fM(og.last)}.`);
 const mo=new Map(),mt=new Map();for(const p of M){const d=new Date(p.t),k=d.getFullYear()*12+d.getMonth();mt.set(k,(mt.get(k)||0)+p.ms);const ak=k+SEP+p.artist;mo.set(ak,(mo.get(ak)||0)+p.ms)}
 let ob=null;for(const [k,v] of mo){const m=+k.split(SEP)[0],t=mt.get(m);if(t>=5*36e5&&v>=3*36e5){const s=v/t;if(!ob||s>ob.s)ob={s,k}}}
 if(ob){const [m,a]=ob.k.split(SEP);add('Tu mayor obsesión',a,`En ${mLab(+m,{month:'long',year:'numeric'})} fue el ${Math.round(ob.s*100)} % de todo lo que escuchaste.`)}
 const loyal=arts.filter(x=>x.n>=20).sort((a,b)=>(b.last-b.first)-(a.last-a.first))[0];
 if(loyal)add('Amor duradero',loyal.k,`Desde ${fM(loyal.first)}: ${P1((loyal.last-loyal.first)/(365.25*864e5))} años y ${N(loyal.n)} reproducciones.`);
 add('En perspectiva',`${N(tot/72e5)} películas`,`Es lo que habrías visto en ese tiempo, a 2 h cada una.`);
 const pods=P.filter(p=>p.pod);if(pods.length){const pt=top(agg(pods,KF.pod),'ms',1)[0];add('Podcasts',fH(sum(pods,p=>p.ms)),`Tu favorito: ${pt.k}, con ${fH(pt.ms)}.`)}
 return C.join('');
}
function liveCur(){
 const L=S.live,C=[],add=(k,v,d)=>C.push(`<div><span>${esc(k)}</span><b>${esc(v)}</b><p>${esc(d)}</p></div>`);
 const ids=r=>new Set(L.A[r].map(a=>a.id)),m=ids('medium_term'),l=ids('long_term');
 const fix=L.A.short_term.filter(a=>m.has(a.id)&&l.has(a.id));add('Tus constantes',N(fix.length)+' artistas',fix.length?`En tu top de 4 semanas, 6 meses y un año: ${fix.slice(0,4).map(a=>a.name).join(', ')}.`:'Ninguno repite en los tres periodos: tus gustos cambian rápido.');
 const nw=L.A.short_term.filter(a=>!l.has(a.id));add('Nuevos en tu radar',N(nw.length)+' artistas',nw.length?`En tu top reciente pero no en el del año: ${nw.slice(0,4).map(a=>a.name).join(', ')}.`:'Todo lo que escuchas ya estaba en tu top anual.');
 const T=L.T.long_term.length?L.T.long_term:L.T.short_term,yrs=T.map(t=>parseInt(t.album?.release_date)).filter(y=>y>1900);
 if(yrs.length){const old=T.slice().filter(t=>parseInt(t.album?.release_date)>1900).sort((a,b)=>parseInt(a.album.release_date)-parseInt(b.album.release_date))[0];add('Año medio de tu música',String(Math.round(yrs.reduce((a,b)=>a+b)/yrs.length)),`La más antigua de tu top: «${old.name}» (${parseInt(old.album.release_date)}).`)}
 if(T.length){const av=sum(T,t=>t.duration_ms)/T.length;add('Duración media',`${Math.floor(av/6e4)}:${String(Math.round(av/1e3)%60).padStart(2,'0')}`,`La más larga de tu top: «${T.slice().sort((a,b)=>b.duration_ms-a.duration_ms)[0].name}».`);
  const ac=new Map();T.forEach(t=>(t.artists||[]).forEach(a=>ac.set(a.name,(ac.get(a.name)||0)+1)));const [an,ac2]=[...ac].reduce((a,b)=>b[1]>a[1]?b:a);add('Acapara tu top',an,`Sale en ${ac2} de tus ${T.length} canciones más escuchadas del año.`);
  const ft=T.filter(t=>(t.artists||[]).length>1).length;add('Colaboraciones',pct(ft,T.length),'De tu top del año son canciones con más de un artista.')}
 const gn=new Map();L.A.long_term.forEach((a,i)=>(a.genres||[]).forEach(g=>gn.set(g,(gn.get(g)||0)+(50-i))));if(gn.size){const g=[...gn].sort((a,b)=>b[1]-a[1]).slice(0,3).map(x=>x[0]);add('Tus géneros',g[0],g.length>1?'También: '+g.slice(1).join(', ')+'.':'')}
 if(L.recent.length>1){const t0=Date.parse(L.recent[L.recent.length-1].played_at),t1=Date.parse(L.recent[0].played_at);add('Ritmo reciente',fH(t1-t0),`Es lo que has tardado en escuchar tus últimas ${L.recent.length} canciones.`)}
 const TL=L.T.long_term;if(TL.length){const tot=sum(TL,t=>t.duration_ms);add('Tu top del año seguido',fH(tot),`Es lo que dura escuchar tus ${TL.length} canciones más escuchadas del año una detrás de otra.`);
  const newest=TL.filter(t=>t.album?.release_date).sort((a,b)=>String(b.album.release_date).localeCompare(String(a.album.release_date)))[0];if(newest)add('La más reciente de tu top',`«${newest.name}»`,`Salió el ${new Date(newest.album.release_date+(newest.album.release_date.length===4?'-01-01':'')).toLocaleDateString('es-ES',{day:'numeric',month:'long',year:'numeric'})}.`);
  const va=new Set(TL.flatMap(t=>(t.artists||[]).map(a=>a.id)));add('Variedad',`${N(va.size)} artistas`,`Distintos en tus ${TL.length} canciones top del año.`);
  const ex=L.T.short_term.filter(t=>!L.T.long_term.some(x=>x.id===t.id));if(L.T.short_term.length)add('Canciones nuevas en tu vida',N(ex.length),`De tus ${L.T.short_term.length} canciones del mes no estaban en tu top del año.`)}
 if(L.lib?.tracks){add('Tu biblioteca',`${N(L.lib.tracks)} canciones`,`Unas ${fH(L.lib.tracks*210e3)} de música guardada, a unos 3,5 minutos por canción.`)}
 if(L.lib?.pl?.length){const own=L.lib.pl.filter(p=>p.owner?.id===L.me.id).length;add('Playlists',`${own} tuyas`,`Y sigues ${L.lib.pl.length-own} de otras personas (de las primeras ${L.lib.pl.length}).`)}
 return C.join('');
}

/* ===== CUENTA ===== */
function rCuenta(){
 const L=S.live;let sp;
 if(L)sp=(hasScope('user-library-read')?'':`<p class="card" style="margin:0 0 12px"><b>Reconecta</b> para dar permiso a ver tu biblioteca, tus playlists y tu reproductor. <button class="pri" data-act="login" style="margin-top:8px">Reconectar</button></p>`)+`<div class="who"><img alt="" src="${img(L.me)}"><div><b style="font-size:19px">${esc(L.me.display_name||L.me.id)}</b><div class="mut">Spotify ${esc(L.me.product==='premium'?'Premium':L.me.product||'')} · conectado</div></div></div><button data-act="refresh">Actualizar datos</button> <button data-act="logout">Desconectar</button>`;
 else sp=`<p class="mut">Inicia sesión con Spotify para ver tus tops, lo que suena y tus últimas canciones.</p>${S.liveErr?`<p><b>Último error:</b> ${esc(S.liveErr)}</p>`:''}<button class="pri" data-act="login">${S.loading?'Conectando…':'Conectar con Spotify'}</button>`;
 sp+=`<details><summary>Ajustes avanzados</summary><p class="mut small">Spotify limita cada app en modo desarrollo a 5 usuarios, que el dueño debe añadir en su panel. Si alguien quiere usar su propia app de Spotify, puede poner aquí su Client ID. Redirect URI: <code>${esc(REDIR)}</code></p><input type="text" id="cid" value="${esc(ls.get('sp_cid')||CFG.clientId||'')}" autocomplete="off" spellcheck="false" aria-label="Client ID"><button data-act="savecid" style="margin-top:8px">Guardar Client ID</button></details>`;
 const hist=`<label class="drop" id="drop"><b>Suelta aquí tu ZIP o tus JSON</b><span class="mut">o toca para elegirlos</span></label><div class="status" id="status">${esc(status||(S.src==='file'?`Usando tu historial guardado: ${N(S.plays.length)} reproducciones.`:''))}</div>${S.src==='file'?'<button data-act="del">Borrar mi historial de este navegador</button>':''}
 <ol class="steps mut"><li>Entra en <a href="https://www.spotify.com/account/privacy/">spotify.com → Cuenta → Privacidad</a>.</li><li>Marca <b>«Historial de reproducción ampliado»</b> y solicita los datos.</li><li>Spotify te envía un correo con el ZIP (suele tardar unos días, hasta 30).</li><li>Súbelo aquí entero. Vale también el historial básico de un año.</li></ol>`;
 return`<div class="w pad"><h2 style="margin-bottom:18px">Spotify e historial</h2><div class="two"><div class="card"><h3>Spotify</h3>${sp}</div><div class="card"><h3>Historial completo</h3>${hist}</div></div><p class="mut small" style="margin-top:22px">Tu historial se procesa y se guarda solo en este navegador. Music Tracker no está afiliado a Spotify.</p></div>`;
}

/* ===== router ===== */
const VIEWS={inicio:rInicio,top:rTop,habitos:rHab,curiosidades:rCur,cuenta:rCuenta};
const STATS=['top','habitos','curiosidades'],NAVOF={habitos:'top',curiosidades:'top',disco:'discos',artista:'discos',lista:'perfil'};
const statsNav=v=>`<div class="w subnav"><div class="chips">${[['top','Tops'],['habitos','Hábitos'],['curiosidades','Curiosidades']].map(([k,l])=>`<a class="btn${k===v?' on':''}" href="#${k}">${l}</a>`).join('')}</div></div>`;
function render(){
 const v=S.view;if(!document.getElementById(v)){const s=document.createElement('section');s.className='view';s.id=v;$('main').appendChild(s)}
 document.querySelectorAll('.view').forEach(s=>s.hidden=s.id!==v);
 const nv=NAVOF[v]||v;document.querySelectorAll('[data-nav]').forEach(a=>a.classList.toggle('on',a.dataset.nav===nv));
 $('#banner').innerHTML=S.src==='demo'?`<div class="banner"><div class="w"><span>Estás viendo datos de ejemplo.</span><button data-act="exitdemo">Salir del ejemplo</button></div></div>`:'';
 $('#'+v).innerHTML=(STATS.includes(v)?statsNav(v):'')+VIEWS[v]();
}
function route(){const h=decodeURIComponent(location.hash.slice(1)),b=h.split('/')[0];S.view=VIEWS[b]?b:'inicio';S.param=VIEWS[b]?h.slice(b.length+1):'';render();scrollTo(0,0)}
window.MT={VIEWS,S,esc,render:()=>render(),route:()=>route(),go:v=>go(v)};
const go=v=>{if(location.hash==='#'+v)route();else location.hash=v};
addEventListener('hashchange',route);

/* ===== ficha ===== */
function openDetail(t,k){
 const P=S.plays.filter(p=>KF[t](p)===k);if(!P.length)return;
 const isA=t==='artist'||t==='pod',[ar,nm]=isA?['',k]:k.split(SEP);
 const ms=sum(P,p=>p.ms),n=sum(P,p=>p.ms>=3e4?1:0),sk=sum(P,p=>p.skip?1:0);
 const days=new Map();P.forEach(p=>{const d=dk(p.t);days.set(d,(days.get(d)||0)+(p.ms>=3e4?1:0))});
 const rk=top(agg(S.plays,KF[t]),'ms',1e9).findIndex(x=>x.k===k)+1;
 const hr=Array(24).fill(0),dw=Array(7).fill(0);P.forEach(p=>{const d=new Date(p.t);hr[d.getHours()]+=p.ms;dw[(d.getDay()+6)%7]+=p.ms});
 const mm=new Map();P.forEach(p=>{const d=new Date(p.t),m=d.getFullYear()*12+d.getMonth();mm.set(m,(mm.get(m)||0)+p.ms)});
 const m0=Math.min(...mm.keys()),m1=Math.max(...mm.keys()),bars=[];for(let m=m0;m<=m1;m++)bars.push([m,mm.get(m)||0]);const bmx=Math.max(1,...bars.map(b=>b[1]));
 const bestM=bars.reduce((a,b)=>b[1]>a[1]?b:a);
 const li=(arr,tt,sub)=>arr.map((x,i)=>`<li data-t="${tt}" data-k="${esc(x.k)}"><span class="n">${i+1}</span><div><div class="t">${esc(tt==='artist'?x.k:x.k.split(SEP)[1])}</div><div class="s">${esc(sub(x))}</div></div><div class="v">${esc(fH(x.ms))}<small>${N(x.n)} rep.</small></div></li>`).join('');
 const artLi=()=>`<h3>Artista</h3><ol class="rank">${li(agg(music(S.plays).filter(p=>p.artist===ar),KF.artist),'artist',()=>'Ver su ficha')}</ol>`;
 let extra='';
 if(t==='artist'){const tr=top(agg(P,KF.track),'ms',10),al=top(agg(P,KF.album),'ms',6);extra=`<h3>Sus canciones que más escuchas</h3><ol class="rank">${li(tr,'track',x=>'Desde '+fM(x.first))}</ol>`+(al.length?`<h3>Sus álbumes</h3><ol class="rank">${li(al,'album',x=>'Desde '+fM(x.first))}</ol>`:'')}
 if(t==='album')extra=`<h3>Canciones que has escuchado</h3><ol class="rank">${li(top(agg(P,KF.track),'ms',40),'track',x=>'Desde '+fM(x.first))}</ol>`+artLi();
 if(t==='track'){const bd=[...days].sort((a,b)=>b[1]-a[1]).slice(0,3).filter(d=>d[1]>0);extra=(bd.length?`<h3>Los días que más la pusiste</h3>${rows(bd.map(([d,c])=>[fD(k2d(d)),c,c+'×']))}`:'')+artLi()}
 const ph=hr.indexOf(Math.max(...hr)),pd=dw.indexOf(Math.max(...dw)),sq=encodeURIComponent((isA?k:nm+' '+ar).slice(0,120));
 $('#dlgIn').innerHTML=`<button class="x" data-act="close" aria-label="Cerrar">Cerrar</button><span class="mut small">${{artist:'Artista',track:'Canción',album:'Álbum',pod:'Podcast'}[t]}${rk?` · nº ${rk} de tu historial`:''}</span><h2>${esc(isA?k:nm)}</h2>${ar?`<p class="mut" style="margin:6px 0 0">${esc(ar)}</p>`:''}
 <div class="stats"><div><b>${esc(fH(ms))}</b><span>escuchando</span></div><div><b>${N(n)}</b><span>reproducciones</span></div><div><b>${N([...days.values()].filter(v=>v).length)}</b><span>días distintos</span></div><div><b>${P[0].ex?pct(sk,P.length):'—'}</b><span>veces saltada</span></div><div><b>${esc(fD(P[0].t))}</b><span>primera escucha</span></div><div><b>${esc(fD(P[P.length-1].t))}</b><span>última escucha</span></div></div>
 <h3>Mes a mes</h3><div class="mini">${bars.map(([m,v])=>`<i style="height:${v/bmx*100}%" title="${esc(mLab(m))}: ${esc(fH(v))}"></i>`).join('')}</div><div class="axis"><span>${esc(mLab(m0))}</span><span>${esc(mLab(m1))}</span></div>
 <p class="mut small">Su mejor mes fue ${esc(mLab(bestM[0],{month:'long',year:'numeric'}))} (${esc(fH(bestM[1]))}). Suele sonar los ${esc(plural(DOW[pd]))} hacia las ${ph}:00.</p>
 ${extra}<p style="margin-top:22px"><a class="btn pri" href="https://open.spotify.com/search/${sq}">Abrir en Spotify</a></p>`;
 $('#dlg').classList.add('on');$('#dlgIn').scrollTop=0;
}
const closeDlg=()=>$('#dlg').classList.remove('on');

/* ===== Spotify (PKCE) ===== */
const REDIR=location.origin+location.pathname;
const SCOPES='user-top-read user-read-recently-played user-read-currently-playing user-read-playback-state user-read-private user-library-read user-follow-read playlist-read-private playlist-read-collaborative';
let CFG={};
const cfgP=(window.fetch?fetch('config.json',{cache:'no-store'}).then(r=>r.ok?r.json():{}):Promise.resolve({})).then(j=>{CFG=j||{}}).catch(()=>{});
const cid=()=>ls.get('sp_cid')||CFG.clientId||'';
const b64u=b=>btoa(String.fromCharCode(...new Uint8Array(b))).replace(/\+/g,'-').replace(/\//g,'_').replace(/=+$/,'');
const tok={get(){try{return JSON.parse(ls.get('mt_tok')||'null')}catch(e){return null}},set(j){const o=this.get();ls.set('mt_tok',JSON.stringify({a:j.access_token,r:j.refresh_token||o?.r,s:j.scope||o?.s||'',e:Date.now()+(j.expires_in||3600)*1e3}))},del(){ls.del('mt_tok')}};
async function login(){
 await cfgP;const c=cid();if(!c){S.view='cuenta';go('cuenta');return}
 if(!(location.protocol==='https:'||location.hostname==='127.0.0.1')||window.self!==window.top){S.liveErr='Abre la página en https://brrrr1.github.io/spotify-stats/ para conectar.';render();return}
 const v=b64u(crypto.getRandomValues(new Uint8Array(48))),st=b64u(crypto.getRandomValues(new Uint8Array(12)));
 ss.set('sp_v',v);ss.set('sp_st',st);ls.set('sp_v',v);ls.set('sp_st',st);
 const ch=b64u(await crypto.subtle.digest('SHA-256',new TextEncoder().encode(v)));
 location.href='https://accounts.spotify.com/authorize?'+new URLSearchParams({client_id:c,response_type:'code',redirect_uri:REDIR,scope:SCOPES,code_challenge_method:'S256',code_challenge:ch,state:st,show_dialog:'false'});
}
async function tokReq(body){const r=await fetch('https://accounts.spotify.com/api/token',{method:'POST',headers:{'Content-Type':'application/x-www-form-urlencoded'},body:new URLSearchParams(body)});let j={};try{j=await r.json()}catch(e){}if(!r.ok||!j.access_token)throw new Error(j.error_description||j.error||('error '+r.status));tok.set(j)}
async function callback(){
 const q=new URLSearchParams(location.search);if(!q.has('code')&&!q.has('error'))return;
 history.replaceState(null,'',REDIR+'#inicio');
 if(q.get('error')){S.liveErr=q.get('error')==='access_denied'?'Cancelaste el permiso en Spotify.':'Spotify devolvió: '+q.get('error');return}
 const st=ss.get('sp_st')||ls.get('sp_st'),v=ss.get('sp_v')||ls.get('sp_v');
 if(q.get('state')!==st){S.liveErr='La respuesta de Spotify no coincide con la petición. Vuelve a conectar.';return}
 await cfgP;
 try{await tokReq({grant_type:'authorization_code',code:q.get('code'),redirect_uri:REDIR,client_id:cid(),code_verifier:v})}catch(e){S.liveErr='No se pudo completar el inicio de sesión ('+e.message+').'}
 ls.del('sp_v');ls.del('sp_st');
}
async function access(){let t=tok.get();if(!t)return null;if(Date.now()>t.e-6e4){if(!t.r)return null;await tokReq({grant_type:'refresh_token',refresh_token:t.r,client_id:cid()});t=tok.get()}return t.a}
async function api(p){const a=await access();if(!a)throw Object.assign(new Error('sin sesión'),{code:401});const r=await fetch('https://api.spotify.com/v1'+p,{headers:{Authorization:'Bearer '+a}});if(r.status===204)return null;if(!r.ok)throw Object.assign(new Error('error '+r.status),{code:r.status});return r.json()}
async function loadLive(){
 if(!tok.get())return;
 S.loading=true;S.liveErr='';if(S.view==='inicio'||S.view==='cuenta')render();
 const R=['short_term','medium_term','long_term'];
 try{
  const me=await api('/me');
  const res=await Promise.allSettled([api('/me/player/currently-playing'),api('/me/player/recently-played?limit=50'),...R.map(r=>api('/me/top/artists?limit=50&time_range='+r)),...R.map(r=>api('/me/top/tracks?limit=50&time_range='+r)),api('/me/player'),api('/me/tracks?limit=1'),api('/me/albums?limit=1'),api('/me/following?type=artist&limit=1'),api('/me/playlists?limit=50')]);
  const v=i=>res[i].status==='fulfilled'?res[i].value:null;
  S.live={me,now:v(0),recent:v(1)?.items||[],A:{},T:{},player:v(8),lib:{tracks:v(9)?.total,albums:v(10)?.total,artists:v(11)?.artists?.total,pl:v(12)?.items||[],plTotal:v(12)?.total}};R.forEach((r,i)=>{S.live.A[r]=v(2+i)?.items||[];S.live.T[r]=v(5+i)?.items||[]});
  if(S.src==='demo'){S.plays=[];S.src=null}
 }catch(e){
  S.live=null;
  if(e.code===401||/invalid_grant|refresh/i.test(e.message)){tok.del();S.liveErr='Tu sesión de Spotify caducó. Vuelve a conectar.'}
  else if(e.code===403)S.liveErr='Spotify no deja a esta cuenta usar la app. En modo desarrollo, el dueño tiene que añadirla como usuario en su panel (máximo 5).';
  else S.liveErr='Spotify no respondió ('+e.message+'). Prueba de nuevo en un rato.';
 }
 S.loading=false;if(!['discos','disco','perfil','lista','artista'].includes(S.view)||!S.live)render();
}

/* ===== guardado local ===== */
const DB={o:null,open(){return this.o||(this.o=new Promise((ok,ko)=>{const r=indexedDB.open('musictracker',1);r.onupgradeneeded=()=>r.result.createObjectStore('kv');r.onsuccess=()=>ok(r.result);r.onerror=()=>ko(r.error)}))},
 async run(mode,fn){try{const d=await this.open();return await new Promise(ok=>{const tx=d.transaction('kv',mode),q=fn(tx.objectStore('kv'));tx.oncomplete=()=>ok(q&&q.result!==undefined?q.result:true);tx.onerror=tx.onabort=()=>ok(null)})}catch(e){return null}},
 get(k){return this.run('readonly',s=>s.get(k))},set(k,v){return this.run('readwrite',s=>s.put(v,k))},del(k){return this.run('readwrite',s=>s.delete(k))}};

/* ===== eventos ===== */
document.addEventListener('click',async e=>{
 const t=e.target;
 const act=t.closest('[data-act]');
 if(act){const a=act.dataset.act;e.preventDefault();
  if(a==='login')return login();
  if(a==='import')return $('#file').click();
  if(a==='demo'){S.plays=demo();S.src='demo';S.year='all';return go('inicio')}
  if(a==='exitdemo'){S.plays=[];S.src=null;return render()}
  if(a==='logout'){tok.del();S.live=null;S.topSrc=null;return render()}
  if(a==='refresh')return loadLive();
  if(a==='del'){await DB.del('plays');S.plays=[];S.src=null;setStatus('Historial borrado de este navegador.');return render()}
  if(a==='close')return closeDlg();
  if(a==='savecid'){const v=$('#cid').value.trim();if(v)ls.set('sp_cid',v);else ls.del('sp_cid');tok.del();S.live=null;return render()}
 }
 if(t.id==='dlg')return closeDlg();
 const b=t.closest('button');
 if(b){
  if(b.dataset.y){S.year=b.dataset.y;return render()}
  if(b.dataset.type){S.type=b.dataset.type;return render()}
  if(b.dataset.met){S.metric=b.dataset.met;return render()}
  if(b.dataset.ts){S.topSrc=b.dataset.ts;return render()}
  if(b.dataset.range){S.range=b.dataset.range;return render()}
 }
 const bar=t.closest('.bars i');if(bar){const w=bar.parentNode;w.querySelectorAll('i.on').forEach(x=>x.classList.remove('on'));bar.classList.add('on');const c=$('#'+w.dataset.cap);if(c)c.textContent=bar.dataset.t;return}
 const li=t.closest('li[data-k]');if(li)return openDetail(li.dataset.t,li.dataset.k);
 if(t.closest('#drop'))return $('#file').click();
});
document.addEventListener('input',e=>{if(e.target.id==='q'){S.q=e.target.value;$('#rank').innerHTML=rankHTML()}});
addEventListener('keydown',e=>{if(e.key==='Escape')closeDlg()});
$('#file').addEventListener('change',e=>{if(e.target.files.length)readFiles([...e.target.files]);e.target.value=''});
['dragenter','dragover'].forEach(x=>document.addEventListener(x,e=>{const d=e.target.closest&&e.target.closest('#drop');if(d){e.preventDefault();d.classList.add('over')}}));
['dragleave','drop'].forEach(x=>document.addEventListener(x,e=>{const d=e.target.closest&&e.target.closest('#drop');if(d){e.preventDefault();d.classList.remove('over');if(x==='drop'&&e.dataTransfer.files.length)readFiles([...e.dataTransfer.files])}}));

/* ===== arranque ===== */
(async()=>{
 try{const o=JSON.parse(sessionStorage.getItem('sp_tok')||'null');if(o&&!tok.get())ls.set('mt_tok',JSON.stringify(o))}catch(e){}
 route();
 await callback();
 const st=await DB.get('plays');if(Array.isArray(st)&&st.length){S.plays=st;S.src='file'}
 render();
 await loadLive();
})();
}
