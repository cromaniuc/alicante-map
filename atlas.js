// Data: index.json (one column per field), places.json, reports.json and city.pmtiles
const $=id=>document.getElementById(id),HERE=new URL('.',location.href),VER=new URL(import.meta.url).search
const load=f=>fetch(new URL(f+VER,HERE)).then(r=>{if(!r.ok)throw Error(f+' '+r.status);return r.json()})
const [X,spots]=await Promise.all([load('index.json'),load('places.json')])
const ES=document.documentElement.lang==='es',T=(en,es)=>ES?es:en
const KIND=[['Residential','Residencial'],['Industrial','Industrial'],['Offices','Oficinas'],['Retail','Comercial'],['Public services','Servicios públicos'],['Farm building','Agrario'],['Other use','Otro uso']],kind=b=>KIND[b.kind][ES?1:0]
const byName=(a,b)=>a.i-b.i,PLACE=X.place,rural=X.hoods.some(Boolean)?T('Rural area','Partidas rurales'):''
const years=b=>b.y+(b.y==b.e?'':'–'+b.e)
const norm=s=>s.toLowerCase().normalize('NFD').replace(/[\u0300-\u036f]/g,'').replace(/[^a-z0-9]+/g,' ').trim()
const metres=m=>m<1000?Math.round(m/10)*10+' m':(m/1000).toFixed(1).replace('.',ES?',':'.')+' km'
const homes=b=>b.n>1?b.n+T(' homes',' viviendas'):b.n===1?T('1 home','1 vivienda'):kind(b)
const floors=b=>b.h?b.h+(b.h===1?T(' floor',' planta'):T(' floors',' plantas')):T('height unknown','altura desconocida')
const gps=b=>'https://www.google.com/maps/search/?api=1&query='+b.gps.join(',')
const cat=b=>'https://www1.sedecatastro.gob.es/CYCBienInmueble/OVCListaBienes.aspx?rc1='+b.id.slice(0,7)+'&rc2='+b.id.slice(7)

// Official figures from area.js. Energy: [most common class, homes with it, homes certified, 1 if one certificate covers the building]
const GRADE={A:'#00a651',B:'#4cb848',C:'#bcd42a',D:'#f5dc26',E:'#fdb515',F:'#f0712c',G:'#dd2a30'},city=X.city
const num=n=>String(n).replace('.',ES?',':'.'),euro=n=>{const t=String(n).replace(/\B(?=(\d{3})+$)/g,ES?'.':',');return ES?t+' €':'€'+t},perM=n=>ES?num(n)+' €/m²':'€'+n+'/m²'
const share=b=>{const [g,n,all,whole]=b.energy;return whole&&b.n!==1?T('whole-building certificate','certificado del edificio completo'):all===1?T('1 home certified','1 vivienda certificada'):T(n+' of '+all+' certified homes',n+' de '+all+' viviendas certificadas')}

const apart=(a,b)=>Math.hypot((a[0]-b[0])*111320*Math.cos(a[1]*Math.PI/180),(a[1]-b[1])*110996)

const street=X.streets.map(s=>[s,norm(s)]);let px=0,py=0
const D=X.y.map((y,i)=>{
  px+=X.x[i];py+=X.l[i]
  const at=[px/1e5,py/1e5],g=X.g[i],name=X.name[i]||'',list=X.a[i]?X.a[i].split(';').map(a=>{const k=a.indexOf(' ');return k<0?[+a,'']:[+a.slice(0,k),a.slice(k+1)]}):[],hood=X.hoods[X.w[i]]||rural
  const b={i,id:X.id.substr(i*14,14),y,e:y+X.e[i],h:X.h[i],n:X.n[i],kind:+X.u[i],at,gps:[at[1],at[0]],sea:X.d[i],beach:X.beaches[X.b[i]],hood,hoodAt:X.w[i],energy:g,g:g?'ABCDEFG'.indexOf(g[0])+1:0,name,pools:X.pool[i]||0,tennis:X.tennis[i]||0,padel:X.padel[i]||0}
  ;[b.income,b.rent]=X.zones[X.z[i]];b.report=X.rep?.[i]
  b.addr=list.length?list.map(([s,n])=>X.streets[s]+(n?' '+n:' s/n')):[T('No street address','Sin dirección')+(hood?' ('+hood+')':'')]
  b.words=list.map(([s,n])=>' '+street[s][1]+' '+norm(n)+' ');if(name)b.words.push(' '+norm(name)+' ');b.words.push(' '+norm(hood)+' ')
  const dx=(X.s[i]+12)/87200,dy=(X.s[i]+12)/111000;b.box=[[at[0]-dx,at[1]-dy],[at[0]+dx,at[1]+dy]]
  return b
})

const MODES={
  year:{title:T('Year built','Año'),key:'y',label:years,stops:[['1950–69','#5b5796'],['1970–79','#8a5a9e',1970],['1980–89','#bd5f8f',1980],['1990–99','#e2756f',1990],['2000–09','#f19d56',2000],['2010+','#f5cd5e',2010]]},
  beach:{title:T('To the beach','A la playa'),key:'d',label:b=>metres(b.sea),stops:[['< 500 m','#0a5f94'],['500 m–1 km','#2b9ac0',500],['1–2 km','#86c5bd',1000],['2–4 km','#d3b27c',2000],['4 km +','#b98a5e',4000]]},
  floors:{title:T('Floors','Plantas'),key:'f',label:b=>b.h||'?',stops:[['1–2','#a9bccb'],['3–5','#6ca6cf',3],['6–9','#4a6dc2',6],['10+','#7d3db3',10]]},
  energy:{title:T('Energy class','Clase energética'),key:'g',label:b=>b.g?b.energy[0]:'–',stops:[[T('No data','Sin datos'),'#b9c6c4'],...Object.entries(GRADE).map(([l,c],i)=>[l,c,i+1])]},
  match:{title:T('Your match','Tu búsqueda'),key:'m',label:b=>b.m,stops:[['< 40','#c9cfc4'],['40–59','#e9c46a',40],['60–79','#7dbb8a',60],['80–89','#2f9a8f',80],['90+','#0b5f8a',90]]}
}
// Visits are counted without cookies (GoatCounter) when build-pages.mjs has a code. Events carry a name only, never what was chosen
const tally=name=>{try{window.tally?.(name,true)}catch{}}
// Live position. at: [lng,lat], follow: the map keeps it centred, near: buildings within AROUND metres, nearest first
const AROUND=120,here={watch:null,at:null,follow:false,near:[],from:null,marker:null,
  compass:false,heading:null,shapes:[],front:null,hold:0}
let mode='year',items=D.slice(),sel=null,flat=false,map=null,ready=false
const value=b=>({y:b.y,d:b.sea,f:b.h,g:b.g,m:b.m})[MODES[mode].key]
const tone=b=>MODES[mode].stops.reduce((c,s)=>s[2]===undefined||value(b)>=s[2]?s[1]:c,'')
const paint=()=>['case',['any',['boolean',['feature-state','sel'],false],['boolean',['feature-state','front'],false]],P().sel,['boolean',['feature-state','off'],false],P().off,...(here.at?[['!',['boolean',['feature-state','near'],false]],P().far]:[]),['step',mode==='match'?['coalesce',['feature-state','m'],0]:['get',MODES[mode].key],...MODES[mode].stops.flatMap(s=>s[2]===undefined?[s[1]]:[s[2],s[1]])]]
const COLORS={
  light:{land:'#e8ebe6',area:'#ffffff',lots:'#e3e9e0',edge:'#0d3550',sea:'#a5d5e4',sand:'#f3e0ae',golf:'#cfe3b8',green:'#c4dcb4',pitch:'#a9cdb1',pool:'#43b9de',road:'#ffffff',old:'#dcdcd5',far:'#cdd4d3',off:'#dfe3df',sel:'#0d2a3a',ink:'#17323d',quiet:'#5d6f73',halo:'#ffffff',water:'#2f7389',tram:'#c23b2e',pill:'#ffffff',me:'#1a73e8',light:.32},
  dark:{land:'#14232b',area:'#22353f',lots:'#1a2c35',edge:'#8fb6c6',sea:'#0c3a50',sand:'#6d6245',golf:'#1f4033',green:'#1f3f32',pitch:'#2a5445',pool:'#2690b5',road:'#2c414c',old:'#33464f',far:'#3b505a',off:'#2b3d46',sel:'#ffffff',ink:'#eef5f7',quiet:'#a7bcc4',halo:'#14232b',water:'#7fbdd2',tram:'#ff8a7a',pill:'#0f1d24',me:'#6aaeff',light:.42}}
const dark=()=>document.documentElement.dataset.theme==='dark',P=()=>COLORS[dark()?'dark':'light']

const fc=features=>({type:'FeatureCollection',features}),feat=(type,coordinates,properties={})=>({type:'Feature',properties,geometry:{type,coordinates}})
const labels=(l,ranked)=>fc(l.map((b,k)=>feat('Point',b.at,{i:b.i,p:mode==='match'&&k<20?1:0,n:ranked?k:-b.n,t:String(MODES[mode].label(b)),name:b.name})))
const home=innerWidth>850?PLACE.home:PLACE.phone,CITY=PLACE.limits
const middle=X.hoods.map((name,w)=>{const l=name?D.filter(b=>b.hoodAt===w):[],mid=k=>l.map(b=>b.at[k]).sort((a,b)=>a-b)[l.length>>1];return l.length&&feat('Point',[mid(0),mid(1)],{w,t:name,n:-l.length,k:w<X.urban?1:0})}).filter(Boolean)
const small=()=>innerWidth<=850,sheetHeight=()=>small()?Math.min(($('info').hidden?$('panel'):$('info')).offsetHeight,innerHeight*.55):0
const pad=()=>small()?{top:112,bottom:sheetHeight()+14,left:12,right:12}:{top:40,bottom:90,left:40,right:70}
const tilt=()=>flat?0:50
const fit=(box=home,o={})=>{if(!ready)return;follow(false);const c=map.cameraForBounds(box,{padding:pad(),bearing:0,maxZoom:17.2});if(c)map.easeTo({...c,zoom:c.zoom+(flat?0:small()?.3:.12),pitch:tilt(),duration:900,...o})}

