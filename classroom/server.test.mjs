import test from 'node:test';
import assert from 'node:assert/strict';
import { DatabaseSync } from 'node:sqlite';
import { createLeaderboard, InvalidSubmission } from './leaderboard.mjs';

const points = [{lat:14,lon:115}, {lat:-13,lon:85}, {lat:1,lon:-145}];
const player = {token:'a'.repeat(64), name:'海星', points};
const rival = {...player, token:'b'.repeat(64), name:'蓝环'};

function setup(t) {
  const db = new DatabaseSync(':memory:');
  t.after(() => db.close());
  return {db, board:createLeaderboard(db)};
}

test('三次选点取最远距离，同分并列，每人保留最高分', t => {
  const {board} = setup(t);
  const first = board('POST',player).me;
  assert.deepEqual([first.score,first.km], [479,1288]);
  assert.equal(board('POST',rival).me.rank,1);
  const win = {...rival, points:[...points.slice(0,2), {lat:-48.8755,lon:-123.3925}]};
  assert.equal(board('POST',win).me.score,1000);
  const updated = board('POST',{...rival,name:'章鱼'});
  assert.deepEqual(updated.entries.map(e => [e.rank,e.name,e.score]), [[1,'章鱼',1000],[2,'海星',479]]);
  assert.equal(updated.me.score,1000);
  assert.equal(board('DELETE',{token:rival.token}).total,1);
  assert.equal(board('GET').entries[0].rank,1);
});

test('拒绝无效身份、昵称、选点数量、越界和陆地点', t => {
  const {board} = setup(t);
  for (const changes of [
    {token:'invalid'}, {name:'<br>'}, {points:points.slice(1)},
    {points:[{lat:91,lon:0},...points.slice(1)]},
    {points:[{lat:12,lon:24},...points.slice(1)]}
  ]) assert.throws(() => board('POST',{...player,...changes}),InvalidSubmission);
  assert.equal(board('GET').total,0);
});

test('写入失败时回滚，后续请求仍可查询', t => {
  const {db, board} = setup(t);
  db.exec("CREATE TRIGGER test_fail AFTER INSERT ON ocean_best BEGIN SELECT RAISE(FAIL,'test failure'); END");
  assert.throws(() => board('POST',player),/test failure/);
  assert.equal(board('GET').total,0);
});
