import {deal,draw,move,legal,cardsAt,exposed,won,options,rank,suit,suits,suitNames,ranks,red,label} from './game.js';

const $ = id => document.getElementById(id);
const names = {klondike:'Klondike',pyramid:'Pirámide',spider:'Spider',freecell:'FreeCell'};
const movesText = n => `${n} ${n===1?'movimiento':'movimientos'}`;
const rules = {
  klondike:'Lleva las cartas a las cuatro bases, del as al rey y por palo. En las columnas, baja de valor alternando rojo y negro. Solo un rey puede iniciar una columna vacía. Toca el mazo para sacar una carta. Cuando se acabe, tócalo otra vez para dar la vuelta al descarte.',
  pyramid:'Retira las cartas libres por parejas que sumen 13. El as vale 1; la jota (J), 11; y la reina (Q), 12. El rey (K) se retira solo. Una carta queda libre cuando ya no tiene cartas encima. También puedes usar la carta superior del descarte. Solo puedes recorrer el mazo una vez.',
  spider:'Juegas con un solo palo. Ordena las cartas de mayor a menor: por ejemplo, pon un 7 sobre un 8. Puedes mover juntas las cartas consecutivas. Cada escalera completa del rey al as se retira sola. Completa ocho para ganar. Toca el mazo para repartir una carta en cada columna; ninguna puede estar vacía.',
  freecell:'Lleva los cuatro palos del as al rey a sus bases. En las columnas, ordena de mayor a menor alternando rojo y negro. Cada celda libre guarda una sola carta. Puedes mover una secuencia si hay suficientes celdas y columnas vacías para trasladarla carta a carta. Cualquier carta puede iniciar una columna vacía.'
};
const key='pocket-patience-v1';
let data;
try { data=JSON.parse(localStorage.getItem(key)); } catch {}
if (!data || !names[data.mode] || !data.games?.[data.mode]?.game) {
  data={mode:'klondike',games:{klondike:{game:deal('klondike'),history:[]}},size:0,font:0,print:1};
}
data.print ??= data.font;
const session=()=>data.games[data.mode], game=()=>session().game;
let selected=null, note='', saveOK=true;
function persist() {
  try {localStorage.setItem(key,JSON.stringify(data)); saveOK=true;} catch {saveOK=false;}
}
function commit(action) {
  const s=session(), before=JSON.stringify(s.game);
  if (!action(s.game)) return false;
  s.history.push(before);
  if(s.history.length>40) s.history.shift();
  selected=null; note=''; persist(); render();
  if(won(s.game)) victory();
  return true;
}
function stock() {
  if(!commit(draw)){selected=null;note=game().mode==='spider' && game().stock.length?'Llena las columnas vacías antes de repartir.':'El mazo está vacío. Prueba otra jugada o toca Deshacer.';render();}
}
const same=(a,b)=>a && a.zone===b.zone && a.i===b.i && a.at===b.at;
function tap(loc) {
  const g=game();
  if(won(g)) return victory();
  if(selected && same(selected,loc)){selected=null;note='';return render();}
  if(selected && commit(s=>move(s,selected,loc))) return;
  const hand=cardsAt(g,loc);
  if(!hand.length || (g.mode==='freecell' && loc.zone==='home')){note='No puedes mover esa carta. Elige otra o toca Pista.';return render();}
  if(g.mode==='pyramid' && rank(hand[0])===13) return commit(s=>move(s,loc,{zone:'discard'}));
  selected=loc;
  note=`Selección: ${label(hand[0])}. ${g.mode==='pyramid'?'Toca su pareja.':'Toca un destino resaltado.'}`;
  render();
}
function el(tag,cls,text) {
  const e=document.createElement(tag); if(cls)e.className=cls;if(text!=null)e.textContent=text;return e;
}
function button(text,desc,fn,cls) {
  const b=el('button',cls,text);b.setAttribute('aria-label',desc);b.onclick=fn;return b;
}
function decorate(b,loc,top=true) {
  if(same(selected,loc)){b.classList.add('selected');b.setAttribute('aria-pressed','true');}
  else if(top && selected && legal(game(),selected,loc)) b.classList.add('target');
  return b;
}
function face(c,loc,enabled=true,top=true) {
  const b=button('',label(c),()=>tap(loc),'card'+(red(c)?' red':''));
  b.append(el('span','',ranks[rank(c)-1]),el('span','',suits[suit(c)]),el('span','pip',suits[suit(c)]));
  b.disabled=!enabled;if(!enabled)b.classList.add('covered');
  return decorate(b,loc,top&&enabled);
}
function slot(text,desc,loc) {
  const b=button(text,desc,()=>tap(loc),'slot');return decorate(b,loc);
}
function render() {
  const g=game(), board=$('board'),line=el('div','line');
  const progress=g.mode==='pyramid'?`${g.rows.filter(c=>c===null).length}/28 retiradas`:g.mode==='spider'?`${g.completed}/8 escaleras`:`${g.home.flat().length}/52 en las bases`;
  $('title').textContent=names[g.mode];$('score').textContent=`${movesText(g.moves)} · ${progress}`;
  $('save').textContent=saveOK?'Guardado':'No se pudo guardar';$('undo').disabled=!session().history.length;
  const root=document.documentElement;
  root.style.fontSize=['100%','120%','145%'][data.font];
  board.dataset.print=data.print;
  root.style.setProperty('--face',[1,1.38,1.6][data.print]);
  const count=g.cols?.length||7;
  root.style.setProperty('--cols',count);
  root.style.setProperty('--card',[`min(76px, calc((min(100vw, 740px) - ${12+count*4}px)/${count}))`,'76px','96px'][data.size]);
  board.replaceChildren(line);
  if(g.mode!=='freecell'){
    const spider=g.mode==='spider', n=spider?g.stock.length/10:g.stock.length;
    const stockButton=button(n?`▤ ${n}`:g.mode==='klondike'?'↻':'—',n?(spider?`Repartir una fila. Filas restantes: ${n}`:`Sacar una carta. Quedan ${n}`):'Mazo vacío'+(g.mode==='klondike'?': voltear el descarte':''),stock,n?'card stock':'slot');
    stockButton.disabled=won(g)||(!n && !(g.mode==='klondike' && g.waste.length));
    line.append(stockButton);
    if(!spider){
      const waste={zone:'waste'}, w=g.waste.at(-1);
      line.append(w==null?slot('·','Descarte vacío',waste):face(w,waste));
    }
  } else {
    g.cells.forEach((p,i)=>{const loc={zone:'cell',i};line.append(p.length?face(p[0],loc):slot('◇',`Celda libre ${i+1}`,loc));});
  }
  if(g.cols) {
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
        if(at>=g.down[i]) col.append(face(c,{zone:'col',i,at},true,at===p.length-1));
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
  $('message').textContent=note || (won(g)?'¡Partida completada! Toca Juegos para empezar otra.':{klondike:'Toca una carta y luego su destino. No hace falta arrastrar.',pyramid:'Busca parejas que sumen 13. Toca un rey para retirarlo solo.',spider:'Forma escaleras del rey al as. Gira el teléfono para ver las cartas más grandes.',freecell:'Usa las cuatro celdas de la izquierda para guardar cartas y las bases de la derecha para reunir los palos.'}[g.mode]);
}
function dialog(title) {
  const content=$('content');content.replaceChildren(el('h2','',title));
  $('sheet').setAttribute('aria-label',title);if(!$('sheet').open)$('sheet').showModal();return content;
}
function switchTo(mode,fresh=false) {
  if(fresh || !data.games[mode])data.games[mode]={game:deal(mode),history:[]};
  data.mode=mode;selected=null;note='';persist();$('sheet').close();render();
  document.querySelector('.scroll').scrollLeft=0;
}
function library() {
  const box=dialog('Tus juegos');
  box.append(el('p','','Cambia de juego sin perder tu partida.'));
  for(const [mode,name] of Object.entries(names)){
    const s=data.games[mode],b=button(name,`${s?'Continuar':'Jugar a'} ${name}`,()=>switchTo(mode),'choice');
    b.append(el('small','',s?`${won(s.game)?'Completada':'Continuar'} · ${movesText(s.game.moves)}`:mode==='spider'?'Empezar · un palo':'Empezar partida'));box.append(b);
  }
  box.append(button(`Nueva partida de ${names[data.mode]}`,`Nueva partida de ${names[data.mode]}`,()=>{
    const c=dialog('¿Empezar otra partida?');
    c.append(el('p','',`Se reemplazará tu partida de ${names[data.mode]}. Las partidas de los otros juegos se conservarán.`));
    const actions=el('div','actions');actions.append(button('Seguir jugando','Seguir jugando',()=>$('sheet').close()),button('Nueva partida','Confirmar nueva partida',()=>switchTo(data.mode,true),'primary'));c.append(actions);
  },'choice'));
}
function victory(){
  const c=dialog('¡Ganaste!');
  c.append(el('p','',`Completaste ${names[data.mode]} en ${movesText(game().moves)}.`),button('Elegir juego','Elegir juego',library,'primary'));
}
function sizes() {
  const c=dialog('Ajustes de pantalla');
  c.append(el('p','','La letra grande resalta el valor y el palo sin ensanchar las cartas. Para verlas más grandes, gira el teléfono o amplía la mesa.'));
  for(const [k,title,choices] of [['print','Letra de las cartas',['Normal','Grande','Muy grande']],['font','Texto de los menús',['Normal','Grande','Muy grande']],['size','Ampliar mesa',['Ver todas las columnas','Grande · deslizar','Muy grande · deslizar']]]){
    const l=el('label','',title),s=el('select');
    choices.forEach((v,i)=>{const o=el('option','',v);o.value=String(i);s.append(o);});
    s.value=String(data[k]);s.onchange=()=>{data[k]=Number(s.value);persist();render();};l.append(s);c.append(l);
  }
}
$('games').onclick=library;$('settings').onclick=sizes;$('close').onclick=()=>$('sheet').close();
$('help').onclick=()=>dialog(`Cómo jugar a ${names[data.mode]}`).append(el('p','',rules[data.mode]),el('p','','Toca Deshacer para volver atrás. Cada juego conserva su partida aunque cierres la aplicación.'));
$('undo').onclick=()=>{const s=session();if(!s.history.length)return;s.game=JSON.parse(s.history.pop());selected=null;note='Se deshizo el último movimiento.';persist();render();};
$('hint').onclick=()=>{
  const g=game();if(won(g))return victory();
  const pair=options(g);selected=null;
  if(pair){const [src,dst]=pair;const card=label(cardsAt(g,src)[0]);selected=dst.zone==='discard'?null:src;
    note=dst.zone==='discard'?`Toca el ${card} para retirarlo.`:dst.zone==='home'?`Lleva esta carta a su base: ${card}.`:dst.zone==='cell'?`Usa la celda libre ${dst.i+1} para esta carta: ${card}.`:dst.zone==='col'?`Mueve esta carta a la columna ${dst.i+1}: ${card}.`:`Forma esta pareja: ${card} y ${label(cardsAt(g,dst)[0])}.`;
  }else note=g.stock.length?(g.mode==='spider'?'Reparte una fila desde el mazo.':'Saca la siguiente carta del mazo.'):g.mode==='klondike' && g.waste.length?'Toca el mazo vacío para voltear el descarte.':'No se encontró una jugada. Toca Deshacer o inicia otra partida desde Juegos.';
  render();
};
persist();render();