function pill(fill){
  const c=document.createElement('canvas');c.width=c.height=40;const g=c.getContext('2d')
  g.fillStyle=fill;g.beginPath();g.roundRect(1,1,38,38,11);g.fill()
  return g.getImageData(0,0,40,40)
}
// From afar single buildings are only noise: hexagons show the typical value of each area, as tall as its average building
const CELL=230,cellPaint=()=>['step',['get','v'],...MODES[mode].stops.flatMap(s=>s[2]===undefined?[s[1]]:[s[2],s[1]])]
let celled=''
function cells(){
  const key=mode+(goal?pack(goal):'')+items.length+items[0]?.i+items.at(-1)?.i+$('q').value;if(key===celled||!ready)return;celled=key
  const m=new Map(),[ox,oy]=D[0].at,w=CELL*Math.sqrt(3),KX=111320*Math.cos(oy*Math.PI/180),KY=110996
  for(const b of items){
    const x=(b.at[0]-ox)*KX,y=(b.at[1]-oy)*KY;let q=(x-y/Math.sqrt(3))/w,r=y/(CELL*1.5),s=-q-r,Q=Math.round(q),R=Math.round(r),Z=Math.round(s)
    const a=Math.abs(Q-q),c=Math.abs(R-r),d=Math.abs(Z-s);if(a>c&&a>d)Q=-R-Z;else if(c>d)R=-Q-Z
    const k=Q+','+R;if(!m.has(k))m.set(k,[Q,R,[],0]);const e=m.get(k),v=value(b);if(mode!=='energy'||v)e[2].push(v);e[3]+=b.h||1;e[4]=(e[4]||0)+1
  }
  map.getSource('cells').setData(fc([...m.values()].map(([Q,R,l,h,n])=>{
    const x=w*(Q+R/2),y=CELL*1.5*R;l.sort((a,b)=>a-b)
    return feat('Polygon',[Array.from({length:7},(_,i)=>{const t=Math.PI/3*i+Math.PI/6;return [ox+(x+Math.cos(t)*CELL*.93)/KX,oy+(y+Math.sin(t)*CELL*.93)/KY]})],{v:mode==='match'?l.at(-1):l[l.length>>1]??0,h:30+h/n*26})
  })))
}
const LANE=['match',['get','c'],0,20,1,14,2,10,7],TILES=['sea','ground','road','edge','old','blocks']
const LAYERS=[
  ['sea','fill','sea',p=>({'fill-color':p.sea})],
  ['ground','fill','ground',p=>({'fill-color':['match',['get','k'],...['golf','green','pitch'].flatMap(k=>[k,p[k]]),p.sand],'fill-antialias':false}),{filter:['!=',['get','k'],'pool']}],
  ['road','line','road',p=>({'line-color':p.road,'line-width':['interpolate',['exponential',2],['zoom'],12,['*',.09,LANE],19,['*',8.5,LANE]]}),{filter:['<',['get','c'],4],layout:{'line-cap':'round','line-join':'round'}}],
  ['pool','fill','ground',p=>({'fill-color':p.pool}),{filter:['==',['get','k'],'pool'],minzoom:13}],
  ['rail','line','road',p=>({'line-color':p.tram,'line-width':['interpolate',['linear'],['zoom'],13,1,17,2.5],'line-opacity':.55,'line-dasharray':[3,1.6]}),{filter:['>',['get','c'],7]}],
  ['edge','line','edge',p=>({'line-color':p.edge,'line-width':1.4,'line-opacity':.45,'line-dasharray':[4,3]})],
  ['ring','fill','ring',p=>({'fill-color':p.me,'fill-opacity':.13})],
  ['ringline','line','ring',p=>({'line-color':p.me,'line-width':1.6,'line-opacity':.7})],
  ['old','fill-extrusion','old',p=>({'fill-extrusion-color':p.old,'fill-extrusion-height':['get','h'],'fill-extrusion-opacity':['interpolate',['linear'],['zoom'],12.55,0,12.7,1]}),{minzoom:12.55}],
  ['blocks','fill-extrusion','blocks',()=>({'fill-extrusion-color':paint(),'fill-extrusion-height':['case',['boolean',['feature-state','off'],false],1,['get','h']],'fill-extrusion-opacity':['interpolate',['linear'],['zoom'],12.55,0,12.7,1]}),{minzoom:12.55}],
  ['cells','fill-extrusion','cells',()=>({'fill-extrusion-color':cellPaint(),'fill-extrusion-height':['get','h'],'fill-extrusion-opacity':['interpolate',['linear'],['zoom'],12.55,1,12.7,0]}),{maxzoom:12.7}],
  ['street','symbol','road',p=>({'text-color':p.quiet,'text-halo-color':p.halo,'text-halo-width':1.4}),{minzoom:14.6,filter:['all',['has','n'],['<',['get','c'],['step',['zoom'],3,15.7,4]]],layout:{'symbol-placement':'line','text-field':['get','n'],'text-font':['Atlas Medium'],'text-size':['interpolate',['linear'],['zoom'],14.6,10.5,18,14],'symbol-spacing':420,'text-max-angle':30,'text-pitch-alignment':'viewport'}}],
  ['hoods','symbol','hoods',p=>({'text-color':p.ink,'text-halo-color':p.halo,'text-halo-width':2}),{maxzoom:14.8,filter:['any',['==',['get','k'],1],['>',['zoom'],12.6]],layout:{'text-field':['get','t'],'text-font':['Atlas Bold'],'text-size':['interpolate',['linear'],['zoom'],11,11,14,14.5],'text-max-width':7,'symbol-sort-key':['get','n'],'text-padding':6}}],
  ['place','symbol','places',p=>({'text-color':p.water,'text-halo-color':p.halo,'text-halo-width':['match',['get','k'],'sea',0,1.4]}),{layout:{'text-field':['get','t'],'text-font':['Atlas Medium'],'text-size':['interpolate',['linear'],['zoom'],13,12,16,17],'text-max-width':7,'text-letter-spacing':.04}}],
  ['tram','circle','tram',p=>({'circle-color':p.halo,'circle-stroke-color':p.tram,'circle-stroke-width':2.2,'circle-radius':3.6}),{minzoom:14}],
  ['tramname','symbol','tram',p=>({'text-color':p.tram,'text-halo-color':p.halo,'text-halo-width':1.6}),{minzoom:15.2,layout:{'text-field':['get','t'],'text-font':['Atlas Medium'],'text-size':11,'text-offset':[0,1],'text-anchor':'top'}}],
  ['names','symbol','labels',p=>({'text-color':p.ink,'text-halo-color':p.halo,'text-halo-width':1.8}),{minzoom:14.8,maxzoom:15.8,layout:{'text-field':['get','name'],'text-font':['Atlas Bold'],'text-size':11.5,'text-max-width':8,'text-offset':[0,-1],'symbol-sort-key':['get','n'],'text-padding':14}}],
  ['labels','symbol','labels',p=>({'text-color':p.ink}),{layout:{'text-field':['step',['zoom'],['get','t'],16.3,['case',['==',['get','name'],''],['get','t'],['concat',['get','name'],'\n',['get','t']]]],'text-font':['Atlas Bold'],'text-size':12.5,'text-max-width':12,'icon-image':'pill','icon-text-fit':'both','icon-text-fit-padding':[2,4,2,4],'text-offset':[0,-1.6],'symbol-sort-key':['get','n'],'text-padding':5}}],
  ['saved','symbol','saved',()=>({'text-color':'#f0a500','text-halo-color':'#5a3d00','text-halo-width':1}),{layout:{'text-field':'★','text-font':['Arial Bold'],'text-size':24,'text-allow-overlap':true,'text-ignore-placement':true}}]]
