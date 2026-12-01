import {deal,draw,move,legal,cardsAt,exposed,won,options,rank,suit,suits,ranks,red,label} from './game.js';

const $ = id => document.getElementById(id);
const names = {klondike:'Klondike',pyramid:'Pyramid'};
const rules = {
  klondike:'Build each suit from Ace to King in the four home piles. Stack cards in descending order, alternating red and black. A King can start an empty column. Tap the deck to draw one card; tap again when empty to turn the waste pile over.',
  pyramid:'Clear the pyramid by pairing exposed cards that add up to 13. Ace is 1, Jack is 11, Queen is 12. Tap a King to remove it alone. A card is exposed when both cards directly below it are gone. Use the top waste card too. You get one pass through the deck.'
};
const key='pocket-patience-v1';
let data;
try { data=JSON.parse(localStorage.getItem(key)); } catch {}
if (!data || !names[data.mode] || !data.games?.[data.mode]?.game) {
  data={mode:'klondike',games:{klondike:{game:deal('klondike'),history:[]}},size:0,font:0};
}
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
  if(!commit(draw)){selected=null;note='The deck is empty. Try another move, undo, or start a new deal.';render();}
}
const same=(a,b)=>a && a.zone===b.zone && a.i===b.i && a.at===b.at;
function tap(loc) {
  const g=game();
  if(won(g)) return victory();
  if(selected && same(selected,loc)){selected=null;note='';return render();}
  if(selected && commit(s=>move(s,selected,loc))) return;
  const hand=cardsAt(g,loc);
  if(!hand.length){note='That move is not available. Choose an exposed card or use Hint.';return render();}
  if(g.mode==='pyramid' && rank(hand[0])===13) return commit(s=>move(s,loc,{zone:'discard'}));
  selected=loc;
  note=`${label(hand[0])} selected. ${g.mode==='pyramid'?'Tap its partner.':'Tap a highlighted destination.'}`;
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
  $('title').textContent=names[g.mode];$('score').textContent=`${g.moves} ${g.moves===1?'move':'moves'} · ${g.mode==='pyramid'?g.rows.filter(c=>c===null).length+' / 28 cleared':g.home.flat().length+' / 52 home'}`;
  $('save').textContent=saveOK?'Saved on device':'Unable to save';$('undo').disabled=!session().history.length;
  const root=document.documentElement;
  root.style.fontSize=['100%','120%','145%'][data.font];
  root.style.setProperty('--face',[1,1.1,1.22][data.font]);
  root.style.setProperty('--card',['clamp(43px, calc((100vw - 38px)/7), 76px)','76px','96px'][data.size]);
  board.replaceChildren(line);
  const stockButton=button(g.stock.length?`▤ ${g.stock.length}`:g.mode==='klondike'?'↻':'—',g.stock.length?`Draw from deck, ${g.stock.length} cards left`:'Empty deck'+(g.mode==='klondike'?', recycle waste':''),stock,g.stock.length?'card stock':'slot');
  stockButton.disabled=won(g)||(!g.stock.length && (g.mode==='pyramid'||!g.waste.length));
  line.append(stockButton);
  const waste={zone:'waste'}, w=g.waste.at(-1);
  line.append(w==null?slot('·','Empty waste pile',waste):face(w,waste));
  if(g.mode==='klondike') {
    line.append(el('span'));
    g.home.forEach((p,i)=>{
      const loc={zone:'home',i}, c=p.at(-1);
      line.append(c==null?slot(suits[i],`Empty ${['spades','hearts','diamonds','clubs'][i]} home`,loc):face(c,loc));
    });
    const cols=el('div','columns');board.append(cols);
    g.cols.forEach((p,i)=>{
      const col=el('div','column');cols.append(col);
      if(!p.length) col.append(slot('K',`Empty column ${i+1}`,{zone:'col',i,at:0}));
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
  $('message').textContent=note || (won(g)?'Deal complete! Open Games for another hand.':g.mode==='klondike'?'Tap a card, then its destination. No dragging needed.':'Pair cards that add to 13. Tap Kings on their own.');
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
  const box=dialog('Your games');
  box.append(el('p','','Switch games without losing your place.'));
  for(const [mode,name] of Object.entries(names)){
    const s=data.games[mode],b=button(name,`${s?'Resume':'Start'} ${name}`,()=>switchTo(mode),'choice');
    b.append(el('small','',s?`${won(s.game)?'Completed':'Resume'} · ${s.game.moves} moves`:'Start a first deal'));box.append(b);
  }
  box.append(button(`New ${names[data.mode]} deal`,'Start a new deal',()=>{
    const c=dialog('Start a fresh deal?');
    c.append(el('p','',`This replaces your current ${names[data.mode]} deal. Your other game stays saved.`));
    const actions=el('div','actions');actions.append(button('Keep playing','Keep current deal',()=>$('sheet').close()),button('Deal again','Confirm new deal',()=>switchTo(data.mode,true),'primary'));c.append(actions);
  },'choice'));
}
function victory(){
  const c=dialog('Beautifully played!');
  c.append(el('p','',`You finished ${names[data.mode]} in ${game().moves} moves.`),button('Choose a game','Choose a game',library,'primary'));
}
function sizes() {
  const c=dialog('Display settings');
  c.append(el('p','','Changes are saved automatically. With larger cards, swipe the table sideways to see every column.'));
  for(const [k,title,choices] of [['size','Card size',['Fit to screen','Large','Extra large']],['font','Text size',['Standard','Large','Extra large']]]){
    const l=el('label','',title),s=el('select');
    choices.forEach((v,i)=>{const o=el('option','',v);o.value=String(i);s.append(o);});
    s.value=String(data[k]);s.onchange=()=>{data[k]=Number(s.value);persist();render();};l.append(s);c.append(l);
  }
}
$('games').onclick=library;$('settings').onclick=sizes;$('close').onclick=()=>$('sheet').close();
$('help').onclick=()=>dialog(`How to play ${names[data.mode]}`).append(el('p','',rules[data.mode]),el('p','','Use Undo to take back a move. Games keeps one deal for each classic, even after you close the app.'));
$('undo').onclick=()=>{const s=session();if(!s.history.length)return;s.game=JSON.parse(s.history.pop());selected=null;note='Last move undone.';persist();render();};
$('hint').onclick=()=>{
  const g=game();if(won(g))return victory();
  const pair=options(g);selected=null;
  if(pair){const [src,dst]=pair;const card=label(cardsAt(g,src)[0]);selected=dst.zone==='discard'?null:src;
    note=dst.zone==='discard'?`Tap the ${card} to clear it.`:dst.zone==='home'?`Move the ${card} to its home pile.`:dst.zone==='col'?`Move the ${card} to column ${dst.i+1}.`:`Pair the ${card} with the ${label(cardsAt(g,dst)[0])}.`;
  }else note=g.stock.length?'Draw the next card from the deck.':g.mode==='klondike' && g.waste.length?'Turn the waste pile over to look through the deck again.':'No move found. Try Undo or start a new deal from Games.';
  render();
};
persist();render();
