import { createHash } from 'node:crypto';
import { readFileSync } from 'node:fs';
import { createContext, runInContext } from 'node:vm';

let query;
function loadShore() {
  const context = createContext({window:{}, atob});
  for (const name of ['earth-data.js','geo.js']) {
    const source = readFileSync(new URL('../geo/'+name,import.meta.url),'utf8');
    runInContext(source,context,{filename:name});
  }
  return context.window.OSGeo.query;
}

export class InvalidSubmission extends Error {}

function scoreRound({name,points}) {
  if (typeof name !== 'string' || name.length > 12 ||
      !/^[A-Za-z0-9\u4e00-\u9fff_-]+(?: [A-Za-z0-9\u4e00-\u9fff_-]+)*$/.test(name)) {
    throw new InvalidSubmission('昵称请用 1 到 12 个中英文、数字、空格、下划线或短横线');
  }
  if (!Array.isArray(points) || points.length !== 3 || !points.every(p =>
    p && Number.isFinite(p.lat) && Math.abs(p.lat) <= 90 &&
    Number.isFinite(p.lon) && Math.abs(p.lon) <= 180)) {
    throw new InvalidSubmission('请完成三次选点');
  }
  query ??= loadShore();
  const results = points.map(p => query(p.lat,p.lon));
  if (results.some(p => p.land || !Number.isFinite(p.km))) {
    throw new InvalidSubmission('请在海上选点');
  }
  const km = Math.max(...results.map(p => p.km));
  return {score:Math.min(1000,Math.round(1000*km/2688.22)), km:Math.round(km)};
}

export function createLeaderboard(db) {
  db.exec('PRAGMA busy_timeout=3000');
  db.exec('CREATE TABLE IF NOT EXISTS ocean_best ('+
    'player TEXT PRIMARY KEY, name TEXT NOT NULL, score INTEGER NOT NULL, '+
    'km INTEGER NOT NULL, updated INTEGER NOT NULL)');
  const save = db.prepare(
    'INSERT INTO ocean_best(player,name,score,km,updated) VALUES(?,?,?,?,?) '+
    'ON CONFLICT(player) DO UPDATE SET name=excluded.name, '+
    'score=MAX(ocean_best.score,excluded.score), km=MAX(ocean_best.km,excluded.km), '+
    'updated=CASE WHEN excluded.km>ocean_best.km THEN excluded.updated ELSE ocean_best.updated END');
  const remove = db.prepare('DELETE FROM ocean_best WHERE player=?');
  // Rank every player before applying the display limit or selecting one player.
  const ranked = 'SELECT rank,name,score,km FROM ('+
    'SELECT rank() OVER (ORDER BY score DESC) AS rank, name,score,km,player,updated FROM ocean_best)';
  const top = db.prepare(ranked+' ORDER BY rank,km DESC,updated,player LIMIT 200');
  const mine = db.prepare(ranked+' WHERE player=?');
  const count = db.prepare('SELECT COUNT(*) AS total FROM ocean_best');

  return function leaderboard(method, data) {
    let player, round;
    if (method !== 'GET') {
      if (typeof data?.token !== 'string' || !/^[a-f0-9]{64}$/.test(data.token)) {
        throw new InvalidSubmission('请使用原设备提交');
      }
      player = createHash('sha256').update('oceanseek:'+data.token).digest('hex');
      if (method === 'POST') round = scoreRound(data);
    }

    db.exec(method === 'GET' ? 'BEGIN' : 'BEGIN IMMEDIATE');
    try {
      if (round) save.run(player,data.name,round.score,round.km,Date.now());
      if (method === 'DELETE') remove.run(player);
      const result = {entries:top.all(), total:count.get().total};
      if (round) result.me = mine.get(player);
      db.exec('COMMIT');
      return result;
    } catch (error) {
      if (db.isTransaction) db.exec('ROLLBACK');
      throw error;
    }
  };
}