function dress(){
  map.setPaintProperty('land','background-color',P().land);map.setLight({anchor:'viewport',color:'#fff',intensity:P().light,position:[1.3,210,35]})
  map.updateImage('pill',pill(P().pill))
  for(const [id,,,paint] of LAYERS)for(const [k,v] of Object.entries(paint(P())))map.setPaintProperty(id,k,v)
}
// One file holds the whole map. It is read in small ranges; a server without ranges sends it whole, once.
class Tiles{
  constructor(u){this.u=u}
  getKey(){return this.u}
  async getBytes(o,n,signal){
    if(!this.all){
      const r=await fetch(this.u,{signal,headers:{range:'bytes='+o+'-'+(o+n-1)}})
      if(r.status===206)return{data:await r.arrayBuffer()}
      if(!r.ok)throw Error('map '+r.status)
      const b=await r.arrayBuffer();this.all=b
    }
    return{data:this.all.slice(o,o+n)}
  }
}
function start(){
  const files=new pmtiles.Protocol(),src0=new Tiles(new URL('city.pmtiles'+VER,HERE).href);files.add(new pmtiles.PMTiles(src0));maplibregl.addProtocol('pmtiles',files.tile)
  map=new maplibregl.Map({container:'map',attributionControl:false,pixelRatio:Math.min(devicePixelRatio,2),canvasContextAttributes:{antialias:true},
    bounds:home,fitBoundsOptions:{padding:30},minZoom:11.05,maxZoom:19.5,maxPitch:65,maxBounds:CITY,fadeDuration:180,
    style:{version:8,sources:{city:{type:'vector',url:'pmtiles://'+src0.u}},layers:[{id:'land',type:'background',paint:{'background-color':P().land}}],light:{anchor:'viewport',color:'#fff',intensity:P().light,position:[1.3,210,35]}}})
  map.touchZoomRotate.enable();map.scrollZoom.setWheelZoomRate(1/320)
  map.on('error',e=>console.warn(e.error))
  const wait=ms=>new Promise(r=>setTimeout(r,ms))
  map.on('load',async()=>{
    await Promise.race([Promise.all(['Medium','Bold'].map(w=>document.fonts.load('24px "Atlas '+w+'"'))),wait(1500)]).catch(()=>{})
    const src=(id,data,o)=>map.addSource(id,{type:'geojson',data,...o})
    src('hoods',fc(middle))
    src('places',fc(PLACE.labels.map(([x,y,t,k])=>feat('Point',[x,y],{t,k}))))
    src('tram',fc((spots[rail]||[]).map(([t,...p])=>feat('Point',p,{t}))))
    src('labels',fc([]));src('saved',starred());src('ring',fc([]));src('cells',fc([]))
    map.addImage('pill',pill(P().pill),{pixelRatio:2,sdf:false,stretchX:[[15,25]],stretchY:[[15,25]],content:[8,6,32,34]})
    for(const [id,type,source,paint,o] of LAYERS)map.addLayer({id,type,source:TILES.includes(source)?'city':source,...(TILES.includes(source)?{'source-layer':source}:{}),paint:paint(P()),...o})
    map.setSky({'sky-color':P().sea,'horizon-color':P().land,'fog-color':P().land,'fog-ground-blend':.55,'horizon-fog-blend':.7,'sky-horizon-blend':.6})
    ready=true;show()
    const ref=preset.get('ref'),b=byId.get(ref),part=items.length&&items.length<D.length
    if(intro())raise()
    else if(b||part){fit(home,{duration:0,pitch:0});if(b)pick(b);else frame(goal?items.slice(0,20):items,!!goal)}
    else if(matchMedia('(prefers-reduced-motion:reduce)').matches)fit(home,{duration:0})
    else{map.jumpTo({center:PLACE.fly,zoom:14.4,pitch:62,bearing:-38});setTimeout(()=>{if(!sel&&!touched)fit(home,{duration:2600})},350)}
    $('map').classList.add('on')
  })
  let touched=false
  for(const e of ['mousedown','touchstart','wheel'])map.on(e,()=>{touched=true})
  map.on('dragstart',()=>follow(false));map.on('rotatestart',e=>{if(e.originalEvent)follow(false)})
  // The camera waits while a finger is on the map, otherwise it would cut a pinch short
  for(const e of ['mousedown','touchstart'])map.on(e,()=>{here.hold=Infinity})
  for(const e of ['mouseup','touchend','touchcancel'])addEventListener(e,()=>{if(here.hold===Infinity)here.hold=performance.now()+300})
  map.on('wheel',()=>{here.hold=performance.now()+500});map.on('idle',()=>{if(here.at&&!here.shapes.length){outline();aim();tellHere()}})
  const hit=e=>{const r=8,p=e.point;for(const area of [p,[[p.x-r,p.y-r],[p.x+r,p.y+r]]]){const f=map.queryRenderedFeatures(area,{layers:['labels','names','blocks']}).find(f=>D[f.properties.i??f.id].on);if(f)return D[f.properties.i??f.id]}}
  map.on('zoomend',scale)
  map.on('click',e=>{if(!ready)return;if(intro())return enter()
    const c=map.getZoom()<12.65&&map.queryRenderedFeatures(e.point,{layers:['cells']})[0];if(c&&!sel)return map.easeTo({center:e.lngLat,zoom:14.3,pitch:tilt(),offset:shift(),duration:1100})
    const w=map.queryRenderedFeatures(e.point,{layers:['hoods']})[0];if(w&&!sel){$('hood').value=HOODS[w.properties.w];update();fit(around(items));return}
    const b=hit(e);if(b){pick(b);reveal(b)}else if(sel&&small())pick(null)})
  if(matchMedia('(hover:hover)').matches)map.on('mousemove',e=>{if(ready&&!map.isMoving())map.getCanvas().style.cursor=hit(e)?'pointer':''})
}
const extras=b=>[[b.pools,T('Pool','Piscina')],[b.tennis,T('Tennis','Tenis')],[b.padel,T('Padel','Pádel')]].filter(x=>x[0]).map(([n,t])=>t+(n>1?' ×'+n:''))
// After a filter the map stays where it is if a result is in view. Otherwise it goes to the area with most results, never so far out that buildings disappear
const scale=()=>{const e=$('far');if(e)e.hidden=!map||map.getZoom()>=12.65}
const inView=b=>{const p=map.project(b.at);return p.x>0&&p.x<$('map').clientWidth-(small()?60:0)&&p.y>(small()?112:0)&&p.y<$('map').clientHeight-sheetHeight()}
const results=()=>items
function frame(items=results(),force=false){
  if(!ready)return
  if(!items.length||items.length===D.length)return
  if(!force&&!$('hood').value&&map.getZoom()>=11.05&&items.some(inView))return
  let list=items
  if(!$('hood').value&&items.length>20){const cut=k=>{const v=items.map(b=>b.at[k]).sort((a,b)=>a-b);return [v[v.length*.1|0],v[v.length*.9|0]]},[x,y]=[cut(0),cut(1)];list=items.filter(b=>b.at[0]>=x[0]&&b.at[0]<=x[1]&&b.at[1]>=y[0]&&b.at[1]<=y[1]);if(!list.length)list=items}
  const a=around(list),c=map.cameraForBounds(a,{padding:pad(),bearing:0})
  if(!c)return
  if(c.zoom>=11.6)return fit(a)
  // Too spread out for one screen: go to a result in the middle of the list, at a zoom where buildings can be seen
  const mid=k=>items.map(b=>b.at[k]).sort((p,q)=>p-q)[items.length>>1],m=[mid(0),mid(1)],near=items.reduce((p,q)=>apart(q.at,m)<apart(p.at,m)?q:p)
  fit(a,{center:near.at,zoom:12.2,offset:shift()})
}
const around=list=>list.reduce((a,b)=>[[Math.min(a[0][0],b.box[0][0]),Math.min(a[0][1],b.box[0][1])],[Math.max(a[1][0],b.box[1][0]),Math.max(a[1][1],b.box[1][1])]],[[9,99],[-9,-99]])

const HOODS=X.hoods.map(h=>norm(h).replace(/ /g,'-')||'rural')
let labelled=''
function show(){
  if(!ready)return
  cells()
  const close=new Set(here.near)
  for(const b of D){const off=!b.on,s=b===sel,n=close.has(b);if((b.wasOff||false)!==off||(b.wasSel||false)!==s||(b.wasNear||false)!==n||goal&&b.wasM!==b.m){map.setFeatureState({source:'city',sourceLayer:'blocks',id:b.i},{off,sel:s,near:n,m:b.m??0});b.wasM=b.m;b.wasOff=off;b.wasSel=s;b.wasNear=n}}
  const few=sel||here.at||items.length<=14,now=mode+(here.at?'@'+here.near.map(b=>b.i)+(sel?.id||'')+'>'+here.front?.b?.i:sel?sel.id:(goal?pack(goal):'')+items.length+'/'+(items[0]?.i)+'/'+(items.at(-1)?.i)+$('q').value)
  if(now!==labelled){labelled=now;map.getSource('labels').setData(here.at?labels([...new Set([...(sel?[sel]:[]),...(here.front?.b?[here.front.b]:[]),...here.near])],true):labels(sel?[sel]:items,mode==='match'))}
  const tops=!few&&mode==='match';map.setLayerZoomRange('labels',few||tops?0:15.8,24);map.setFilter('labels',tops?['any',['==',['get','p'],1],['>=',['zoom'],16]]:null);map.setLayoutProperty('names','visibility',few?'none':'visible');map.setFilter('names',['!=',['get','name'],''])
  map.setLayoutProperty('hoods','visibility',few?'none':'visible')
}
// Shortlist: kept in this browser, or read from a shared link (?saved=ref,ref)
const LIMIT=6,KEY='alicante-atlas.saved'+(PLACE.slug==='alicante'?'':'.'+PLACE.slug),byId=new Map(D.map(b=>[b.id,b]))
const clean=l=>[...new Set(Array.isArray(l)?l:[])].filter(id=>byId.has(id)).slice(0,LIMIT)
const shared=clean((new URLSearchParams(location.search).get('saved')||'').split(','))
let saved=[]
try{saved=clean(JSON.parse(localStorage.getItem(KEY)))}catch{}
const saveLabel=b=>saved.includes(b.id)?T('★ Saved','★ Guardado'):T('☆ Save','☆ Guardar')
const starred=()=>fc(saved.map(id=>feat('Point',byId.get(id).at)))
const tell=b=>'https://github.com/cromaniuc/alicante-map/issues/new?title='+encodeURIComponent(T('Building info: ','Datos del edificio: ')+b.addr[0]+' ('+b.id+')')+'&body='+encodeURIComponent(T('Fill in what you know. This is public, so please leave out names, flat numbers and phone numbers.\n\n- Name of the building or complex: \n- Heating (gas boiler, central, air conditioning, none): \n- Lift (yes/no, does it stop at every floor?): \n- Pool (yes/no): \n- Anything wrong on the map: \n','Rellena lo que sepas. Es público: no incluyas nombres de personas, número de piso ni teléfonos.\n\n- Nombre del edificio o urbanización: \n- Calefacción (caldera de gas, central, aire acondicionado, ninguna): \n- Ascensor (sí/no, ¿para en todas las plantas?): \n- Piscina (sí/no): \n- Algún error en el mapa: \n'))
function keep(l){
  saved=clean(l)
  try{localStorage.setItem(KEY,JSON.stringify(saved))}catch{}
  $('open').hidden=!saved.length;$('open').textContent='★ '+T('Compare','Comparar')+' ('+saved.length+')'
  for(const b of D)if(b.row)b.row.classList.toggle('kept',saved.includes(b.id))
  if(ready)map.getSource('saved').setData(starred())
  if(sel&&$('save')){$('save').textContent=saveLabel(sel);$('save').setAttribute('aria-pressed',saved.includes(sel.id))}
}
function toggle(b){
  if(saved.includes(b.id))keep(saved.filter(id=>id!==b.id))
  else if(saved.length<LIMIT)keep([...saved,b.id])
  else $('save').textContent=T('List full ('+LIMIT+')','Lista llena ('+LIMIT+')')
}
let shown=[],foreign=false
function compare(ids,fromLink=false){
  shown=ids;foreign=fromLink
  const l=ids.map(id=>byId.get(id)),dist=k=>[b=>near(k,b)[1],b=>metres(near(k,b)[1])+'<small>'+(k==='pharmacy'?'':near(k,b)[0])+'</small>',-1]
  const lines=[[T('Year built','Año'),b=>b.y,years,1],[T('Neighbourhood','Barrio'),null,b=>b.hood],[T('Beach','Playa'),b=>b.sea,b=>metres(b.sea)+'<small>'+b.beach+'</small>',-1],[T('Floors','Plantas'),null,b=>b.h||'?'],[T('Homes','Viviendas'),null,b=>b.n||kind(b)],
    [T('Pool and courts','Piscina y pistas'),null,b=>extras(b).join('<br>')||T('Not mapped','Sin datos')],
    ...(has(rail)?[[RAIL,...dist(rail)]]:[]),[T('Bus stop','Parada de autobús'),...dist('bus')],[T('Supermarket','Supermercado'),...dist('supermarket')],[T('Pharmacy','Farmacia'),...dist('pharmacy')],[T('School','Colegio'),...dist('school')],
    [T('Energy class','Clase energética'),b=>b.g||9,b=>b.g?'<i class="grade" style="background:'+GRADE[b.energy[0]]+'">'+b.energy[0]+'</i><small>'+share(b)+'</small>':T('No data','Sin datos'),-1],
    [T('Area rent','Alquiler de la zona'),null,b=>b.rent?perM(b.rent[0])+'<small>'+T('a month, ','al mes, ')+X.year+'</small>':T('No data','Sin datos')],
    [T('Area net income','Renta neta de la zona'),null,b=>b.income?euro(b.income)+'<small>'+T('per person, ','por persona, ')+X.year+'</small>':T('No data','Sin datos')]]
  $('ctitle').textContent=fromLink?T('Shared shortlist','Lista compartida'):T('Your shortlist','Tu lista')
  $('ctable').innerHTML='<table><thead><tr><td></td>'+l.map(b=>'<th scope="col"><button class="go" data-id="'+b.id+'">'+(b.name||b.addr[0])+'</button>'+(b.name?'<small>'+b.addr[0]+'</small>':'')+(fromLink?'':'<button class="drop" data-id="'+b.id+'">'+T('Remove','Quitar')+'</button>')+'</th>').join('')+'</tr></thead><tbody>'
    +lines.map(([name,val,text,dir])=>{const v=val&&l.map(val),best=v&&new Set(v).size>1?(dir>0?Math.max(...v):Math.min(...v)):null;return '<tr><th scope="row">'+name+'</th>'+l.map((b,i)=>'<td'+(best!==null&&v[i]===best?' class="best"':'')+'>'+text(b)+'</td>').join('')+'</tr>'}).join('')+'</tbody></table>'
  $('ckeep').hidden=!fromLink;$('cclear').hidden=fromLink;$('cshare').textContent=T('Copy link to this list','Copiar enlace de la lista')
  if(!$('compare').open)$('compare').showModal()
}
$('open').onclick=()=>compare(saved)
$('cclose').onclick=()=>$('compare').close()
$('compare').onclick=e=>{
  if(e.target===$('compare'))return $('compare').close()
  const id=e.target.dataset?.id;if(!id)return
  if(e.target.className==='go'){$('compare').close();const b=byId.get(id);pick(b);reveal(b)}
  else{keep(saved.filter(x=>x!==id));if(saved.length)compare(saved);else $('compare').close()}
}
$('cclear').onclick=()=>{keep([]);$('compare').close()}
$('ckeep').onclick=()=>{const all=[...new Set([...saved,...shown])];keep(all);if(all.length>LIMIT)$('ckeep').textContent=T('List full: first '+LIMIT+' kept','Lista llena: se guardan '+LIMIT);else compare(saved)}
$('cshare').onclick=async()=>{const u=location.origin+location.pathname+'?saved='+shown.join(',');try{await navigator.clipboard.writeText(u);$('cshare').textContent=T('Copied ✓','Copiado ✓')}catch{prompt(T('Copy this link','Copia este enlace'),u)}}

