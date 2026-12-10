import test from 'node:test';
import assert from 'node:assert/strict';
import {deal,draw,move,legal,options,exposed,won,foundationFinish,regroup,swapAccordion} from '../web/game.js';
const col=(i,at=0)=>({zone:'col',i,at}), home=i=>({zone:'home',i}), row=i=>({zone:'row',i}), waste={zone:'waste'};
const pile=i=>({zone:'pile',i});
test('Accordion moves an entire pile one or three places left and closes the gap',()=>{
  const g=deal('accordion');assert.equal(g.piles.length,52);assert.equal(new Set(g.piles.flat()).size,52);
  g.piles=[[0],[3],[19],[14,13]];
  assert.equal(move(g,pile(0),pile(3)),false);assert.equal(move(g,pile(3),pile(1)),false);
  assert.ok(move(g,pile(3),pile(0)));assert.deepEqual(g.piles,[[0,14,13],[3],[19]]);
  g.piles=[[0],[1,2]];assert.ok(move(g,pile(1),pile(0)));assert.ok(won(g));
});
test('Golf plays exposed consecutive ranks including king/ace; clearing columns wins with stock left',()=>{
  const g=deal('golf');assert.equal(g.stock.length,16);assert.equal(g.cols.flat().length,35);
  assert.equal(new Set([...g.stock,...g.waste,...g.cols.flat()]).size,52);
  g.cols=[[0,12]];g.waste=[13];assert.equal(move(g,col(0),waste),false);
  assert.ok(move(g,col(0,1),waste));assert.ok(move(g,col(0),waste));assert.ok(won(g));
  g.stock=[];assert.equal(draw(g),false);
});
test('Golf cannot recycle its waste, including in an older saved deal',()=>{
  const g=deal('golf');g.golfStock=g.stock.slice();
  while(g.stock.length)assert.ok(draw(g));
  const before=JSON.stringify(g);assert.equal(draw(g),false);assert.equal(JSON.stringify(g),before);
});
test('Golf can move just one exposed card to an empty lane without changing the waste',()=>{
  const g=deal('golf');g.cols=[[4,16],[],[11]];g.waste=[8];
  assert.equal(move(g,col(0),col(1)),false);assert.equal(move(g,col(0,1),col(2)),false);
  assert.equal(move(g,waste,col(1)),false);assert.ok(move(g,col(0,1),col(1)));
  assert.deepEqual(g.cols,[[4],[16],[11]]);assert.deepEqual(g.waste,[8]);assert.equal(g.moves,1);
});
test('Accordion exchanges only exposed cards, up to three times across the deal',()=>{
  const g=deal('accordion');g.piles=[[3,0],[1],[2,4]];
  assert.equal(swapAccordion(g,0,0),false);
  assert.ok(swapAccordion(g,0,2));assert.deepEqual(g.piles,[[3,4],[1],[2,0]]);
  assert.ok(swapAccordion(g,1,2));assert.ok(swapAccordion(g,0,1));
  const saved=JSON.parse(JSON.stringify(g));assert.equal(swapAccordion(saved,0,2),false);assert.deepEqual(saved,g);
});
test('Montecarlo removes neighbors but not row-wrap pairs, then compacts before refilling',()=>{
  const g=deal('montecarlo');assert.equal(g.piles.length,25);assert.equal(g.stock.length,27);
  assert.equal(new Set([...g.stock,...g.piles.flat()]).size,52);assert.equal(regroup(g,'left'),false);
  g.piles=[[3],[],[],[],[0],[13],[16],...Array.from({length:18},()=>[])];g.stock=[25,12];
  assert.equal(move(g,pile(4),pile(5)),false);assert.ok(move(g,pile(0),pile(6)));
  assert.ok(regroup(g,'left'));assert.deepEqual(g.piles.slice(0,6),[[0],[12],[25],[],[],[13]]);
  assert.ok(move(g,pile(0),pile(5)));assert.ok(move(g,pile(1),pile(2)));assert.ok(won(g));
  assert.equal(regroup(g,'up'),false);
});
test('Montecarlo accepts adjacent equal ranks but not suit alone or distant ranks',()=>{
  const g=deal('montecarlo');
  for(const [a,b] of [[0,1],[5,10],[13,19]]){
    g.piles[a]=[13];g.piles[b]=[26];
    assert.ok(move(g,pile(a),pile(b)));assert.deepEqual([g.piles[a],g.piles[b]],[[],[]]);
  }
  g.piles[0]=[13];g.piles[1]=[17];g.piles[2]=[26];g.piles[4]=[18];g.piles[5]=[31];
  assert.equal(move(g,pile(0),pile(1)),false);
  assert.equal(move(g,pile(0),pile(2)),false);
  assert.equal(move(g,pile(4),pile(5)),false);
});
test('Montecarlo permits three consecutive relocations but never replenishes them on regroup',()=>{
  let g=deal('montecarlo');
  g.piles=[[0],[13],[4],...Array.from({length:22},()=>[])];g.stock=[3,2,1];
  assert.ok(move(g,pile(2),pile(24)));assert.deepEqual(g.piles[24],[4]);
  assert.ok(move(g,pile(0),pile(1)));assert.equal(g.relocations,1);
  assert.ok(move(g,pile(24),pile(12)));assert.ok(move(g,pile(12),pile(24)));
  g=JSON.parse(JSON.stringify(g));
  const before=JSON.stringify(g);assert.equal(move(g,pile(24),pile(20)),false);assert.equal(JSON.stringify(g),before);
  assert.ok(regroup(g,'left'));assert.equal(move(g,pile(20),pile(24)),false);
});
test('Montecarlo packs upward independently, preserves order and rejects a no-op direction',()=>{
  const g=deal('montecarlo');g.stock=[];g.piles=Array.from({length:25},()=>[]);
  for(const [i,c] of [[5,0],[6,13],[15,26],[20,39]])g.piles[i]=[c];
  g.relocations=2;assert.equal(regroup(g,'left'),false);assert.equal(g.relocations,2);
  assert.ok(regroup(g,'up'));assert.deepEqual(g.piles.flat(),[0,13,26,39]);
  assert.deepEqual([0,1,5,10].map(i=>g.piles[i]),[[0],[13],[26],[39]]);
  assert.equal(g.relocations,2);assert.equal(regroup(g,'up'),false);
});
test('Klondike cleanup waits for the last reveal and legally collects even a reversed waste',()=>{
  const g=deal('klondike');
  g.cols=[[0,13],[],[],[],[],[],[]];g.down=[1,0,0,0,0,0,0];g.stock=[51];
  g.waste=Array.from({length:51},(_,i)=>i).filter(i=>i!==0 && i!==13);
  assert.equal(foundationFinish(g),null);
  assert.ok(move(g,col(0,1),home(1)));
  const before=JSON.stringify(g), plan=foundationFinish(g);
  assert.equal(JSON.stringify(g),before);assert.ok(won(plan.finished));
  assert.equal(plan.finished.moves,g.moves);assert.equal(plan.frames.length,51);
  for(const f of plan.frames)assert.ok(legal(f.board,f.src,home(f.suit)));
  assert.equal(foundationFinish(plan.finished),null);
});
test('FreeCell waits for the last blocker and collects ordered columns and occupied cells',()=>{
  const g=deal('freecell');
  g.home=g.home.map((_,s)=>Array.from({length:11},(_,i)=>13*s+i));
  g.cols=[[11,12],[25,24,37],[38],[51,50],[],[],[],[]];
  assert.equal(foundationFinish(g),null);
  assert.ok(move(g,col(0,1),{zone:'cell',i:0}));
  const before=JSON.stringify(g),plan=foundationFinish(g);
  assert.equal(JSON.stringify(g),before);assert.ok(won(plan.finished));
  assert.equal(plan.finished.moves,g.moves);assert.equal(plan.frames.length,8);
  assert.ok(plan.frames.some(f=>f.src.zone==='cell'));
  for(const f of plan.frames)assert.ok(legal(f.board,f.src,home(f.suit)));
  assert.equal(foundationFinish(plan.finished),null);
});
test('other games never trigger foundation cleanup',()=>{
  for(const mode of ['spider','pyramid'])assert.equal(foundationFinish(deal(mode)),null);
});
for(const mode of ['klondike','pyramid'])test(`${mode} deals all 52 cards once and preserves draw order after reload`,()=>{
  const g=deal(mode),cards=[...g.stock,...(g.rows||g.cols.flat())];
  assert.equal(new Set(cards).size,52);assert.equal(g.stock.length,24);
  draw(g);const restored=JSON.parse(JSON.stringify(g));draw(g);draw(restored);assert.deepEqual(restored,g);
});
test('a descending alternating run moves together and flips the hidden card',()=>{
  const g=deal('klondike');g.cols=[[4,11,23],[25],[]];g.down=[1,0,0];
  assert.equal(move(g,col(0,0),col(1)),false);
  assert.equal(move(g,col(0,1),col(1)),true);
  assert.deepEqual(g.cols,[[4],[25,11,23],[]]);assert.equal(g.down[0],0);
  assert.equal(move(g,col(1),col(2)),true);assert.equal(move(g,col(0),col(1)),false);
});
test('foundations require suit and next rank, never a run',()=>{
  const g=deal('klondike');g.waste=[14,13];assert.equal(move(g,waste,home(0)),false);
  assert.ok(move(g,waste,home(1)));assert.ok(move(g,waste,home(1)));
  g.cols=[[1,13]];g.down=[0];assert.equal(legal(g,col(0),home(0)),false);
});
test('Klondike recycling remains unlimited',()=>{
  const g=deal('klondike');g.stock=[1,2];
  for(let i=0;i<4;i++){draw(g);draw(g);assert.deepEqual(g.waste,[2,1]);assert.ok(draw(g));}
});
test('Pyramid redeals only the remaining waste in order, twice, including legacy saves',()=>{
  let g=deal('pyramid');delete g.pass;g.stock=[1,12,2];
  draw(g);draw(g);assert.ok(move(g,waste,{zone:'discard'}));draw(g);
  for(const pass of [2,3]){
    assert.ok(draw(g));assert.equal(g.pass,pass);assert.deepEqual(g.stock,[1,2]);
    g=JSON.parse(JSON.stringify(g));draw(g);draw(g);assert.deepEqual(g.waste,[2,1]);
  }
  const before=JSON.stringify(g);assert.equal(draw(g),false);assert.equal(JSON.stringify(g),before);
});
test('pyramid requires both children gone and prevents pairing a card with itself',()=>{
  const g=deal('pyramid');g.rows.fill(null);g.rows[15]=12;g.rows[21]=0;g.rows[22]=11;
  assert.equal(exposed(g,15),false);assert.equal(move(g,row(21),row(21)),false);
  assert.deepEqual(options(g)?.length,2);assert.ok(move(g,row(21),row(22)));assert.ok(exposed(g,15));
  assert.ok(move(g,row(15),{zone:'discard'}));assert.ok(won(g));
});
test('top waste can pair with exposed pyramid card, without touching older waste',()=>{
  const g=deal('pyramid');g.rows.fill(null);g.rows[27]=9;g.waste=[48,2];
  assert.ok(move(g,waste,row(27)));assert.deepEqual(g.waste,[48]);assert.ok(won(g));
});
test('one-suit Spider has eight of each rank and five ten-card deals',()=>{
  const g=deal('spider'), cards=[...g.cols.flat(),...g.stock];
  assert.deepEqual(g.down,[5,5,5,5,4,4,4,4,4,4]);
  for(let n=0;n<13;n++)assert.equal(cards.filter(c=>c===n).length,8);
  const last=g.cols[9].splice(0);assert.equal(draw(g),false);assert.equal(g.stock.length,50);g.cols[9]=last;
  for(let n=0;n<5;n++)assert.ok(draw(g));assert.equal(draw(g),false);
});
test('Spider removes a king-to-ace run, reveals hidden cards and recognizes the eighth run',()=>{
  const g=deal('spider');g.completed=7;g.cols=[[4,12,11,10,9,8,7,6,5,4,3,2],[5,1,0]];g.down=[1,1];
  assert.equal(move(g,col(1,0),col(0)),false);
  assert.equal(move(g,col(1,1),col(0)),true);assert.deepEqual(g.cols,[[4],[5]]);assert.deepEqual(g.down,[0,0]);assert.ok(won(g));
});
test('FreeCell deals face up, reserves one card per cell and builds suit foundations',()=>{
  const g=deal('freecell');assert.equal(new Set(g.cols.flat()).size,52);assert.deepEqual(g.cols.map(p=>p.length),[7,7,7,7,6,6,6,6]);assert.deepEqual(g.down,Array(8).fill(0));
  g.cols=[[13],[14]];const cell={zone:'cell',i:0};
  assert.ok(move(g,col(0),cell));assert.equal(move(g,col(1),cell),false);
  assert.ok(move(g,cell,home(1)));assert.ok(move(g,col(1),home(1)));assert.equal(move(g,home(1),cell),false);
});
test('FreeCell multi-card moves respect workspace and exclude the destination from spare columns',()=>{
  const g=deal('freecell');g.cells=[[5],[6],[7],[]];g.cols=[[4,16,2],[18],[]];g.down=[0,0,0];
  assert.equal(legal(g,col(0),col(2)),false);assert.equal(legal(g,col(0),col(1)),true);
  g.cells[3].push(8);assert.equal(legal(g,col(0),col(1)),false);
});
