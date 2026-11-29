// Fabricación de artesanías (alfareria.html): taller por dentro en tres columnas, piezas que siguen su receta (Recetas), pedidos y letreros.
const T=require('./lib');
const solapes=p=>p.evaluate(()=>{ const B=[...document.querySelectorAll('#labels .st,#labels .pl,.clock,.cli,.tools,#fsBtn')].filter(e=>e.offsetWidth).map(e=>[e.className+(e.querySelector('b')?e.querySelector('b').textContent:''),e.getBoundingClientRect()]); const o=[];
  for (let i=0;i<B.length;i++) for (let j=i+1;j<B.length;j++){ const a=B[i][1],b=B[j][1]; const ox=Math.min(a.right,b.right)-Math.max(a.left,b.left), oy=Math.min(a.bottom,b.bottom)-Math.max(a.top,b.top); if (ox>3&&oy>3&&!(/clock|cli|tools|fsBtn/.test(B[i][0])&&/clock|cli|tools|fsBtn/.test(B[j][0]))) o.push(B[i][0]+'×'+B[j][0]); } return o; });
const tarjetas=p=>p.evaluate(()=>{ const C=[...document.querySelectorAll('#clientes .cli')].filter(e=>e.offsetWidth).map(e=>e.getBoundingClientRect()), H=['.clock','.tools','#fsBtn'].map(q=>document.querySelector(q)).filter(e=>e&&e.offsetWidth).map(e=>[e.className||e.id,e.getBoundingClientRect()]), o=[];
  const cruz=(a,b)=>Math.min(a.right,b.right)-Math.max(a.left,b.left)>1&&Math.min(a.bottom,b.bottom)-Math.max(a.top,b.top)>1;
  C.forEach((a,i)=>{ C.forEach((b,j)=>{ if (j>i&&cruz(a,b)) o.push('cli'+i+'×cli'+j); }); H.forEach(([n,b])=>{ if (cruz(a,b)) o.push('cli'+i+'×'+n); }); if (a.left<0||a.right>innerWidth||a.top<0||a.bottom>innerHeight) o.push('cli'+i+' fuera'); });
  return {n:C.length,o,w:Math.max(0,...C.map(r=>r.width))}; });