const has=k=>spots[k]?.length>0,rail=has('tram')?'tram':'train',RAIL=rail==='tram'?T('Tram','Tranvía'):T('Train','Tren')
function near(kind,b){return spots[kind].map(([t,...p])=>[t,apart(b.at,p)]).sort((a,b)=>a[1]-b[1])[0]}
const icon=d=>'<svg viewBox="0 0 24 24" width="20" height="20" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">'+d+'</svg>'
const ICON={year:icon('<path d="M4 20h16M6 20V9l6-4 6 4v11M10 20v-5h4v5"/>'),beach:icon('<path d="M3 13c2 0 2-1.6 4.5-1.6S10 13 12 13s2-1.6 4.5-1.6S19 13 21 13M3 18c2 0 2-1.6 4.5-1.6S10 18 12 18s2-1.6 4.5-1.6S19 18 21 18"/><circle cx="12" cy="6" r="2.4"/>'),floors:icon('<path d="M7 21V3h10v18M4 21h16M10.500 7h3M10.500 11h3M10.500 15h3"/>'),energy:icon('<path d="M13 3 6 13.500h5L10 21l8-11h-5.500z"/>')}
const folds={ask:false,report:false,near:!small(),energy:false,zone:false}
// On phones the list and the building card are sheets that are dragged up from the bottom: 0 low, 1 middle, 2 tall
function sheet(el,stops){
  const s={at:1,go(i,smooth=true){s.at=i;el.classList.toggle('still',!smooth);el.style.setProperty('--h',stops()[i]+'px');document.documentElement.style.setProperty('--sheet',Math.min(stops()[i],innerHeight*.55)+'px')},
    bind(grip){let y0,h0,moved,last
      grip.onpointerdown=e=>{if(!small())return;grip.setPointerCapture(e.pointerId);y0=e.clientY;h0=el.offsetHeight;moved=false;last=[[e.timeStamp,y0]]}
      grip.onpointermove=e=>{if(y0===undefined)return;const d=y0-e.clientY;if(Math.abs(d)>4)moved=true;if(moved){el.classList.add('still');el.style.setProperty('--h',Math.max(90,Math.min(stops()[2],h0+d))+'px');last=[...last.slice(-4),[e.timeStamp,e.clientY]]}}
      grip.onpointerup=grip.onpointercancel=e=>{if(y0===undefined)return;y0=undefined;if(!moved)return
        const [a,b]=[last[0],last.at(-1)],v=(a[1]-b[1])/Math.max(1,b[0]-a[0]),want=el.offsetHeight+v*160
        s.go(stops().map((h,i)=>[Math.abs(h-want),i]).sort((a,b)=>a[0]-b[0])[0][1])}
      grip.onclick=()=>{if(!moved&&small())s.go(s.at===2?1:2);moved=false}}}
  return s
}
const listSheet=sheet($('panel'),()=>[104,Math.round(innerHeight*.4),innerHeight-62]),cardSheet=sheet($('info'),()=>[118,Math.min(330,Math.round(innerHeight*.5)),innerHeight-62])
const level=i=>{if(small())listSheet.go(i)}
function address(b){
  const link=new URL(location.href);link.search=''
  if(b)link.searchParams.set('ref',b.id);else if($('q').value)link.searchParams.set('q',$('q').value)
  const plain=link.href;if(goal)link.searchParams.set('match',pack(goal))
  try{if(location.protocol!=='file:')history.replaceState(null,'',link)}catch{}
  return plain
}
function pick(b,move=true){
  sel=b;const link=address(b)
  document.querySelectorAll('#rows .active').forEach(x=>x.classList.remove('active'));b?.row?.classList.add('active')
  $('info').hidden=!b;document.body.classList.toggle('picked',!!b);show()
  if(!b)return level(1)
  const line=(k,label)=>{if(!has(k))return '';const [t,m]=near(k,b);return '<li><span>'+label+(t==='Pharmacy'?'':'<small>'+t+'</small>')+'</span><strong>'+metres(m)+'</strong></li>'}
  const fact=(icon,value,label)=>'<li>'+icon+'<strong>'+value+'</strong><span>'+label+'</span></li>',fold=(k,title,body)=>'<details data-k="'+k+'"'+(folds[k]?' open':'')+'><summary>'+title+'</summary>'+body+'</details>'
  const streets=[...(b.name?b.addr:b.addr.slice(1)),(b.hood?b.hood+', ':'')+PLACE.name]
  $('info').innerHTML='<button class="grab" aria-label="'+T('Resize panel','Cambiar tamaño del panel')+'"></button><div class="body"><button id="close" aria-label="'+T('Close','Cerrar')+'">×</button><h2>'+(b.name||b.addr[0])+'</h2>'+(streets.length?'<p class="place">'+streets.join('<br>')+'</p>':'')
    +(goal&&b.m>=0?why(b):'')+'<ul class="facts">'+fact(ICON.year,years(b),T('built','construido'))+fact(ICON.beach,metres(b.sea),T('to the beach','a la playa'))+fact(ICON.floors,b.h||'?',b.h===1?T('floor','planta'):T('floors','plantas'))
    +fact(ICON.energy,b.g?'<i class="grade" style="background:'+GRADE[b.energy[0]]+'">'+b.energy[0]+'</i>':'–',T('energy','energía'))+'</ul>'
    +'<p class="tags">'+[homes(b),...extras(b)].map(x=>'<span>'+x+'</span>').join('')+'</p>'
    +'<div class="acts"><button id="save" aria-pressed="'+saved.includes(b.id)+'">'+saveLabel(b)+'</button><button id="share">'+T('Copy link','Copiar enlace')+'</button><a target="_blank" rel="noopener" href="'+gps(b)+'">Google Maps</a></div>'
    +(b.n?fold('ask',T('What to ask here','Qué preguntar aquí'),askList(b)):'')+(report(b)?fold('report',T('Building report (IEEV.CV)','Informe del edificio (IEEV.CV)')+(b.report?.[1]===1?'<mark>'+T('urgent repairs','obras urgentes')+'</mark>':''),report(b)):'')+(b.n?strip():'')
    +fold('near',T('Nearby','Cerca'),'<ul>'+(b.beach?'<li><span>'+T('Beach','Playa')+'<small>'+b.beach+'</small></span><strong>'+metres(b.sea)+'</strong></li>':'')+line(rail,RAIL)+line('bus',T('Bus','Autobús'))+line('supermarket',T('Supermarket','Supermercado'))+line('pharmacy',T('Pharmacy','Farmacia'))+line('school',T('School','Colegio'))+'</ul><p>'+T('Straight-line distances.','Distancias en línea recta.')+'</p>')
    +fold('energy',T('Energy class','Clase energética'),b.g?'<ul><li><span>'+(b.energy[2]>1?T('Most common class','Clase más común'):T('Class','Clase'))+'<small>'+share(b)+'</small></span><i class="grade" style="background:'+GRADE[b.energy[0]]+'">'+b.energy[0]+'</i></li></ul><p>'+T('A home in the building can have a different class. Ask for its certificate.','Una vivienda del edificio puede tener otra clase. Pide su certificado.')+'</p>':'<p>'+T('No certificate found for this building.','No hay certificado registrado para este edificio.')+'</p>')
    +fold('zone',T('Rent and income in the area','Alquiler y renta de la zona'),'<ul>'
    +(b.rent?'<li><span>'+T('Median rent per month','Alquiler mediano al mes')+'<small>'+T('Half between ','La mitad, entre ')+perM(b.rent[1])+T(' and ',' y ')+perM(b.rent[2])+'. '+PLACE.name+': '+perM(city.rent)+'</small></span><strong>'+perM(b.rent[0])+'</strong></li>':'')
    +(b.income?'<li><span>'+T('Net income per person a year','Renta neta por persona al año')+'<small>'+PLACE.name+': '+euro(city.income)+'</small></span><strong>'+euro(b.income)+'</strong></li>':'')
    +'</ul><p>'+T('Census area, '+X.year+(b.rent?', '+b.rent[3]+' rented flats':'')+'. Rents come from existing contracts in tax returns. Asking prices today are usually higher.','Sección censal, '+X.year+(b.rent?', '+b.rent[3]+' pisos alquilados':'')+'. Alquileres de contratos vigentes declarados a Hacienda. Los anuncios actuales suelen pedir más.')+'</p>')
    +'<p class="ref"><a target="_blank" rel="noopener" href="'+cat(b)+'">Catastro '+b.id+'</a><a target="_blank" rel="noopener" href="'+tell(b)+'">'+T('Add or correct something','Añadir o corregir un dato')+'</a></p></div>'
  $('info').querySelectorAll('details').forEach(d=>d.ontoggle=()=>{folds[d.dataset.k]=d.open;if(d.open&&d.dataset.fresh!==undefined&&/ask|report/.test(d.dataset.k))once(d.dataset.k+'-opened');if(d.open&&small()&&cardSheet.at<2&&d.dataset.fresh!==undefined)cardSheet.go(2)})
  setTimeout(()=>$('info').querySelectorAll('details').forEach(d=>d.dataset.fresh=''),60)
  cardSheet.bind($('info').querySelector('.grab'));if(small())cardSheet.go(1,false)
  $('info').querySelector('.body').scrollTop=0
  $('share').onclick=async()=>{try{await navigator.clipboard.writeText(link);$('share').textContent=T('Copied ✓','Copiado ✓')}catch{$('share').textContent=T('Copy failed','No se pudo copiar')}}
  $('close').onclick=()=>pick(null);wireCard(b)
  $('save').onclick=()=>toggle(b)
  if(move)follow(false)
  if(move&&ready)map.fitBounds(b.box,{padding:small()?{top:120,bottom:sheetHeight()+34,left:30,right:30}:{top:90,bottom:110,left:$('info').offsetWidth+50,right:90},pitch:tilt(),bearing:map.getBearing(),maxZoom:17.2,duration:1100})
}
function row(b){
  if(b.row)return b.row
  const el=b.row=document.createElement('button');el.id=b.id
  el.innerHTML='<b></b>'+(b.name?'<strong>'+b.name+'</strong>':'')+b.addr.join('<br>')+'<div class="meta">'+(b.hood?b.hood+' · ':'')+homes(b)+' · '+floors(b)+T(' · beach ',' · playa a ')+metres(b.sea)+(b.pools?T(' · pool',' · piscina'):'')+(b.tennis?T(' · tennis',' · tenis'):'')+(b.padel?T(' · padel',' · pádel'):'')+'</div>'
  el.onclick=()=>pick(b);el.classList.toggle('kept',saved.includes(b.id));return tint(b)
}
function tint(b){b.row.style.setProperty('--tone',tone(b));b.row.firstChild.textContent=mode==='floors'?floors(b):mode==='year'?years(b):MODES[mode].label(b);return b.row}
// The list grows while it is scrolled, 60 records at a time
let listed=0
function grow(to=listed+60){const l=items.slice(listed,to).map(row);listed+=l.length;more.before(...l)}
function reveal(b){if(small()||!b.on)return;const at=items.indexOf(b);if(at>=listed&&at<1500)grow(at+20);b.row?.classList.add('active');if(at<listed)b.row?.scrollIntoView({block:'nearest'})}
new IntersectionObserver(e=>{if(e[0].isIntersecting&&listed<items.length)grow()},{root:$('rows'),rootMargin:'900px'}).observe($('more'))
function recolor(){
  for(const b of D)if(b.row)tint(b)
  $('legend').innerHTML=MODES[mode].stops.map(s=>'<span style="--c:'+s[1]+'">'+s[0]+'</span>').join('')+'<span class="other" style="--c:var(--other)">'+T('Before 1950','Antes de 1950')+'</span><em id="far">'+T('Zoom in to see each building','Acércate para ver cada edificio')+'</em>';scale()
  document.querySelectorAll('#color button').forEach(x=>x.setAttribute('aria-pressed',x.value===mode))
  if(ready){map.setPaintProperty('blocks','fill-extrusion-color',paint());map.setPaintProperty('cells','fill-extrusion-color',cellPaint())}
}
const ANY=5000,more=$('more')
const count=n=>ES&&n<10000?String(n):String(n).replace(/\B(?=(\d{3})+$)/g,ES?'.':',')
function update(){
  const terms=norm($('q').value).replace(/^cl\b/,'calle').replace(/^av(da)?\b/,'avenida').split(' ').filter(x=>!['de','las','los','la','del'].includes(x)),code=terms.join(''),plain=terms.filter(x=>!/^(urbanizacion|residencial|edificio)$/.test(x))
  if(plain.length)terms.splice(0,terms.length,...plain)
  const reach=+$('reach').value,[lo,hi]=$('floors').value.split('-').map(Number)
  $('reachout').textContent=reach>=ANY?T('any','cualquiera'):T('up to ','hasta ')+metres(reach);$('reach').style.setProperty('--p',(reach-200)/(ANY-200)*100+'%')
  const extra=$('extra').value
  const need=terms.map(t=>/^\d/.test(t)?' '+t+' ':' '+t),k=$('kind').selectedIndex,from=+$('year').value,w=HOODS.indexOf($('hood').value)
  for(const b of D)b.on=(!goal||b.m>=0)&&(k===0||(k===1?b.n>1:k===2?b.n===1:!b.n))&&b.y>=from&&(w<0||b.hoodAt===w)&&(reach>=ANY||b.sea<=reach)&&(!hi||b.h>=lo&&b.h<=hi)&&(!extra||b[extra]>0)
    &&(!need.length||b.words.some(x=>need.every(t=>x.includes(t)))||code.length>6&&b.id.toLowerCase().startsWith(code))
  items=D.filter(b=>b.on).sort([(a,b)=>b.h-a.h||b.n-a.n,(a,b)=>b.y-a.y,(a,b)=>a.sea-b.sea,(a,b)=>a.y-b.y,byName,(a,b)=>(a.g||9)-(b.g||9),(a,b)=>b.m-a.m||b.y-a.y||a.sea-b.sea][$('sort').selectedIndex])
  $('total').textContent=count(items.length)+(items.length===1?T(' building',' edificio'):T(' buildings',' edificios'))
  const used=['hood','year','kind','floors','extra'].filter(id=>$(id).selectedIndex>0).length+(reach<ANY?1:0)
  $('filter').dataset.n=used||'';$('apply').textContent=T('Show ','Ver ')+$('total').textContent
  const none=document.createElement('p');none.className='none';none.textContent=T('No matches. Widen the filters or reset them.','Sin resultados. Amplía los filtros o bórralos.')
  listed=0;$('rows').replaceChildren(...(items.length?[]:[none]),more);$('rows').scrollTop=0;grow(60)
  if(here.at)scan()
  if(sel&&!sel.on)pick(null);else show()
}
let queued=0
const soon=()=>{if(!queued)queued=requestAnimationFrame(()=>{queued=0;update()})}
let typing
$('q').oninput=()=>{soon();clearTimeout(typing);typing=setTimeout(()=>{if(items.length===1)pick(items[0]);else{if(sel)pick(null);fit(items.length&&$('q').value?around(items):home)}},400)}
$('reach').oninput=soon
for(const id of ['hood','year','kind','floors','extra','sort'])$(id).onchange=update
document.querySelectorAll('#color button').forEach(x=>x.onclick=()=>{mode=x.value;recolor();show()})
$('reset').onclick=()=>{$('q').value='';for(const id of ['hood','year','kind','floors','extra','sort'])$(id).selectedIndex=0;$('reach').value=ANY;if(goal)seek(null);update();pick(null);fit()}
$('plus').onclick=()=>map?.zoomIn({duration:350});$('minus').onclick=()=>map?.zoomOut({duration:350});$('all').onclick=()=>{pick(null);fit()}
listSheet.bind($('grab'))
$('filter').onclick=()=>{if(sel)pick(null);document.body.classList.add('filtering');$('apply').focus({preventScroll:true})}
$('apply').onclick=$('shade').onclick=()=>{document.body.classList.remove('filtering');frame()}
addEventListener('keydown',e=>{if(e.key==='Escape'){if(document.body.classList.contains('filtering'))$('apply').click();else if(sel&&!$('compare').open)pick(null)}})
$('q').addEventListener('focus',()=>{if(small()){if(sel)pick(null);level(1)}})
$('theme').onclick=()=>{const t=dark()?'light':'dark';document.documentElement.dataset.theme=t;try{localStorage.setItem('alicante-atlas.theme',t)}catch{};if(ready)dress()}
addEventListener('resize',()=>{if(small())(sel?cardSheet:listSheet).go((sel?cardSheet:listSheet).at,false)})
$('mode').onclick=()=>{flat=!flat;$('mode').textContent=flat?'3D':'2D';map?.easeTo({pitch:tilt(),bearing:0,duration:700})}
// Where am I: the position stays in the browser. First tap starts, a tap after moving the map centres it again, the next one stops
const gap=b=>Math.hypot(Math.max(0,Math.abs(b.at[0]-here.at[0])*87200-X.s[b.i]),Math.max(0,Math.abs(b.at[1]-here.at[1])*111000-X.s[b.i]))
function follow(on){here.follow=on;$('locate').dataset.follow=on;$('locate').setAttribute('aria-pressed',here.watch!==null)}
let said='';function say(t,b){here.best=b;if(t===said)return;said=t;$('here').hidden=!t;$('here').innerHTML=t}
function scan(){
  here.from=here.at;here.close=D.map(b=>[gap(b),b]).filter(x=>x[0]<=AROUND).sort((a,b)=>a[0]-b[0]);here.near=here.close.map(x=>x[1]).filter(b=>b.on);outline()
}
// Real outlines of the buildings around, from the map tiles, in metres from the position. Buildings before 1950 have no record (b is empty)
function outline(){
  here.shapes=[];if(!here.at||!ready)return
  const [x,y]=here.at,add=(f,b)=>{for(const poly of f.geometry.type==='Polygon'?[f.geometry.coordinates]:f.geometry.coordinates){const r=poly[0].map(p=>[(p[0]-x)*87200,(p[1]-y)*111000]);if(r.some(p=>Math.hypot(...p)<AROUND*1.5))here.shapes.push({b,r})}}
  for(const f of map.querySourceFeatures('city',{sourceLayer:'blocks',filter:['in',['id'],['literal',here.close.map(c=>c[1].i)]]}))add(f,D[f.id])
  for(const f of map.querySourceFeatures('city',{sourceLayer:'old'}))add(f,null)
  const d=new Map();for(const s of here.shapes)if(s.b)d.set(s.b,Math.min(d.get(s.b)??1e9,edge(s.r)))
  here.near.sort((a,b)=>(d.get(a)??gap(a))-(d.get(b)??gap(b)))
}
const within=r=>{let n=false;for(let i=0,j=r.length-1;i<r.length;j=i++)if((r[i][1]>0)!==(r[j][1]>0)&&0<(r[j][0]-r[i][0])*-r[i][1]/(r[j][1]-r[i][1])+r[i][0])n=!n;return n}
function edge(r){
  if(within(r))return 0
  let m=1e9;for(let i=1;i<r.length;i++){const [a,b]=r[i-1],u=r[i][0]-a,v=r[i][1]-b,t=Math.max(0,Math.min(1,-(a*u+b*v)/(u*u+v*v||1)));m=Math.min(m,Math.hypot(a+t*u,b+t*v))}
  return m
}
// First wall hit by a line from the position. A building that GPS puts you inside of is skipped
function look(deg){
  const u=Math.sin(deg*Math.PI/180),v=Math.cos(deg*Math.PI/180);let best=null
  for(const s of here.shapes){if(s.in??=within(s.r))continue
    for(let i=1;i<s.r.length;i++){const [ax,ay]=s.r[i-1],bx=s.r[i][0]-ax,by=s.r[i][1]-ay,k=u*by-v*bx;if(!k)continue
      const t=(ax*by-ay*bx)/k,w=(ax*v-ay*u)/k;if(t>0&&t<=AROUND&&w>=0&&w<=1&&(!best||t<best.m))best={b:s.b,m:t}}}
  return best
}
function aim(){
  const was=here.front;here.front=null
  if(here.compass&&here.heading!==null)for(const d of [0,-4,4,-8,8])if(here.front=look(here.heading+d))break
  if(was?.b!==here.front?.b){for(const [x,on] of [[was,false],[here.front,true]])if(x?.b)map.setFeatureState({source:'city',sourceLayer:'blocks',id:x.b.i},{front:on});show()}
}
// Direction the phone points to, flat in the hand or held up like a camera
function direction(e){
  const turn=screen.orientation?.angle??window.orientation??0
  if(e.webkitCompassHeading!==undefined)return e.webkitCompassAccuracy<0?null:(e.webkitCompassHeading+turn+360)%360
  if(!e.absolute||e.alpha===null)return null
  const [a,b,g,s]=[e.alpha,e.beta,e.gamma,turn].map(d=>d*Math.PI/180),{sin,cos}=Math
  const up=[sin(s)*(cos(a)*cos(g)-sin(a)*sin(b)*sin(g))-cos(s)*sin(a)*cos(b),sin(s)*(sin(a)*cos(g)+cos(a)*sin(b)*sin(g))+cos(s)*cos(a)*cos(b)]
  const back=[-cos(a)*sin(g)-sin(a)*sin(b)*cos(g),-sin(a)*sin(g)+cos(a)*sin(b)*cos(g)]
  return (Math.atan2(up[0]+back[0],up[1]+back[1])*180/Math.PI+360)%360
}
let turned=0,aimed=null
const diff=(a,b)=>((a-b+540)%360)-180
function onTurn(e){
  const d=direction(e);if(d===null||!here.compass)return
  const now=performance.now(),first=here.heading===null
  here.heading=first?d:(here.heading+diff(d,here.heading)*.25+360)%360
  if(!here.at||!ready||now-turned<120)return
  turned=now;face()
  if(aimed===null||Math.abs(diff(here.heading,aimed))>2){aimed=here.heading;aim();tellHere()}
  if(here.follow&&now>here.hold&&Math.abs(diff(here.heading,map.getBearing()))>1)centre(false)
}
function face(){if(!here.marker)return;here.marker.getElement().classList.toggle('faces',here.heading!==null);if(here.heading!==null)here.marker.setRotation(here.heading)}
const TURN='ondeviceorientationabsolute' in window?'deviceorientationabsolute':'deviceorientation'
function compass(on){
  clearTimeout(compass.wait);here.compass=on;$('compass').setAttribute('aria-pressed',on);removeEventListener(TURN,onTurn)
  here.heading=aimed=null;face();if(here.at)aim()
  if(on){addEventListener(TURN,onTurn);compass.wait=setTimeout(()=>{if(here.compass&&here.heading===null){compass(false);if(here.at)tellHere(T('No compass signal on this device.','Este dispositivo no da señal de brújula.'))}},3000)}
}
$('compass').onclick=async()=>{
  if(here.compass){compass(false);if(here.at){tellHere();if(here.follow)map.easeTo({center:here.at,bearing:0,pitch:tilt(),offset:shift(),duration:600})}return}
  if(sel)pick(null)
  const ask=window.DeviceOrientationEvent?.requestPermission
  if(ask){let ok;try{ok=await ask.call(DeviceOrientationEvent,true)}catch{}if(ok!=='granted')return tellHere(T('Compass is blocked. Close this tab, open the map again and allow motion access.','La brújula está bloqueada. Cierra esta pestaña, abre el mapa otra vez y permite el acceso al movimiento.'))}
  if(here.watch===null)return
  compass(true);follow(true);if(here.at)tellHere()
}
// With the compass on, the position sits lower on the screen to leave room for what is ahead
function shift(){const top=small()?112:0,bottom=small()?sheetHeight():0;return [0,(top-bottom)/2+(here.compass?(innerHeight-top-bottom)*.2:0)]}
function centre(first){
  const turn=here.compass&&here.heading!==null
  map.easeTo({center:here.at,zoom:first?17.1:map.getZoom(),...(first?{pitch:tilt()}:{}),...(turn?{bearing:here.heading,pitch:flat?0:60,easing:t=>t}:{}),offset:shift(),duration:first?1400:turn?200:700})
}
function ring(){
  const [x,y]=here.at,c=Array.from({length:65},(_,i)=>{const a=i*Math.PI/32;return [x+Math.cos(a)*AROUND/87200,y+Math.sin(a)*AROUND/111000]})
  map.getSource('ring').setData(fc([feat('Polygon',[c])]))
}
function moved({coords:c}){
  if(here.watch===null||!ready)return
  const at=[c.longitude,c.latitude],first=!here.at
  if(at[0]<CITY[0][0]||at[0]>CITY[1][0]||at[1]<CITY[0][1]||at[1]>CITY[1][1]){leave();return say(T('You are outside '+PLACE.name+'. Tap the city name to choose another one.','Estás fuera de '+PLACE.name+'. Toca el nombre de la ciudad para elegir otra.'))}
  here.at=at;here.accuracy=c.accuracy
  if(!here.marker){const el=document.createElement('div');el.className='me';here.marker=new maplibregl.Marker({element:el,rotationAlignment:'map',pitchAlignment:'viewport'}).setLngLat(at).addTo(map);face()}
  here.marker.setLngLat(at);ring()
  // GPS trembles while you stand still, so the highlighted set changes only after a few metres
  if(first||apart(at,here.from)>6){scan();aim();if(first)map.setPaintProperty('blocks','fill-extrusion-color',paint());show()}
  if(here.follow&&performance.now()>here.hold)centre(first)
  tellHere()
}
function tellHere(note){
  if(!here.at)return note&&say(note)
  const f=here.front,b=f?f.b:here.near[0],rough=here.accuracy>40?' · GPS ±'+Math.round(here.accuracy)+' m':''
  const line=note||(f?T('In front of you','Delante de ti')+' · '+Math.max(1,Math.round(f.m))+' m':T('Nearest building','Edificio más cercano')+' · '+T(here.near.length+' within '+AROUND+' m',here.near.length+' a menos de '+AROUND+' m'))+rough
  if(b)say('<b style="--tone:'+tone(b)+'">'+years(b)+'</b><span><strong>'+(b.name||b.addr[0])+'</strong><small>'+line+'</small></span>',b)
  else if(f)say('<b style="--tone:var(--other)">&lt; 1950</b><span><strong>'+T('Built before 1950 or a ruin','Anterior a 1950 o en ruina')+'</strong><small>'+line+'</small></span>')
  else say(note||T('No buildings in the list within '+AROUND+' m','Ningún edificio de la lista a menos de '+AROUND+' m')+rough)
}
function leave(){
  if(here.watch!==null)navigator.geolocation.clearWatch(here.watch)
  const turnedMap=here.compass;compass(false);$('compass').hidden=true
  here.marker?.remove();Object.assign(here,{watch:null,at:null,near:[],from:null,marker:null,shapes:[]});follow(false);say('')
  if(ready){map.getSource('ring').setData(fc([]));map.setPaintProperty('blocks','fill-extrusion-color',paint());show();if(turnedMap)map.easeTo({bearing:0,pitch:tilt(),duration:600})}
}
$('locate').onclick=()=>{
  if(!ready)return
  if(here.watch!==null){if(here.follow||!here.at)leave();else{if(sel)pick(null);follow(true);centre()}return}
  if(!navigator.geolocation)return say(T('This browser cannot share your location.','Este navegador no puede compartir tu ubicación.'))
  if(sel)pick(null)
  here.watch=navigator.geolocation.watchPosition(moved,e=>{
    if(e.code!==1&&here.at)return
    leave();say(e.code===1?T('Location is blocked. Allow it for this site in your browser settings.','La ubicación está bloqueada. Permítela para este sitio en los ajustes del navegador.'):T('Your location could not be found. Try again outdoors.','No se ha podido encontrar tu ubicación. Prueba al aire libre.'))
  },{enableHighAccuracy:true,maximumAge:2000,timeout:20000})
  $('compass').hidden=!(window.DeviceOrientationEvent&&matchMedia('(pointer:coarse)').matches)
  tally('my-location');follow(true);level(0);say(T('Finding your location…','Buscando tu ubicación…'))
}
$('here').onclick=()=>{if(here.best)pick(here.best);else if(here.watch===null)say('')}
// Opening on the front page: the city is built decade by decade, from 1950 to today, while the visitor chooses where to look
const intro=()=>document.documentElement.classList.contains('opening')
let rising=0
if(location.hash==='#map')history.replaceState(null,'',location.pathname+location.search)
const QUIET=['edge','street','tram','tramname','names','labels']
function raise(){
  const still=matchMedia('(prefers-reduced-motion:reduce)').matches,card=$('intro').getBoundingClientRect(),view=$('map').getBoundingClientRect()
  const offset=small()?[0,-card.height/2+95]:[Math.max(0,card.right-view.left)/2,190]
  map.jumpTo({center:PLACE.fly,zoom:small()?14.5:15.1,pitch:60,bearing:-38});map.panBy(offset.map(v=>-v),{duration:0})
  QUIET.forEach(id=>map.getLayer(id)&&map.setLayoutProperty(id,'visibility','none'))
  if(small())$('grow').style.bottom=card.height+10+'px'
  if(still)return
  const stops=MODES.year.stops,ids=stops.map((s,i)=>'rise'+i)
  stops.forEach(([,color,from=0],i)=>map.addLayer({id:ids[i],type:'fill-extrusion',source:'city','source-layer':'blocks',filter:['all',['>=',['get','y'],from],['<',['get','y'],stops[i+1]?.[2]??9999]],paint:{'fill-extrusion-color':color,'fill-extrusion-height':['get','h'],'fill-extrusion-opacity':0,'fill-extrusion-opacity-transition':{duration:900}}},'street'))
  map.setLayoutProperty('blocks','visibility','none')
  const end=()=>{cancelAnimationFrame(rising);rising=0;if(map.getLayer('blocks'))map.setLayoutProperty('blocks','visibility','visible');setTimeout(()=>ids.forEach(id=>map.getLayer(id)&&map.removeLayer(id)),60);$('grow').classList.remove('on')}
  raise.end=end
  const go=()=>{
    if(!intro())return end()
    const t0=performance.now(),LONG=7000,NOW=new Date().getFullYear();let done=-1;$('grow').classList.add('on')
    map.easeTo({bearing:12,duration:48000,easing:t=>t})
    const tick=now=>{const t=Math.min(1,(now-t0)/LONG),y=Math.round(1950+t*(NOW-1950));$('grow').textContent=y
      while(done<stops.length-1&&y>=(stops[done+1][2]??1950)){done++;map.setPaintProperty(ids[done],'fill-extrusion-opacity',1)}
      if(t<1)rising=requestAnimationFrame(tick);else setTimeout(()=>{if(rising)end()},1500)}
    rising=requestAnimationFrame(tick)
  }
  Promise.race([new Promise(r=>map.once('idle',r)),new Promise(r=>setTimeout(r,4000))]).then(go)
}
function enter(){
  if(!intro())return
  raise.end?.();$('intro').classList.add('leaving');setTimeout(()=>{document.documentElement.classList.remove('opening');level(1)},small()?320:0)
  if(ready){QUIET.forEach(id=>map.getLayer(id)&&map.setLayoutProperty(id,'visibility','visible'));map.stop();fit(home,{duration:2600})}
}
$('intro').onclick=e=>{const a=e.target.closest('[data-city]');if(!a)return;tally('city-'+a.dataset.city);if(a.dataset.here!==undefined){e.preventDefault();enter()}}
$('introfind').onclick=()=>{enter();$('find').click()}
addEventListener('keydown',e=>{if(e.key==='Escape')enter()})
$('city').onclick=()=>$('cities').showModal()
$('cities').onclick=e=>{if(e.target===$('cities')||e.target.closest('[data-here],#citiesclose')){e.preventDefault();$('cities').close()}}

