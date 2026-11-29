// Nivel 2: carrera de chivas (carrera.html): diseño, sala, carrera completa, red, paisajes y acceso.
const T=require('./lib');
const solapan = (a,b) => Math.max(0,Math.min(a.x+a.w,b.x+b.w)-Math.max(a.x,b.x))*Math.max(0,Math.min(a.y+a.h,b.y+b.h)-Math.max(a.y,b.y));
(async()=>{
 // --- diseño, sala y arranque con el diseño guardado
 { const {p}=await T.abrir('carrera.html?diseno#prueba',{viewport:{width:1280,height:900}}); await p.waitForFunction(()=>window.__r,null,{timeout:30000});
   T.ok(await p.isVisible('#disenio'),'se ve el diseño de la chiva');
   const sala=await p.evaluate(()=>({modo:!!document.querySelector('#sala .modo'),botones:document.querySelectorAll('#sala [data-m]').length,solo:document.querySelector('#sala [data-m="solo"]').getAttribute('aria-pressed')}));
   T.ok(sala.modo&&sala.botones===3&&sala.solo==='true','la sala ofrece solo, crear sala y unirse '+JSON.stringify(sala));
   await p.click('#colTrompa button:nth-child(2)'); await p.click('#colCuerpo button:nth-child(3)'); await p.click('#colFranja button:nth-child(2)'); await p.click('#optTexto button:nth-child(2)'); await p.click('#optCarga button:nth-child(2)');
   const d=await p.evaluate(()=>Guardado.progreso().chiva); T.ok(d&&d.texto==='Timaná'&&d.cab&&d.cuerpo&&d.franja&&d.carga===1,'el diseño se guarda en la partida '+JSON.stringify(d));
   const go=await p.evaluate(()=>{const b=document.getElementById('goBtn'),r=b.getBoundingClientRect();return {texto:b.textContent,disabled:b.disabled,inside:r.bottom<=innerHeight&&r.top>=0&&r.right<=innerWidth};});
   T.ok(!go.disabled&&go.inside,'el botón de empezar se puede pulsar y cabe en la pantalla '+JSON.stringify(go.texto));
   await p.click('#goBtn'); await p.waitForFunction(()=>__r.game.phase==='running',null,{timeout:8000});
   const ini=await p.evaluate(()=>({n:__r.cars.length,cuerpo:__r.player.design.cuerpo,lane:__r.player.lane,start:document.getElementById('start').hidden}));
   T.ok(ini.n===4&&ini.cuerpo===d.cuerpo&&ini.lane===0&&ini.start,'empieza con mi diseño, mi carril y 4 chivas '+JSON.stringify(ini));
   T.ok(p.errs.length===0,'sin errores '+JSON.stringify(p.errs)); await p.context().close(); }
 // --- carrera completa: turbo, parada, choque, meta y estrellas
 { const {p}=await T.abrir('carrera.html#prueba',{viewport:{width:1280,height:760}}); await p.waitForFunction(()=>window.__r&&__r.game.phase==='running',null,{timeout:30000});
   await p.keyboard.press('ArrowRight'); T.ok(await p.evaluate(()=>__r.player.lane===1),'la flecha derecha cambia de carril');
   await p.evaluate(()=>{ __r.player.fuel=0; __r.player.turbo=0; __r.updateHUD(); });
   await p.keyboard.press('KeyE');
   const sin=await p.evaluate(()=>({turbo:__r.player.turbo,banner:document.getElementById('banner').textContent,lbl:document.getElementById('turboLbl').textContent}));
   T.ok(sin.turbo===0&&/Sin combustible/.test(sin.banner)&&sin.lbl==='Tanque 0/5','sin tanque lleno el turbo no arranca y avisa '+JSON.stringify(sin));
   await p.evaluate(()=>{ __r.player.fuel=__r.R.tanques; __r.updateHUD(); });
   await p.keyboard.press('KeyE');
   const con=await p.evaluate(()=>({turbo:__r.player.turbo,fuel:__r.player.fuel}));
   T.ok(con.turbo>0&&con.fuel===0,'el turbo se activa con el teclado y gasta los 5 tanques '+JSON.stringify(con));
   // Un bidón llena un tanque; con el tanque lleno el turbo empuja mucho más que la marcha normal
   const fuel=await p.evaluate(()=>{
     const a=__r, p=a.player, t=a.BIDONES.find(q=>!q.taken);
     p.fuel=0; p.bidones=0; p.turbo=0; p.invulnerable=1; p.speed=a.R.velBase;
     p.lane=t.lane; p.lat=t.lane*a.R.anchoCarril; p.s=t.s-.2;
     a.step(1/60);
     const bidon={tomado:t.taken,fuel:p.fuel,bidones:p.bidones};
     p.fuel=a.R.tanques; a.tryTurbo();
     const turbo=p.turbo, gasta=p.fuel; p.speed=a.R.velBase;
     for(let i=0;i<60;i++) a.stepPlayer(p,1/60);
     return {bidon,turbo,gasta,base:a.R.velBase,pico:p.speed,cfg:a.R.turbo};
   });
   T.ok(fuel.bidon.tomado&&fuel.bidon.fuel===1&&fuel.bidon.bidones===1,'recoger un bidón llena un tanque y suma al marcador '+JSON.stringify(fuel.bidon));
   T.ok(fuel.turbo>0&&fuel.gasta===0&&fuel.pico>fuel.base*1.5&&fuel.cfg>=1.7,'el turbo gasta el tanque y acelera de verdad '+JSON.stringify({base:fuel.base,pico:fuel.pico,cfg:fuel.cfg}));
   const sim=await p.evaluate(()=>{
     const a=__r; a.game.phase='running';
     a.player.cargo=1; a.player.lane=0; a.player.lat=0; a.player.s=a.STOPS[1].s-1;
     for(let i=0;i<12;i++) a.step(1/60);
     const repaired={cargo:a.player.cargo,seals:a.game.seals};
     const o=a.OBST.find(x=>!x.hit&&Math.abs(x.s-a.player.s)>5);
     a.player.cargo=3; a.player.invulnerable=0; a.player.lane=o.lane; a.player.lat=o.lane*a.R.anchoCarril; a.player.s=o.s-.5;
     for(let i=0;i<20;i++) a.step(1/60);
     const hit={cargo:a.player.cargo,hit:o.hit};
     a.player.s=a.LEN-1; a.player.speed=a.R.velBase*2; a.player.tFin=0;
     for(let i=0;i<20&&a.game.phase!=='ended';i++) a.step(1/60);
     return {repaired,hit,ended:a.game.phase,place:a.game.place,saved:Guardado.progreso().carrera,expected:a.R.estrellas[a.game.place],
             fin:{visible:!document.getElementById('end').hidden,stars:document.getElementById('stars').getAttribute('aria-label'),again:!document.getElementById('again').hidden}};
   });
   T.ok(sim.repaired.cargo===2&&sim.repaired.seals===1,'la parada repara una pieza y da sello '+JSON.stringify(sim.repaired));
   T.ok(sim.hit.hit===true&&sim.hit.cargo===2,'el choque quita una pieza sin terminar la partida '+JSON.stringify(sim.hit));
   T.ok(sim.ended==='ended'&&sim.place===1,'llegar a Pitalito termina la carrera y da el puesto');
   T.ok(sim.saved===sim.expected&&sim.fin.visible&&sim.fin.again,'las estrellas guardadas y el fin de carrera siguen la tabla de puestos '+JSON.stringify({saved:sim.saved,expected:sim.expected,stars:sim.fin.stars}));
   // Al terminar: celebración, chiva quieta (sin la interpolación «acelerada») y música a tempo normal
   const fin=await p.evaluate(async()=>{
     const a=__r, xs=[], sh=[];
     for(let i=0;i<12;i++){ await new Promise(ok=>requestAnimationFrame(ok)); xs.push(a.player.group.position.x); sh.push(a.game.shake); }
     const salto=Math.max(...xs.map((x,i)=>i?Math.abs(x-xs[i-1]):0));
     return {salto:+salto.toFixed(4),shake:Math.max(...sh),fiesta:document.querySelectorAll('#fiesta i').length,
             clase:document.getElementById('end').className,fast:Papel.Sound.fast};
   });
   T.ok(fin.salto<0.02&&fin.shake===0,'al terminar la chiva se queda quieta y la pantalla no tiembla '+JSON.stringify(fin));
   T.ok(fin.fiesta>0&&fin.clase.includes('fiesta')&&fin.fast===false,'la llegada se celebra con papelitos y la música vuelve a su tempo '+JSON.stringify({fiesta:fin.fiesta,clase:fin.clase,fast:fin.fast}));
   T.ok(p.errs.length===0,'sin errores '+JSON.stringify(p.errs)); }
 // --- paisajes de las 5 zonas, letreros legibles, chiva sin temblor y turbo explicado
 { const {p}=await T.abrir('carrera.html#prueba',{viewport:{width:1280,height:760}});
   await p.waitForFunction(()=>window.__r&&__r.game.phase==='running',null,{timeout:30000});
   const pais=await p.evaluate(()=>{
     const a=__r, V=THREE.Vector3;
     const zonas=a.ZONES.map(z=>({id:z.id,nombre:z.nombre,props:a.DECOR.filter(d=>d.userData.zona===z.id).length}));
     const malos=[];
     a.SIGNS.forEach(m=>{
       const s=m.userData.s, n=new V(0,0,1).applyQuaternion(m.quaternion);
       const tg=a.curve.getTangentAt(Math.min(1,Math.max(0,s/a.LEN)),new V());
       if(m.userData.tipo==='portal'){ if(n.dot(tg)>-0.985) malos.push('portal '+s.toFixed(0)); }
       else { const r=new V(-tg.z,0,tg.x); if(Math.abs(n.dot(r))<0.985) malos.push('zona '+s.toFixed(0)); }
     });
     const colores=a.ZONES.map(z=>{ a.updateZone(1,z.to*a.LEN-1); return a.scene.background.getHexString(); });
     // Cada letrero debe ir clavado en sus dos postes (no tres piezas sueltas)
     const postes=[];
     a.scene.traverse(o=>{ if(o.isMesh&&o.geometry.type==='BoxGeometry'&&o.geometry.parameters.height>=2) postes.push(o); });
     const sueltos=[];
     a.SIGNS.forEach(m=>{
       m.updateWorldMatrix(true,false);
       const w=m.geometry.parameters.width, borde=m.position.y-m.geometry.parameters.height/2;
       let clavados=0;
       postes.forEach(o=>{
         o.parent.updateWorldMatrix(true,false);
         const p=o.position.clone().applyMatrix4(o.parent.matrixWorld), lp=m.worldToLocal(p.clone());
         if(Math.abs(lp.x)<=w/2 && lp.z<0 && lp.z>-.6 && p.y<=borde+.02 && p.y+o.geometry.parameters.height>=borde) clavados++;
       });
       if(clavados<2) sueltos.push(m.userData.tipo+' '+m.userData.s.toFixed(0)+' postes:'+clavados);
     });
     a.reset(); a.begin(); a.game.countdown=0; a.step(1/60);
     a.player.s=a.LEN*.1; a.player.lat=0; a.player.lane=0; a.player.speed=a.R.velBase; a.step(1/60);
     const s0=a.player.oS, s1=a.player.s, medio=(s0+s1)/2;
     const P=a.sample(medio,0,new V());
     a.renderCars(.5); const d0=P.distanceTo(a.player.group.position);
     a.renderCars(1); const d1=P.distanceTo(a.player.group.position);
     return {zonas,malos,colores,signs:a.SIGNS.length,postes:postes.length,sueltos,interp:{s0,s1,d0,d1}};
   });
   T.ok(pais.zonas.length===5&&pais.zonas.every(z=>z.props>=20),'las 5 zonas tienen paisaje propio '+JSON.stringify(pais.zonas));
   T.ok(pais.signs>=10&&pais.malos.length===0,'los letreros miran a la chiva y no salen al revés '+JSON.stringify(pais.malos));
   T.ok(pais.sueltos.length===0&&pais.postes>=20,'cada letrero va clavado en sus dos postes, de una sola pieza '+JSON.stringify(pais.sueltos));
   T.ok(new Set(pais.colores).size===5,'el cielo cambia en cada zona '+JSON.stringify(pais.colores));
   T.ok(pais.interp.d0<0.05&&pais.interp.d1>0.1,'la chiva se dibuja interpolada y no tiembla '+JSON.stringify(pais.interp));
   await p.evaluate(()=>{ __r.player.turbo=0; __r.player.fuel=2; __r.updateHUD(); });
   const turbo=await p.evaluate(()=>({lbl:document.getElementById('turboLbl').textContent,hint:document.getElementById('turboHint').textContent,
     txt:document.getElementById('tTurboTxt').textContent,visible:getComputedStyle(document.getElementById('turboHint')).display,
     llenos:document.querySelectorAll('#tanques i.on').length,todos:document.querySelectorAll('#tanques i').length}));
   T.ok(turbo.lbl==='Tanque 2/5'&&/Recoge 3 bidones/i.test(turbo.hint)&&turbo.llenos===2&&turbo.todos===5&&turbo.visible!=='none','el tanque dice cuántos bidones faltan '+JSON.stringify(turbo));
   await p.evaluate(()=>{ __r.player.fuel=__r.R.tanques; __r.updateHUD(); });
   const lleno=await p.evaluate(()=>({lbl:document.getElementById('turboLbl').textContent,hint:document.getElementById('turboHint').textContent,
     txt:document.getElementById('tTurboTxt').textContent,llenos:document.querySelectorAll('#tanques i.on').length}));
   T.ok(lleno.lbl==='Turbo listo'&&/Pulsa Turbo/i.test(lleno.hint)&&lleno.txt==='listo'&&lleno.llenos===5,'con 5 tanques el turbo se avisa listo '+JSON.stringify(lleno));
   const zoom=await p.evaluate(async()=>{
     const a=__r, base=a.camera.fov, paso=()=>new Promise(ok=>requestAnimationFrame(ok));
     a.game.paused=false; a.game.phase='ended';   // solo se mide la cámara: no hace falta simular
     a.player.turbo=a.R.turboDura*3;
     for(let i=0;i<40;i++) await paso();
     const turbo=a.camera.fov;
     a.player.turbo=0;
     for(let i=0;i<80;i++) await paso();
     return {base:+base.toFixed(1),turbo:+turbo.toFixed(1),quieto:+a.camera.fov.toFixed(1)};
   });
   T.ok(zoom.turbo>zoom.base+4&&Math.abs(zoom.quieto-zoom.base)<1,'el turbo abre el campo de visión y luego vuelve '+JSON.stringify(zoom));
   T.ok(p.errs.length===0,'sin errores '+JSON.stringify(p.errs)); await p.context().close(); }
 // --- red: estado del anfitrión, entradas del invitado, avisos y diseños
 { const {p}=await T.abrir('carrera.html#prueba',{viewport:{width:1280,height:760}}); await p.waitForFunction(()=>window.__r&&__r.game.phase==='running',null,{timeout:30000});
   const red=await p.evaluate(()=>{
     const a=__r; for(let i=0;i<90;i++) a.step(1/60);
     const s=a.snapshot(), hostS=s.c.find(c=>c[0]===0)[2];
     a.reset(); a.begin(); a.applySnapshot(s);
     for(let i=0;i<40;i++) a.clientFrame(1/60);
     const guest=a.player.s;
     a.hacer([{slot:0,nombre:'Ana'},{slot:1,nombre:'Beto'}]);
     a.game.phase='running'; a.game.started=true;
     const remoto=a.cars.find(c=>c.slot===1); remoto.fuel=a.R.tanques;
     a.entradaRemota(1,{t:'in',l:1,tk:1});
     const otro=remoto; const otroDatos={lane:otro.lane,turbo:otro.turbo,fuel:otro.fuel};
     const b=document.getElementById('banner'); b.className='banner'; b.textContent='';
     a.avisar(1,'AVISO-AJENO'); const ajeno=b.textContent; a.avisar(0,'AVISO-PROPIO'); const propio=b.textContent;
     a.reset(); a.hacer([{slot:0,nombre:'Ana'},{slot:1,nombre:'Beto'}]);
     const antes=a.colorCuerpo(1); a.aplicaDisenios({1:{cuerpo:'#7b3fa0',cab:'#3f9bd1'}});
     return {fase:s.ph,n:s.c.length,ev:Array.isArray(s.ev),hostS,guest,otro:otroDatos,ajeno,propio,
             colores:{antes,despues:a.colorCuerpo(1)}};
   });
   T.ok(red.n===4&&red.fase&&red.ev,'el anfitrión manda el estado de las 4 chivas '+JSON.stringify({n:red.n,fase:red.fase,ev:red.ev}));
   T.ok(Math.abs(red.guest-red.hostS)<1.5,'el invitado dibuja la posición que manda el anfitrión '+JSON.stringify({host:red.hostS,guest:red.guest}));
   T.ok(red.otro.lane===1&&red.otro.turbo>0&&red.otro.fuel===0,'el carril y el turbo del invitado se aplican en el anfitrión '+JSON.stringify(red.otro));
   T.ok(red.ajeno!=='AVISO-AJENO'&&red.propio==='AVISO-PROPIO','el aviso de otro jugador no se muestra a los demás '+JSON.stringify({ajeno:red.ajeno,propio:red.propio}));
   T.ok(red.colores.antes!==red.colores.despues&&red.colores.despues==='#7b3fa0','el diseño del otro jugador se aplica al llegar '+JSON.stringify(red.colores));
   const fin=await p.evaluate(()=>{ const a=__r; a.reset(); a.hacer([{slot:0,nombre:'Ana'},{slot:1,nombre:'Beto'}]);
     a.cars[0].tFin=10; a.cars[1].tFin=9; a.cars[2].tFin=11; a.cars[3].tFin=12;
     const rk=a.cars.slice().sort((x,y)=>x.tFin-y.tFin); a.mostrarFin(rk);
     return {place:a.game.place,visible:!document.getElementById('end').hidden,again:!document.getElementById('again').hidden,wait:document.getElementById('waitHost').hidden};});
   T.ok(fin.place===2&&fin.visible&&fin.again&&fin.wait,'el puesto final sale del orden de llegada '+JSON.stringify(fin));
   const grupo=await p.evaluate(()=>{ const a=__r; a.hacer([{slot:0,nombre:'Ana'},{slot:1,nombre:'Beto'}]); a.begin();
     a.game.countdown=0; a.step(1/60);
     a.cars.forEach(c=>{ c.speed=4; });
     a.player.s=a.LEN-0.2; a.player.speed=4;
     for(let i=0;i<4;i++) a.step(1/60);
     const soloYo={fase:a.game.phase,espera:a.game.espera};
     const otro=a.cars.find(c=>c.slot===1); otro.s=a.LEN; otro.speed=4;
     for(let i=0;i<3;i++) a.step(1/60);
     return {soloYo,fase:a.game.phase,times:a.cars.map(c=>c.tFin>0),place:a.game.place};});
   T.ok(grupo.soloYo.fase==='running'&&grupo.soloYo.espera&&grupo.fase==='ended'&&grupo.times.every(Boolean),
     'en grupo la carrera espera al último jugador antes de cerrar '+JSON.stringify(grupo));
   T.ok(p.errs.length===0,'sin errores '+JSON.stringify(p.errs)); await p.context().close(); }
 // --- celular acostado y vertical
 { const {p}=await T.abrir('carrera.html?diseno#prueba',{viewport:{width:844,height:390},hasTouch:true,isMobile:true});
   await p.waitForFunction(()=>window.__r,null,{timeout:30000});
   const start=await p.evaluate(()=>{const r=document.getElementById('goBtn').getBoundingClientRect();const m=document.querySelector('#sala .modo').getBoundingClientRect();
     return {inside:r.bottom<=innerHeight&&r.top>=0&&r.right<=innerWidth,modo:m.width<=innerWidth&&m.right<=innerWidth};});
   T.ok(start.inside&&start.modo,'en horizontal el botón de empezar y la sala quedan dentro de la pantalla');
   await p.click('#goBtn'); await p.waitForFunction(()=>__r.game.phase==='running',null,{timeout:8000});
   if(await p.isVisible('#girarOk')) await p.click('#girarOk');
   await p.tap('#tRight'); await p.evaluate(()=>{ __r.player.fuel=__r.R.tanques; });
   await p.tap('#tTurbo'); await p.waitForTimeout(120);
   const touch=await p.evaluate(()=>({lane:__r.player.lane,turbo:__r.player.turbo,boxes:['status','route','tools','cargo','tLeft','tRight','tTurbo'].map(id=>{const r=document.getElementById(id).getBoundingClientRect();return {id,x:r.x,y:r.y,w:r.width,h:r.height};})}));
   T.ok(touch.lane===1&&touch.turbo>0,'los botones táctiles cambian de carril y activan turbo');
   const pairs=[['status','route'],['route','cargo'],['cargo','tLeft'],['tLeft','tTurbo']];
   const bad=pairs.filter(([a,b])=>{const x=touch.boxes.find(q=>q.id===a),y=touch.boxes.find(q=>q.id===b);return x&&y&&solapan(x,y)>0;});
   T.ok(bad.length===0,'el HUD táctil no se encima ('+bad.map(x=>x.join('+')).join(',')+')');
   T.ok(p.errs.length===0,'sin errores '+JSON.stringify(p.errs)); await p.context().close(); }
 { const {p}=await T.abrir('carrera.html?diseno#prueba',{viewport:{width:390,height:844},hasTouch:true,isMobile:true});
   await p.waitForFunction(()=>window.__r,null,{timeout:30000});
   const r=await p.evaluate(()=>{const b=document.getElementById('goBtn').getBoundingClientRect();return {inside:b.bottom<=innerHeight&&b.top>=0&&b.right<=innerWidth};});
   T.ok(r.inside,'en vertical el botón de empezar queda dentro de la pantalla');
   T.ok(p.errs.length===0,'sin errores '+JSON.stringify(p.errs)); }
 // --- acceso: sin las pistas del taller vuelve a la exploración
 { const {p}=await T.abrir('carrera.html?exigir#prueba'); await p.waitForURL(/finca\.html\?nivel=2/,{timeout:15000}).catch(()=>{}); T.ok(/finca\.html\?nivel=2/.test(p.url()),'sin las pistas del taller vuelve a la exploración'); }
 await T.fin(); })();

