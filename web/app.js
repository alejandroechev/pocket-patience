import {deal,draw,canRecycle,canRegroup,regroup,relocationsLeft,swapsLeft,swapAccordion,move,cardsAt,exposed,won,rank,suit,suits,suitNames,ranks,red,label,hasAutoFinish,foundationFinish} from './game.js';

const $ = id => document.getElementById(id);
const names = {klondike:'Klondike',pyramid:'Pirámide',spider:'Spider',freecell:'FreeCell',accordion:'Acordeón',golf:'Golf',montecarlo:'Montecarlo'};
const movesText = n => `${n} ${n===1?'movimiento':'movimientos'}`;
const rules = {
  accordion:'Lee las pilas de izquierda a derecha y continúa en la fila siguiente. Toca una pila y luego la anterior o la tercera anterior. Puedes juntar las dos pilas si sus cartas superiores tienen el mismo valor o palo. Se mueve toda la pila y los huecos se cierran. Hasta tres veces por partida puedes pulsar Intercambiar y tocar dos pilas cualesquiera para cambiar solo sus cartas superiores. Ganas al reunir las 52 cartas en una pila.',
  golf:'Toca la carta libre de una columna para descartarla si su valor es uno mayor o menor que el del descarte. El palo no importa y el as conecta con el rey. Para mover una sola carta sin descartarla, toca primero una columna vacía (+) y luego la carta libre de otra columna. Toca el mazo para cambiar la carta del descarte. Solo hay una vuelta al mazo. Vacía las siete columnas para ganar.',
  montecarlo:'Retira dos cartas del mismo valor que se toquen por un lado o una esquina. Tienes tres traslados en toda la partida: toca una carta y luego cualquier hueco. Puedes usar los tres seguidos o guardarlos para más adelante. Retirar parejas no gasta traslados y reagrupar no los repone. Elige Izquierda para juntar las cartas dentro de cada fila o Arriba para juntarlas dentro de cada columna. El mazo rellena los huecos en orden de lectura. Ganas al retirar toda la baraja.',
  klondike:'Lleva las cartas a las cuatro bases, del as al rey y por palo. En las columnas, baja de valor alternando rojo y negro. Solo un rey puede iniciar una columna vacía. Toca el mazo para sacar una carta. Cuando se acabe, tócalo otra vez para dar la vuelta al descarte.',
  pyramid:'Retira las cartas libres por parejas que sumen 13. El as vale 1; la jota (J), 11; y la reina (Q), 12. El rey (K) se retira solo. Una carta queda libre cuando ya no tiene cartas encima. También puedes usar la carta superior del descarte. Puedes recorrer el mazo tres veces en total. Toca el mazo vacío para voltear el descarte sin barajarlo. Ganas al vaciar la pirámide.',
  spider:'Juegas con un solo palo. Ordena las cartas de mayor a menor: por ejemplo, pon un 7 sobre un 8. Puedes mover juntas las cartas consecutivas. Cada escalera completa del rey al as se retira sola. Completa ocho para ganar. Toca el mazo para repartir una carta en cada columna; ninguna puede estar vacía.',
  freecell:'Lleva los cuatro palos del as al rey a sus bases. En las columnas, ordena de mayor a menor alternando rojo y negro. Cada celda libre guarda una sola carta. Puedes mover una secuencia si hay suficientes celdas y columnas vacías para trasladarla carta a carta. Cualquier carta puede iniciar una columna vacía.'
};
const key='pocket-patience-v1';
let data;
try { data=JSON.parse(localStorage.getItem(key)); } catch {}
if (!data || !names[data.mode] || !data.games?.[data.mode]?.game) {
  data={mode:'klondike',games:{klondike:{game:deal('klondike'),history:[]}},size:0,font:0,print:0};
}
data.print ??= data.font;
const session=()=>data.games[data.mode], game=()=>session().game;
let selected=null, swapping=false, note='', saveOK=true;
function persist() {
  try {localStorage.setItem(key,JSON.stringify(data)); saveOK=true;} catch {saveOK=false;}
}
function commit(action) {
  const s=session(), before=JSON.stringify(s.game);
  const previousDown=s.game.down?.slice();
  if (!action(s.game)) return false;
  s.history.push(before);
  if(s.history.length>40) s.history.shift();
  selected=null; swapping=false; note=''; saveAndRender(previousDown);
  if(!hasAutoFinish(s.game) && won(s.game)) victory();
  return true;
}
function stock() {
  if(!commit(draw)){selected=null;note=game().mode==='spider' && game().stock.length?'Llena las columnas vacías antes de repartir.':'El mazo está vacío. Prueba otra jugada o toca Deshacer.';render();}
}
const same=(a,b)=>a && a.zone===b.zone && a.i===b.i && a.at===b.at;
function tap(loc) {
  const g=game();
  if(won(g)){if(!hasAutoFinish(g))victory();return;}
  if(g.mode==='golf'){
    if(loc.zone!=='col')return;
    if(!g.cols[loc.i].length){
      selected=same(selected,loc)?null:loc;
      note=selected?'Elige la carta libre que quieres mover aquí.':'';
      render();
    }else if(!commit(s=>move(s,loc,selected??{zone:'waste'}))){
      note='Elige un valor consecutivo al descarte o toca primero una columna vacía.';render();
    }
    return;
  }
  if(selected && same(selected,loc)){selected=null;note='';return render();}
  if(swapping && selected){commit(s=>swapAccordion(s,selected.i,loc.i));return;}
  if(selected && commit(s=>move(s,selected,loc))) return;
  const hand=cardsAt(g,loc);
  if(!hand.length || (g.mode==='freecell' && loc.zone==='home')){note='No puedes mover esa carta.';return render();}
  if(g.mode==='pyramid' && rank(hand[0])===13) return commit(s=>move(s,loc,{zone:'discard'}));
  selected=loc;
  note=`Selección: ${label(hand[0])}.`;
  render();
}
function el(tag,cls,text) {
  const e=document.createElement(tag); if(cls)e.className=cls;if(text!=null)e.textContent=text;return e;
}
function gameIcon(mode) {
  const ns='http://www.w3.org/2000/svg', svg=document.createElementNS(ns,'svg'), use=document.createElementNS(ns,'use');
  svg.setAttribute('class','game-icon');svg.setAttribute('aria-hidden','true');
  svg.setAttribute('viewBox','0 0 24 24');use.setAttribute('href',`./juegos.svg#${mode}`);svg.append(use);return svg;
}
function button(text,desc,fn,cls) {
  const b=el('button',cls,text);b.setAttribute('aria-label',desc);b.onclick=fn;return b;
}
function decorate(b,loc) {
  if(same(selected,loc)){b.classList.add('selected');b.setAttribute('aria-pressed','true');}
  return b;
}
function face(c,loc,enabled=true) {
  const b=button('',label(c),()=>tap(loc),'card'+(red(c)?' red':''));
  b.append(el('span','',ranks[rank(c)-1]),el('span','',suits[suit(c)]),el('span','pip',suits[suit(c)]));
  b.disabled=!enabled;if(!enabled)b.classList.add('covered');
  return decorate(b,loc);
}
function slot(text,desc,loc) {
  const b=button(text,desc,()=>tap(loc),'slot');
  if(loc.zone==='home') b.classList.add('foundation',red(loc.i*13)?'red':'black');
  return decorate(b,loc);
}
function render(g=game(),previousDown) {
  const board=$('board'),line=el('div','line');
  $('win').hidden=!(hasAutoFinish(game()) && won(game()));
  $('title').replaceChildren(gameIcon(g.mode),names[g.mode]);$('undo').disabled=!session().history.length;
  const root=document.documentElement;
  root.style.fontSize=['100%','120%','145%'][data.font];
  board.dataset.print=data.print;
  root.style.setProperty('--face',[1,1.38,1.6][data.print]);
  const count=g.mode==='spider'||g.piles?5:g.cols?.length||7;
  root.style.setProperty('--cols',count);
  board.dataset.mode=g.mode;
  const width=[`min(96px, calc((100cqw - ${12+count*4}px)/${count}))`,'76px','96px'][data.size];
  let cardSize=width;
  if(g.mode==='montecarlo'){
    cardSize=`min(${width}, max(30px, calc((100cqh - 104px)/6)))`;
  }else if(g.mode!=='spider' && !g.piles){
    const units=g.cols
      ? 2*1.44+Math.max(...g.cols.map((p,i)=>Math.max(0,p.length-g.down[i]-1)))*.68
      : 1.44+7*.76;
    const fixed=g.cols?32+Math.max(...g.down)*4:48;
    cardSize=`min(${width}, max(30px, calc((100cqh - ${fixed}px)/${units})))`;
  }
  board.style.setProperty('--card',cardSize);
  board.replaceChildren(line);
  if(g.mode==='montecarlo'){
    const controls=el('div','regroup-actions');
    for(const [dir,text] of [['left','← Izquierda'],['up','↑ Arriba']]){
      const b=button(text,`Reagrupar: ${text.slice(2)}`,()=>regroupTable(dir),'regroup');
      b.disabled=!canRegroup(g,dir);controls.append(b);
    }
    line.append(el('span','transfers',`Reagrupar · Mazo: ${g.stock.length} · Traslados: ${relocationsLeft(g)}`),controls);
  }else if(g.mode==='accordion'){
    const text=`${swapping?'Cancelar intercambio':'Intercambiar'} · ${swapsLeft(g)}`;
    const b=button(text,text,()=>{swapping=!swapping;selected=null;note='';render();});
    b.setAttribute('aria-pressed',String(swapping));b.disabled=!swapsLeft(g)||won(g);line.append(b);
  }else if(g.mode!=='freecell'){
    const spider=g.mode==='spider', n=spider?g.stock.length/10:g.stock.length;
    const recycle=canRecycle(g), pass=g.pass??1;
    const desc=n?(spider?`Repartir una fila. Filas restantes: ${n}`:`Sacar una carta. Quedan ${n}`):recycle?'Voltear el descarte':'Mazo vacío';
    const passes=g.mode==='pyramid'?3:0;
    const stockButton=button(n?`▤ ${n}`:recycle?'↻':'—',desc+(passes?`. Vuelta ${recycle?pass+1:pass} de ${passes}`:''),stock,n?'card stock':'slot');
    stockButton.disabled=won(g)||(!n && !recycle);
    line.append(stockButton);
    if(!spider){
      const waste={zone:'waste'}, w=g.waste.at(-1);
      line.append(w==null?slot('·','Descarte vacío',waste):face(w,waste));
    }
  } else {
    g.cells.forEach((p,i)=>{const loc={zone:'cell',i};line.append(p.length?face(p[0],loc):slot('◇',`Celda libre ${i+1}`,loc));});
  }
  if(g.piles){
    const grid=el('div','pile-grid');board.append(grid);
    g.piles.forEach((p,i)=>{
      if(!p.length){
        const gap=slot('',`Hueco en fila ${Math.floor(i/5)+1}, columna ${i%5+1}. Traslados disponibles: ${relocationsLeft(g)}`,{zone:'pile',i});
        gap.disabled=!selected || relocationsLeft(g)===0;grid.append(gap);return;
      }
      const card=face(p.at(-1),{zone:'pile',i});grid.append(card);
      if(g.mode==='accordion'){
        card.setAttribute('aria-label',`Pila ${i+1}: ${label(p.at(-1))}. Cartas: ${p.length}`);
        card.append(el('small','pile-number',String(i+1)));
      }
    });
  }else if(g.cols) {
    if(g.mode==='klondike')line.append(el('span'));
    g.home?.forEach((p,i)=>{
      const loc={zone:'home',i}, c=p.at(-1);
      line.append(c==null?slot(suits[i],`Base de ${suitNames[i]} vacía`,loc):face(c,loc));
    });
    const cols=el('div','columns');board.append(cols);
    g.cols.forEach((p,i)=>{
      const col=el('div','column');cols.append(col);
      if(!p.length) col.append(slot(g.mode==='klondike'?'K':'＋',`Columna ${i+1} vacía`,{zone:'col',i,at:0}));
      p.forEach((c,at)=>{
        if(at>=g.down[i]){
          const card=face(c,{zone:'col',i,at},g.mode!=='golf'||at===p.length-1);
          if(previousDown && at<previousDown[i])card.classList.add('revealed');
          col.append(card);
        }
        else {const b=el('div','card back');b.setAttribute('aria-hidden','true');col.append(b);}
      });
    });
  } else {
    const pyr=el('div','pyramid');board.append(pyr);
    g.rows.forEach((c,i)=>{
      if(c===null)return;
      const r=Math.floor((Math.sqrt(8*i+1)-1)/2), offset=i-r*(r+1)/2;
      const b=face(c,{zone:'row',i},exposed(g,i));b.style.gridRow=String(r+1);b.style.gridColumnStart=String(7-r+offset*2);pyr.append(b);
    });
  }
  $('message').textContent=saveOK?note:'No se pudo guardar la partida.';
}
function regroupTable(direction){
  const reduce=matchMedia('(prefers-reduced-motion: reduce)').matches;
  const origins=new Map();
  if(!reduce){
    const slots=$('board').querySelector('.pile-grid').children;
    game().piles.forEach(([card],i)=>{if(card!=null)origins.set(card,slots[i].getBoundingClientRect());});
  }
  if(!commit(g=>regroup(g,direction))||reduce)return;
  const slots=$('board').querySelector('.pile-grid').children;
  game().piles.forEach(([card],i)=>{
    if(card==null)return;
    const tile=slots[i],from=origins.get(card),to=tile.getBoundingClientRect();
    if(!from){
      tile.animate([{opacity:0},{opacity:1}],{duration:160,delay:260,fill:'backwards'});
    }else if(from.left!==to.left || from.top!==to.top){
      tile.animate([{transform:`translate(${from.left-to.left}px,${from.top-to.top}px)`},{transform:'none'}],{duration:320,easing:'ease-in-out'});
    }
  });
}
function dialog(title) {
  const content=$('content');content.replaceChildren(el('h2','',title));
  $('sheet').setAttribute('aria-label',title);if(!$('sheet').open)$('sheet').showModal();return content;
}
function switchTo(mode,fresh=false) {
  if(fresh || !data.games[mode])data.games[mode]={game:deal(mode),history:[]};
  data.mode=mode;selected=null;swapping=false;note='';$('sheet').close();saveAndRender();
  document.querySelector('.scroll').scrollTo(0,0);
}
function library() {
  const box=dialog('Otros Juegos');
  box.append(el('p','',saveOK?'Cambia de juego sin perder tu partida.':'No se pudo guardar la partida en este dispositivo.'));
  for(const [mode,name] of Object.entries(names)){
    if(mode===data.mode)continue;
    const s=data.games[mode], completed=s && won(s.game);
    const action=completed?'Nueva partida de':s?'Continuar':'Jugar a';
    const b=button(name,`${action} ${name}`,()=>switchTo(mode,completed),'choice');
    b.prepend(gameIcon(mode));
    b.append(el('small','',completed?'Empezar otra partida':s?`Continuar · ${movesText(s.game.moves)}`:mode==='spider'?'Empezar · un palo':'Empezar partida'));box.append(b);
  }
}
function newGame(){
  const c=dialog('¿Empezar otra partida?');
  c.append(el('p','',`Se reemplazará tu partida de ${names[data.mode]}. Las partidas de los otros juegos se conservarán.`));
  const actions=el('div','actions');actions.append(button('Seguir jugando','Seguir jugando',()=>$('sheet').close()),button('Nueva partida','Confirmar nueva partida',()=>switchTo(data.mode,true),'primary'));c.append(actions);
}
function victory(){
  const c=dialog('¡Ganaste!');
  c.append(el('p','',`Completaste ${names[data.mode]} en ${movesText(game().moves)}.`),button('Elegir juego','Elegir juego',library,'primary'));
}
function sizes() {
  const c=dialog('Ajustes de pantalla');
  c.append(button('Restablecer tamaños','Restablecer tamaños',()=>{
    data.print=0;data.font=0;data.size=0;persist();render();sizes();
  },'choice'));
  c.append(el('p','','La letra grande resalta el valor y el palo sin ensanchar las cartas. Para verlas más grandes, gira el teléfono o amplía la mesa.'));
  for(const [k,title,choices] of [['print','Letra de las cartas',['Normal','Grande','Muy grande']],['font','Texto de los menús',['Normal','Grande','Muy grande']],['size','Ampliar mesa',['Ver todas las columnas','Grande · deslizar','Muy grande · deslizar']]]){
    const group=el('fieldset','sizes');group.append(el('legend','',title));
    choices.forEach((v,i)=>{
      const l=el('label'),input=el('input');
      input.type='radio';input.name=k;input.value=String(i);input.checked=data[k]===i;
      input.onchange=()=>{data[k]=i;persist();render();};
      l.append(input,v);group.append(l);
    });
    c.append(group);
  }
}
$('games').onclick=library;$('settings').onclick=sizes;$('close').onclick=()=>$('sheet').close();
$('new-game').onclick=newGame;
$('help').onclick=()=>dialog(`Cómo jugar a ${names[data.mode]}`).append(el('p','',rules[data.mode]),el('p','','Toca Deshacer para volver atrás. Cada juego conserva su partida aunque cierres la aplicación.'));
$('undo').onclick=()=>{const s=session();if(!s.history.length)return;s.game=JSON.parse(s.history.pop());selected=null;swapping=false;note='Se deshizo el último movimiento.';persist();render();};
let playback=null;
function stopPlayback(){
  if(!playback)return;
  clearTimeout(playback.timer);playback.animation?.cancel();playback=null;render();
}
function saveAndRender(previousDown){
  const boardAfterMove=game(), plan=foundationFinish(boardAfterMove);
  if(plan)session().game=plan.finished;
  persist();
  if(!plan){render(boardAfterMove,previousDown);return;}
  if(matchMedia('(prefers-reduced-motion: reduce)').matches){render();return;}
  const state=playback={timer:0,animation:null};
  const duration=Math.min(200,2800/plan.frames.length);
  let index=0;
  render(boardAfterMove,previousDown);
  function fly(){
    if(playback!==state)return;
    const frame=plan.frames[index++];
    if(!frame){stopPlayback();return;}
    state.animation?.cancel();
    render(frame.board);
    const line=$('board').querySelector('.line');
    const card=frame.src.zone==='col'?$('board').querySelectorAll('.column')[frame.src.i].lastElementChild
      :line.children[frame.src.zone==='cell'?frame.src.i:1];
    const origin=card.getBoundingClientRect(),target=line.children[line.children.length-4+frame.suit].getBoundingClientRect();
    card.style.zIndex='2';
    state.animation=card.animate([{transform:'none'},{transform:`translate(${target.left-origin.left}px,${target.top-origin.top}px)`}],{duration,fill:'forwards'});
    state.timer=setTimeout(fly,duration);
  }
  state.timer=setTimeout(fly,280);
}
document.addEventListener('click',event=>{
  if(!playback)return;
  const table=event.target.closest('main,#win');
  stopPlayback();
  if(table){event.preventDefault();event.stopPropagation();}
},true);
saveAndRender();