// Find my building: every building with homes gets 0 to 100. A "must" removes the ones that fail, "important" counts three times "nice to have".
// A near miss loses a little, unknown data is left out of the score
const MUST=9,NOW=new Date().getFullYear(),less=x=>Math.max(0,Math.min(1,x))
const railAt=b=>b.rail??=has(rail)?near(rail,b)[1]:Infinity
const WISH={
  y:{name:T('Built from','Construido desde'),from:[1960,1970,1980,1990,2000,2010,2015,2020],text:v=>v,at:1990,w:3,
    rate:(b,v)=>less(1-(v-b.y)/25),why:(b,v)=>b.y>=v?T('Built ','Construido en ')+years(b):T('Built ','Construido en ')+years(b)+', '+(v-b.y)+(v-b.y===1?T(' year short',' año antes'):T(' years short',' años antes'))},
  b:{name:T('To the beach','A la playa'),from:[200,300,500,1000,1500,2000,3000,5000],text:v=>T('up to ','hasta ')+metres(v),at:1000,w:3,
    rate:(b,v)=>less(1-(b.sea-v)/Math.max(1000,v)),why:(b,v)=>T('Beach ','Playa a ')+metres(b.sea)+(b.sea>v?', '+metres(b.sea-v)+T(' over',' de más'):'')},
  p:{name:T('Pool','Piscina'),from:[1],text:()=>T('has one','que tenga'),at:1,w:1,rate:b=>b.pools?1:0,why:b=>b.pools?T('Pool','Piscina'):T('No pool on the map','Sin piscina en el mapa')},
  f:{name:T('Height','Altura'),from:['1-3','1-5','4-8','6-99','10-99'],text:v=>{const [a,z]=v.split('-');return a==1?T('up to '+z+' floors','hasta '+z+' plantas'):z==99?T(a+' floors or more',a+' plantas o más'):a+'–'+z+T(' floors',' plantas')},at:'1-5',w:0,
    rate:(b,v)=>{const [a,z]=v.split('-').map(Number);return b.h?less(1-Math.max(a-b.h,b.h-z,0)/5):null},why:b=>floors(b)[0].toUpperCase()+floors(b).slice(1)},
  e:{name:T('Energy class','Clase energética'),from:[1,2,3,4,5],text:v=>T('','')+'ABCDE'[v-1]+(v>1?T(' or better',' o mejor'):''),at:4,w:0,
    rate:(b,v)=>b.g?less(1-(b.g-v)/3):null,why:b=>b.g?T('Energy class ','Clase energética ')+b.energy[0]:T('Energy class unknown','Clase energética desconocida')},
  t:{name:RAIL,from:[300,500,1000,1500],text:v=>T('up to ','hasta ')+metres(v),at:500,w:0,rate:(b,v)=>less(1-(railAt(b)-v)/1000),why:(b,v)=>RAIL+T(' ',' a ')+metres(railAt(b))+(railAt(b)>v?', '+metres(railAt(b)-v)+T(' over',' de más'):'')},
  r:{name:T('Urgent repairs','Obras urgentes'),from:[1],text:()=>T('none pending','ninguna pendiente'),at:1,w:0,rate:b=>b.report?b.report[1]===1?0:b.report[1]===3?null:1:NOW-b.y>50?null:1,
    why:b=>b.report?b.report[1]===1?T('Urgent repairs pending','Obras urgentes pendientes'):b.report[1]===3?T('Urgent repairs: state unknown','Obras urgentes: estado desconocido'):T('No urgent repairs pending','Sin obras urgentes pendientes'):NOW-b.y>50?T('No building report found','Sin informe del edificio localizado'):T('Under 50 years old, no report due','Menos de 50 años, sin informe obligatorio')}}
