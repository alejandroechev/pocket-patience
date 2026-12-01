import test from 'node:test';
import assert from 'node:assert/strict';
import {deal,draw,move,legal,options,exposed,won} from '../web/game.js';
const col=(i,at=0)=>({zone:'col',i,at}), home=i=>({zone:'home',i}), row=i=>({zone:'row',i}), waste={zone:'waste'};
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
test('stock recycles in original draw order only in Klondike',()=>{
  for(const mode of ['klondike','pyramid']){
    const g=deal(mode);g.stock=[1,2];draw(g);draw(g);
    assert.equal(draw(g),mode==='klondike');if(mode==='klondike'){draw(g);assert.deepEqual(g.waste,[2]);}
  }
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