const puntosDe=(p,f)=>p.evaluate(f=>__a.Recetas.datos.figuras[f].puntos,f);   // los puntos salen de data/recetas2.json
async function caso(nombre,opt,celular){ const {p,c}=await T.abrir('alfareria.html#prueba',opt); await p.waitForFunction(()=>window.__a&&__a.game.on,null,{timeout:30000}); console.log('== '+nombre);
  const cdp=celular?await c.newCDPSession(p):null;
  await p.evaluate(()=>{ __a.game.mode='tranquilo'; __a.game.nextOrder=1e9; Object.assign(__a.R,{amasar:.8,modelar:.8,pintar:.8}); });
  { const b=await p.evaluate(()=>document.querySelector('#optMode [data-v="reloj"]').textContent); T.ok(b==='Con reloj (5 min)','el menú anuncia 5 min en solitario: '+b); }
  const ir=(k,i=0)=>p.evaluate(([k,i])=>{ const s=__a.ST.filter(q=>q.kind===k)[i], m=__a.players[0]; for (const [dx,dz] of [[0,1.35],[0,-1.35],[-1.35,0],[1.35,0],[0,1.8],[-1.8,0],[1.8,0]]){ m.x=s.x+dx; m.z=s.z+dz; if (__a.nearest(m)===s) return true; } return false; },[k,i]);
  const carry=()=>p.evaluate(()=>{ const c=__a.players[0].carry; return c&&(c.fig+':'+c.i); });
  const est=(k,i=0)=>p.evaluate(([k,i])=>{ const s=__a.ST.filter(q=>q.kind===k)[i]; return {state:s.state,espera:s.espera||null,pz:s.pz?s.pz.fig+':'+s.pz.i:null}; },[k,i]);
  const st=async(k,i=0)=>(await est(k,i)).state;
  const aviso=()=>p.evaluate(()=>document.querySelector('#banner').textContent);
  const pedidos=(...l)=>p.evaluate(l=>{ __a.game.orders.length=0; l.forEach(([f,c])=>__a.pedir(f,c)); },l);
  const pts=()=>p.evaluate(()=>__a.game.score);
  const pulsar=async()=>{ if (!celular) await p.keyboard.press('e'); else await p.tap('#tAct'); await p.waitForTimeout(450); };
  const mantener=async ms=>{ if (!celular){ await p.keyboard.down('e'); await p.waitForTimeout(ms*5); await p.keyboard.up('e'); await p.waitForTimeout(300); return; }
    const bb=await p.locator('#tAct').boundingBox(), x=bb.x+bb.width/2, y=bb.y+bb.height/2; await cdp.send('Input.dispatchTouchEvent',{type:'touchStart',touchPoints:[{x,y,id:1}]}); await p.waitForTimeout(ms*2); await cdp.send('Input.dispatchTouchEvent',{type:'touchEnd',touchPoints:[]}); await p.waitForTimeout(300); };
  const en=async(k,i)=>{ const ok=await ir(k,i); T.ok(ok,`ubica al jugador junto a ${k} ${i||''}`); await p.waitForTimeout(350); };
  const masa=async()=>{ await en('barro'); await pulsar(); await en('amasado',0); await pulsar(); await mantener(1000); await pulsar(); return carry(); };
  const secarHornear=async()=>{ await en('secadero',0); await pulsar(); T.ok(await st('secadero',0)==='secando','pone a secar'); await p.evaluate(()=>{ __a.ST.filter(q=>q.kind==='secadero')[0].prog=.999; }); await p.waitForTimeout(900); T.ok(await st('secadero',0)==='seco','se seca'); await pulsar();
    await en('horno',0); await pulsar(); T.ok(await st('horno',0)==='quemando','el horno arranca solo al cargar'); await p.evaluate(()=>{ __a.ST.filter(q=>q.kind==='horno')[0].t=__a.R.quema-.1; }); await p.waitForTimeout(900); T.ok(await st('horno',0)==='lista','la pieza queda lista'); await pulsar(); };
  T.ok(await p.isVisible('#tAct')&&await p.isVisible('#tDrop'),'botones Acción y Soltar'); T.ok(celular?await p.isVisible('#joy'):!(await p.isVisible('#joy')),'palanca solo en celular');
  // --- se quitó leña, lluvia, toldo y palanca; taller en tres columnas
  const lay=await p.evaluate(()=>{ const k={}; __a.ST.forEach(s=>{ (k[s.kind]=k[s.kind]||[]).push([s.x,s.z]); }); return {k,lluvia:__a.lluvia,cub:'cubierto' in __a,Recetas:!!__a.Recetas,fn:['pedir','reset','snapshot','applySnapshot'].every(n=>typeof __a[n]==='function')}; });
  T.ok(!lay.k.lena&&!lay.k.palanca&&!lay.k.entrega&&lay.lluvia===undefined&&!lay.cub,'sin leña, palanca, puesto de feria ni lluvia');
  T.ok(lay.Recetas&&lay.fn,'__a expone pedir, reset, snapshot, applySnapshot y Recetas');
  const cnt=Object.fromEntries(Object.entries(lay.k).map(([a,b])=>[a,b.length])); T.ok(JSON.stringify(cnt)===JSON.stringify(Object.assign({},cnt,{barro:1,amasado:2,torno:2,mesa:1,secadero:3,horno:2,pintura:2,mostrador:1}))&&Object.keys(cnt).length===8,'estaciones del taller '+JSON.stringify(cnt));
  const pas=await p.evaluate(()=>{ const C=__a.colliders.map(c=>c.r!==undefined?[c.x-c.r,c.x+c.r,c.x]:[c.x0,c.x1,(c.x0+c.x1)/2]), col=(a,b)=>C.filter(c=>c[2]>=a&&c[2]<b);
    const L=col(-99,-2), M=col(-2,5), D=col(5,99); return [Math.min(...M.map(c=>c[0]))-Math.max(...L.map(c=>c[1])), Math.min(...D.map(c=>c[0]))-Math.max(...M.map(c=>c[1]))]; });
  T.ok(pas.every(g=>g>=2),'pasillos entre columnas ≥ 2 entre colisiones '+JSON.stringify(pas.map(g=>+g.toFixed(2))));
  const X=k=>lay.k[k][0][0], Z=k=>lay.k[k][0][1];
  T.ok(X('barro')<X('secadero')&&X('secadero')<X('mostrador'),'columnas: mina a la izquierda, secadero al medio, mostrador a la derecha');
  T.ok(Z('barro')>Z('torno')&&Z('horno')<Z('secadero')&&Z('pintura')<Z('mostrador'),'filas: mina abajo y torno arriba; horno arriba del secadero; pintura arriba del mostrador');
  // --- matera: barro → amasado → torno → secadero → horno → mostrador
  await pedidos(['matera']);
  await en('barro'); await pulsar(); T.ok(await carry()==='null:1','toma barro');
  await en('amasado',0); await pulsar(); T.ok(await st('amasado',0)==='amasando','echa el barro a amasar'); await mantener(1000); T.ok(await st('amasado',0)==='listo','amasar (mantener) termina'); await pulsar(); T.ok(await carry()==='null:2','saca la masa');
  await en('secadero',1); await pulsar(); T.ok(await carry()==='null:2'&&await st('secadero',1)==='vacio'&&/ahora va a/.test(await aviso()),'la masa no entra al secadero: '+await aviso());
  await en('torno'); T.ok(await p.evaluate(()=>__a.accion(__a.players[0]).t)==='Hacer: Matera','el torno ofrece «Hacer: Matera»'); await mantener(1000); T.ok(await carry()==='matera:3','el torno da una matera');
  await secarHornear(); T.ok(await carry()==='matera:5','la matera sale cocida y va al mostrador');
  await en('pintura',0); await pulsar(); T.ok(await carry()==='matera:5'&&await st('pintura',0)==='vacio'&&/Esta pieza ahora va a: Mostrador/.test(await aviso()),'la matera no entra a Pintura: '+await aviso());
  let p0=await pts(); await en('mostrador'); await pulsar(); T.ok(await carry()==null&&await pts()>=p0+await puntosDe(p,'matera')&&await p.evaluate(()=>__a.game.orders.length)===0,'entrega la matera y suma sus puntos');
  // --- soltar Acción a mitad de modelar: el torno vuelve a vacío y la masa sigue en la mano
  await pedidos(['matera']); await p.evaluate(()=>{ __a.R.modelar=6; __a.setCarry(__a.players[0],{type:'pieza',fig:null,i:2,q:90}); }); await en('torno'); await mantener(400);
  { const t=await p.evaluate(()=>{ const s=__a.ST.filter(q=>q.kind==='torno')[0]; return {st:s.state,prog:s.prog}; }); T.ok(t.st==='vacio'&&t.prog===0&&await carry()==='null:2','soltar a mitad: torno vacío, avance 0 y la masa en la mano '+JSON.stringify(t)); }
  await p.evaluate(()=>{ __a.R.modelar=.8; __a.setCarry(__a.players[0],null); });
  // --- torno sin pedido para él
  await pedidos(['frutero']); await p.evaluate(()=>__a.setCarry(__a.players[0],{type:'pieza',fig:null,i:2,q:90})); await en('torno',1); await pulsar(); T.ok(/Ningún cliente pide eso aquí/.test(await aviso())&&await carry()==='null:2','torno sin pedido: «Ningún cliente pide eso aquí»');
  // --- chiva: carrocería y carga en la Mesa, pegar, secar, hornear, pintar rojo y azul, entregar
  await pedidos(['chiva',['rojo','azul']]);
  await masa(); await en('mesa'); await mantener(1000); let m=await est('mesa'); T.ok(m.espera==='carroceria'&&await carry()==null,'la carrocería queda esperando en la Mesa');
  await masa(); await en('mesa'); await mantener(1000); T.ok(await carry()==='chiva:4','modela la carga');
  T.ok(await p.evaluate(()=>__a.accion(__a.players[0]).t)==='Pegar','la Mesa ofrece «Pegar»'); await pulsar(); T.ok(await carry()==='chiva:5'&&(await est('mesa')).espera===null,'pega carrocería y carga');
  await secarHornear(); T.ok(await carry()==='chiva:7','la chiva sale cocida y va a Pintura');
  await en('pintura',1); await pulsar(); T.ok(await st('pintura',1)==='pintando','pone la chiva en Pintura');
  await mantener(1000); T.ok(JSON.stringify(await p.evaluate(()=>__a.ST.filter(q=>q.kind==='pintura')[1].pz.pintados))==='["rojo"]','pinta rojo');
  await pulsar(); T.ok(/amarillo/i.test(await p.evaluate(()=>__a.accion(__a.players[0]).t)),'tocar cambia el color a amarillo'); await mantener(1000);
  T.ok(/El cliente pidió/.test(await aviso())&&JSON.stringify(await p.evaluate(()=>__a.ST.filter(q=>q.kind==='pintura')[1].pz.pintados))==='["rojo"]','pintar amarillo avisa y no cuenta: '+await aviso());
  await pulsar(); await mantener(1000); T.ok(await st('pintura',1)==='listo','pinta azul y queda lista'); await pulsar(); T.ok(await carry()==='chiva:8','recoge la chiva pintada');
  p0=await pts(); await en('mostrador'); await pulsar(); T.ok(await carry()==null&&await pts()>=p0+await puntosDe(p,'chiva'),'entrega la chiva y suma sus puntos');
  // --- Mesa con una carrocería esperando no se bloquea: modela frutero
  await pedidos(['chiva',['verde','rojo']],['frutero']); await p.evaluate(()=>{ __a.ST.find(q=>q.kind==='mesa').espera='carroceria'; __a.setCarry(__a.players[0],{type:'pieza',fig:null,i:2,q:90}); });
  await en('mesa'); await pulsar(); T.ok(await p.evaluate(()=>__a.accion(__a.players[0]).t)==='Hacer: Frutero','tocar alterna a «Hacer: Frutero»');
  await mantener(1000); T.ok(await carry()==='frutero:3'&&(await est('mesa')).espera==='carroceria','modela el frutero y la carrocería sigue esperando');
  // --- soltar
  if (celular) await p.tap('#tDrop'); else await p.keyboard.press('g'); await p.waitForTimeout(400); T.ok(await carry()==null,'Soltar suelta (se pierde)');
  // --- red: snapshot de ida y vuelta no rompe
  T.ok(await p.evaluate(()=>{ const s=__a.snapshot(); __a.applySnapshot(JSON.parse(JSON.stringify(s))); return __a.ST.find(q=>q.kind==='mesa').espera==='carroceria'; }),'snapshot → applySnapshot conserva la Mesa');
  // --- letreros
  let peor=[]; for (const [x,z] of [[-2.6,0],[4.6,0],[-6,1.6],[1,0],[8,1.6],[-2.6,-3]]){ await p.evaluate(([x,z])=>{ const m=__a.players[0]; m.x=x; m.z=z; },[x,z]); await p.waitForTimeout(600); const o=await solapes(p); if (o.length>peor.length) peor=o; }
  T.ok(peor.length===0,'letreros y HUD sin encimarse '+JSON.stringify(peor));
  // --- clientes: paciencia, llegada, entrega, repisa
  const L=n=>p.evaluate(n=>{ const l=Array.from({length:n},(_,i)=>({slot:i,nombre:'J'+i,avatar:'muneco',etapa:0})); __a.reset(l); __a.game.mode='tranquilo'; __a.game.nextOrder=1e9; },n);
  const ord=()=>p.evaluate(()=>__a.game.orders.map(o=>o.fig+':'+Math.round(o.left)+':'+(o.colores||[]).join('+')));
  const repisa=()=>p.evaluate(()=>(__a.game.repisa||[]).map(z=>z.fig).join());
  const pieza=(fig,col)=>p.evaluate(([fig,col])=>{ const pa=__a.Recetas.datos.figuras[fig].pasos; __a.setCarry(__a.players[0],{type:'pieza',fig,i:pa.indexOf('entregar'),q:90,colores:col,pintados:col}); },[fig,col]);
  const tot=await p.evaluate(()=>{ const r=[]; [1,2,3].forEach(n=>{ __a.reset(Array.from({length:n},(_,i)=>({slot:i,nombre:'J'+i,avatar:'muneco',etapa:0}))); __a.game.nextOrder=1e9; __a.pedir('jarron'); r.push(__a.game.orders[0].total); }); return r; });
  T.ok(JSON.stringify(tot)==='[120,90,70]','paciencia 120/90/70 con 1/2/3 jugadores '+JSON.stringify(tot));
  const lleg=await p.evaluate(()=>{ const r=[]; [1,2,3].forEach(n=>{ __a.reset(Array.from({length:n},(_,i)=>({slot:i,nombre:'J'+i,avatar:'muneco',etapa:0}))); __a.game.mode='tranquilo'; __a.game.nextOrder=0; for (let k=0;k<12;k++){ __a.step(.1); __a.game.nextOrder=0; } r.push(__a.game.orders.length); }); return r; });
  T.ok(JSON.stringify(lleg)==='[2,3,3]','llegan hasta 2/3/3 clientes a la vez '+JSON.stringify(lleg));
  const ini=await p.evaluate(()=>{ const r=[]; [1,2].forEach(n=>{ __a.begin(Array.from({length:n},(_,i)=>({slot:i,nombre:'J'+i,avatar:'muneco',etapa:0}))); r.push(__a.game.orders.length+':'+__a.game.orders[0].total); }); return r; });
  T.ok(JSON.stringify(ini)==='["2:120","3:90"]','al empezar llegan 2 (solo) o el máximo '+JSON.stringify(ini));
  await L(1); await p.evaluate(()=>{ __a.pedir('jarron'); __a.pedir('jarron'); __a.game.orders[0].left=80; __a.game.orders[1].left=30; });
  await pieza('jarron'); await en('mostrador'); await pulsar(); T.ok((await ord()).join()==='jarron:80:'&&await carry()==null,'el jarrón va al cliente con menos paciencia '+await ord());
  await L(1); await p.evaluate(()=>{ __a.pedir('chiva',['rojo','azul']); __a.pedir('chiva',['verde','amarillo']); });
  await pieza('chiva',['amarillo','verde']); await en('mostrador'); await pulsar(); T.ok((await ord()).join()==='chiva:120:azul+rojo'.replace('azul+rojo','rojo+azul')&&await carry()==null,'la chiva va al cliente de sus colores '+await ord());
  await pieza('chiva',['rojo','verde']); await pulsar(); T.ok((await ord()).length===1&&await repisa()==='chiva'&&await carry()==null,'chiva de otros colores no va a ese cliente: queda en la repisa '+await ord()+' '+await repisa());
  // --- la chiva toma los colores del cliente al pintarla: el cliente A se fue y llegó B con otros colores
  await L(1); await p.evaluate(()=>{ __a.game.orders.length=0; __a.pedir('chiva',['rojo','azul']); const pa=__a.Recetas.datos.figuras.chiva.pasos; __a.setCarry(__a.players[0],{type:'pieza',fig:'chiva',i:pa.indexOf('pintar'),q:90,colores:['rojo','azul'],pintados:[]}); __a.game.orders.length=0; __a.pedir('chiva',['verde','amarillo']); });
  await en('pintura',1); await pulsar(); T.ok(await st('pintura',1)==='pintando'&&JSON.stringify(await p.evaluate(()=>__a.ST.filter(q=>q.kind==='pintura')[1].pz.colores))==='["verde","amarillo"]','la chiva toma los colores del cliente actual al entrar a Pintura');
  for (const col of ['verde','amarillo']){ await p.evaluate(col=>{ __a.ST.filter(q=>q.kind==='pintura')[1].color=__a.Recetas.datos.colores.indexOf(col); },col); await mantener(1000); }
  T.ok(await st('pintura',1)==='listo','pinta verde y amarillo: queda lista'); await pulsar(); T.ok(await carry()==='chiva:8','recoge la chiva pintada');
  { const p1=await pts(); await en('mostrador'); await pulsar(); T.ok(await carry()==null&&await pts()>=p1+await puntosDe(p,'chiva'),'entrega la chiva al cliente B y suma sus puntos'); }
  await L(1); { const r=await p.evaluate(()=>{ __a.game.mode='reloj'; __a.pedir('jarron'); __a.game.orders[0].left=.05; const s0=__a.game.score; __a.step(.2); return [__a.game.orders.length,__a.game.score-s0,document.querySelector('#banner').textContent]; }); T.ok(r[0]===0&&r[1]===-5&&/Se fue/.test(r[2]),'cliente que se va: −5 y aviso '+JSON.stringify(r)); }
  await p.evaluate(()=>{ __a.game.mode='tranquilo'; __a.pedir('jarron'); __a.setCarry(__a.players[0],{type:'pieza',fig:'jarron',i:__a.Recetas.datos.figuras.jarron.pasos.indexOf('entregar'),q:90}); });
  { const s0=await pts(); await en('mostrador'); await pulsar(); T.ok((await ord()).length===0&&await pts()>=s0+10,'la pieza que traía el cliente que se fue sirve al siguiente de esa figura'); }
  await L(1); await pieza('matera'); await en('mostrador'); await pulsar(); T.ok(await repisa()==='matera'&&await carry()==null,'pieza sin cliente queda en la repisa');
  { const s0=await pts(); await p.evaluate(()=>__a.pedir('matera')); T.ok(await repisa()===''&&(await ord()).length===0&&await pts()>=s0+8,'la pieza de la repisa se entrega sola al llegar el cliente'); }
  await pieza('matera'); await pulsar(); await pieza('matera'); await pulsar(); await pieza('matera'); await pulsar(); T.ok(await repisa()==='matera,matera'&&await carry()==='matera:5'&&/repisa.*llena/i.test(await aviso()),'repisa llena (2 puestos): aviso y la pieza sigue en la mano');
  await L(1); await p.evaluate(()=>__a.pedir('matera')); await p.waitForTimeout(2500);
  T.ok(await p.evaluate(()=>{ const n=__a.game.orders[0].npc; return !!n&&n.position.x<__a.game.orders[0].npc.position.x+1&&n.position.x<12&&n.position.x>3; }),'el cliente es un muñeco que camina hacia la fila del mostrador');
  // --- tarjetas de clientes y receta completa
  await L(1); await p.evaluate(()=>{ __a.game.mode='reloj'; __a.game.orders.length=0; __a.pedir('matera'); __a.pedir('chiva',['rojo','azul']); __a.pedir('jarron'); });
  { await p.waitForTimeout(500); const t=await tarjetas(p); T.ok(t.n===3&&t.o.length===0,'3 tarjetas visibles, sin encimarse con nada del HUD '+JSON.stringify(t)); T.ok(!(p.viewportSize().width>700&&p.viewportSize().height<=520)||t.w<=124,'tarjetas compactas (≤ 124 px) en horizontal '+t.w);
    const x=await p.evaluate(()=>[...document.querySelectorAll('#clientes .cli')].map(e=>e.tagName+':'+(e.getAttribute('aria-label')||'').length+':'+e.querySelector('.n').textContent+':'+e.querySelector('.sig').textContent)); T.ok(x.every(q=>/^BUTTON:[1-9]\d+:1\/\d:Barro$/.test(q)),'tarjetas son botones con nombre accesible, n/N y «Barro» '+JSON.stringify(x));
    T.ok(await p.evaluate(()=>{ const e=document.querySelector('#clientes .cli'); e.focus(); return document.activeElement===e; }),'la tarjeta se alcanza con el teclado'); }
  { const col=await p.evaluate(()=>{ const o=__a.game.orders, b=i=>document.querySelectorAll('#clientes .cli')[i]; o[0].left=o[0].total*.7; o[1].left=o[1].total*.4; o[2].left=o[2].total*.1; return new Promise(r=>setTimeout(()=>r([0,1,2].map(i=>b(i).className.replace(/cli|especial|\s/g,''))),300)); }); T.ok(JSON.stringify(col)==='["","mid","low"]','barra de paciencia: verde, ámbar < 50 %, rojo < 25 % '+JSON.stringify(col)); }
  const tarj=i=>p.locator('#clientes .cli').nth(i);
  const abrir=async i=>{ if (celular) await tarj(i).tap(); else await tarj(i).click(); await p.waitForTimeout(300); };
  const rec=()=>p.evaluate(()=>({vis:!document.querySelector('#receta').hidden,t:document.querySelector('#rTitle').textContent,li:[...document.querySelectorAll('#rPasos li')].map(e=>e.textContent),nota:document.querySelector('#rNota').textContent,act:[...document.querySelectorAll('#rPasos li.actual')].length}));
  await p.evaluate(()=>{ __a.game.mode='tranquilo'; });
  await abrir(0); { const r=await rec(); T.ok(r.vis&&/Matera/.test(r.t)&&r.li.length===6&&/Receta del juego/.test(r.nota)&&r.act===1,'receta de matera: 6 pasos y «Receta del juego» '+JSON.stringify(r));
    const bb=await p.evaluate(()=>{ const r=document.querySelector('#receta .sheet').getBoundingClientRect(); return [r.top,r.bottom,innerHeight]; }); T.ok(bb[0]>=0&&bb[1]<=bb[2]+1,'la ventana de receta cabe en pantalla '+JSON.stringify(bb)); }
  { const t0=await p.evaluate(()=>__a.game.t); await p.waitForTimeout(600); const t1=await p.evaluate(()=>__a.game.t); T.ok(t1===t0,'en solo el tiempo no avanza con la receta abierta '+t0+' '+t1); }
  await p.evaluate(()=>{ __a.game.orders.forEach(o=>o.left=1); }); await p.waitForTimeout(300);
  await p.keyboard.press('Escape'); await p.waitForTimeout(300); T.ok(!(await rec()).vis&&await p.evaluate(()=>!__a.game.paused&&document.querySelector('#pause').hidden),'Escape cierra la receta (y no abre la pausa) y el juego sigue');
  // --- foco del diálogo: entra en la receta, Tab no se escapa y al cerrar vuelve a la tarjeta
  { await p.evaluate(()=>document.querySelector('#clientes .cli').focus()); await abrir(0);
    const foco=()=>p.evaluate(()=>{ const a=document.activeElement; return {id:a.id||'',cli:a.classList.contains('cli'),dentro:!!a.closest('#receta'),t:(a.textContent||'').trim().slice(0,16)}; });
    const f0=await foco(); T.ok(f0.id==='rCerrar'&&f0.dentro,'la receta recibe el foco en «Cerrar»: '+JSON.stringify(f0));
    await p.keyboard.press('Tab'); const f1=await foco(); T.ok(f1.id==='rCerrar'&&f1.dentro,'Tab se queda dentro de la receta: '+JSON.stringify(f1));
    await p.keyboard.press('Shift+Tab'); const f2=await foco(); T.ok(f2.id==='rCerrar'&&f2.dentro,'Shift+Tab también se queda dentro: '+JSON.stringify(f2));
    await p.keyboard.press('Escape'); await p.waitForTimeout(250); const f3=await foco(); T.ok(!(await rec()).vis&&f3.cli&&!f3.dentro,'Escape cierra y devuelve el foco a la tarjeta: '+JSON.stringify(f3)); }
  { const t0=await p.evaluate(()=>__a.game.t); await p.waitForTimeout(500); T.ok(await p.evaluate(t=>__a.game.t>t,t0),'al cerrar, el tiempo vuelve a correr'); }
  await p.evaluate(()=>document.querySelectorAll('#clientes .cli')[1].focus()); await abrir(1); { const r=await rec(); T.ok(r.vis&&/Chiva/.test(r.t)&&!/Receta del juego/.test(r.nota)&&r.li.some(l=>/Pintar: rojo y azul/.test(l))&&r.li.length===9,'receta de chiva: sin «Receta del juego» y con sus 2 colores '+JSON.stringify(r));
    T.ok(r.li[2]==='3. Carrocería · Mesa de modelar'&&r.li[4]==='5. Pegar · Mesa de modelar'&&/Vale 40 puntos/.test(r.nota),'receta de chiva: dice la Mesa y sus 40 puntos '+JSON.stringify(r)); }
  await p.locator('#rCerrar').click(); await p.waitForTimeout(250); T.ok(!(await rec()).vis&&await p.evaluate(()=>!__a.game.paused),'«Cerrar» cierra');
  T.ok(await p.evaluate(()=>document.activeElement===document.querySelectorAll('#clientes .cli')[1]),'«Cerrar» devuelve el foco a la tarjeta que abrió la receta');
  await abrir(0); await p.evaluate(()=>{ __a.game.orders.length=0; __a.pedir('matera'); }); await p.waitForTimeout(300); T.ok((await rec()).vis&&await p.evaluate(()=>__a.game.on),'si el cliente se va o llega otro con la receta abierta, la ventana no rompe el juego');
  await p.mouse.click(3,3); await p.waitForTimeout(250); T.ok(!(await rec()).vis,'tocar fuera cierra');
  await p.evaluate(()=>{ __a.setCarry(__a.players[0],{type:'pieza',fig:'matera',i:3,q:90}); }); await p.waitForTimeout(300);
  T.ok(await p.evaluate(()=>document.querySelector('#clientes .cli .sig').textContent)==='Secar'&&await p.evaluate(()=>document.querySelector('#clientes .cli .n').textContent)==='4/6','la tarjeta muestra el paso siguiente de la pieza más avanzada (Secar, 4/6)');
  await abrir(0); { const r=await rec(); T.ok(/^✓/.test(r.li[0])&&/^✓/.test(r.li[2])&&/^4\. Secar/.test(r.li[3]),'receta: hechos con ✓ y el actual resaltado '+JSON.stringify(r.li));
    T.ok(r.li[2]==='✓ Torno'&&r.li[3]==='4. Secar · Secadero'&&/Vale 10 puntos/.test(r.nota)&&/Receta del juego/.test(r.nota),'receta de matera: estación (Secadero) y puntos (10) '+JSON.stringify(r)); } await p.keyboard.press('Escape'); await p.waitForTimeout(200);
  await p.evaluate(()=>{ __a.setCarry(__a.players[0],null); });
  { await L(2); await p.evaluate(()=>{ __a.game.mode='tranquilo'; __a.game.nextOrder=1e9; __a.pedir('matera'); }); await p.waitForTimeout(300); await abrir(0); const t0=await p.evaluate(()=>__a.game.t); await p.waitForTimeout(600); T.ok(await p.evaluate(t=>__a.game.t>t,t0)&&!(await p.evaluate(()=>__a.game.paused)),'con 2 jugadores el tiempo sigue con la receta abierta'); await p.keyboard.press('Escape'); await p.waitForTimeout(200); await L(1); }
  // --- la ventana no se reescribe cada cuadro; pausa con 1 jugador aunque haya sala (anfitrión solo)
  await p.evaluate(()=>{ __a.game.mode='tranquilo'; __a.game.paused=false; __a.game.nextOrder=1e9; __a.game.orders.length=0; __a.pedir('matera'); }); await p.waitForTimeout(200); await abrir(0);
  { await p.evaluate(()=>{ const ol=document.querySelector('#rPasos'); ol._m=ol.firstElementChild; ol._m.dataset.marca='1'; document.querySelector('#clientes .cli').focus(); }); await p.waitForTimeout(500);
    T.ok(await p.evaluate(()=>{ const ol=document.querySelector('#rPasos'); return ol.firstElementChild===ol._m&&ol._m.dataset.marca==='1'; }),'la receta abierta no se reescribe cada cuadro');
    T.ok(await p.evaluate(()=>{ const c=document.querySelector('#clientes .cli'); c._m=1; return true; })&&await p.evaluate(()=>new Promise(r=>setTimeout(()=>{ const c=document.querySelector('#clientes .cli'); r(c._m===1); },500))),'las tarjetas no se reconstruyen cada cuadro'); }
  await p.keyboard.press('Escape'); await p.waitForTimeout(200);
  await p.evaluate(()=>{ document.querySelector('#clientes .cli').focus(); }); await p.waitForTimeout(500); T.ok(await p.evaluate(()=>document.activeElement===document.querySelector('#clientes .cli')),'la tarjeta enfocada conserva el foco');
  await p.evaluate(()=>{ __a.setLob({rol:'host',slot:0,jugadores:[{slot:0}],difundir(){},ir(){}}); }); await abrir(0);
  { const t0=await p.evaluate(()=>__a.game.t); await p.waitForTimeout(600); const t1=await p.evaluate(()=>__a.game.t); T.ok(t1===t0,'anfitrión solo en sala: con la receta abierta el tiempo no avanza '+t0+' '+t1); }
  await p.keyboard.press('Escape'); await p.waitForTimeout(200); await p.evaluate(()=>{ __a.setLob(null); __a.game.paused=false; });
  // --- letrero del jugador
  await p.evaluate(()=>{ __a.game.orders.length=0; __a.setCarry(__a.players[0],null); __a.game.paused=false; }); await en('barro'); await pulsar(); await p.waitForTimeout(300);
  T.ok(/sigue Amasar/.test(await p.evaluate(()=>__a.players[0].el.textContent)),'el letrero del jugador dice «sigue Amasar» tras tomar barro: '+await p.evaluate(()=>__a.players[0].el.textContent));
  // --- avisos honestos: duración real del reloj y final tranquilo que no guarda estrellas
  { const reloj=()=>p.evaluate(()=>document.querySelector('#optMode [data-v="reloj"]').textContent);
    await p.evaluate(()=>{ __a.setLob({rol:'host',slot:0,jugadores:[{slot:0},{slot:1}],difundir(){},ir(){}}); document.querySelector('#optMode [data-v="reloj"]').click(); });
    await p.waitForTimeout(150); T.ok(await reloj()==='Con reloj (3 min)','con 2 jugadores el menú anuncia 3 min: '+await reloj());
    await p.evaluate(()=>{ __a.setLob(null); document.querySelector('#optMode [data-v="tranquilo"]').click(); });
    await p.waitForTimeout(150); T.ok(await reloj()==='Con reloj (5 min)','al volver a jugar solo anuncia 5 min: '+await reloj());
    await p.evaluate(()=>{ __a.setLob({rol:'cliente',slot:1,jugadores:[{slot:0},{slot:1}],enviar(){}}); document.querySelector('#pauseBtn').click(); });
    await p.waitForTimeout(150); T.ok(await p.evaluate(()=>document.querySelector('#endNow').hidden),'un invitado no ve «Terminar ahora»');
    await p.evaluate(()=>{ document.querySelector('#resume').click(); __a.setLob(null); }); await p.waitForTimeout(150);
    const fab0=await p.evaluate(()=>Guardado.progreso().fabrica);
    await p.evaluate(()=>{ __a.game.mode='tranquilo'; document.querySelector('#pauseBtn').click(); document.querySelector('#endNow').click(); });
    await p.waitForTimeout(300);
    const fin=await p.evaluate(()=>({end:!document.querySelector('#end').hidden,txt:document.querySelector('#endText').textContent,stars:document.querySelector('#stars').getAttribute('aria-label'),fab:Guardado.progreso().fabrica}));
    T.ok(fin.end&&/no se guardan estrellas/.test(fin.txt)&&!/Ganaste ventaja/.test(fin.txt)&&fin.fab===fab0,'el final tranquilo avisa que no guarda estrellas y no toca el progreso: '+JSON.stringify(fin)); }
  T.ok(p.errs.length===0,'sin errores '+JSON.stringify(p.errs)); await c.close(); }
(async()=>{ await caso('celular horizontal',{viewport:{width:844,height:390},hasTouch:true,isMobile:true,deviceScaleFactor:1},true); await caso('pc',{viewport:{width:1280,height:760}},false); await caso('celular',{viewport:{width:390,height:844},hasTouch:true,isMobile:true,deviceScaleFactor:1},true);
  { const {p}=await T.abrir('alfareria.html?exigir#prueba'); await p.waitForURL(/finca\.html\?nivel=2/,{timeout:15000}).catch(()=>{}); T.ok(/finca\.html\?nivel=2/.test(p.url()),'sin las pistas del taller, vuelve a la exploración: '+p.url()); }
  { const {p}=await T.abrir('alfareria.html#prueba',{},c=>c.route('**/data/recetas2.json',r=>r.abort())); await p.waitForTimeout(2500); T.ok(await p.evaluate(()=>/recetas/.test((document.querySelector('.fallback')||{}).textContent||'')),'sin data/recetas2.json muestra un aviso'); }
  await T.fin(); })();