if(!has(rail))delete WISH.t
const HOMES=[[T('Flats','Pisos'),b=>b.n>1],[T('Houses','Casas'),b=>b.n===1],[T('Flats or houses','Pisos o casas'),b=>b.n>0]]
const WKEY='alicante-atlas.match';let goal=null
const pack=g=>[g.k,...Object.entries(g.w).filter(([,x])=>x[1]).map(([k,[v,w]])=>k+'.'+v+'.'+w)].join('_')
function unpack(s){
  const [k,...l]=String(s||'').split('_'),g={k:+k,w:{}};if(!HOMES[g.k])return null
  for(const p of l){const [id,v,w]=p.split('.'),c=WISH[id],val=c?.from.find(x=>String(x)===v);if(c&&val!==undefined&&[1,3,MUST].includes(+w))g.w[id]=[val,+w]}
  return Object.keys(g.w).length?g:null
}
function rate(g){
  const l=Object.entries(g.w)
  for(const b of D){
    b.m=-1;if(!HOMES[g.k][1](b))continue
    let sum=0,all=0,ok=true
    for(const [k,[v,w]] of l){const r=WISH[k].rate(b,v);if(r===null)continue;if(w===MUST&&r<1){ok=false;break}const x=w===MUST?3:w;sum+=r*x;all+=x}
    if(ok)b.m=all?Math.round(sum/all*100):0
  }
}
const why=b=>'<section class="why"><h3><b style="--tone:'+matchTone(b.m)+'">'+b.m+'</b>'+T('out of 100 for what you want','de 100 según lo que buscas')+'</h3><ul>'+Object.entries(goal.w).map(([k,[v]])=>{const r=WISH[k].rate(b,v);return '<li class="'+(r===null?'na':r===1?'yes':r>0?'near':'no')+'">'+WISH[k].why(b,v)+'</li>'}).join('')+'</ul></section>'
const matchTone=m=>MODES.match.stops.reduce((c,s)=>s[2]===undefined||m>=s[2]?s[1]:c,'')
function form(g){
  const pickd=g||{k:0,w:Object.fromEntries(Object.entries(WISH).filter(([,c])=>c.w).map(([k,c])=>[k,[c.at,c.w]]))}
  const W=[[0,T('Any','Da igual')],[1,T('Nice to have','Estaría bien')],[3,T('Important','Importante')],[MUST,T('Must','Obligatorio')]]
  $('wishes').innerHTML='<label class="homes"><span>'+T('Looking for','Busco')+'</span><select id="wk">'+HOMES.map(([n],i)=>'<option value="'+i+'"'+(i===pickd.k?' selected':'')+'>'+n+'</option>').join('')+'</select></label>'
    +Object.entries(WISH).map(([k,c])=>{const [v,w]=pickd.w[k]||[c.at,0];return '<div class="wish" data-k="'+k+'" data-w="'+w+'"><span>'+c.name+'</span>'+(c.from.length>1?'<select class="val" aria-label="'+c.name+'">'+c.from.map(x=>'<option value="'+x+'"'+(x===v?' selected':'')+'>'+c.text(x)+'</option>').join('')+'</select>':'<em>'+c.text(v)+'</em>')
      +'<div class="ws" role="group" aria-label="'+c.name+'">'+W.map(([x,n])=>'<button type="button" value="'+x+'" aria-pressed="'+(x===w)+'">'+n+'</button>').join('')+'</div></div>'}).join('')
  preview()
}
function read(){const g={k:+$('wk').value,w:{}};for(const el of document.querySelectorAll('.wish')){const k=el.dataset.k,w=+el.dataset.w,s=el.querySelector('.val');if(w)g.w[k]=[s?WISH[k].from[s.selectedIndex]:1,w]}return Object.keys(g.w).length?g:null}
function preview(){
  const g=read();$('wgo').disabled=!g;if(!g)return $('wgo').textContent=T('Choose what matters','Elige qué te importa')
  rate(g);const l=D.filter(b=>b.m>=0),top=l.filter(b=>b.m>=80).length;if(goal)rate(goal)
  $('wgo').textContent=l.length?T('Show ','Ver ')+count(l.length)+(l.length===1?T(' building',' edificio'):T(' buildings',' edificios'))+(top?T(', '+count(top)+' score 80+',', '+count(top)+' con 80+'):''):T('None fits every must','Ninguno cumple todo lo obligatorio');$('wgo').disabled=!l.length
}
function seek(g,move=true){
  goal=g;if(g){rate(g);try{localStorage.setItem(WKEY,pack(g))}catch{}}
  document.body.classList.toggle('matching',!!g);$('find').setAttribute('aria-pressed',!!g);$('bymatch').hidden=!g;$('best').hidden=$('best').disabled=!g
  if(g){mode='match';$('sort').value='match'}else{if(mode==='match')mode='year';if($('sort').value==='match')$('sort').selectedIndex=0}
  address(sel);recolor();update();if(sel)pick(sel,false)
  if(g&&move){$('rows').scrollTop=0;frame(items.slice(0,20),true)}
}
$('find').onclick=()=>{let old=goal;if(!old)try{old=unpack(localStorage.getItem(WKEY))}catch{};form(old);$('woff').hidden=!goal;$('wshare').textContent=T('Copy link','Copiar enlace');$('match').showModal();once('find-opened')}
$('wishes').onclick=e=>{const b=e.target.closest('.ws button');if(!b)return;const el=b.closest('.wish');el.dataset.w=b.value;el.querySelectorAll('.ws button').forEach(x=>x.setAttribute('aria-pressed',x===b));preview()}
$('wishes').onchange=preview
$('wgo').onclick=()=>{const g=read();if(!g)return;$('match').close();if(sel)pick(null);seek(g);tally('find-my-building')}
$('woff').onclick=()=>{$('match').close();seek(null)}
$('mclose').onclick=()=>$('match').close()
$('match').onclick=e=>{if(e.target===$('match'))$('match').close()}
$('wshare').onclick=async()=>{const g=read();if(!g)return;const u=location.origin+location.pathname+'?match='+pack(g);try{await navigator.clipboard.writeText(u);$('wshare').textContent=T('Copied ✓','Copiado ✓')}catch{prompt(T('Copy this link','Copia este enlace'),u)}}

