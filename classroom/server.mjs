import { createServer } from 'node:http';
import { DatabaseSync } from 'node:sqlite';
import { homedir, networkInterfaces } from 'node:os';
import { existsSync, mkdirSync, realpathSync, createReadStream } from 'node:fs';
import { readFile, realpath, stat } from 'node:fs/promises';
import { dirname, extname, isAbsolute, join, relative, resolve, sep } from 'node:path';
import { spawn } from 'node:child_process';
import { createLeaderboard, InvalidSubmission } from './leaderboard.mjs';

const dir = import.meta.dirname;
const site = realpathSync(join(dir,'..'));
const lan = process.argv.includes('--lan');
const port = Number(process.env.PORT ?? 8787);
const file = process.env.OCEANSEEK_DB || join(homedir(), '.oceanseek', 'scores.sqlite');

function checkStorage(path) {
  const rel = relative(site, path);
  if (!isAbsolute(rel) && rel !== '..' && !rel.startsWith('..' + sep)) {
    throw new Error('The scores database must be outside the OceanSeek directory.');
  }
}
if (file !== ':memory:') {
  const path = resolve(file);
  checkStorage(path);
  mkdirSync(dirname(path), { recursive:true, mode:0o700 });
  checkStorage(realpathSync(existsSync(path) ? path : dirname(path)));
}
const leaderboard = createLeaderboard(new DatabaseSync(file));

const assets = new Set([
  'join.js', 'join.css',
  'index.html', 'mark.svg', 'style.css', 'app.js', 'map.js', 'board.js', 'board.css',
  'survey.js', 'survey.css', 'recycle.js', 'recycle.css', 'globe/earth.js', 'globe/blue-marble.js',
  'geo/earth-data.js', 'geo/geo.js', 'geo/names.js', 'geo/detail.js', 'geo/solver.js',
  'geo/solver.css', 'geo/months.js', 'geo/surface-data.js', 'geo/atlas.js'
]);
const mime = {'.html':'text/html', '.css':'text/css', '.js':'text/javascript', '.svg':'image/svg+xml'};
const home = 'http://127.0.0.1:' + port;
function addresses() {
  if (!lan) return [];
  const links = [];
  for (const [name, list] of Object.entries(networkInterfaces())) {
    for (const a of list) {
      if (a.family !== 'IPv4' || a.internal || a.address.startsWith('169.254.')) continue;
      links.push({name, url:'http://' + a.address + ':' + port + '/'});
    }
  }
  const wifi = x => /wi-?fi|wlan|无线/i.test(x.name) ? 0 : 1;
  return links.sort((a,b) => wifi(a)-wifi(b));
}
function send(res, status, body, type='text/plain') {
  res.writeHead(status, {'Content-Type':type+'; charset=utf-8'});
  res.end(body);
}
async function board(req, res, origin) {
  const method = req.method;
  if (!['GET','POST','DELETE','OPTIONS'].includes(method)) return send(res,405,'Method not allowed');
  if (req.headers.origin && req.headers.origin !== origin) return send(res,403,'Forbidden');
  const chunks = [];
  let size = 0;
  for await (const chunk of req) {
    size += chunk.length;
    if (size > 2048) return send(res,413,'Payload too large');
    chunks.push(chunk);
  }
  res.setHeader('Vary','Origin');
  res.setHeader('Access-Control-Allow-Methods','GET,POST,DELETE,OPTIONS');
  res.setHeader('Access-Control-Allow-Headers','Content-Type');
  res.setHeader('Access-Control-Max-Age','600');
  if (req.headers.origin) res.setHeader('Access-Control-Allow-Origin',origin);
  if (method==='OPTIONS') return res.writeHead(204).end();

  const answer = (status, data) => send(res,status,JSON.stringify(data),'application/json');
  let data;
  if (method!=='GET') {
    if (!/^application\/json(?:;|$)/i.test(req.headers['content-type'] || '')) {
      return answer(415,{error:'请使用 JSON 提交'});
    }
    try { data = JSON.parse(new TextDecoder().decode(Buffer.concat(chunks))); }
    catch { return answer(400,{error:'分数格式错误'}); }
  }
  try {
    answer(200,leaderboard(method,data));
  } catch (error) {
    if (error instanceof InvalidSubmission) return answer(400,{error:error.message});
    console.error('Leaderboard database unavailable:',error.name);
    answer(503,{error:'榜单暂时无法连接，稍后可以再试'});
  }
}

const server = createServer(async (req,res) => {
  res.setHeader('X-Content-Type-Options','nosniff');
  res.setHeader('Cache-Control','no-store');
  res.setHeader('Cross-Origin-Resource-Policy','same-origin');
  res.setHeader('X-Frame-Options','DENY');
  try {
    const local = req.socket.remoteAddress === '127.0.0.1';
    const host = req.headers.host;
    if (host !== req.socket.localAddress+':'+port && !(local && host==='localhost:'+port)) {
      return send(res,403,'Forbidden');
    }
    const path = req.url.split('?',1)[0];
    if (path==='/api/board') return await board(req,res,'http://'+host);
    if (!['GET','HEAD'].includes(req.method)) return send(res,405,'Method not allowed');
    if (local && path==='/screen/links') {
      return send(res,200,JSON.stringify({lan,links:addresses()}),'application/json');
    }
    const screen = local && (path==='/screen' || path==='/qrcode.js');
    const file = path==='/' ? 'index.html' : path==='/screen' ? 'screen.html' : path.slice(1);
    if (!path.startsWith('/') || (!screen && !assets.has(file) &&
      !/^globe\/tiles\/(?:[0-9]|[1-9][0-9]|[1-7][0-9]{2}|8[0-6][0-9]|87[01])\.js$/.test(file))) {
      return send(res,404,'Not found');
    }
    const absolute = join(screen ? dir : site,file);
    if (await realpath(absolute) !== absolute) return send(res,404,'Not found');
    if (file==='index.html') {
      const html = await readFile(absolute,'utf8');
      return send(res,200,html.replace(/<html\b/i,'<html data-classroom'),'text/html');
    }
    const {size} = await stat(absolute);
    res.writeHead(200, {
      'Content-Type':mime[extname(file)]+'; charset=utf-8',
      'Cache-Control':screen ? 'no-store' : 'public, max-age=3600',
      'Content-Length':size
    });
    if (req.method==='HEAD') return res.end();
    createReadStream(absolute).on('error',()=>res.destroy()).pipe(res);
  } catch (error) {
    if (res.headersSent) return res.destroy();
    if (error.code==='ENOENT') return send(res,404,'Not found');
    console.error('Request failed:',error.name);
    send(res,500,'Internal error');
  }
});
server.requestTimeout = 15000;
server.listen(port,lan ? '0.0.0.0' : '127.0.0.1',()=>{
  console.log('寻海课堂榜 · '+(lan?'局域网模式':'仅本机预览'));
  console.log('投屏页：'+home+'/screen');
  for(const {name,url} of addresses()) console.log(name+'：'+url);
  console.log('按 Ctrl+C 关闭服务。');
  if (process.platform==='win32' && process.argv.includes('--open')) {
    spawn('rundll32.exe',['url.dll,FileProtocolHandler',home+'/screen'],{windowsHide:true})
      .on('error',()=>console.log('请在浏览器中打开上方投屏页。'));
  }
});
