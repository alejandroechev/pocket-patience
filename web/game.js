export const rank = c => c % 13 + 1;
export const suit = c => Math.floor(c / 13);
export const red = c => [1, 2].includes(suit(c));
export const suits = ['♠', '♥', '♦', '♣'];
export const ranks = ['A','2','3','4','5','6','7','8','9','10','J','Q','K'];
export const suitNames = ['picas','corazones','diamantes','tréboles'];
export const label = c => `${['as','dos','tres','cuatro','cinco','seis','siete','ocho','nueve','diez','jota','reina','rey'][rank(c)-1]} de ${suitNames[suit(c)]}`;
export function deal(mode, random = Math.random) {
  const deck = Array.from({length:mode==='spider'?104:52}, (_,i) => mode==='spider'?i%13:i);
  for (let i=deck.length-1; i>0; i--) {
    const j = Math.floor(random()*(i+1));
    [deck[i],deck[j]] = [deck[j],deck[i]];
  }
  const g = {mode, stock:deck, waste:[], moves:0};
  if (mode === 'pyramid') {g.rows=deck.splice(0,28);g.pass=1;}
  else if(mode==='accordion' || mode==='montecarlo'){
    g.piles=deck.splice(0,mode==='accordion'?52:25).map(c=>[c]);
  }else if(mode==='golf'){
    g.cols=Array.from({length:7},()=>deck.splice(0,5));
    g.down=g.cols.map(()=>0);
    g.waste.push(deck.pop());
    g.golfStock=deck.slice();
  }
  else if(mode==='spider' || mode==='freecell') {
    const spider=mode==='spider';
    g.cols=Array.from({length:spider?10:8},(_,i)=>deck.splice(0,spider?(i<4?6:5):(i<4?7:6)));
    g.down=g.cols.map(p=>spider?p.length-1:0);
    if(spider) g.completed=0;
    else {g.cells=[[],[],[],[]];g.home=[[],[],[],[]];}
  } else {
    g.cols = Array.from({length:7},(_,i)=>deck.splice(0,i+1));
    g.down = [0,1,2,3,4,5,6];
    g.home = [[],[],[],[]];
  }
  return g;
}
function settleSpider(g,i) {
  const p=g.cols[i];
  while(p.length-g.down[i]>=13 && p.slice(-13).every((c,j)=>rank(c)===13-j)){
    p.splice(-13);g.completed++;
    if(p.length && p.length===g.down[i]) g.down[i]--;
  }
}
export function canRecycle(g) {
  if(g.mode==='golf')return !g.stock.length && g.waste.length>1 && (g.pass??1)===1 && !won(g);
  return !g.stock.length && g.waste.length>0 &&
    (g.mode==='klondike' || (g.mode==='pyramid' && (g.pass??1)<3));
}
export function draw(g) {
  if(g.mode==='montecarlo')return false;
  if(g.mode==='spider'){
    if(g.stock.length<10 || g.cols.some(p=>!p.length))return false;
    g.cols.forEach((p,i)=>{p.push(g.stock.pop());settleSpider(g,i);});
  } else if (g.stock.length) g.waste.push(g.stock.pop());
  else if(canRecycle(g)){
    if(g.mode==='golf'){
      // Older saves did not distinguish stock draws from tableau plays.
      g.stock=g.golfStock??g.waste.slice(1).reverse();
      const recycled=new Set(g.stock);
      g.waste=g.waste.filter(c=>!recycled.has(c));
      delete g.golfStock;
      g.pass=2;
    }else{
      g.stock=g.waste.splice(0).reverse();
      if(g.mode==='pyramid')g.pass=(g.pass??1)+1;
    }
  }
  else return false;
  g.moves++;
  return true;
}
function packedPiles(g,direction){
  if(g.mode!=='montecarlo' || !['left','up'].includes(direction))return null;
  const packed=Array.from({length:25},()=>[]);
  for(let lane=0;lane<5;lane++){
    const index=n=>direction==='left'?lane*5+n:n*5+lane;
    let dest=0;
    for(let n=0;n<5;n++){
      const p=g.piles[index(n)];
      if(p.length)packed[index(dest++)]=p;
    }
  }
  return packed.some((p,i)=>p[0]!==g.piles[i][0] || (!p.length && g.stock.length))?packed:null;
}
export const canRegroup=(g,direction)=>packedPiles(g,direction)!==null;
export const relocationsLeft=g=>Math.max(0,1-(g.relocations??0));
export const swapsLeft=g=>3-(g.swaps??0);
export function swapAccordion(g,i,j){
  if(g.mode!=='accordion'||i===j||!g.piles[i]?.length||!g.piles[j]?.length||swapsLeft(g)<=0)return false;
  const a=g.piles[i],b=g.piles[j],x=a.length-1,y=b.length-1;
  [a[x],b[y]]=[b[y],a[x]];
  g.swaps=(g.swaps??0)+1;g.moves++;return true;
}
export function regroup(g,direction){
  const packed=packedPiles(g,direction);
  if(!packed)return false;
  for(const p of packed)if(!p.length && g.stock.length)p.push(g.stock.pop());
  g.piles=packed;
  g.relocations=0;
  g.moves++;
  return true;
}
function pile(g, loc) {
  if(loc.zone==='pile')return g.piles[loc.i];
  if (loc.zone === 'waste') return g.waste;
  if (loc.zone === 'cell') return g.cells[loc.i];
  return (loc.zone === 'col' ? g.cols : g.home)[loc.i];
}
export function exposed(g,i) {
  const r = Math.floor((Math.sqrt(8*i+1)-1)/2);
  return g.rows[i] != null && (r===6 || (g.rows[i+r+1] == null && g.rows[i+r+2] == null));
}
function sequence(g,a,b) { return rank(a) === rank(b)+1 && (g.mode==='spider' || red(a) !== red(b)); }
export function cardsAt(g,loc) {
  if (loc.zone === 'row') return exposed(g,loc.i) ? [g.rows[loc.i]] : [];
  const p = pile(g,loc);
  if (loc.zone !== 'col') return p.slice(-1);
  if (loc.at < g.down[loc.i]) return [];
  const run = p.slice(loc.at);
  return run.every((c,j)=>!j || sequence(g,run[j-1],c)) ? run : [];
}
export function legal(g,src,dst) {
  if (src.zone === dst.zone && src.i === dst.i) return false;
  const cards = cardsAt(g,src);
  if (!cards.length) return false;
  if(g.piles){
    if(src.zone!=='pile' || dst.zone!=='pile')return false;
    const a=cards[0], b=g.piles[dst.i].at(-1);
    if(b==null)return g.mode==='montecarlo' && relocationsLeft(g)>0;
    if(g.mode==='accordion')return [1,3].includes(src.i-dst.i) && (rank(a)===rank(b)||suit(a)===suit(b));
    return rank(a)===rank(b) && Math.abs(src.i%5-dst.i%5)<=1 && Math.abs(Math.floor(src.i/5)-Math.floor(dst.i/5))<=1;
  }
  if(g.mode==='golf')return src.zone==='col' && src.at===g.cols[src.i].length-1 && dst.zone==='waste'
    && [1,12].includes(Math.abs(rank(cards[0])-rank(g.waste.at(-1))));
  if(g.mode==='freecell' && src.zone==='home') return false;
  if (g.mode === 'pyramid') {
    if (dst.zone === 'discard') return rank(cards[0]) === 13;
    const other = cardsAt(g,dst);
    return other.length === 1 && rank(cards[0])+rank(other[0]) === 13;
  }
  if(dst.zone==='cell')return g.mode==='freecell' && cards.length===1 && !g.cells[dst.i].length;
  if (dst.zone === 'home') return cards.length===1 && suit(cards[0])===dst.i && rank(cards[0])===g.home[dst.i].length+1;
  if (dst.zone !== 'col') return false;
  const top = g.cols[dst.i].at(-1);
  if(g.mode==='freecell'){
    const spareCols=g.cols.filter((p,i)=>!p.length && i!==dst.i).length;
    if(cards.length>(1+g.cells.filter(p=>!p.length).length)*2**spareCols)return false;
  }
  return top == null ? g.mode!=='klondike' || rank(cards[0])===13 : sequence(g,top,cards[0]);
}
export function move(g,src,dst) {
  if (!legal(g,src,dst)) return false;
  if(g.mode==='accordion'){
    g.piles[dst.i].push(...g.piles.splice(src.i,1)[0]);
  }else if(g.mode==='montecarlo'){
    const target=g.piles[dst.i], card=g.piles[src.i].pop();
    if(target.length)target.pop();
    else {target.push(card);g.relocations=(g.relocations??0)+1;}
  }else if (g.mode === 'pyramid') {
    for (const loc of [src,dst]) {
      if (loc.zone==='row') g.rows[loc.i]=null;
      if (loc.zone==='waste') g.waste.pop();
    }
  } else {
    const p = pile(g,src);
    pile(g,dst).push(...p.splice(src.zone==='col' ? src.at : p.length-1));
    if (src.zone==='col' && p.length && p.length===g.down[src.i]) g.down[src.i]--;
    if(g.mode==='spider')settleSpider(g,dst.i);
  }
  g.moves++;
  return true;
}
export function won(g){
  switch(g.mode){
    case 'accordion':return g.piles.length===1;
    case 'montecarlo':return !g.stock.length && g.piles.every(p=>!p.length);
    case 'golf':return g.cols.every(p=>!p.length);
    case 'spider':return g.completed===8;
    case 'pyramid':return g.rows.every(c=>c===null);
    default:return g.home.every(p=>p.length===13);
  }
}
export const hasAutoFinish = g => g.mode==='klondike' || g.mode==='freecell';
export function foundationFinish(game) {
  if(!hasAutoFinish(game) || game.down.some(Boolean) || won(game))return null;
  const freecell=game.mode==='freecell';
  if(freecell && game.cols.some(p=>p.some((c,j)=>j>0 && rank(c)>rank(p[j-1]))))return null;
  const copy=g=>JSON.parse(JSON.stringify(g)), g=copy(game), frames=[];
  const sidePiles=freecell?g.cells.map((_,i)=>({zone:'cell',i})):[{zone:'waste'}];
  let draws=0;
  while(!won(g)){
    const sources=[...sidePiles,...g.cols.map((p,i)=>({zone:'col',i,at:p.length-1}))];
    let collected=false;
    for(const src of sources){
      const card=pile(g,src).at(-1);
      if(card==null)continue;
      const dst={zone:'home',i:suit(card)};
      if(!legal(g,src,dst))continue;
      frames.push({board:copy(g),src,suit:dst.i});
      move(g,src,dst);collected=true;draws=0;break;
    }
    if(collected)continue;
    if(freecell)return null;
    // One recycle and two passes cover every reachable waste card.
    if(++draws>2*(g.stock.length+g.waste.length)+1 || !draw(g))return null;
  }
  g.moves=game.moves;
  return {finished:g,frames};
}
export function options(g) {
  if(g.piles){
    const locs=g.piles.map((_,i)=>({zone:'pile',i}));
    for(const src of locs)for(const dst of locs)if(legal(g,src,dst))return [src,dst];
    return null;
  }
  if(g.mode==='golf'){
    const dst={zone:'waste'};
    for(const [i,p] of g.cols.entries()){
      const src={zone:'col',i,at:p.length-1};
      if(legal(g,src,dst))return [src,dst];
    }
    return null;
  }
  const sources = [{zone:'waste'}];
  let dests;
  if (g.mode==='pyramid') {
    g.rows.forEach((_,i)=>{if(exposed(g,i)) sources.push({zone:'row',i});});
    dests = [{zone:'discard'},...sources];
  } else {
    g.cols.forEach((p,i)=>p.forEach((_,at)=>{if(at>=g.down[i]) sources.push({zone:'col',i,at});}));
    const cells=(g.cells||[]).map((_,i)=>({zone:'cell',i}));
    sources.push(...cells);
    dests = [...(g.home||[]).map((_,i)=>({zone:'home',i})),...g.cols.map((_,i)=>({zone:'col',i})),...cells];
  }
  for (const dst of dests) for (const src of sources) {
    if (legal(g,src,dst) && !(src.zone==='cell' && dst.zone==='cell') && !(dst.zone==='col' && !g.cols[dst.i].length && src.zone==='col' && src.at===0)) return [src,dst];
  }
  return null;
}