// Building evaluation report (IEEV.CV): due by 31 December of the year after the building turns 50, then every 10 years (Decreto 53/2018)
const reportUrls=(()=>{let p;return()=>p??=load('reports.json').catch(()=>({}))})()
function report(b){
  if(!b.n&&!b.report)return ''
  const r=b.report,due=b.y+51,li=(a,small,v)=>'<li><span>'+a+(small?'<small>'+small+'</small>':'')+'</span><strong>'+v+'</strong></li>'
  if(!r)return '<p>'+(NOW>due?T('This building is over 50 years old, so it should have an evaluation report (IEEV.CV). None was found in the public registry under its cadastral reference.','Este edificio tiene más de 50 años, así que debería tener el informe de evaluación (IEEV.CV). No aparece ninguno en el registro público con su referencia catastral.')
    :T('Its first evaluation report (IEEV.CV) is due by 31 December '+due+', the year after it turns 50.','Su primer informe de evaluación (IEEV.CV) debe presentarse como tarde el 31 de diciembre de '+due+', el año siguiente a cumplir 50.'))+'</p>'
  const some=r[5]>1?T('in at least one staircase','en al menos una escalera'):''
  return '<ul>'+li(T('Report registered','Informe registrado'),r[4]?T('Covers only part of the building','Cubre solo una parte del edificio'):'',T('until ','hasta ')+r[0])
    +li(T('Urgent repairs','Obras urgentes'),r[1]===1?some:'',r[1]===0?T('none','ninguna'):r[1]===2?T('done','hechas'):(r[2]?r[2]+' ':'')+(r[1]===1?T('pending',r[2]===1?'pendiente':'pendientes'):T('listed',r[2]===1?'anotada':'anotadas')))
    +li(T('Repairs in the medium term','Obras a medio plazo'),r[3]&&r[5]>1?some:'',r[3]?r[5]>1?T('yes','sí'):r[3]:T('none','ninguna'))+'</ul><p><a id="official" target="_blank" rel="noopener" hidden>'+T('Open the official record','Abrir la ficha oficial')+'</a> '+T('State recorded in the registry on 2 January 2027. Repairs may have been done since.','Estado según el registro a 2 de enero de 2027. Puede que ya se hayan hecho obras.')+'</p>'
}
// What to ask at a viewing, chosen from the year and the data of each building. [key, question in English, question in Spanish, reason in English, reason in Spanish]
function questions(b){
  const q=[],add=(...x)=>q.push(x),r=b.report,age=NOW-b.y,flats=b.n>1
  if(r&&r[1]===1)add('works','Have the urgent repairs in the building report been done? How much is left to pay?','¿Se han hecho ya las obras urgentes del informe IEEV.CV? ¿Cuánto queda por pagar?','The registry lists urgent repairs as pending.','El registro indica obras urgentes sin ejecutar.')
  else if(r)add('report','Can I see the building report (IEEV.CV) and the repairs it asks for?','¿Me pueden enseñar el informe IEEV.CV y las obras que pide?','There is a registered report, valid until '+r[0]+'.','Hay un informe registrado, válido hasta '+r[0]+'.')
  else if(age>50)add('report','Does the building have its evaluation report (IEEV.CV)? What repairs does it ask for?','¿Tiene el edificio el informe de evaluación (IEEV.CV)? ¿Qué obras pide?','Mandatory over 50 years of age, then every 10. None was found in the public registry.','Obligatorio con más de 50 años y cada 10. No aparece en el registro público.')
  if(flats&&b.h>=3)add('lift','Is there a lift? What year is it from, and does it stop at every floor?','¿Hay ascensor? ¿De qué año es y para en todas las plantas?','There is no public data on lifts.','No hay datos públicos sobre ascensores.')
  if(b.y<=1980)add('structure','Has the structure been checked for weak cement (aluminosis)?','¿Se ha revisado la estructura por si hay aluminosis?','Aluminous cement was used in beams from the 1950s to the 1970s.','Entre los años 50 y 70 se usó cemento aluminoso en vigas.')
  if(b.y<=2002)add('asbestos','Is there any asbestos left in pipes, roof or water tanks?','¿Queda amianto (uralita) en bajantes, cubierta o depósitos?',b.y<=1984?'Spain banned it in 2002. It is most likely in buildings up to 1984.':'Spain banned it in 2002.',b.y<=1984?'España lo prohibió en 2002. Es más probable en edificios hasta 1984.':'España lo prohibió en 2002.')
  if(b.y<=2007)add('insulation','Have the walls been insulated or the windows changed?','¿Se ha aislado la fachada o se han cambiado las ventanas?',b.y<=1980?'Designed before or around the first thermal rules, from 1979.':'Designed before the stricter energy rules of 2006 took hold.',b.y<=1980?'Proyectado antes o en torno a la primera norma térmica, de 1979.':'Anterior a las normas de energía más exigentes, de 2006.')
  if(age<=10)add('defects','Are there any building defects claimed or waiting to be repaired?','¿Hay defectos de obra reclamados o pendientes de reparar?','By law, builders answer for structural damage for 10 years.','Por ley, los constructores responden 10 años por daños estructurales.')
  add('heating','What heating does the home have: gas boiler, air conditioning or none?','¿Qué calefacción tiene la vivienda: caldera de gas, aire acondicionado o ninguna?','There is no public data on heating.','No hay datos públicos sobre la calefacción.')
  if(flats)add('fees','How much is the monthly community fee? Are any extra payments approved?','¿Cuánto es la cuota de comunidad? ¿Hay derramas aprobadas?',b.pools?'The pool is paid for by everyone.':'Extra payments pay for repairs.',b.pools?'La piscina la pagan todos los vecinos.':'Las derramas pagan las obras.')
  if(flats)add('debts','Is the home up to date with the community? Can I see the certificate?','¿Está la vivienda al corriente con la comunidad? ¿Me enseñan el certificado?','The home you buy answers for the seller\'s community debts from this year and the three before.','La vivienda responde de las deudas del vendedor con la comunidad: este año y los tres anteriores.')
  add('energy','Can I see the energy certificate?','¿Me enseñan el certificado energético?',b.g?'Most common class in the building: '+b.energy[0]+'. The seller must provide it.':'The seller must provide it.',b.g?'Clase más común del edificio: '+b.energy[0]+'. El vendedor debe entregarlo.':'El vendedor debe entregarlo.')
  return q
}
const AKEY='alicante-atlas.asked';let asked={}
try{asked=JSON.parse(localStorage.getItem(AKEY))||{}}catch{}
const askList=b=>'<ol class="ask">'+questions(b).map(([k,en,es,w1,w2])=>'<li><label><input type="checkbox" value="'+k+'"'+(asked[b.id]?.includes(k)?' checked':'')+'><span>'+T(en,es)+(ES?'':'<i lang="es">'+es+'</i>')+'<small>'+T(w1,w2)+'</small></span></label></li>').join('')+'</ol><button id="askcopy">'+T('Copy the open questions in Spanish','Copiar las preguntas pendientes')+'</button><p>'+T('The year shows a risk, not a defect. This list does not replace a surveyor or a lawyer.','El año indica un riesgo, no un defecto. Esta lista no sustituye a un técnico ni a un abogado.')+'</p>'
function wireCard(b){
  const a=$('official');if(a)reportUrls().then(u=>{if(u[b.id]){a.href='https://gesiee.gva.es/gesiee/consultacarto.aspx?datos='+u[b.id];a.hidden=false}})
  $('info').querySelectorAll('.ask input').forEach(x=>x.onchange=()=>{const l=new Set(asked[b.id]||[]);x.checked?l.add(x.value):l.delete(x.value);if(l.size)asked[b.id]=[...l];else delete asked[b.id];try{localStorage.setItem(AKEY,JSON.stringify(asked))}catch{}})
  const c=$('askcopy');if(c)c.onclick=async()=>{const t='Hola, me interesa una vivienda en '+(b.name?b.name+', ':'')+(X.a[b.i]?b.addr[0]+', ':'')+PLACE.name+'. ¿Me puede responder a estas preguntas?\n\n'+questions(b).filter(([k])=>!asked[b.id]?.includes(k)).map(([,,es],i)=>(i+1)+'. '+es).join('\n')
    try{await navigator.clipboard.writeText(t);c.textContent=T('Copied ✓','Copiado ✓')}catch{prompt(T('Copy this text','Copia este texto'),t)}tally('copy-questions')}
}
// Price test: nothing is sold and nothing is locked. It counts who opens the offer and what they answer, without an address or a name
const OKEY='alicante-atlas.offer',OFFER=true;let answered=null,seen=new Set()
try{answered=localStorage.getItem(OKEY)}catch{}
const once=name=>{if(!seen.has(name)){seen.add(name);tally(name)}}
const strip=()=>OFFER?'<button type="button" class="offer"><span>'+T('Free while we test','Gratis durante la prueba')+'</span><b>'+T('Planned: €9.99','Previsto: 9,99 €')+'</b></button>':''
function offer(){
  if(!answered)once('offer-opened')
  const done=!!answered;$('oask').hidden=done;$('othanks').hidden=!done;if(!$('offer').open)$('offer').showModal()
}
document.addEventListener('click',e=>{if(e.target.closest('.offer'))offer()})
$('oclose').onclick=()=>$('offer').close()
$('offer').onclick=e=>{
  if(e.target===$('offer')||e.target.closest('#oback'))return $('offer').close()
  const b=e.target.closest('[data-answer]');if(!b||answered)return
  answered=b.dataset.answer;try{localStorage.setItem(OKEY,answered)}catch{}
  once('offer-'+answered);$('oask').hidden=true;$('othanks').hidden=false;$('oback').focus()
}
$('wstrip').innerHTML=strip()
// Links can preset filters, for example ?year=2015&reach=500&floors=8-99&color=beach
const preset=new URLSearchParams(location.search)
$('q').value=preset.get('q')||''
for(const id of ['hood','year','kind','floors','extra']){const v=preset.get(id);if(v&&[...$(id).options].some(o=>o.value===v))$(id).value=v}
if(+preset.get('reach')>=200)$('reach').value=preset.get('reach')
if(MODES[preset.get('color')])mode=preset.get('color')
const asks=unpack(preset.get('match'));if(asks)seek(asks,false)
recolor();update();keep(saved);level(1)
if(shared.length)compare(shared,true)
try{start()}catch(e){console.warn(e);$('map').innerHTML='<p class="nomap">'+T('This browser cannot draw the 3D map. The list and filters still work.','Este navegador no puede mostrar el mapa 3D. La lista y los filtros sí funcionan.')+'</p>'}
