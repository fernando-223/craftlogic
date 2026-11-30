function drawValley(canvas,game,mission,position=game){
  const ctx=canvas.getContext('2d'),rows=game.grid, w=canvas.width,h=canvas.height;
  const colors=['#97c36b','#e5ac77','#72b49a','#b0dbe2','#d0aa70','#a5b895'];
  const grass=colors[mission.number-1];
  const unit=Math.min((w-64)/rows[0].length,(h-85)/(rows.length*.72));
  const depth=unit*.72,left=(w-unit*rows[0].length)/2,top=(h-depth*rows.length)/2+8;
  const gradient=ctx.createLinearGradient(0,0,0,h);
  gradient.addColorStop(0,'#254c60');gradient.addColorStop(1,'#14323d');
  ctx.fillStyle=gradient;ctx.fillRect(0,0,w,h);
  function rect(x,y,a,b,color){ctx.fillStyle=color;ctx.fillRect(x,y,a,b);}
  function cube(x,y,size,height,face,side){
    rect(x,y-height,size,size*.72,face);
    rect(x,y-height+size*.72,size,height,side);
    rect(x+2,y-height+2,size-4,2,'#ffffff45');
  }
  function mark(x,y,symbol,color){
    ctx.textAlign='center';ctx.textBaseline='middle';ctx.font='bold '+Math.round(unit*.34)+'px system-ui';
    ctx.fillStyle=color;ctx.fillText(symbol,x+unit/2,y+depth*.41);
  }
  rows.forEach((row,j)=>row.forEach((tile,i)=>{
    const x=left+i*unit,y=top+j*depth;
    cube(x,y,unit-1,5,tile==='I'?'#b7f4ff':tile==='~'?'#43a9c3':grass,'#507660');
    if(tile==='#'){
      cube(x+2,y-1,unit-5,unit*.28,'#82979b','#516870');
      rect(x+unit*.15,y-unit*.12,unit*.23,3,'#b4c2bf');
    }else if(tile==='='||tile==='M'){
      for(let k=0;k<3;k++)cube(x+unit*.16,y+k*unit*.13,unit*.66,3,'#cb985c','#946c42');
      if(tile==='M')mark(x,y,'M','#312917');
    }else if(tile==='C'){
      ctx.fillStyle='#1e738b';ctx.beginPath();ctx.moveTo(x+unit*.5,y-5);ctx.lineTo(x+unit*.72,y+depth*.24);ctx.lineTo(x+unit*.5,y+depth*.73);ctx.lineTo(x+unit*.28,y+depth*.24);ctx.closePath();ctx.fill();
      rect(x+unit*.45,y+2,unit*.1,unit*.18,'#a4fffa');
    }else if(tile==='P'){
      rect(x+unit*.13,y-6,unit*.74,depth*.85,'#683786');rect(x+unit*.23,y,unit*.54,depth*.60,'#e4aafc');mark(x,y,'P','#51256b');
    }else if('!D123'.includes(tile)){
      cube(x+unit*.15,y,unit*.7,6,tile==='D'&&!game.open?'#834a37':'#efd17c','#a87742');
      mark(x,y,tile==='D'&&game.open?'✓':tile,'#33262d');
    }else if(tile==='I'){mark(x,y,'❄','#17576a');}else if(tile==='~'){mark(x,y,'≈','#d8fcff');}
    if(i===game.x&&j===game.y){
      const ax=left+(position.x+.32)*unit,ay=top+position.y*depth+unit*.17;
      cube(ax,ay+unit*.15,unit*.36,unit*.19,'#f3a13e','#a94e24');
      cube(ax+unit*.02,ay-unit*.08,unit*.32,unit*.14,'#f6d9ac','#d89a68');
      rect(ax,ay-unit*.19,unit*.35,unit*.1,'#30494b');
      rect(ax+unit*.22,ay+unit*.015,unit*.045,unit*.05,'#243640');
    }
  }));
}
function renderLesson() {
  const mission = state.lesson;
  const game = Expeditions.start(mission);
  const actions = [];
  const page = el('section', 'expedition');
  const layout = el('div', 'play-layout');
  const scene = el('div');
  const stage = el('div', 'playfield');
  const canvas = el('canvas');
  canvas.width = 900;
  canvas.height = 420;
  canvas.setAttribute('role', 'img');
  canvas.setAttribute('aria-label', 'Mapa de ' + mission.title);
  stage.append(canvas);

  const guide = el('aside', 'panel field-guide');
  const inventory = el('p', 'inventory');
  const feedback = el('p', 'notice', 'Explora el mapa hasta alcanzar el portal.');
  feedback.setAttribute('role', 'status');
  const pad = el('div', 'direction-pad');
  pad.setAttribute('role', 'group');
  pad.setAttribute('aria-label', 'Controles de movimiento');
  const mapText = el('details');
  const map = el('pre');
  mapText.append(el('summary', '', 'Leer mapa por filas'), map,
    el('p', '', '@: tú · P: portal · #: roca · M: madera · ~: agua · I: hielo deslizante · =: puente · C: cristal · !: palanca · D: puerta · 1, 2, 3: balizas · punto: camino.'));
  let ended = false;
  let saving = false;
  let saved = false;
  const finish = button('Terminar y guardar intento', 'primary', saveAttempt);
  const again = button('Jugar otra vez', '', renderLesson);
  again.hidden = true;
  const back = button('← Atlas', '', () => loadDashboard());
  const directions = [['N','↑ Norte'], ['W','← Oeste'], ['S','↓ Sur'], ['E','→ Este']];
  for (const [direction, label] of directions) {
    const control = button(label, '', () => move(direction));
    control.dataset.dir = direction;
    pad.append(control);
  }

  function paint() {
    drawValley(canvas, game, mission);
    inventory.textContent = 'Fila ' + (game.y + 1) + ', columna ' + (game.x + 1) +
      ' · Madera: ' + game.wood + ' · Pasos: ' + game.moves;
    map.textContent = game.grid.map((row, y) =>
      row.map((tile, x) => x === game.x && y === game.y ? '@' : tile).join('')
    ).join('\n');
    finish.disabled = !actions.length || saving || saved;
    for (const control of pad.children) control.disabled = ended;
  }

  let frame;
  function animateMove(origin) {
    cancelAnimationFrame(frame);
    if (matchMedia('(prefers-reduced-motion: reduce)').matches) return;
    const started = performance.now();
    const duration = Math.min(300, 100 * Math.hypot(game.x - origin.x, game.y - origin.y));
    if (!duration) return;
    function draw(now) {
      if (!page.isConnected) return;
      const t = Math.min(1, (now - started) / duration);
      drawValley(canvas, game, mission, {
        x: origin.x + (game.x - origin.x) * t,
        y: origin.y + (game.y - origin.y) * t
      });
      if (t < 1) frame = requestAnimationFrame(draw);
    }
    frame = requestAnimationFrame(draw);
  }

  function move(direction) {
    if (ended) return;
    const origin = {x: game.x, y: game.y};
    actions.push(direction);
    const message = Expeditions.step(game, direction);
    paint();
    animateMove(origin);
    feedback.textContent = message + ' ' + inventory.textContent;
    if (game.won || actions.length >= 2048) saveAttempt();
  }

  async function saveAttempt() {
    if (!actions.length || saving || saved) return;
    ended = true;
    saving = true;
    paint();
    feedback.textContent = game.won ? '¡Portal alcanzado! Guardando tu recorrido…' : 'Guardando el intento…';
    try {
      const result = await api('/attempts', {
        method: 'POST',
        body: JSON.stringify({moduleId: mission.id, actions})
      });
      saved = true;
      feedback.textContent = result.success ? '¡Expedición completada! ' + result.score + ' puntos guardados.' : 'Intento guardado. Puedes volver a explorar.';
      again.hidden = false;
    } catch (error) {
      finish.textContent = 'Reintentar guardado';
      feedback.textContent = error.message + ' Tu recorrido sigue aquí. Pulsa Reintentar guardado.';
    } finally {
      saving = false;
      paint();
      if (page.isConnected) (saved ? again : finish).focus();
    }
  }

  const keys = {ArrowUp:'N', ArrowLeft:'W', ArrowDown:'S', ArrowRight:'E', w:'N', a:'W', s:'S', d:'E'};
  page.addEventListener('keydown', event => {
    if (ended || event.ctrlKey || event.metaKey || event.altKey) return;
    const direction = keys[event.key];
    if (!direction) return;
    event.preventDefault();
    move(direction);
  });
  const title = el('h1', '', mission.title);
  title.tabIndex = -1;
  guide.append(el('h2', '', 'Tu misión'), el('p', '', mission.goal),
    el('p', '', 'Muévete con las flechas, las teclas W A S D o los botones. Al llegar al portal se guardará tu recorrido.'),
    pad, feedback, finish, again);
  scene.append(stage, inventory, mapText);
  layout.append(scene, guide);
  page.append(back, title, layout);
  app.replaceChildren(page);
  paint();
  title.focus();
}
