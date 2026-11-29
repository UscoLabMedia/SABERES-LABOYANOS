/* carrera.js — carrera de chivas por el Anillo Turístico del Sur (Nivel 2).
   La chiva avanza sola. El jugador cambia de carril y usa turbo.
   Carga frágil de 3 piezas, bidones de combustible que llenan el tanque del turbo,
   4 paradas y meta en Pitalito.
   De 1 a 4 jugadores en red (red.js): el anfitrión simula; los invitados envían carril y turbo y reciben el estado.
   Requiere Three.js r128, papel.js, guardado.js y red.js. Gancho de prueba: window.__r. */
(() => {
'use strict';
const $ = s => document.querySelector(s);
const clamp = (v, a, b) => Math.max(a, Math.min(b, v));
function fail(m){ document.body.insertAdjacentHTML('beforeend', `<div class="fallback">${m}</div>`); }
if (typeof THREE === 'undefined' || !window.Papel || !window.Guardado){ fail('No se pudo cargar el motor 3D. Revisa la conexión y recarga la página.'); return; }
const { S, save, Sound, cutout, D, texFrom, paperMat, boxMesh, mk, fiber } = Papel;
document.documentElement.classList.toggle('big-text', S.text === 'grande');
const touch = matchMedia('(pointer: coarse)').matches;
const reduced = !!S.motion || matchMedia('(prefers-reduced-motion: reduce)').matches;
Papel.avisoGirar();
Papel.pantallaCompleta('abajo');

let PROG = Guardado.progreso();
if (!PROG.taller2 && (location.hash !== '#prueba' || location.search.includes('exigir'))){
  location.replace('finca.html?nivel=2'); return;
}
const saveProg = () => Guardado.guardar(PROG);
const yo = () => ({ slot:0, nombre:Guardado.perfil().nombre, avatar:Guardado.perfil().avatar || 'muneco' });
let lob = null;   // sala en red (red.js); null = un solo jugador
const mySlot = () => lob ? lob.slot : 0;

/* ---------------- Reglas ajustables ---------------- */
const R = {
  carriles: 3, anchoCarril: 3.2, anchoVia: 10.6,
  segundos: 170, turbo: 1.8, turboDura: 1.6, tanques: 5,
  carga: 3, invulnerable: 1.15, choqueLento: .52,
  bidonPuntos: 10, cercaPuntos: 4, cuenta: 3,
  estrellas: [0, 3, 2, 1, 0]
};
const CAB = ['#9bb83a','#3f9bd1','#e8872b','#8a5ac0','#c0262c','#f2c94c'];
const CUERPO = ['#c0262c','#2f6bd1','#2f8a5a','#f2b21c','#8a5ac0','#e8872b'];
const FRANJA = ['#f2b21c','#2f6bd1','#f4efe3','#2f8a5a'];
const TEXTOS = ['Pitalito','Timaná','Laboyos','Huila'];
const CARGAS = ['Colores','Tierra','Frías'];
const DEF = { cab:CAB[0], cuerpo:CUERPO[0], franja:FRANJA[0], texto:TEXTOS[0], carga:0 };
let DIS = Object.assign({}, DEF, PROG.chiva || {});

/* ---------------- Ruta: un solo sentido por el Anillo ---------------- */
const CTRL = [
  [0,0,20],[0,0,-170],[45,0,-360],[190,0,-500],[390,0,-545],[575,0,-465],
  [690,0,-300],[795,0,-170],[965,0,-220],[1095,0,-390],[1170,0,-610],
  [1300,0,-790],[1515,0,-840],[1720,0,-745],[1840,0,-555],[2015,0,-440],
  [2240,0,-485],[2415,0,-625],[2500,0,-825],[2710,0,-895],[2925,0,-830],
  [3095,0,-660],[3270,0,-635]
];
const curve = new THREE.CatmullRomCurve3(CTRL.map(p => new THREE.Vector3(p[0],p[1],p[2])), false, 'catmullrom', .24);
const LEN = curve.getLength();
R.velBase = LEN / R.segundos;
const U = [new THREE.Vector3(), new THREE.Vector3(), new THREE.Vector3(), new THREE.Vector3()];
function sample(s, lat = 0, out = new THREE.Vector3()){
  const t = clamp(s / LEN, 0, 1);
  curve.getPointAt(t, out);
  curve.getTangentAt(t, U[0]);
  U[1].set(-U[0].z, 0, U[0].x).normalize();
  return out.addScaledVector(U[1], lat);
}
function headingAt(s){
  curve.getTangentAt(clamp(s / LEN, 0, 1), U[0]);
  return Math.atan2(U[0].x, U[0].z);
}
function rightAt(s, out = new THREE.Vector3()){
  curve.getTangentAt(clamp(s / LEN, 0, 1), U[0]);
  return out.set(-U[0].z, 0, U[0].x).normalize();
}
const STOPS = [
  { name:'Pitalito', s:0, kind:'start' },
  { name:'Laguna Guaitipán', s:LEN * .20, kind:'stop' },
  { name:'San Agustín', s:LEN * .40, kind:'stop' },
  { name:'Isnos', s:LEN * .60, kind:'stop' },
  { name:'Saladoblanco', s:LEN * .80, kind:'stop' },
  { name:'Pitalito', s:LEN, kind:'finish' }
];
const AI_NAMES = ['Don Eliécer','Doña Marlene','Yeison'];
const AI_DESIGNS = [
  { cab:'#3f9bd1', cuerpo:'#2f6bd1', franja:'#f4efe3', texto:'San Agustín', carga:1 },
  { cab:'#e8872b', cuerpo:'#2f8a5a', franja:'#f2b21c', texto:'Isnos', carga:2 },
  { cab:'#f2c94c', cuerpo:'#8a5ac0', franja:'#f4efe3', texto:'Saladoblanco', carga:0 }
];

/* ---------------- Escena ---------------- */
const canvas = $('#scene');
let renderer;
try { renderer = new THREE.WebGLRenderer({ canvas, antialias:true, powerPreference:'high-performance' }); }
catch (e){ fail('Este navegador no puede mostrar gráficos 3D (WebGL).'); return; }
renderer.outputEncoding = THREE.sRGBEncoding;
renderer.toneMapping = THREE.ACESFilmicToneMapping;
renderer.toneMappingExposure = 1.05;
renderer.shadowMap.enabled = true;
renderer.shadowMap.type = S.quality === 'alta' ? THREE.PCFSoftShadowMap : THREE.BasicShadowMap;
const scene = new THREE.Scene();
scene.background = new THREE.Color('#c0d0c1');
scene.fog = new THREE.Fog('#c0d0c1', 135, 390);
const camera = new THREE.PerspectiveCamera(50, 1, .1, 900);
scene.add(new THREE.HemisphereLight('#fff2d8', '#4e5a36', .82));
const sun = new THREE.DirectionalLight('#ffdcaa', 1.18);
sun.position.set(-16, 28, 18); sun.castShadow = true;
sun.shadow.mapSize.set(1024, 1024); sun.shadow.radius = 3; sun.shadow.bias = -.0007;
Object.assign(sun.shadow.camera, { left:-34, right:34, top:30, bottom:-24, near:1, far:110 });
sun.shadow.camera.updateProjectionMatrix();
scene.add(sun, sun.target);

const groundTex = (() => {
  const c = mk(512,512), g = c.getContext('2d');
  g.fillStyle = '#91a765'; g.fillRect(0,0,512,512);
  for (let i=0;i<90;i++){
    const x = Math.random()*512, y = Math.random()*512, r = 25+Math.random()*85;
    const gr = g.createRadialGradient(x,y,0,x,y,r);
    gr.addColorStop(0, Math.random()<.5 ? 'rgba(65,96,48,.3)' : 'rgba(202,211,146,.23)');
    gr.addColorStop(1, 'rgba(0,0,0,0)'); g.fillStyle = gr; g.fillRect(x-r,y-r,r*2,r*2);
  }
  g.globalAlpha = .55; fiber(g,512,512,.7); g.globalAlpha = 1;
  return texFrom(c, [28,28]);
})();
const ground = new THREE.Mesh(new THREE.PlaneGeometry(4600,4600), new THREE.MeshStandardMaterial({ map:groundTex, color:'#ffffff', roughness:1 }));
ground.rotation.x = -Math.PI/2; ground.position.set(1500, -.16, -450); ground.receiveShadow = true; scene.add(ground);

function strip(offset, width, y, mat, dash = false, dashLen = 3, gapLen = 5){
  const pos = [], uv = [], idx = []; let n = 0;
  const put = (s, lat) => {
    const p = sample(s, offset + lat, new THREE.Vector3());
    pos.push(p.x, y, p.z); uv.push(lat < 0 ? 0 : 1, s / 14);
    return n++;
  };
  if (!dash){
    const steps = Math.max(30, Math.ceil(LEN / 4));
    let prevL = put(0, -width/2), prevR = put(0, width/2);
    for (let i=1;i<=steps;i++){
      const s = LEN * i / steps, l = put(s, -width/2), r = put(s, width/2);
      idx.push(prevL,prevR,l, prevR,r,l); prevL=l; prevR=r;
    }
  } else {
    for (let s=0;s<LEN;s+=dashLen+gapLen){
      const e = Math.min(LEN, s+dashLen);
      const a = put(s,-width/2), b = put(s,width/2), c = put(e,-width/2), d = put(e,width/2);
      idx.push(a,b,c, b,d,c);
    }
  }
  const geo = new THREE.BufferGeometry();
  geo.setAttribute('position', new THREE.Float32BufferAttribute(pos,3));
  geo.setAttribute('uv', new THREE.Float32BufferAttribute(uv,2));
  geo.setIndex(idx); geo.computeVertexNormals();
  mat.side = THREE.DoubleSide;
  const mesh = new THREE.Mesh(geo, mat); mesh.receiveShadow = true; scene.add(mesh); return mesh;
}

/* ---------------- Decorado de papel ---------------- */
const cache = {};
const cut = (k,w,h,fn,edge) => cache[k] || (cache[k] = cutout(w,h,fn,edge));
// El lienzo se dibuja con la proporción del tablero (ratio = ancho/alto) para que el texto no salga estirado.
function signTex(title, sub, bg = '#efe3c6', fg = '#2a1c11', ratio = 4){
  const W = 1024, H = Math.round(W / ratio);
  const c = mk(W,H), g = c.getContext('2d'), marco = Math.max(6, H * .058);
  g.fillStyle = bg; g.fillRect(0,0,W,H);
  g.strokeStyle = '#6b4224'; g.lineWidth = marco;
  g.strokeRect(marco*.55, marco*.55, W - marco*1.1, H - marco*1.1);
  g.fillStyle = fg; g.textAlign = 'center'; g.textBaseline = 'middle';
  g.font = `800 ${Math.round(H*.42)}px "Alegreya SC", Georgia, serif`; g.fillText(title, W/2, sub ? H*.4 : H*.5);
  if (sub){ g.font = `italic 600 ${Math.round(H*.164)}px Alegreya, Georgia, serif`; g.fillStyle = '#6b5640'; g.fillText(sub, W/2, H*.8); }
  return texFrom(c);
}
const SIGNS = [];
// Letreros: 'portal' va cruzado sobre la vía y mira a la chiva que llega; 'zona' va a un lado y mira a la vía.
// `postes` (alto en metros) le añade los dos postes pegados al tablero: el letrero queda de una sola pieza.
function signMesh(tex, w, h, s, lat, y, tipo = 'portal', postes = 0){
  const mat = new THREE.MeshStandardMaterial({ map:tex, side:THREE.DoubleSide, roughness:.92, metalness:0 });
  const m = new THREE.Mesh(new THREE.PlaneGeometry(w,h), mat);
  const p = sample(s, lat);
  let rotY, normal;
  if (tipo === 'portal'){
    const T = curve.getTangentAt(clamp(s / LEN, 0, 1), U[0]);
    rotY = Math.atan2(-T.x, -T.z);          // normal opuesta al avance: se lee al llegar
    normal = new THREE.Vector3(-T.x, 0, -T.z).normalize();
    p.addScaledVector(T, -.3);              // apenas delante de los postes del portal
  } else {
    const rr = rightAt(s), dir = lat < 0 ? 1 : -1;
    rotY = Math.atan2(rr.x * dir, rr.z * dir);   // normal hacia la carretera
    normal = new THREE.Vector3(Math.sin(rotY), 0, Math.cos(rotY));
    if (postes) p.addScaledVector(normal, .19); // el tablero va justo delante de sus postes
  }
  if (postes){
    const lado = new THREE.Vector3(Math.cos(rotY), 0, -Math.sin(rotY)), sep = Math.max(.45, w/2 - .18);
    [-sep, sep].forEach(x => {
      const post = boxMesh(.32, postes, .32, paperMat('#8a5a32'));
      post.position.copy(p).addScaledVector(lado, x).addScaledVector(normal, -.19);
      post.position.y = -.1; scene.add(post);
    });
  }
  m.position.set(p.x, y, p.z); m.rotation.y = rotY; m.castShadow = true;
  m.userData.s = s; m.userData.tipo = tipo; SIGNS.push(m); scene.add(m); return m;
}
function gate(stop){
  const isEnd = stop.kind === 'finish';
  // rotation.y = headingAt alinea el eje X del grupo con el ancho de la vía (antes iba girado y los postes caían en diagonal).
  const g = new THREE.Group(); g.position.copy(sample(stop.s,0)); g.rotation.y = headingAt(stop.s);
  const side = R.anchoVia/2 + 1.25, alto = 5.35;
  [-side, side].forEach(x => {
    const post = boxMesh(.42, alto, .42, paperMat(isEnd ? '#2a1c11' : '#8a5a32'));
    post.position.x = x; g.add(post);
  });
  scene.add(g);
  // El tablero se clava sobre los dos postes: cubre todo el ancho del portal y se apoya en sus puntas.
  const ancho = side*2 + .5, altoTab = isEnd ? 2.3 : 1.9, yBorde = 4.6;
  signMesh(signTex(isEnd ? 'META' : stop.name,
    isEnd ? 'Pitalito · La Ruta de la Chiva' : 'Anillo Turístico del Sur',
    isEnd ? '#f6eedb' : '#efe3c6', '#2a1c11', ancho/altoTab),
    ancho, altoTab, stop.s, 0, yBorde + altoTab/2, 'portal');
  if (isEnd) checker(stop.s - 1.2);
}
function checker(s){
  const h = headingAt(s);
  for (let row=0;row<2;row++) for (let i=0;i<14;i++){
    const lat = -R.anchoVia/2 + .42 + i*.76, fwd = s + (row-.5)*.78;
    const q = sample(fwd,lat), m = new THREE.Mesh(new THREE.BoxGeometry(.72,.035,.72), paperMat((i+row)%2 ? '#2a1c11' : '#fbf7ee'));
    m.position.set(q.x,.065,q.z); m.rotation.y = -h; m.receiveShadow = true; scene.add(m);
  }
}
STOPS.filter(s => s.kind !== 'start').forEach(gate);
checker(.8);

/* Postes y árboles para sentir la velocidad. */
const postGeo = new THREE.BoxGeometry(.13,1.25,.13), postMat = paperMat('#f8f0db');
const bandGeo = new THREE.BoxGeometry(.16,.18,.16), bandMat = paperMat('#c8101e');
const posts = new THREE.InstancedMesh(postGeo, postMat, 480), bands = new THREE.InstancedMesh(bandGeo, bandMat, 480);
const dummy = new THREE.Object3D();
for (let i=0;i<480;i++){
  const s = LEN * i / 479, side = i%2 ? 1 : -1, p = sample(s, side*(R.anchoVia/2+.65));
  dummy.position.set(p.x,.62,p.z); dummy.rotation.y = -headingAt(s); dummy.updateMatrix();
  posts.setMatrixAt(i, dummy.matrix);
  dummy.position.y = .98; dummy.updateMatrix(); bands.setMatrixAt(i, dummy.matrix);
}
posts.instanceMatrix.needsUpdate = true; bands.instanceMatrix.needsUpdate = true;
scene.add(posts, bands);

const DECOR = [];   // props con userData.s: se apagan los que quedan lejos
const treeCuts = [
  cut('treeA',320,340,D.tree()),
  cut('treeB',320,340,D.tree(['#c9752f','#a85a24','#e09a3c'])),
  cut('treeC',320,340,D.tree(['#4f7d3a','#2f5a2c','#5e8f45'])),
  cut('platanera',320,380,D.plantain()),
  cut('cafeto',320,340,D.coffee()),
  cut('cerca',460,200,D.fence())
];
const cardMats = new Map();
function paperCard(c, height){
  let mat = cardMats.get(c);
  if (!mat){
    mat = new THREE.MeshStandardMaterial({ map:texFrom(c), alphaTest:.5, side:THREE.DoubleSide, roughness:.92, metalness:0 });
    cardMats.set(c, mat);
  }
  const w = height * c.width / c.height;
  const geo = new THREE.PlaneGeometry(w, height); geo.translate(0, height/2, 0);
  const m = new THREE.Mesh(geo, mat);
  m.castShadow = true; m.receiveShadow = true;
  m.customDepthMaterial = new THREE.MeshDepthMaterial({ depthPacking:THREE.RGBADepthPacking, map:mat.map, alphaTest:.5 });
  return m;
}
/* ---------------- Paisajes de las 5 zonas del Anillo ---------------- */
// Referencias del sur del Huila: valle cafetero de Pitalito, humedal de la laguna,
// estatuas de piedra de San Agustín, cañón y saltos de Isnos y jardín de Saladoblanco.
// Paleta de cada zona. OJO con el cielo: los colores que van a los uniformes llegan
// al shader como valores lineales (las texturas sí se decodifican de sRGB, los colores
// no) y el tone mapping ACES los levanta, así que 'alto' se elige invirtiendo ese
// camino: el hex de aquí es oscuro a propósito y en pantalla se ve como '#9dc0d2'.
// 'bruma' no se invierte: es también el color de la niebla (scene.fog), así el borde
// del domo y el fondo del suelo pasan por el mismo camino y se funden sin costura.
const ZONES = [
  { id:'pitalito', to:.20, nombre:'Valle de Laboyos', aviso:'Valle de Laboyos: café de Pitalito',
    alto:'#3770a3', bruma:'#e8f0dd', suelo:'#f1f5e0', sol:'#ffe0a8' },
  { id:'laguna', to:.40, nombre:'Laguna Guaitipán', aviso:'Laguna Guaitipán: juncos, agua y garzas',
    alto:'#366c92', bruma:'#e4efeb', suelo:'#e9f0e4', sol:'#ffeecb' },
  { id:'sanagustin', to:.60, nombre:'San Agustín', aviso:'San Agustín: estatuas de piedra entre montañas',
    alto:'#3c6c87', bruma:'#e7ede4', suelo:'#e9ecdc', sol:'#fff0cf' },
  { id:'isnos', to:.80, nombre:'Isnos', aviso:'Isnos: el cañón y los saltos de agua',
    alto:'#3c5ea4', bruma:'#e5edf2', suelo:'#e7ecdf', sol:'#f3f0e2' },
  { id:'saladoblanco', to:1.02, nombre:'Saladoblanco', aviso:'Saladoblanco: el jardín del Huila',
    alto:'#3f706e', bruma:'#edf3dc', suelo:'#f2f6e0', sol:'#ffe6b5' }
];
function zoneAt(s){ const f = clamp(s / LEN, 0, 1); return ZONES.find(z => f < z.to) || ZONES[ZONES.length-1]; }
function zonaIni(id){ const i = ZONES.findIndex(z => z.id === id); return (i <= 0 ? 0 : ZONES[i-1].to) * LEN; }
function zonaFin(id){ return Math.min(LEN, ZONES.find(q => q.id === id).to * LEN); }

/* Recortes de papel propios de cada paisaje. */
const floresCut = cut('flores', 340, 300, (g,w,h) => {
  const cols = ['#d83a5a','#f2a51c','#7a4bc0','#e0662b','#f4f0e0'];
  g.lineCap = 'round';
  for (let i=0;i<7;i++){
    const x = w*(.1 + .13*i), top = h*(.18 + (i%3)*.12);
    g.strokeStyle = '#35682f'; g.lineWidth = w*.022;
    g.beginPath(); g.moveTo(x,h); g.quadraticCurveTo(x + w*.02, h*.6, x, top); g.stroke();
    g.fillStyle = '#4f8a3a'; g.beginPath(); g.ellipse(x + w*.03, h*.62, w*.035, h*.05, .6, 0, 7); g.fill();
    g.fillStyle = cols[i%5];
    for (let k=0;k<6;k++){ const a = k/6*Math.PI*2; g.beginPath(); g.ellipse(x + Math.cos(a)*w*.042, top + Math.sin(a)*h*.042, w*.036, h*.03, a, 0, 7); g.fill(); }
    g.fillStyle = '#f7d34a'; g.beginPath(); g.arc(x, top, w*.022, 0, 7); g.fill();
  }
}, 3);
const juncoCut = cut('juncos', 300, 380, (g,w,h) => {
  g.lineCap = 'round';
  for (let i=0;i<14;i++){
    const x = w*(.06 + .066*i), lean = (i%2 ? 1 : -1)*w*.03;
    g.strokeStyle = i%3 ? '#3f7034' : '#54843a'; g.lineWidth = w*.02;
    g.beginPath(); g.moveTo(x,h); g.quadraticCurveTo(x+lean, h*.5, x+lean*2.4, h*(.06 + (i%4)*.06)); g.stroke();
    g.fillStyle = '#7a5a2c'; g.beginPath(); g.ellipse(x+lean*2.4, h*(.05 + (i%4)*.06), w*.02, h*.055, 0, 0, 7); g.fill();
  }
}, 3);
const garzaCut = cut('garza', 240, 320, (g,w,h) => {
  g.strokeStyle = '#4a4038'; g.lineWidth = w*.012;
  g.beginPath(); g.moveTo(w*.46,h*.72); g.lineTo(w*.44,h); g.moveTo(w*.54,h*.72); g.lineTo(w*.56,h); g.stroke();
  g.fillStyle = '#f7f3e6';
  g.beginPath(); g.ellipse(w*.5,h*.62,w*.2,h*.11,0,0,7); g.fill();
  g.lineWidth = w*.06; g.strokeStyle = '#f7f3e6';
  g.beginPath(); g.moveTo(w*.52,h*.58); g.quadraticCurveTo(w*.66,h*.5,w*.56,h*.34); g.stroke();
  g.beginPath(); g.arc(w*.55,h*.3,w*.07,0,7); g.fill();
  g.fillStyle = '#e0a43a'; g.beginPath(); g.moveTo(w*.6,h*.3); g.lineTo(w*.78,h*.33); g.lineTo(w*.6,h*.35); g.fill();
  g.fillStyle = '#2a1c11'; g.beginPath(); g.arc(w*.57,h*.28,w*.012,0,7); g.fill();
  g.fillStyle = '#cfd8d2'; g.beginPath(); g.ellipse(w*.44,h*.63,w*.09,h*.07,-.5,0,7); g.fill();
}, 4);
const cascadaCut = cut('cascada', 300, 640, (g,w,h) => {
  g.fillStyle = '#586456'; g.beginPath(); g.moveTo(0,0); g.lineTo(w*.64,0); g.lineTo(w*.72,h*.34); g.lineTo(w*.6,h); g.lineTo(0,h); g.closePath(); g.fill();
  g.fillStyle = '#6d7a68'; g.beginPath(); g.moveTo(0,h*.18); g.lineTo(w*.7,h*.3); g.lineTo(w*.62,h*.44); g.lineTo(0,h*.34); g.closePath(); g.fill();
  g.fillStyle = '#7f8c78'; g.beginPath(); g.moveTo(0,h*.55); g.lineTo(w*.68,h*.6); g.lineTo(w*.6,h*.74); g.lineTo(0,h*.7); g.closePath(); g.fill();
  const grad = g.createLinearGradient(0,0,0,h);
  grad.addColorStop(0,'#ffffff'); grad.addColorStop(.65,'#dcecec'); grad.addColorStop(1,'#a9c9cc');
  g.fillStyle = grad; g.beginPath(); g.moveTo(w*.26,0); g.lineTo(w*.5,0);
  g.quadraticCurveTo(w*.56,h*.5,w*.62,h*.92); g.lineTo(w*.42,h*.92); g.quadraticCurveTo(w*.36,h*.5,w*.26,0); g.fill();
  g.strokeStyle = 'rgba(255,255,255,.85)'; g.lineWidth = w*.012;
  [.32,.38,.44].forEach(x => { g.beginPath(); g.moveTo(w*x,h*.05); g.quadraticCurveTo(w*(x+.05),h*.5,w*(x+.07),h*.86); g.stroke(); });
  g.fillStyle = '#ffffff'; for (let i=0;i<12;i++){ g.beginPath(); g.arc(w*(.33 + (i%6)*.03), h*(.9 + (i%2)*.035), w*.03, 0, 7); g.fill(); }
  g.fillStyle = '#3f6a30'; for (let i=0;i<6;i++){ g.beginPath(); g.ellipse(w*(.06+i*.09), h*.08, w*.05, h*.04, 0, 0, 7); g.fill(); }
  g.fillStyle = '#2f5228'; for (let i=0;i<4;i++){ g.beginPath(); g.ellipse(w*(.1+i*.12), h*.16, w*.04, h*.03, 0, 0, 7); g.fill(); }
}, 4);
/* ---------- Cielo y cordilleras de fondo ---------- */
// El cielo se pinta en un domo que sigue a la cámara: azul arriba y bruma cálida
// al ras del horizonte. Pasa por el mismo tone mapping y la misma codificación de
// color que los materiales, así la bruma del fondo se funde con la del suelo.
const SKY = {
  uAlto:   { value: new THREE.Color(ZONES[0].alto) },
  uBruma:  { value: new THREE.Color(ZONES[0].bruma) },
  uSol:    { value: new THREE.Color('#ffedd0') },
  uSolDir: { value: new THREE.Vector3(-.46, .72, .52).normalize() }
};
const sky = new THREE.Mesh(new THREE.SphereGeometry(840, 32, 18), new THREE.ShaderMaterial({
  uniforms: SKY, side: THREE.BackSide, depthWrite: false, fog: false,
  vertexShader: `varying vec3 vDir;
    void main(){ vDir = normalize(position); gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0); }`,
  fragmentShader: `uniform vec3 uAlto; uniform vec3 uBruma; uniform vec3 uSol; uniform vec3 uSolDir;
    varying vec3 vDir;
    void main(){
      vec3 d = normalize(vDir);
      float t = smoothstep(0.015, 0.34, max(d.y, 0.0));
      vec3 c = mix(uBruma, uAlto, t);
      // halo del sol: cerrado, para que no lave el azul de todo el cielo
      c += uSol * pow(max(dot(d, uSolDir), 0.0), 28.0) * 0.07;
      gl_FragColor = vec4(c, 1.0);
      #include <tonemapping_fragment>
      #include <encodings_fragment>
    }`
}));
sky.frustumCulled = false; sky.renderOrder = -30; scene.add(sky);

// Cordillera lejana pintada en un panorama de 360° sobre otro domo que también
// viaja con la cámara. Antes eran anillos de geometría alrededor de todo el
// Anillo: al quedar hasta a 3 km del ojo los cortaba el plano lejano de la
// cámara y se veían como paredes con bordes rectos. Al ser un dibujo continuo y
// siempre a 780 m no hay huecos, ni cortes, ni montañas flotando.
const cerros = (function(){
  const w = 2048, h = 1024, c = mk(w, h), g = c.getContext('2d');
  const ecuador = h * .5;                     // línea del horizonte en el panorama
  const suelo = ecuador + 26;                 // la base muere justo bajo la bruma
  // Tres cordilleras: la del fondo más clara y desdibujada, la de adelante más
  // definida. Las frecuencias enteras cierran los 360° sin costura, y la onda
  // lenta (k=2) hace que en unos rumbos haya picos y en otros lomas bajas.
  const capas = [
    { col:'#c2d2ce', borde:'rgba(255,255,255,.45)', alpha:.50, alto:78, base:6, blur:.8,
      freqs:[[3,.34],[7,.24],[16,.16],[33,.14],[67,.12]], fases:[2.1,5.4,1.1,3.7,.6], rizo:[101,.18,2.7] },
    { col:'#9db6b0', borde:'rgba(255,255,255,.38)', alpha:.66, alto:56, base:5, blur:.7,
      freqs:[[3,.38],[9,.24],[19,.16],[41,.12],[73,.10]], fases:[4.3,1.7,6.1,2.9,5.2], rizo:[113,.16,5.1] },
    { col:'#7f9a94', borde:'rgba(255,255,255,.30)', alpha:.82, alto:40, base:4, blur:.6,
      freqs:[[2,.40],[6,.26],[13,.16],[29,.10],[61,.08]], fases:[1.2,3.9,5.5,.8,4.4], rizo:[97,.14,.9] }
  ];
  capas.forEach(cp => {
    const lc = mk(w, h), lg = lc.getContext('2d');
    lg.beginPath(); lg.moveTo(0, suelo);
    for (let x=0; x<=w; x+=2){
      const u = x / w * Math.PI * 2;
      // (1 - |sen|) da picos y valles; los pesos suman 1 y el .24 de base deja
      // cordillera continua entre los picos, sin huecos hasta el suelo. El rizo de
      // frecuencia alta (.18) mantiene ondulada la loma baja: sin él, los valles de
      // la onda lenta se veían como mesetas planas en vez de montañas.
      let perfil = 0;
      cp.freqs.forEach(([k,peso], i) => { perfil += peso * (1 - Math.abs(Math.sin(u*k + cp.fases[i]))); });
      perfil += cp.rizo[1] * (1 - Math.abs(Math.sin(u*cp.rizo[0] + cp.rizo[2])));
      const env = .40 + .60 * (1 - Math.abs(Math.sin(u*2 + cp.fases[0])));
      lg.lineTo(x, ecuador + cp.base - cp.alto * env * (.24 + .76*perfil));
    }
    lg.lineTo(w, suelo); lg.closePath();
    lg.fillStyle = cp.col; lg.fill();
    // filo de papel claro en la cresta, como el resto de los recortes del juego
    lg.strokeStyle = cp.borde; lg.lineWidth = 3; lg.stroke();
    // un desenfoque mínimo quita el escalonado de la silueta sin volverla niebla
    g.filter = `blur(${cp.blur}px)`;
    g.globalAlpha = cp.alpha;
    g.drawImage(lc, 0, 0);
  });
  g.filter = 'none'; g.globalAlpha = 1;
  // La base se disuelve en la bruma del horizonte, sin línea dura: las lomas nacen
  // del vapor igual que el suelo se pierde en la niebla. El desvanecido empieza a
  // 16 px (2,8°) sobre el ecuador y borra del todo justo bajo la línea del horizonte,
  // así no queda ni corte recto ni franja gris pegada al suelo.
  const fade = g.createLinearGradient(0, ecuador - 16, 0, ecuador + 2);
  fade.addColorStop(0, 'rgba(0,0,0,0)'); fade.addColorStop(1, 'rgba(0,0,0,1)');
  g.globalCompositeOperation = 'destination-out';
  g.fillStyle = fade; g.fillRect(0, ecuador - 16, w, suelo - ecuador + 16);
  g.globalCompositeOperation = 'source-over';
  const m = new THREE.Mesh(new THREE.SphereGeometry(780, 64, 32), new THREE.MeshBasicMaterial({
    map: texFrom(c), side: THREE.BackSide, transparent: true, depthWrite: false, fog: false
  }));
  m.frustumCulled = false; m.renderOrder = -20; scene.add(m); return m;
})();
/* ---------- Ayudas de colocación ---------- */
function rotLado(s, lat){ const rr = rightAt(s), dir = lat < 0 ? 1 : -1; return Math.atan2(rr.x*dir, rr.z*dir); }
function rotFrente(s){ const T = curve.getTangentAt(clamp(s / LEN, 0, 1), U[3]); return Math.atan2(-T.x, -T.z); }
function decorCard(c, s, lat, h, zona){
  const m = paperCard(c, h), p = sample(s, lat);
  m.position.set(p.x, 0, p.z); m.rotation.y = rotFrente(s);   // de frente a la chiva que llega
  m.userData.s = s; m.userData.zona = zona; DECOR.push(m); scene.add(m); return m;
}
function decorProp(g, s, lat, rotY, zona, y = 0){
  const p = sample(s, lat);
  g.position.set(p.x, y, p.z); g.rotation.y = rotY;
  g.traverse(o => { if (o.isMesh){ o.castShadow = true; o.receiveShadow = true; } });
  g.userData.s = s; g.userData.zona = zona; DECOR.push(g); scene.add(g); return g;
}
function casaMesh(ancho, color, techo){
  const g = new THREE.Group(), m = paperMat, w = ancho || 3.2;
  const pared = boxMesh(w, 2.15, w*.78, m(color)); g.add(pared);
  const tejado = new THREE.Mesh(new THREE.ConeGeometry(w*.84, w*.34, 4), m(techo || '#a84a2a'));
  tejado.position.y = 2.15 + w*.17; tejado.rotation.y = Math.PI/4; g.add(tejado);
  const puerta = boxMesh(.42,.92,.08,m('#5b3b22')); puerta.position.set(-w*.18, 0, w*.40); g.add(puerta);
  const ventana = boxMesh(.36,.36,.08,m('#f4efe3')); ventana.position.set(w*.2, 1.12, w*.40); g.add(ventana);
  const alero = boxMesh(w*1.06,.1,w*.86,m('#f6eedb')); alero.position.y = 2.12; g.add(alero);
  return g;
}
function patioMesh(){
  const g = new THREE.Group();
  const borde = boxMesh(3.9,.07,3.9,paperMat('#8a5a32')); g.add(borde);
  const base = boxMesh(3.5,.1,3.5,paperMat('#c9a978')); base.position.y = .02; g.add(base);
  for (let i=0;i<3;i++){ const fila = boxMesh(3.0,.03,.18,paperMat('#4a3220')); fila.position.set(0,.12,-.85+i*.85); g.add(fila); }
  return g;
}
function estatuaMesh(i){
  const g = new THREE.Group(), stone = paperMat(i%2 ? '#4a4e42' : '#41453a'), dark = paperMat('#242820'), moss = paperMat('#456034');
  const base = boxMesh(2.0,.45,1.7,stone); g.add(base);
  const cuerpo = boxMesh(1.15,2.0,.85,stone); cuerpo.position.y = .45; g.add(cuerpo);
  const banda = boxMesh(1.2,.22,.9,dark); banda.position.y = 1.15; g.add(banda);
  const cabeza = boxMesh(.82,.82,.78,stone); cabeza.position.y = 2.45; g.add(cabeza);
  const cara = boxMesh(.5,.14,.06,dark); cara.position.set(0,2.72,.4); g.add(cara);
  const nariz = boxMesh(.14,.3,.18,stone); nariz.position.set(0,2.6,.44); g.add(nariz);
  const boca = boxMesh(.3,.08,.06,dark); boca.position.set(0,2.48,.41); g.add(boca);
  const orejaI = boxMesh(.16,.3,.1,stone); orejaI.position.set(-.48,2.45,.1); g.add(orejaI);
  const orejaD = boxMesh(.16,.3,.1,stone); orejaD.position.set(.48,2.45,.1); g.add(orejaD);
  const brazoI = boxMesh(.22,1.0,.26,stone); brazoI.position.set(-.66,1.2,.15); g.add(brazoI);
  const brazoD = boxMesh(.22,1.0,.26,stone); brazoD.position.set(.66,1.2,.15); g.add(brazoD);
  if (i%3 === 0){ const colmillo = boxMesh(.1,.26,.08,dark); colmillo.position.set(.14,2.34,.4); g.add(colmillo); }
  if (i%3 === 0){ const gorro = boxMesh(1.0,.26,.92,stone); gorro.position.y = 3.2; g.add(gorro); }
  if (i%2 === 0){ const musgo = boxMesh(.55,.14,.5,moss); musgo.position.set(-.32,.45,.28); g.add(musgo); }
  return g;
}
function monticulo(r, col){
  const g = new THREE.Group();
  const m = new THREE.Mesh(new THREE.SphereGeometry(r, 16, 8, 0, Math.PI*2, 0, Math.PI/2), paperMat(col || '#6f8a4e'));
  m.scale.y = .32; m.position.y = -.2; g.add(m);
  return g;
}
function rocaMesh(w, h, d, col){
  const m = new THREE.Mesh(new THREE.DodecahedronGeometry(.5, 1), paperMat(col || '#8b8a7e'));
  m.scale.set(w/1.05, h/1.05, d/1.05);
  m.rotation.set(.22, .6, .08);
  return m;
}
const waterMat = new THREE.MeshStandardMaterial({ color:'#4f8496', roughness:.28, metalness:.08 });
const waterShine = new THREE.MeshStandardMaterial({ color:'#cfe6e4', roughness:.4, metalness:0, transparent:true, opacity:.35 });
function lagunaDisco(s, lat, r, zona, orilla = true){
  const g = new THREE.Group();
  const agua = new THREE.Mesh(new THREE.CircleGeometry(r, 26), waterMat);
  agua.rotation.x = -Math.PI/2; agua.position.y = .02; g.add(agua);
  if (orilla){
    const aro = new THREE.Mesh(new THREE.RingGeometry(r*.88, r*1.07, 26), paperMat('#c9b98a'));
    aro.rotation.x = -Math.PI/2; aro.position.y = .03; g.add(aro);
  }
  const brillo = new THREE.Mesh(new THREE.CircleGeometry(r*.45, 20), waterShine);
  brillo.rotation.x = -Math.PI/2; brillo.position.set(r*.2,.04,-r*.15); g.add(brillo);
  return decorProp(g, s, lat, 0, zona);
}
function canaveral(s, lat, zona){
  const g = new THREE.Group();
  const base = boxMesh(7,1.3,2.6,paperMat('#6f8a3a')); g.add(base);
  for (let i=-3;i<=3;i++){ const t = boxMesh(.22,1.6,2.5,paperMat(i%2 ? '#8a9c46' : '#5f7a32')); t.position.set(i*.95,0,0); g.add(t); }
  return decorProp(g, s, lat, rotLado(s, lat), zona);
}
function parche(s, lat, r, col, zona){
  const g = new THREE.Group();
  const m = new THREE.Mesh(new THREE.CircleGeometry(r, 16), paperMat(col));
  m.rotation.x = -Math.PI/2; m.position.y = .012; m.receiveShadow = true; g.add(m);
  return decorProp(g, s, lat, 0, zona);
}
const PARCHE = {
  pitalito:['#a9bf72','#8fae5c','#c3c98a','#7f9c55'],
  laguna:['#9dbb92','#b4c99c','#8fa98a','#c6d3ad'],
  sanagustin:['#94a86a','#7f965c','#aab786','#6f8a55'],
  isnos:['#8aa06a','#9cae78','#7d9460','#b0bd8c'],
  saladoblanco:['#a8c176','#c1cf8d','#94b364','#d3d9a2']
};
/* ---------- Pitalito: valle cafetero, fincas y patios de secado ---------- */
(function paisajePitalito(){
  const z = ZONES[0], a = zonaIni('pitalito'), b = zonaFin('pitalito'), orilla = R.anchoVia/2;
  for (let i=0, s=a+10; s<b-12; s+=22, i++){
    const side = i%2 ? 1 : -1;
    decorCard(treeCuts[4], s, side*(orilla + 2.8), 2.3 + (i%3)*.3, z.id);
    decorCard(treeCuts[4], s+3, side*(orilla + 5.8), 2.1 + (i%2)*.35, z.id);
    decorCard(treeCuts[4], s+6.5, side*(orilla + 8.9), 2.0, z.id);
    if (i%2 === 0) decorCard(treeCuts[3], s+12, -side*(orilla + 4.4), 3.6, z.id);
    if (i%3 === 1) decorCard(treeCuts[0], s+16, side*(orilla + 13), 4.4 + (i%2)*1.1, z.id);
  }
  [a+52, a+250, a+470, a+690].forEach((s,i) => {
    if (s > b-40) return;
    const side = i%2 ? 1 : -1;
    decorProp(casaMesh(4.2, ['#f4efe3','#e8d7b4','#f6e7cf','#efe3c6'][i%4], i%2 ? '#a84a2a' : '#8a5a32'), s, side*12, rotLado(s, side*12), z.id);
    if (i%2 === 0) decorProp(patioMesh(), s+8.5, side*15, rotLado(s+8.5, side*15), z.id);
    decorCard(treeCuts[2], s-7, -side*(orilla + 7), 4.6, z.id);
  });
  for (let s=a+30; s<b-24; s+=42) decorCard(treeCuts[5], s, (Math.round(s/42)%2 ? 1 : -1)*(orilla + 3.1), 1.5, z.id);
})();
/* ---------- Laguna Guaitipán: espejo de agua, juncos y garzas ---------- */
(function paisajeLaguna(){
  const z = ZONES[1], a = zonaIni('laguna'), b = zonaFin('laguna'), m = (a+b)/2, orilla = R.anchoVia/2;
  lagunaDisco(m-100, 34, 22, z.id);
  lagunaDisco(m+10, 38, 26, z.id);
  lagunaDisco(m+130, 34, 22, z.id);
  for (let i=0, s=a+14; s<b-14; s+=13, i++){
    decorCard(juncoCut, s, orilla + 8 + (i%3)*1.6, 2.4 + (i%2)*.35, z.id);
    if (i%3 === 0) decorCard(juncoCut, s+4, orilla + 5.4, 2.1, z.id);
    if (i%4 === 1) decorCard(treeCuts[2], s+8, -(orilla + 7.5), 4.6 + (i%3)*.8, z.id);
  }
  [a+80, a+210, a+340].forEach((s,i) => decorCard(garzaCut, s, orilla + 6.2 + (i%2)*2.4, 1.6, z.id));
  decorProp(casaMesh(3.6,'#d9b98e','#8a5a32'), a+60, 17, rotLado(a+60,17), z.id);
  for (let i=0, s=a+50; s<b-20; s+=40, i++) decorProp(rocaMesh(2.6,1.1,2.2,'#9a9a8c'), s, orilla + 4 + (i%2)*3, .6, z.id);
})();
/* ---------- San Agustín: estatuas de piedra, montículos y bosque alto ---------- */
(function paisajeSanAgustin(){
  const z = ZONES[2], a = zonaIni('sanagustin'), b = zonaFin('sanagustin'), orilla = R.anchoVia/2;
  for (let i=0, s=a+46; s<b-24; s+=56, i++){
    const side = i%2 ? 1 : -1, lat = side*(orilla + 3.4);
    decorProp(monticulo(4.6, i%2 ? '#587440' : '#4f6b3a'), s, lat, 0, z.id);
    const est = estatuaMesh(i); est.scale.setScalar(i%3 === 0 ? 1.45 : 1.2);
    decorProp(est, s, lat, rotFrente(s), z.id, .8);
    if (i%2 === 0){ const otra = estatuaMesh(i+1); otra.scale.setScalar(1.1);
      decorProp(otra, s+10, -side*(orilla + 6.5), rotFrente(s+10), z.id); }
  }
  for (let i=0, s=a+30; s<b-20; s+=38, i++){
    decorCard(treeCuts[2], s, (i%2 ? 1 : -1)*(orilla + 8), 5.4 + (i%3)*1.2, z.id);
    if (i%3 === 0) decorProp(rocaMesh(1.3, 3.2, 1.3, '#7c7e72'), s+14, (i%2 ? -1 : 1)*(orilla + 2.6), .3, z.id);
  }
  const sd = a + (b-a)*.42;
  decorProp((() => {
    const g = new THREE.Group(), m = paperMat('#7c7e72');
    [-1.5,1.5].forEach(x => { const p = boxMesh(.7,3.0,.8,m); p.position.x = x; g.add(p); });
    const d = boxMesh(3.8,.6,1.0,m); d.position.y = 3.0; g.add(d); return g;
  })(), sd, -9.5, rotLado(sd, -9.5), z.id);
})();
/* ---------- Isnos: cañón del Magdalena, saltos de agua y caña panelera ---------- */
(function paisajeIsnos(){
  const z = ZONES[3], a = zonaIni('isnos'), b = zonaFin('isnos'), orilla = R.anchoVia/2;
  for (let i=0, s=a+18; s<b-8; s+=14, i++){
    lagunaDisco(s, orilla + 10 + (i%3)*1.2, 5.2, z.id, false);
    decorProp(rocaMesh(9, 5 + (i%4)*2, 8, i%2 ? '#5f6357' : '#565a4e'), s, 38 + (i%3)*7, .4, z.id);
    if (i%2 === 0) decorProp(rocaMesh(4, 2.4 + (i%3)*1, 4, '#565a4e'), s, orilla + 3.4, .8, z.id);
  }
  [a+260, a+600].forEach((s,i) => {
    decorCard(cascadaCut, s, orilla + 8, 15 + i*3, z.id);
    decorProp(rocaMesh(12, 10, 10, '#4f5449'), s-6, orilla + 16, .3, z.id);
    lagunaDisco(s, orilla + 8, 4.4, z.id);
  });
  for (let i=0, s=a+40; s<b-24; s+=48, i++) canaveral(s, (i%2 ? 1 : -1)*(orilla + 2.8), z.id);
  for (let i=0, s=a+34; s<b-20; s+=32, i++) decorCard(treeCuts[i%2], s, (i%2 ? 1 : -1)*(orilla + 7.5), 4.2 + (i%3)*.9, z.id);
})();
/* ---------- Saladoblanco: jardín del Huila, flores y cafetales ---------- */
(function paisajeSaladoblanco(){
  const z = ZONES[4], a = zonaIni('saladoblanco'), b = zonaFin('saladoblanco'), orilla = R.anchoVia/2;
  for (let i=0, s=a+12; s<b-10; s+=14, i++){
    const side = i%2 ? 1 : -1;
    decorCard(floresCut, s, side*(orilla + 2.4), 1.6 + (i%3)*.2, z.id);
    decorCard(floresCut, s+4, side*(orilla + 5.4), 1.35 + (i%2)*.25, z.id);
    if (i%3 === 0) decorCard(treeCuts[4], s+7, -side*(orilla + 3.6), 2.1, z.id);
    if (i%4 === 1) decorCard(treeCuts[0], s+2, side*(orilla + 11), 4.6, z.id);
    if (i%5 === 3) decorCard(floresCut, s+9, -side*(orilla + 4.2), 1.2, z.id);
  }
  [a+120, a+380, a+640].forEach((s,i) => {
    if (s > b-40) return;
    const side = i%2 ? 1 : -1;
    decorProp(casaMesh(4, ['#f2d6c2','#dbe8c8','#f6e7cf'][i%3], ['#a84a2a','#8a5a32','#c8101e'][i%3]), s, side*11.5, rotLado(s, side*11.5), z.id);
  });
  for (let i=0, s=a+70; s<b-30; s+=80, i++){
    decorProp((() => {
      const g = new THREE.Group(), m = new THREE.Mesh(new THREE.CircleGeometry(2.2, 16), paperMat('#d9d3ae'));
      m.rotation.x = -Math.PI/2; m.position.y = .04; g.add(m); return g;
    })(), s, (i%2 ? 1 : -1)*(orilla + 2.2), 0, z.id);
  }
})();
/* ---------- Vegetación de fondo, cordilleras y letreros de cada zona ---------- */
// Hileras de árboles a ambos lados para que el camino no quede vacío.
for (const lado of [-1, 1]){
  for (let i=0, s=12; s<LEN-12; s+=26, i++){
    decorCard(treeCuts[(i + (lado > 0 ? 1 : 0)) % 4], s + (lado > 0 ? 7 : 0),
      lado*(R.anchoVia/2 + 3.4 + (i%4)*2.2), 3.2 + (i*53 % 26)/10, zoneAt(s).id);
  }
}
for (let i=0;i<100;i++){
  const s = 20 + (LEN-40) * i/99, side = i%2 ? 1 : -1;
  decorCard(treeCuts[(i+2)%4], s, side*(21 + (i*29 % 20)), 3.8 + (i*31 % 26)/10, zoneAt(s).id);
}
ZONES.forEach(z => {
  const a = zonaIni(z.id), b = zonaFin(z.id);
  const sSign = Math.min(b-18, a + 34);
  // Cartel de pie a un lado de la vía: dos postes y el tablero clavado encima, todo de una pieza.
  signMesh(signTex(z.nombre, 'Anillo Turístico del Sur · Huila', '#efe3c6', '#2a1c11', 7.6/1.5),
    7.6, 1.5, sSign, -9.4, 2.6, 'zona', 2.9);
});
// Manchas de cultivo y lomas para que el valle no se vea plano.
for (let i=0;i<20;i++){
  const s = 20 + (LEN-40)*i/19, z = zoneAt(s), pal = PARCHE[z.id], side = i%2 ? 1 : -1;
  parche(s, side*(22 + (i*13 % 40)), 7 + (i%4)*3.5, pal[i%4], z.id);
}
ZONES.forEach(z => {
  const a = zonaIni(z.id), b = zonaFin(z.id);
  for (let i=0;i<7;i++){
    const s = a + (b-a)*(.1 + .13*i);
    decorProp(monticulo(9 + (i%3)*4, i%2 ? '#66883f' : '#74924a'), s, (i%2 ? 1 : -1)*(52 + i*8), 0, z.id);
  }
});

strip(0, 15.4, .015, paperMat('#c8aa72'));
strip(0, R.anchoVia, .032, paperMat('#2b1b10'));
strip(-R.anchoVia/2+.22, .14, .046, paperMat('#f8f0db'));
strip( R.anchoVia/2-.22, .14, .046, paperMat('#f8f0db'));
strip(-R.anchoCarril/2, .12, .047, paperMat('#f8f0db'), true, 3.2, 5.2);
strip( R.anchoCarril/2, .12, .047, paperMat('#f8f0db'), true, 3.2, 5.2);


/* ---------------- Chivas de papel ---------------- */
function chivaCar(d){
  const g = new THREE.Group(), m = paperMat;
  const body = boxMesh(1.72,.62,.86,m(d.cuerpo)); body.position.y = .42; g.add(body);
  const stripe = boxMesh(1.74,.13,.88,m(d.franja)); stripe.position.y = .31; g.add(stripe);
  const hood = boxMesh(.56,.42,.82,m(d.cab)); hood.position.set(1.08,.36,0); g.add(hood);
  const win = boxMesh(.1,.27,.7,m('#2a1c11')); win.position.set(.66,.66,0); g.add(win);
  const roof = boxMesh(1.82,.12,.92,m('#fbf7ee')); roof.position.y = .86; g.add(roof);
  const pal = [['#2f6bd1','#d83a2a','#f2b21c'],['#8a5a32','#c98a58','#d9b98e'],['#2f6bd1','#3f9bd1','#2f8a5a']][d.carga||0];
  const cargo = [];
  [-.58,0,.58].forEach((x,i) => {
    const b = boxMesh(.3,.29,.38,m(pal[i%3])); b.position.set(x,.98,(i%2?.06:-.06)); g.add(b); cargo.push(b);
    const lid = boxMesh(.32,.035,.4,m('#f6eedb')); lid.position.set(x,1.27,(i%2?.06:-.06)); g.add(lid);
  });
  [[-.55,.45],[.65,.4],[-.55,-.45],[.65,-.4]].forEach(([x,z]) => {
    const w = new THREE.Mesh(new THREE.CylinderGeometry(.24,.24,.16,12), m('#2a1c11'));
    w.rotation.x = Math.PI/2; w.position.set(x,.23,z); w.castShadow = true; g.add(w);
  });
  g.traverse(o => { if (o.isMesh){ o.castShadow = true; o.receiveShadow = true; } });
  return { group:g, cargo };
}
function trafficCar(kind, color){
  const g = new THREE.Group(), m = paperMat;
  const bus = kind === 'bus';
  const body = boxMesh(bus ? 2.15 : 1.55, bus ? 1.55 : .58, bus ? 4.7 : 2.55, m(color));
  body.position.y = bus ? .45 : .34; g.add(body);
  if (bus){
    const front = boxMesh(2.05,.62,1.0,m('#e8cfa1')); front.position.set(0,.35,2.35); g.add(front);
    const glass = boxMesh(1.92,.5,.08,m('#2a2a2a')); glass.position.set(0,1.35,-2.36); g.add(glass);
    const band = boxMesh(2.17,.22,4.72,m('#f6eedb')); band.position.y = 1.12; g.add(band);
  } else {
    const cabin = boxMesh(1.3,.56,1.25,m('#2a1c11')); cabin.position.set(0,.72,.05); g.add(cabin);
    const lid = boxMesh(1.58,.12,.78,m('#e8e2d0')); lid.position.set(0,.72,-.95); g.add(lid);
  }
  [[-1,1.05],[1,1.05],[-1,-1.05],[1,-1.05]].forEach(([x,z]) => {
    const w = new THREE.Mesh(new THREE.CylinderGeometry(bus?.36:.27,bus?.36:.27,.16,10), m('#1b1b1b'));
    w.rotation.z = Math.PI/2; w.position.set(x*(bus?.95:.82),.27,z*(bus?1.55:1)); w.castShadow = true; g.add(w);
  });
  g.traverse(o => { if (o.isMesh){ o.castShadow = true; o.receiveShadow = true; } });
  return g;
}
function holeMesh(){
  const g = new THREE.Group();
  const dark = new THREE.Mesh(new THREE.CircleGeometry(1.05,18), new THREE.MeshBasicMaterial({ color:'#22130c', side:THREE.DoubleSide }));
  dark.rotation.x = -Math.PI/2; dark.position.y = .062; g.add(dark);
  const ring = new THREE.Mesh(new THREE.RingGeometry(1.02,1.22,18), new THREE.MeshBasicMaterial({ color:'#7a5433', side:THREE.DoubleSide }));
  ring.rotation.x = -Math.PI/2; ring.position.y = .065; g.add(ring);
  return g;
}
function rockMesh(){
  const m = new THREE.Mesh(new THREE.DodecahedronGeometry(.92,0), paperMat('#8c8978'));
  m.position.y = .68; m.scale.set(1,.72,1); m.rotation.set(.4,.7,.2); m.castShadow = true; m.receiveShadow = true;
  const g = new THREE.Group(); g.add(m); return g;
}
function barrierMesh(){
  const g = new THREE.Group();
  const a = boxMesh(2.45,.64,.18,paperMat('#f6eedb')); a.position.y = .48; g.add(a);
  for (let i=-2;i<=2;i++){ const s = boxMesh(.4,.64,.2,paperMat('#c8101e')); s.position.set(i*.5,.48,-.01); g.add(s); }
  [-.86,.86].forEach(x => { const leg = boxMesh(.16,1.0,.16,paperMat('#6b4224')); leg.position.set(x,0,0); g.add(leg); });
  return g;
}

/* ---------------- Obstáculos, bidones de combustible y rivales ---------------- */
const OBST = [], BIDONES = [];
function obstacleMesh(kind){
  if (kind === 'hueco') return holeMesh();
  if (kind === 'piedra') return rockMesh();
  if (kind === 'barrera') return barrierMesh();
  if (kind === 'bus') return trafficCar('bus', '#d9ae55');
  return trafficCar('carro', ['#2f6b8a','#c8101e','#3e6a3a'][OBST.length%3]);
}
function addObstacle(s, lane, kind){
  const mesh = obstacleMesh(kind);
  const p = sample(s, lane * R.anchoCarril);
  mesh.position.set(p.x, 0, p.z); mesh.rotation.y = headingAt(s); scene.add(mesh);
  OBST.push({ s, lane, kind, mesh, hit:false, passed:false, half: kind === 'bus' ? 1.05 : kind === 'barrera' ? 1.2 : .9 });
}
// Bidón de combustible (lo que antes era la ficha): al recogerlo sube un tanque.
function bidonMesh(){
  const g = new THREE.Group(), chapa = paperMat('#cc8a20'), verde = paperMat('#2f6b3a');
  const cuerpo = new THREE.Mesh(new THREE.BoxGeometry(.52,.6,.3), chapa);
  cuerpo.castShadow = true; g.add(cuerpo);
  const franja = new THREE.Mesh(new THREE.BoxGeometry(.53,.13,.31), verde);   // franja verde de bidón de gasolina
  franja.position.y = -.05; g.add(franja);
  const etiqueta = new THREE.Mesh(new THREE.BoxGeometry(.34,.16,.32), paperMat('#f4efe3'));
  etiqueta.position.y = .1; g.add(etiqueta);
  const asa = new THREE.Mesh(new THREE.BoxGeometry(.3,.07,.09), verde); asa.position.y = .33; g.add(asa);
  const pata = new THREE.Mesh(new THREE.BoxGeometry(.07,.14,.09), verde); pata.position.set(-.13,.28,0); g.add(pata);
  const pata2 = pata.clone(); pata2.position.x = .13; g.add(pata2);
  const tapa = new THREE.Mesh(new THREE.CylinderGeometry(.08,.08,.11,10), verde);
  tapa.position.set(.18,.31,.08); g.add(tapa);
  g.position.y = .95; return g;
}
function addBidon(s, lane){
  const mesh = bidonMesh(), p = sample(s, lane * R.anchoCarril);
  mesh.position.set(p.x,.95,p.z); mesh.rotation.y = headingAt(s); scene.add(mesh);
  BIDONES.push({ s, lane, mesh, taken:false, seed:BIDONES.length*1.7 });
}
(function generar(){
  let seed = 0x5ABE2026;
  const rnd = () => { seed |= 0; seed = seed + 0x6D2B79F5 | 0; let t = Math.imul(seed ^ seed >>> 15, 1 | seed); t = t + Math.imul(t ^ t >>> 7, 61 | t) ^ t; return ((t ^ t >>> 14) >>> 0) / 4294967296; };
  const kinds = ['hueco','carro','carro','piedra','barrera','bus'];
  const safe = s => s < 80 || STOPS.slice(1).some(q => Math.abs(q.s - s) < 30);
  let s = 84;
  while (s < LEN - 42){
    if (safe(s)){ s += 18; continue; }
    const two = rnd() < .34;
    const lanes = [-1,0,1];
    for (let i=lanes.length-1;i>0;i--){ const j = (rnd()*(i+1))|0; [lanes[i],lanes[j]] = [lanes[j],lanes[i]]; }
    const blocked = lanes.slice(0, two ? 2 : 1);
    blocked.forEach(lane => addObstacle(s, lane, kinds[(rnd()*kinds.length)|0]));
    const free = lanes.find(l => !blocked.includes(l));
    if (rnd() < .74) addBidon(s + (rnd()*9-4.5), free);
    if (two && rnd() < .35) addBidon(s + 2.5, free);
    s += 34 + rnd()*27;
  }
})();

function placeCar(c, s = c.s, lat = c.lat){
  const p = sample(s, lat, U[2]);
  c.group.position.set(p.x, reduced ? 0 : Math.sin(s * .5) * .016, p.z);
  c.group.rotation.y = headingAt(s) - Math.PI/2;
  c.group.rotation.z = reduced ? 0 : clamp((c.lane * R.anchoCarril - lat) * -.045, -.11, .11);
}
function makeRacer(name, design, ai, slot, offset, lane, factor){
  const mesh = chivaCar(design);
  scene.add(mesh.group);
  const c = {
    name, ai, slot, design, s:offset, startS:offset, startLane:lane, lane, lat:lane * R.anchoCarril,
    speed:ai ? R.velBase * factor : 0, factor:factor || 1,
    cargo:3, pieces:mesh.cargo, group:mesh.group,
    turbo:0, fuel:0, invulnerable:0, tFin:0, laneT:1 + slot,
    near:0, hits:0, bidones:0, seals:0, cerca:0, score:0, nextStop:1
  };
  placeCar(c); return c;
}
let player = null, cars = [], listaHumana = null;
const disenios = {};   // slot -> diseño de los demás jugadores (llega por la sala)
const AI_FACTOR = [.965, 1, 1.035];
// Arma las chivas: los jugadores de la sala (o yo solo) y, si faltan, las de la máquina hasta 4.
function setupCars(list){
  cars.forEach(c => scene.remove(c.group));
  cars = [];
  listaHumana = (list && list.length) ? list : [yo()];
  const tot = Math.max(4, listaHumana.length);
  for (let i=0;i<tot;i++){
    const j = listaHumana[i] || null, ai = !j;
    const slot = j ? j.slot : 10 + i;
    const design = ai ? AI_DESIGNS[i%3] : (slot === mySlot() ? DIS : Object.assign({}, DEF, disenios[slot] || AI_DESIGNS[i%3]));
    cars.push(makeRacer(j ? (j.nombre || ('J' + (slot+1))) : AI_NAMES[i - listaHumana.length], design, ai, slot, 1.6 + i*1.5, slot === mySlot() ? 0 : (i%2 ? 1 : -1), ai ? AI_FACTOR[i%3] : 1));
  }
  player = cars.find(c => c.slot === mySlot()) || cars[0];
}
function aplicaDisenios(ds){
  Object.assign(disenios, ds || {}); delete disenios[mySlot()];
  if (!game.started) setupCars(listaHumana);
}
const colorCuerpo = slot => { const c = cars.find(q => q.slot === slot); return c && c.design.cuerpo; };

/* ---------------- Estado y HUD ---------------- */
const game = { phase:'menu', t:0, countdown:0, paused:false, seals:0, bidones:0, fuel:0, cerca:0, score:0, place:1, shake:0, started:false, espera:false };
const ORD = ['1.º','2.º','3.º','4.º'];
let banTimer = 0, tipTimer = 0;
const $time = $('#time'), $pct = $('#pct'), $place = $('#place'), $next = $('#nextStop');
const $fill = $('#routeFill'), $tanques = $('#tanques'), $cargo = $('#cargo');
const $turboFill = $('#turboFill'), $turboLbl = $('#turboLbl'), $turboHint = $('#turboHint'), $banner = $('#banner');
const $tip = $('#tip'), $cuenta = $('#cuenta'), $tTurbo = $('#tTurbo'), $tTurboTxt = $('#tTurboTxt');
function fmt(sec){ const s = Math.max(0, Math.floor(sec)); return `${Math.floor(s/60)}:${String(s%60).padStart(2,'0')}`; }
function banner(msg, kind = ''){
  $banner.textContent = msg; $banner.className = 'banner show ' + kind;
  $tip.style.opacity = '0'; $tip.style.visibility = 'hidden';
  clearTimeout(banTimer); banTimer = setTimeout(() => {
    $banner.classList.remove('show');
    if (game.phase === 'running' && game.t < 15) showTip();
  }, 2300);
}
/* Sonidos y avisos por jugador: el anfitrión los mete en el estado y cada invitado ve solo los suyos. */
let evq = [];
const hosting = () => !!lob && lob.rol === 'host' && game.started;
const snd = (n, a) => { Sound[n](a); if (hosting()) evq.push({ s:n, a }); };
const sonarA = (slot, n, a) => { if (hosting()) evq.push({ s:n, a, to:slot }); if (slot === mySlot()) Sound[n](a); };
function avisar(slot, msg, kind = ''){
  if (hosting()) evq.push({ b:msg, k:kind, to:slot });
  if (slot === mySlot()) banner(msg, kind);
}
function avisarTodos(msg, kind = ''){
  if (hosting()) evq.push({ b:msg, k:kind });
  banner(msg, kind);
}
function buildRouteUI(){
  STOPS.forEach((st,i) => {
    const dot = document.createElement('span'); dot.className = 'dot'; dot.style.left = (st.s/LEN*100)+'%';
    dot.title = st.kind === 'finish' ? 'Meta: Pitalito' : st.name;
    $('#track').appendChild(dot); st.dot = dot;
  });
  for (let i=0;i<R.carga;i++){ const p = document.createElement('span'); p.className = 'piece'; $cargo.appendChild(p); }
  for (let i=0;i<R.tanques;i++){ $tanques.appendChild(document.createElement('i')); }   // un tanque por bidón
}
function ranking(){
  return cars.slice().sort((a,b) => {
    if (a.tFin && b.tFin) return a.tFin - b.tFin;
    if (a.tFin) return -1; if (b.tFin) return 1;
    return b.s - a.s;
  });
}
function updateHUD(){
  const pct = clamp(player.s / LEN * 100, 0, 100), rank = ranking().indexOf(player) + 1;
  game.place = rank;
  $time.textContent = fmt(game.t); $pct.textContent = `${Math.round(pct)}%`;
  $place.textContent = ORD[rank-1] || '4.º';
  $fill.style.width = pct + '%';
  game.bidones = player.bidones; game.seals = player.seals; game.cerca = player.cerca; game.fuel = player.fuel;
  [...$cargo.children].forEach((el,i) => el.classList.toggle('off', i >= player.cargo));
  $cargo.setAttribute('aria-label', `${player.cargo} de ${R.carga} piezas de cerámica`);
  // El tanque se llena con un bidón por cada recogida; el turbo gasta el tanque entero.
  const lleno = player.fuel >= R.tanques, falta = Math.max(0, R.tanques - player.fuel);
  [...$tanques.children].forEach((el,i) => el.classList.toggle('on', i < player.fuel));
  $tanques.setAttribute('aria-label', `${player.fuel} de ${R.tanques} tanques de combustible`);
  $turboFill.style.width = (player.fuel / R.tanques * 100) + '%';
  $turboLbl.textContent = player.turbo > 0 ? '¡Turbo!' : lleno ? 'Turbo listo' : `Tanque ${player.fuel}/${R.tanques}`;
  $turboHint.textContent = player.turbo > 0 ? '¡Acelera! Gasta un tanque lleno' :
    lleno ? 'Pulsa Turbo: gasta los 5 tanques' : `Recoge ${falta} ${falta === 1 ? 'bidón' : 'bidones'} de combustible`;
  $tTurbo.style.setProperty('--p', player.fuel / R.tanques);
  $tTurboTxt.textContent = player.turbo > 0 ? '¡dale!' : lleno ? 'listo' : `${player.fuel}/${R.tanques}`;
  STOPS.forEach((st,i) => { st.done = i < player.nextStop; });
  STOPS.forEach((st,i) => {
    if (!st.dot) return;
    st.dot.classList.toggle('done', !!st.done || (st.kind === 'finish' && game.phase === 'ended'));
    st.dot.classList.toggle('next', !st.done && st.s >= player.s && (i === 0 || STOPS[i-1].done || i === 1));
  });
  const next = STOPS.find(st => st.kind !== 'start' && st.s > player.s + .5);
  $next.textContent = next ? `${next.kind === 'finish' ? 'Meta' : 'Próxima'}: ${next.name}` : '¡Meta a la vista!';
  player.pieces.forEach((m,i) => m.visible = i < player.cargo);
}
buildRouteUI();
setupCars();
updateHUD();
$('#hud').hidden = true;

function showTip(){
  clearTimeout(tipTimer); $tip.style.visibility = 'visible'; $tip.style.opacity = '1';
  tipTimer = setTimeout(() => $tip.style.opacity = '0', 7000);
}
function pintaPrev(){
  const cv = $('#prev'), g = cv.getContext('2d');
  g.clearRect(0,0,cv.width,cv.height);
  D.chiva(DIS.cab, DIS.texto, { cuerpo:DIS.cuerpo, franja:DIS.franja, carga:DIS.carga })(g, cv.width, cv.height);
}
function swatches(id, cols, key){
  const el = $(id);
  el.innerHTML = cols.map(c => `<button style="background:${c}" data-v="${c}" aria-label="Color ${c}" aria-pressed="${DIS[key] === c}"></button>`).join('');
  el.onclick = e => { const b = e.target.closest('button'); if (!b) return; DIS[key] = b.dataset.v; cambiado(); };
}
function opciones(id, lista, key, porIndice){
  const el = $(id);
  el.innerHTML = lista.map((t,i) => `<button data-v="${i}" aria-pressed="${(porIndice ? DIS[key] : lista.indexOf(DIS[key])) === i}">${t}</button>`).join('');
  el.onclick = e => { const b = e.target.closest('button'); if (!b) return; DIS[key] = porIndice ? +b.dataset.v : lista[+b.dataset.v]; cambiado(); };
}
function cambiado(){
  swatches('#colTrompa', CAB, 'cab'); swatches('#colCuerpo', CUERPO, 'cuerpo'); swatches('#colFranja', FRANJA, 'franja');
  opciones('#optTexto', TEXTOS, 'texto', false); opciones('#optCarga', CARGAS, 'carga', true);
  pintaPrev(); PROG.chiva = Object.assign({}, DIS); saveProg();
  if (lob && lob.rol === 'cliente') lob.enviar({ t:'dis', d:DIS });   // los demás ven mi chiva en la sala
}
cambiado();
$('#keysHelp').innerHTML = touch
  ? 'En el celular: toca ◀ ▶ para cambiar de carril; desliza sobre la carretera; toca Turbo cuando el tanque esté lleno con 5 bidones.'
  : 'Teclado: <kbd>←</kbd> <kbd>→</kbd> o <kbd>A</kbd> <kbd>D</kbd> para cambiar de carril · <kbd>E</kbd>, <kbd>Espacio</kbd> o <kbd>Enter</kbd> para turbo con el tanque lleno (5 bidones) · <kbd>P</kbd> pausa. También sirve un mando.';


/* ---------------- Entrada ---------------- */
const sent = { l:0, tk:0, key:'', last:0 };
// En red el invitado no simula: manda su carril y sus turbos, y el anfitrión los aplica.
function enviarInput(force){
  if (!lob || lob.rol !== 'cliente' || !player) return;
  const msg = { t:'in', l:player.lane, tk:sent.tk }, key = msg.l + '|' + msg.tk, now = performance.now();
  if (force || key !== sent.key || now - sent.last > 200){ sent.key = key; sent.last = now; lob.enviar(msg); }
}
function changeLane(dir, c = player){
  if (!c || game.phase !== 'running' || game.paused) return;
  const next = clamp(c.lane + dir, -1, 1);
  if (next === c.lane) return;
  c.lane = next;
  if (c === player){ Sound.tick(); enviarInput(true); }
}
function tryTurbo(c = player){
  if (!c || game.phase !== 'running' || game.paused || c.turbo > 0) return;
  if (c.fuel < R.tanques){   // sin tanque lleno no hay turbo: se llena recogiendo bidones
    const falta = R.tanques - c.fuel;
    avisar(c.slot, `Sin combustible: faltan ${falta} ${falta === 1 ? 'bidón' : 'bidones'}`, 'bad');
    return;
  }
  c.fuel = 0;   // el turbo gasta el tanque completo
  c.turbo = R.turboDura;
  sonarA(c.slot, 'pop', 4); if (!reduced && c === player) game.shake = .45;
  avisar(c.slot, '¡Turbo! La chiva acelera', 'good');
  if (c === player){ if (lob && lob.rol === 'cliente') sent.tk++; enviarInput(true); }
}
addEventListener('keydown', e => {
  const k = e.key.toLowerCase();
  if (['arrowleft','arrowright','arrowup','arrowdown',' '].includes(k)) e.preventDefault();
  if (k === 'escape' || k === 'p'){ togglePause(); return; }
  if (e.repeat) return;   // mantener la tecla pulsada no repite carriles ni turbo
  if (game.phase !== 'running' || game.paused) return;
  if (k === 'arrowleft' || k === 'a') changeLane(-1);
  if (k === 'arrowright' || k === 'd') changeLane(1);
  if (k === 'e' || k === ' ' || k === 'enter') tryTurbo();
});
let swipe = null;
canvas.addEventListener('pointerdown', e => { swipe = { x:e.clientX, y:e.clientY, id:e.pointerId }; });
canvas.addEventListener('pointerup', e => {
  if (!swipe || swipe.id !== e.pointerId) return;
  const dx = e.clientX - swipe.x, dy = e.clientY - swipe.y; swipe = null;
  if (Math.abs(dx) > 34 && Math.abs(dx) > Math.abs(dy) * 1.2) changeLane(dx < 0 ? -1 : 1);
});
canvas.addEventListener('pointercancel', () => { swipe = null; });
$('#tLeft').addEventListener('pointerdown', e => { e.preventDefault(); changeLane(-1); });
$('#tRight').addEventListener('pointerdown', e => { e.preventDefault(); changeLane(1); });
$tTurbo.addEventListener('pointerdown', e => { e.preventDefault(); tryTurbo(); });
let padLeft = false, padRight = false, padTurbo = false;
function pollPad(){
  if (!navigator.getGamepads) return;
  const pad = [...navigator.getGamepads()].find(Boolean); if (!pad) return;
  const ax = pad.axes[0] || 0, left = ax < -.55, right = ax > .55, turbo = !!(pad.buttons[0] && pad.buttons[0].pressed);
  if (left && !padLeft) changeLane(-1);
  if (right && !padRight) changeLane(1);
  if (turbo && !padTurbo) tryTurbo();
  padLeft = left; padRight = right; padTurbo = turbo;
}

/* ---------------- Reinicio y arranque ---------------- */
function resetRound(){
  game.phase = 'menu'; game.t = 0; game.countdown = R.cuenta; game.paused = false;
  game.seals = 0; game.bidones = 0; game.fuel = 0; game.cerca = 0; game.score = 0; game.place = 1; game.shake = 0; game.started = false; game.espera = false;
  evq = []; camReady = false; zonaActual = null; $('#hud').hidden = true; document.body.classList.remove('playing');
  STOPS.forEach((st,i) => { st.done = i === 0; });
  cars.forEach(c => {
    c.s = c.startS; c.lane = c.startLane; c.lat = c.startLane * R.anchoCarril;
    c.speed = c.ai ? R.velBase * c.factor : 0; c.turbo = 0; c.fuel = 0;
    c.invulnerable = 0; c.tFin = 0; c.laneT = 1 + c.slot; c.near = 0; c.hits = 0;
    c.bidones = 0; c.seals = 0; c.cerca = 0; c.score = 0; c.nextStop = 1; c.cargo = R.carga;
    c.pieces.forEach((m,i) => m.visible = i < c.cargo);
    placeCar(c);
  });
  OBST.forEach(o => { o.hitBy = 0; o.passedBy = 0; o.mesh.visible = true; });
  BIDONES.forEach(t => { t.taken = false; t.mesh.visible = true; });
  sent.tk = 0; sent.key = '';
  $cuenta.hidden = true; $('#end').hidden = true; $('#pause').hidden = true; $('#waitHost').hidden = true; finFiesta();
  updateHUD();
}
function begin(list){
  if (list) setupCars(list);
  resetRound(); game.phase = 'count'; game.started = true; document.body.classList.add('playing');
  $('#start').hidden = true; $('#hud').hidden = false; $('#touch').hidden = !touch;
  $('#touch').classList.toggle('pc', !touch);
  $cuenta.hidden = false; $cuenta.textContent = String(R.cuenta);
  Sound.init(); Sound.apply(); Sound.fast = true; Sound.startMusic(); showTip();
  $('#pauseBtn').disabled = false; $('#again').hidden = false; $('#nextBtn').hidden = false; $('#waitHost').hidden = true;
  canvas.focus(); enviarInput(true);
}
function compartirDiseno(){ return Object.assign({}, disenios, { [mySlot()]: DIS }); }
function empezarSala(){
  if (lob && lob.rol === 'host'){ lob.difundir({ t:'cfg', ds:compartirDiseno() }); begin(lob.empezar()); }
  else begin([yo()]);
}
function togglePause(){
  if (!['count','running'].includes(game.phase)) return;
  game.paused = !game.paused; $('#pause').hidden = !game.paused;
  if (game.paused) $('#resume').focus(); else canvas.focus();
}
$('#goBtn').addEventListener('click', () => {
  if (lob && lob.rol === 'cliente'){ banner('Espera a que el anfitrión empiece'); return; }
  empezarSala();
});
$('#again').addEventListener('click', () => {
  if (lob && lob.rol === 'cliente') return;
  if (lob && lob.rol === 'host'){ lob.reabrir(); empezarSala(); return; }
  $('#end').hidden = true; $('#start').hidden = false; resetRound(); cambiado(); $('#goBtn').focus();
});
$('#pauseBtn').addEventListener('click', () => { if (game.started) togglePause(); });
$('#resume').addEventListener('click', togglePause);
$('#endNow').addEventListener('click', () => { if (game.phase === 'ended') return; game.paused = false; $('#pause').hidden = true; finishRace(); });
$('#soundBtn').addEventListener('click', () => {
  S.mute = !S.mute; save(); Sound.init(); Sound.apply(); Sound.startMusic();
  $('#waves').style.display = S.mute ? 'none' : '';
  $('#soundBtn').setAttribute('aria-label', S.mute ? 'Activar sonido' : 'Silenciar sonido');
});
$('#waves').style.display = S.mute ? 'none' : '';


/* ---------------- Simulación ---------------- */
let aiSeed = 0x1A2B3C4D;
function aiRnd(){ aiSeed = (aiSeed * 1664525 + 1013904223) >>> 0; return aiSeed / 4294967296; }
function aiStep(c,dt){
  // El rival también llena su tanque con el recorrido y suelta el turbo al completarlo
  // (algo más corto que el del jugador, que lo gana recogiendo bidones).
  if (c.turbo > 0){
    c.turbo = Math.max(0, c.turbo - dt);
    if (c.turbo === 0) c.speed = R.velBase * c.factor;                 // se acabó: vuelve a su marcha
  } else {
    c.fuel = Math.min(R.tanques, c.fuel + dt * .14 * c.factor);        // ~36 s de recorrido por tanque
    if (c.fuel >= R.tanques){ c.fuel = 0; c.turbo = R.turboDura * .7; c.speed = R.velBase * c.factor * R.turbo; }
  }
  c.s += c.speed * dt; c.laneT -= dt;
  const ahead = OBST.find(o => o.lane === c.lane && o.s > c.s + 2 && o.s - c.s < 17);
  if (ahead || c.laneT <= 0){
    const opts = [c.lane-1,c.lane+1].filter(l => l >= -1 && l <= 1);
    const clear = opts.filter(l => !OBST.some(o => o.lane === l && o.s > c.s && o.s - c.s < 14));
    c.lane = (clear.length ? clear : opts)[(aiRnd() * (clear.length || opts.length)) | 0];
    c.laneT = 2.8 + aiRnd() * 2.6;
  }
  c.lat += (c.lane * R.anchoCarril - c.lat) * Math.min(1, dt * 7);
  if (!c.tFin && c.s >= LEN){ c.tFin = game.t; c.s = LEN; }
  placeCar(c);
}
function damage(o, c, i){
  o.hit = true; o.hitBy |= (1 << i); c.hits++;
  c.cargo = Math.max(0, c.cargo - 1);
  c.invulnerable = R.invulnerable;
  c.speed *= R.choqueLento;
  if (c === player) game.shake = reduced ? 0 : 1;
  sonarA(c.slot, 'pop', 2);
  avisar(c.slot, c.cargo > 0 ? `¡Carga dañada! Quedan ${c.cargo} piezas` : 'La carga se rompió, pero la chiva sigue', 'bad');
  updateHUD();
}
function checkWorld(c, i){
  const bit = 1 << i;
  OBST.forEach(o => {
    if (!(o.hitBy & bit) && Math.abs(c.s - o.s) < 1.65 && Math.abs(c.lat - o.lane * R.anchoCarril) < o.half + .38 && c.invulnerable <= 0) damage(o, c, i);
    if (!(o.passedBy & bit) && c.s > o.s + 1.7){
      o.passedBy |= bit; o.passed = true;
      if (!(o.hitBy & bit) && Math.abs(c.lane - o.lane) === 1){
        c.near++; c.cerca++; c.score += R.cercaPuntos; sonarA(c.slot, 'whoosh');
        if (c.cerca % 5 === 0) avisar(c.slot, `¡Buen esquive! ${c.cerca} de cerca`, 'good');
      }
    }
  });
  BIDONES.forEach(t => {
    if (!t.taken && Math.abs(c.s - t.s) < 1.35 && Math.abs(c.lat - t.lane * R.anchoCarril) < 1.2){
      t.taken = true; t.mesh.visible = false;
      c.bidones++; c.score += R.bidonPuntos;
      sonarA(c.slot, 'tick');
      const antes = c.fuel;
      c.fuel = Math.min(R.tanques, c.fuel + 1);   // un bidón, un tanque
      if (c.fuel === R.tanques && antes < R.tanques) avisar(c.slot, '¡Tanque lleno! Pulsa Turbo', 'good');
    }
  });
  for (let k = c.nextStop; k < STOPS.length; k++){
    const st = STOPS[k]; if (st.s > c.s) break;
    c.nextStop = k + 1;
    if (st.kind !== 'stop') continue;
    c.seals++;
    if (c.cargo < R.carga) c.cargo++;
    c.pieces.forEach((m,j) => m.visible = j < c.cargo);
    sonarA(c.slot, 'chime');
    avisar(c.slot, `${st.name} · sello ${c.seals}/4 · carga ${c.cargo}/${R.carga}`, 'good');
  }
  if (c === player){ game.seals = c.seals; game.bidones = c.bidones; game.cerca = c.cerca; game.fuel = c.fuel; }
}
function stepPlayer(c, dt){
  c.turbo = Math.max(0, c.turbo - dt);
  c.invulnerable = Math.max(0, c.invulnerable - dt);
  const target = R.velBase * (c.turbo > 0 ? R.turbo : 1);
  c.speed += (target - c.speed) * Math.min(1, dt * (c.turbo > 0 ? 3.4 : 2.6));
  c.s = Math.min(LEN, c.s + c.speed * dt);
  if (!c.tFin && c.s >= LEN) c.tFin = game.t;
  c.lat += (c.lane * R.anchoCarril - c.lat) * Math.min(1, dt * 9.5);
  placeCar(c);
}
const r2 = n => Math.round(n * 100) / 100;
function finishRace(){
  if (game.phase === 'ended') return;
  // Sin temblor de cámara al llegar: mareaba y no dejaba leer el puesto.
  game.phase = 'ended'; game.paused = false; game.shake = 0; document.body.classList.remove('playing');
  if (!player.tFin) player.tFin = game.t + Math.max(0, LEN - player.s) / Math.max(1, player.speed);
  cars.forEach(c => { if (!c.tFin) c.tFin = game.t + Math.max(0, LEN - c.s) / Math.max(1, c.speed || R.velBase); });
  const rk = cars.slice().sort((a,b) => a.tFin - b.tFin);
  // 'order' y 'times' van en el mismo orden para que el invitado lea su tiempo.
  if (lob && lob.rol === 'host') lob.difundir({ t:'fin', r:{ order:rk.map(c => c.slot), times:rk.map(c => r2(c.tFin)) } });
  mostrarFin(rk);
}
function mostrarFin(rk){
  const place = rk.indexOf(player) + 1; game.place = place;
  Sound.fast = false;   // la música vuelve a su tempo normal: se quedaba acelerada al terminar
  game.score = player.bidones * R.bidonPuntos + player.cerca * R.cercaPuntos + player.cargo * 20;
  const stars = R.estrellas[place] || 0;
  $('#stars').innerHTML = [0,1,2].map(i => i < stars ? '★' : '<span class="off">★</span>').join('');
  $('#stars').setAttribute('aria-label', `${stars} de 3 estrellas`);
  $('#results').innerHTML = rk.map((c,i) => `<div><b>${ORD[i]}</b><span>${c.name}${c.ai ? '' : ''}</span></div>`).join('') +
    `<div><b>${fmt(player.tFin)}</b><span>Tiempo</span></div><div><b>${player.cargo}/${R.carga}</b><span>Carga</span></div><div><b>${player.bidones}</b><span>Tanques</span></div><div><b>${game.score}</b><span>Puntos</span></div>`;
  $('#eTitle').textContent = player.s >= LEN ? (place === 1 ? '¡Ganaste la carrera!' : place <= 3 ? '¡Buen recorrido!' : 'Llegaste a Pitalito') : 'Fin de la carrera';
  $('#endText').textContent = stars === 3 ? (player.cargo === R.carga ? 'La chiva de barro llegó completa y adelante. Ganaste ventaja para la trivia.' : 'Llegaste adelante, pero la carga sufrió. Guarda el turbo para las rectas y esquiva antes.') :
    stars >= 1 ? 'Recorriste La Ruta de la Chiva. Cuida la carga y usa el turbo para subir de puesto.' :
    'La chiva llegó, pero la carga sufrió. Esquiva antes y guarda el turbo para las rectas.';
  PROG.carrera = Math.max(PROG.carrera || 0, stars); saveProg();   // cada estudiante guarda su mejor puesto
  $('#touch').hidden = true; $cuenta.hidden = true; $('#hud').hidden = true;
  const cli = !!lob && lob.rol === 'cliente';
  $('#again').hidden = cli; $('#nextBtn').hidden = cli; $('#waitHost').hidden = !cli;
  $('#end').hidden = false;
  if (player.s >= LEN - 8) festejar();   // llegó a Pitalito: celebración
  if (cli) $('#end').querySelector('.actions .btn').focus(); else $('#again').focus();
}

/* ---------------- Celebración del final ---------------- */
// Al llegar se sueltan papelitos de colores y suena una fanfarria corta. La cámara no
// se mueve: el temblor mareaba y tapaba el puesto y las estrellas.
const FIESTA_COL = ['#c8101e', '#f2c94c', '#2f6b8a', '#2f8a5a', '#a95224', '#f4efe3'];
let fiestaTimer = 0;
function finFiesta(){
  clearTimeout(fiestaTimer);
  const caja = document.getElementById('fiesta'); if (caja) caja.textContent = '';
  const fin = $('#end'); if (fin) fin.classList.remove('fiesta');
}
function festejar(){
  if (Sound.ctx){   // fanfarria: do-mi-sol-do agudo sobre un bajo grave
    const t = Sound.ctx.currentTime, N = n => 440 * Math.pow(2, (n - 69) / 12);
    [74, 78, 81, 86].forEach((n, i) => Sound.pluck(N(n), t + i * .1, .8, .3, Sound.fx));
    Sound.pluck(N(50), t, 1.3, .32, Sound.fx);
  }
  if (reduced) return;   // con movimiento reducido queda solo la fanfarria
  let caja = document.getElementById('fiesta');
  if (!caja){
    caja = document.createElement('div'); caja.id = 'fiesta';
    caja.setAttribute('aria-hidden', 'true'); document.body.appendChild(caja);
  }
  caja.textContent = '';
  for (let i = 0; i < 54; i++){
    const m = document.createElement('i');
    m.style.left = (Math.random() * 100).toFixed(2) + '%';
    m.style.background = FIESTA_COL[i % FIESTA_COL.length];
    m.style.width = (.4 + Math.random() * .3).toFixed(2) + 'rem';
    m.style.height = (.55 + Math.random() * .55).toFixed(2) + 'rem';
    m.style.setProperty('--dur', (2.6 + Math.random() * 2.2).toFixed(2) + 's');
    // La mitad arranca ya a media caída (retardo negativo): la lluvia se ve de golpe al abrir la hoja.
    m.style.setProperty('--ret', (i % 2 ? -Math.random() * 1.8 : Math.random() * .5).toFixed(2) + 's');
    m.style.setProperty('--vaiven', ((Math.random() - .5) * 16).toFixed(1) + 'vw');
    m.style.setProperty('--giro', Math.round(360 + Math.random() * 720) + 'deg');
    caja.appendChild(m);
  }
  clearTimeout(fiestaTimer);
  fiestaTimer = setTimeout(finFiesta, 6000);   // el papel se recoge solo
  $('#end').classList.add('fiesta');
}

/* ---------------- Red: estado que manda el anfitrión ---------------- */
// Aplica lo que reporta un invitado: carril y turbos. Lo usa el anfitrión al recibir {t:'in'}.
function entradaRemota(slot, d){
  const c = cars.find(q => q.slot === slot); if (!c || c.ai || !d) return;
  const r = remote[slot] || (remote[slot] = { l:c.lane, tk:0 });
  if (d.l !== r.l){ r.l = d.l; c.lane = clamp(d.l, -1, 1); }
  if (d.tk !== r.tk){ r.tk = d.tk; tryTurbo(c); }
}
function snapshot(){
  return { t:r2(game.t), ph:game.phase, cd:r2(game.countdown), ev:evq.splice(0),
    c:cars.map(c => [c.slot, c.lane, r2(c.s), r2(c.lat), c.cargo, c.bidones, c.seals, r2(c.turbo), c.fuel, r2(c.tFin)]) };
}
function aplicarEventos(ev){
  (ev || []).forEach(e => {
    if (e.to != null && e.to !== mySlot()) return;
    if (e.s) Sound[e.s](e.a);
    if (e.b) banner(e.b, e.k);
  });
}
function applySnapshot(d){
  game.t = d.t;
  if (d.ph === 'count'){ game.countdown = d.cd; if (game.phase !== 'count'){ game.phase = 'count'; $cuenta.hidden = false; } }
  else if (d.ph === 'running'){ if (game.phase !== 'running'){ game.phase = 'running'; $cuenta.hidden = true; } }
  else if (d.ph === 'ended') game.phase = 'ended';
  (d.c || []).forEach(a => {
    const c = cars.find(q => q.slot === a[0]); if (!c) return;
    c.lane = a[1]; c.ts = a[2]; c.tlat = a[3]; c.cargo = a[4]; c.bidones = a[5]; c.seals = a[6];
    c.turbo = a[7]; c.fuel = a[8]; c.tFin = a[9];
    if (c.s === undefined) c.s = a[2];
    c.pieces.forEach((m,i) => m.visible = i < c.cargo);
  });
  aplicarEventos(d.ev);
}
// El invitado no simula: acerca sus chivas al último estado y dibuja.
function clientFrame(dt){
  if (game.paused) return;
  cars.forEach(c => {
    if (c.ts === undefined) return;
    c.s += (c.ts - c.s) * Math.min(1, dt * 9);
    c.lat += (c.tlat - c.lat) * Math.min(1, dt * 12);
    placeCar(c);
  });
  if (game.phase === 'count'){ $cuenta.hidden = false; $cuenta.textContent = String(Math.max(1, Math.ceil(game.countdown))); }
  BIDONES.forEach(t => { if (!t.taken && Math.abs(player.s - t.s) < 1.35 && Math.abs(player.lat - t.lane * R.anchoCarril) < 1.2) t.mesh.visible = false; });
}

function step(dt){
  if (game.phase === 'menu' || game.phase === 'ended' || game.paused) return;
  if (lob && lob.rol === 'cliente') return;   // el invitado solo dibuja lo que manda el anfitrión
  if (game.phase === 'count'){
    game.countdown -= dt;
    if (game.countdown > 0){ $cuenta.textContent = String(Math.ceil(game.countdown)); return; }
    game.phase = 'running'; game.t = 0; $cuenta.hidden = true;
    avisarTodos('¡Ya! A Pitalito', 'good'); snd('chime'); return;
  }
  game.t += dt;
  cars.forEach(c => { c.oS = c.s; c.oLat = c.lat; });   // de dónde a dónde va cada chiva en este paso
  cars.forEach((c,i) => { if (c.ai) aiStep(c,dt); else stepPlayer(c,dt); });
  cars.forEach((c,i) => { if (!c.ai) checkWorld(c,i); });
  // En grupo la carrera acaba cuando llega el último humano (en solitario, al llegar yo).
  const humanos = cars.filter(c => !c.ai);
  if (humanos.every(c => c.tFin > 0)) finishRace();
  else if (!game.espera && player.tFin > 0){ game.espera = true; banner('Llegaste a Pitalito; esperas a los demás'); festejar(); }
}

/* ---------------- Cámara y bucle ---------------- */
const CP = new THREE.Vector3(), CT = new THREE.Vector3(), CL = new THREE.Vector3(), TARGET = new THREE.Vector3();
let camReady = false, camDist = 7.6, camHigh = 3.2;
const STEP = 1/60;
// Dibuja cada chiva entre su posición anterior y la actual: quita el temblor cuando
// la pantalla va a 90/120/144 Hz y la simulación va a 60 pasos por segundo.
function renderCars(alpha){
  const a = clamp(alpha, 0, 1);
  cars.forEach(c => {
    if (c.oS === undefined) return;
    placeCar(c, c.oS + (c.s - c.oS) * a, c.oLat + (c.lat - c.oLat) * a);
  });
}
function followCam(dt, s = player.s, lat = player.lat){
  sample(s, lat, CP);
  curve.getTangentAt(clamp(s / LEN, 0, 1), CT);
  const portrait = camera.aspect < .82;
  camDist = portrait ? 13.2 : 7.6; camHigh = portrait ? 5.8 : 3.2;
  TARGET.copy(CP).addScaledVector(CT, -camDist); TARGET.y += camHigh;
  if (!camReady){ camera.position.copy(TARGET); camReady = true; }
  else camera.position.lerp(TARGET, Math.min(1, dt * (game.phase === 'count' ? 4 : 6)));
  if (game.shake > 0 && !reduced){
    camera.position.x += (Math.random()-.5) * .16 * game.shake;
    camera.position.y += (Math.random()-.5) * .12 * game.shake;
  }
  CL.copy(CP).addScaledVector(CT, 8.6); CL.y += 1.0;
  camera.lookAt(CL);
  sky.position.set(camera.position.x, 0, camera.position.z);   // los domos del cielo y la cordillera viajan con la cámara
  cerros.position.copy(sky.position);
  sun.position.set(CP.x-18, 30, CP.z+16); sun.target.position.set(CP.x,0,CP.z); sun.target.updateMatrixWorld();
}
/* ---------------- El paisaje cambia al entrar en cada zona ---------------- */
const ZCOL = new THREE.Color();
let zonaActual = null;
function updateZone(dt, s = player ? player.s : 0){
  const z = zoneAt(s);
  if (z !== zonaActual){
    const primera = !zonaActual;
    zonaActual = z;
    if (!primera && game.phase === 'running' && game.t > 4) banner(z.aviso);
  }
  const k = Math.min(1, dt * 1.6);
  ZCOL.set(z.bruma); scene.background.lerp(ZCOL, k); scene.fog.color.copy(scene.background);
  SKY.uBruma.value.lerp(ZCOL, k);
  ZCOL.set(z.alto); SKY.uAlto.value.lerp(ZCOL, k);
  ZCOL.set(z.suelo); ground.material.color.lerp(ZCOL, k);
  ZCOL.set(z.sol); sun.color.lerp(ZCOL, k);
}
updateZone(1);
function baseFov(){ return camera.aspect < .82 ? 82 : 54; }
function resize(){
  renderer.setSize(innerWidth, innerHeight, false);
  camera.aspect = innerWidth / Math.max(1,innerHeight);
  camera.fov = baseFov();
  camera.updateProjectionMatrix();
  const dpr = Math.min(devicePixelRatio || 1, 2);
  renderer.setPixelRatio(S.quality === 'alta' ? dpr : S.quality === 'media' ? Math.min(dpr,1.5) : 1);
  sun.castShadow = !!S.shadows && S.quality !== 'baja';
  camReady = false; followCam(0);
}
addEventListener('resize', resize);
document.addEventListener('visibilitychange', () => {
  if (document.hidden && !game.paused && (game.phase === 'running' || game.phase === 'count')) togglePause();
});

function cullWorld(){
  const s = player.s;
  OBST.forEach(o => { o.mesh.visible = Math.abs(o.s - s) < 250; });
  BIDONES.forEach(t => { t.mesh.visible = !t.taken && Math.abs(t.s - s) < 220; });
  DECOR.forEach(m => { m.visible = Math.abs(m.userData.s - s) < 285; });
}
let last = performance.now(), acc = 0, hudT = 0, netT = 0;
function frame(now){
  const dt = Math.min((now - last) / 1000, .1); last = now;
  const cli = !!lob && lob.rol === 'cliente';
  if (!game.paused){
    if (cli){ enviarInput(false); clientFrame(dt); }
    else {
      acc += dt; let guard = 0;
      while (acc >= STEP && guard++ < 8){ step(STEP); acc -= STEP; }
      if (lob && lob.rol === 'host' && game.started){
        netT += dt;
        if (netT > 1/15){ netT = 0; lob.difundir({ t:'estado', s:snapshot() }); }
      }
    }
  }
  hudT += dt; if (hudT > .08){ hudT = 0; updateHUD(); }
  // El temblor de la cámara se apaga siempre: también en pausa y al terminar la carrera.
  game.shake = Math.max(0, game.shake - dt * 1.8);
  pollPad();
  cullWorld();
  BIDONES.forEach((t,i) => { if (!t.taken){ t.mesh.rotation.y += .035; t.mesh.position.y = .95 + Math.sin(now*.003 + t.seed)*.08; } });
  // El anfitrión dibuja entre el paso anterior y el actual; el invitado ya interpola con los datos de red.
  let ps = player.s, plat = player.lat;
  if (!cli && player.oS !== undefined){
    // Solo se interpola mientras la carrera corre: en la cuenta atrás, en pausa o al
    // terminar la simulación no avanza y la chiva se quedaba vibrando entre dos posiciones.
    const a = game.phase === 'running' && !game.paused ? clamp(acc / STEP, 0, 1) : 1;
    renderCars(a);
    ps = player.oS + (player.s - player.oS) * a;
    plat = player.oLat + (player.lat - player.oLat) * a;
  }
  followCam(dt, ps, plat);
  // El turbo abre un poco el campo de visión: se siente la velocidad sin marear.
  const fovMeta = baseFov() + (!reduced && player.turbo > 0 ? 7 : 0);
  if (Math.abs(camera.fov - fovMeta) > .02){
    camera.fov += (fovMeta - camera.fov) * Math.min(1, dt * 5);
    camera.updateProjectionMatrix();
  }
  updateZone(dt);
  renderer.render(scene,camera);
  requestAnimationFrame(frame);
}

/* ---------------- Arranque y sala ---------------- */
const remote = {};   // slot -> { l:carril, tk:turbos } que reporta cada invitado
function syncStart(){
  if (!lob) return;
  const b = $('#goBtn'), n = lob.jugadores.length;
  if (lob.rol === 'cliente'){
    b.hidden = true;
    $('#keysHelp').textContent = 'Estás en la sala de un compañero: cambia de carril y usa Turbo cuando el tanque esté lleno. El anfitrión marca el inicio.';
    return;
  }
  if (lob.rol === 'solo'){
    b.hidden = false; b.disabled = false; b.textContent = 'Empezar';
    $('#keysHelp').textContent = touch
      ? 'En el celular: toca ◀ ▶ para cambiar de carril; desliza sobre la carretera; toca Turbo cuando el tanque esté lleno.'
      : 'Teclado: ← → o A D para cambiar de carril · E, Espacio o Enter para turbo con el tanque lleno · P pausa. También sirve un mando.';
    return;
  }
  b.hidden = false; b.disabled = !lob.code;
  b.textContent = !lob.code ? 'Abriendo la sala…' : n > 1 ? `Empezar con ${n} jugadores` : 'Empezar (esperando jugadores)';
}
resize();
const salaBox = $('#sala');
if (salaBox && window.Red){
  lob = window.Red.sala(salaBox, {
    nombre:yo().nombre, avatar:yo().avatar,
    onCambio(){
      if (!lob) return;   // red.js avisa una vez antes de que sala() devuelva el api
      if (!game.started) setupCars(lob.jugadores);
      if (lob.rol === 'cliente') lob.enviar({ t:'dis', d:DIS });
      syncStart();
    },
    onEmpezar(list){ begin(list); },
    onMensaje(d, slot){
      if (!d) return;
      if (d.t === 'cfg'){ aplicaDisenios(d.ds); return; }
      if (d.t === 'dis'){ Object.assign(disenios, d.d || {}); if (!game.started) setupCars(lob.jugadores); return; }
      if (d.t === 'estado' && lob.rol === 'cliente'){ applySnapshot(d.s); return; }
      if (d.t === 'fin' && lob.rol === 'cliente'){
        const rk = d.r.order.map(s => cars.find(c => c.slot === s)).filter(Boolean);
        rk.forEach(c => { c.tFin = d.r.times[d.r.order.indexOf(c.slot)] || c.tFin; });
        mostrarFin(rk); return;
      }
      if (d.t === 'in' && lob.rol === 'host'){ entradaRemota(slot, d); return; }
    },
    onSalida(slot){
      const c = cars.find(q => q.slot === slot); if (!c || c.ai) return;
      c.ai = true; c.factor = AI_FACTOR[1]; c.turbo = 0; c.fuel = 0;
      if (game.phase === 'running' || game.phase === 'count') banner('Un jugador salió; su chiva sigue sola');
    },
    onCierre(){
      banner('Se cerró la sala; sigues solo');
      $('#end').hidden = true; $('#start').hidden = false; $('#waitHost').hidden = true; $('#hud').hidden = true;
      resetRound(); setupCars([yo()]); cambiado(); syncStart(); $('#goBtn').focus();
    }
  });
  setupCars(lob.jugadores);
  syncStart();
}
if (location.hash === '#prueba'){
  window.__r = {
    game, R, STOPS, OBST, BIDONES, DECOR, SIGNS, ZONES, SKY, sky, cerros, LEN, curve, scene, camera, renderer, STEP,
    step, reset:resetRound, begin, finish:finishRace, sample, zoneAt, updateZone, renderCars, followCam, stepPlayer,
    changeLane, tryTurbo, placeCar, setupCars, aplicaDisenios, applySnapshot, snapshot, avisar, colorCuerpo, updateHUD,
    entradaRemota, mostrarFin, clientFrame, hacer:setupCars,
    get player(){ return player; }, get cars(){ return cars; }, get diseno(){ return DIS; }
  };
  if (!location.search.includes('diseno') && !location.search.includes('menu')) begin();
  else updateHUD();
} else {
  updateHUD();
}
document.fonts.load('700 28px "Alegreya SC"').then(() => { if (!game.started) cambiado(); }).catch(() => {});
requestAnimationFrame(frame);
})();
