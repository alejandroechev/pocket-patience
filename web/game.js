export const rank = c => c % 13 + 1;
export const suit = c => Math.floor(c / 13);
export const red = c => [1, 2].includes(suit(c));
export const suits = ['♠', '♥', '♦', '♣'];
export const ranks = ['A','2','3','4','5','6','7','8','9','10','J','Q','K'];
export const label = c => `${['Ace','Two','Three','Four','Five','Six','Seven','Eight','Nine','Ten','Jack','Queen','King'][rank(c)-1]} of ${['spades','hearts','diamonds','clubs'][suit(c)]}`;
export function deal(mode, random = Math.random) {
  const deck = Array.from({length:52}, (_,i) => i);
  for (let i=51; i>0; i--) {
    const j = Math.floor(random()*(i+1));
    [deck[i],deck[j]] = [deck[j],deck[i]];
  }
  const g = {mode, stock:deck, waste:[], moves:0};
  if (mode === 'pyramid') g.rows = deck.splice(0,28);
  else {
    g.cols = Array.from({length:7},(_,i)=>deck.splice(0,i+1));
    g.down = [0,1,2,3,4,5,6];
    g.home = [[],[],[],[]];
  }
  return g;
}
export function draw(g) {
  if (g.stock.length) g.waste.push(g.stock.pop());
  else if (g.mode === 'klondike' && g.waste.length) g.stock = g.waste.splice(0).reverse();
  else return false;
  g.moves++;
  return true;
}
function pile(g, loc) {
  if (loc.zone === 'waste') return g.waste;
  return (loc.zone === 'col' ? g.cols : g.home)[loc.i];
}
export function exposed(g,i) {
  const r = Math.floor((Math.sqrt(8*i+1)-1)/2);
  return g.rows[i] != null && (r===6 || (g.rows[i+r+1] == null && g.rows[i+r+2] == null));
}
function sequence(a,b) { return rank(a) === rank(b)+1 && red(a) !== red(b); }
export function cardsAt(g,loc) {
  if (loc.zone === 'row') return exposed(g,loc.i) ? [g.rows[loc.i]] : [];
  const p = pile(g,loc);
  if (loc.zone !== 'col') return p.slice(-1);
  if (loc.at < g.down[loc.i]) return [];
  const run = p.slice(loc.at);
  return run.every((c,j)=>!j || sequence(run[j-1],c)) ? run : [];
}
export function legal(g,src,dst) {
  if (src.zone === dst.zone && src.i === dst.i) return false;
  const cards = cardsAt(g,src);
  if (!cards.length) return false;
  if (g.mode === 'pyramid') {
    if (dst.zone === 'discard') return rank(cards[0]) === 13;
    const other = cardsAt(g,dst);
    return other.length === 1 && rank(cards[0])+rank(other[0]) === 13;
  }
  if (dst.zone === 'home') return cards.length===1 && suit(cards[0])===dst.i && rank(cards[0])===g.home[dst.i].length+1;
  if (dst.zone !== 'col') return false;
  const top = g.cols[dst.i].at(-1);
  return top == null ? rank(cards[0])===13 : sequence(top,cards[0]);
}
export function move(g,src,dst) {
  if (!legal(g,src,dst)) return false;
  if (g.mode === 'pyramid') {
    for (const loc of [src,dst]) {
      if (loc.zone==='row') g.rows[loc.i]=null;
      if (loc.zone==='waste') g.waste.pop();
    }
  } else {
    const p = pile(g,src);
    pile(g,dst).push(...p.splice(src.zone==='col' ? src.at : p.length-1));
    if (src.zone==='col' && p.length && p.length===g.down[src.i]) g.down[src.i]--;
  }
  g.moves++;
  return true;
}
export const won = g => g.mode==='pyramid' ? g.rows.every(c=>c===null) : g.home.every(p=>p.length===13);
export function options(g) {
  const sources = [{zone:'waste'}];
  let dests;
  if (g.mode==='pyramid') {
    g.rows.forEach((_,i)=>{if(exposed(g,i)) sources.push({zone:'row',i});});
    dests = [{zone:'discard'},...sources];
  } else {
    g.cols.forEach((p,i)=>p.forEach((_,at)=>{if(at>=g.down[i]) sources.push({zone:'col',i,at});}));
    dests = [...g.home.map((_,i)=>({zone:'home',i})),...g.cols.map((_,i)=>({zone:'col',i}))];
  }
  for (const dst of dests) for (const src of sources) {
    if (legal(g,src,dst) && !(dst.zone==='col' && !g.cols[dst.i].length && src.zone==='col' && src.at===0)) return [src,dst];
  }
  return null;
}
