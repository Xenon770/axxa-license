// AXXA License Online — Cloudflare Worker (gratis, tanpa kartu)
// Database: Upstash Redis via REST API.
// Env wajib (Settings > Variables): ADMIN_TOKEN, UPSTASH_REDIS_REST_URL,
// UPSTASH_REDIS_REST_TOKEN. Endpoint sama dengan server Node v2.
const HASH_KEY = 'axxa:licenses';
const PREFIX = { GYM: 'GYM', BREW: 'BREW', VO: 'VO', TEAM: 'TEAM', COPAS: 'COPAS', RESI: 'RESI', SILAT: 'SILAT', PANITIA: 'PANITIA', HT: 'HT' };
const CH = 'ABCDEFGHJKLMNPQRSTUVWXYZ23456789';
const PANEL_HTML = "<!DOCTYPE html><html lang=\"id\"><head><meta charset=\"UTF-8\">\n<meta name=\"viewport\" content=\"width=device-width,initial-scale=1\">\n<title>AXXA License \u2014 Panel Admin</title><style>\n*{box-sizing:border-box}body{margin:0;background:#0b1420;color:#f2f5f8;font-family:system-ui,sans-serif;padding:20px 16px 40px}\n.wrap{max-width:760px;margin:0 auto}h1{margin:0;font-size:25px}.sub{color:#93a4b5;margin:6px 0 18px}\n.card{background:#142236;border:1px solid #263d57;border-radius:18px;padding:18px;margin-bottom:16px}\nlabel{color:#93a4b5;font-size:13px;font-weight:700}\ninput,select{width:100%;padding:13px;border-radius:12px;border:1px solid #263d57;background:#0e1a29;color:#fff;font-size:15px;margin:8px 0 14px}\nbutton{border:0;border-radius:12px;padding:13px 16px;font-weight:800;font-size:15px;cursor:pointer}\n.primary{width:100%;background:#f59e0b;color:#1a1205}\ntable{width:100%;border-collapse:collapse;font-size:14px}th{color:#93a4b5;text-align:left;padding:8px 6px}\ntd{white-space:pre-line;padding:8px 6px;border-top:1px solid #263d57;vertical-align:top}\ncode{font-family:monospace}.badge{padding:2px 8px;border-radius:99px;font-size:12px;font-weight:700}\n.on{background:#14532d;color:#86efac}.off{background:#4c0519;color:#fda4af}.wait{background:#3f3005;color:#fcd34d}\n.small{padding:7px 10px;font-size:13px;background:#1e3a56;color:#fff}\n#msg{min-height:22px;color:#fca5a5}#newCode{font-family:monospace;font-size:20px;text-align:center;\nborder:1px dashed #f59e0b;border-radius:14px;padding:16px;margin-top:14px;display:none;word-break:break-all}\n</style></head><body><div class=\"wrap\">\n<h1>\ud83d\udd11 AXXA License</h1><p class=\"sub\">Panel admin lisensi online. Khusus penjual, jangan bagikan token admin.</p>\n<div class=\"card\"><label>TOKEN ADMIN</label>\n<input id=\"token\" type=\"password\" placeholder=\"Token admin (ADMIN_TOKEN)\">\n<button class=\"primary\" onclick=\"saveToken()\">Simpan Token &amp; Muat Daftar</button>\n<p id=\"msg\"></p></div>\n<div class=\"card\"><label>APLIKASI</label>\n<select id=\"app\"><option>GYM</option><option>BREW</option><option>VO</option><option>TEAM</option><option>COPAS</option><option>RESI</option><option>SILAT</option><option>PANITIA</option><option>HT</option></select>\n<label>NAMA PEMBELI</label><input id=\"buyer\" placeholder=\"Nama pembeli\">\n<label>NO WA PEMBELI</label><input id=\"wa\" type=\"tel\" placeholder=\"08xxxxxxxxxx\">\n<label>MASA BERLAKU (HARI, KOSONG/0 = SELAMANYA)</label>\n<input id=\"days\" type=\"number\" min=\"0\" placeholder=\"0\">\n<button class=\"primary\" onclick=\"createCode()\">Buat Kode Lisensi</button>\n<div id=\"newCode\"></div></div>\n<div class=\"card\"><label>DAFTAR KODE</label>\n<div style=\"display:flex;gap:6px;margin:10px 0;flex-wrap:wrap\">\n<button class=\"small\" onclick=\"setFilter('semua')\">Semua</button>\n<button class=\"small\" onclick=\"setFilter('belum')\">Belum Dipakai</button>\n<button class=\"small\" onclick=\"setFilter('aktif')\">Aktif</button>\n<button class=\"small\" onclick=\"setFilter('nonaktif')\">Nonaktif</button>\n</div>\n<div style=\"overflow-x:auto\"><table><thead><tr>\n<th>Kode</th><th>App</th><th>Pembeli</th><th>Status</th><th>Aksi</th></tr></thead>\n<tbody id=\"list\"></tbody></table></div></div>\n</div><script>\nfunction token(){return sessionStorage.getItem('axxa_admin_token')||'';}\nfunction headers(){return {'Content-Type':'application/json','x-admin-token':token()};}\nfunction msg(t){document.getElementById('msg').textContent=t||'';}\nfunction saveToken(){\n  sessionStorage.setItem('axxa_admin_token',document.getElementById('token').value.trim());\n  load();\n}\nvar filterMode='semua';var allCodes=[];\nfunction setFilter(f){filterMode=f;render();}\nfunction statusOf(c){return c.revoked||(c.expiresAt&&Date.now()>c.expiresAt)?'nonaktif':c.deviceId?'aktif':'belum';}\nfunction render(){\n  const codes=allCodes.filter(function(c){return filterMode==='semua'||statusOf(c)===filterMode;});\n  document.getElementById('list').innerHTML=codes.map(function(c){\n    const st=statusOf(c)==='nonaktif'?'<span class=\"badge off\">Nonaktif</span>':statusOf(c)==='aktif'?'<span class=\"badge on\">Aktif</span>':'<span class=\"badge wait\">Belum Dipakai</span>';\n    return '<tr><td><code>'+c.code+'</code></td><td>'+c.app+'</td><td></td><td>'+st+'</td>'\n      +'<td><button class=\"small\" onclick=\"revoke(\\''+c.code+'\\')\">Matikan</button> '\n      +'<button class=\"small\" onclick=\"unbind(\\''+c.code+'\\')\">Lepas HP</button> '\n      +'<button class=\"small\" style=\"background:#7f1d1d\" onclick=\"delCode(\\''+c.code+'\\')\">Hapus</button></td></tr>';\n  }).join('')||'<tr><td colspan=\"5\">Tidak ada kode di kategori ini.</td></tr>';\n  const rows=document.querySelectorAll('#list tr');\n  codes.forEach(function(c,i){if(rows[i])rows[i].children[2].textContent=c.buyer+(c.wa?'\\nNomor WA :\\n'+c.wa:'');});\n}\nasync function delCode(code){if(!confirm('Hapus permanen kode '+code+'?'))return;await fetch('/api/admin/delete',{method:'POST',headers:headers(),body:JSON.stringify({code:code})});load();}\nasync function load(){\n  msg('');\n  try{\n    const r=await fetch('/api/admin/codes',{headers:headers()});\n    const d=await r.json();\n    if(!d.ok)throw new Error(d.error||'Gagal memuat');\n    allCodes=d.codes;render();\n  }catch(e){msg(e.message);}\n}\nasync function createCode(){\n  msg('');\n  try{\n    const r=await fetch('/api/admin/codes',{method:'POST',headers:headers(),body:JSON.stringify({\n      app:document.getElementById('app').value,\n      buyer:document.getElementById('buyer').value,wa:document.getElementById('wa').value,\n      days:parseInt(document.getElementById('days').value,10)||0})});\n    const d=await r.json();\n    if(!d.ok)throw new Error(d.error||'Gagal membuat kode');\n    const el=document.getElementById('newCode');\n    el.style.display='block';el.textContent=d.code;\n    load();\n  }catch(e){msg(e.message);}\n}\nasync function revoke(code){\n  if(!confirm('Matikan kode '+code+'?'))return;\n  await fetch('/api/admin/revoke',{method:'POST',headers:headers(),body:JSON.stringify({code:code})});\n  load();\n}\nasync function unbind(code){\n  if(!confirm('Lepas ikatan HP untuk kode '+code+'? Pembeli bisa aktivasi di HP baru.'))return;\n  await fetch('/api/admin/unbind',{method:'POST',headers:headers(),body:JSON.stringify({code:code})});\n  load();\n}\nif(token())load();\n</script></body></html>\n";

function json(status, obj) {
  return new Response(JSON.stringify(obj), {
    status,
    headers: {
      'Content-Type': 'application/json; charset=utf-8',
      'Access-Control-Allow-Origin': '*',
      'Access-Control-Allow-Headers': 'Content-Type, x-admin-token',
      'Access-Control-Allow-Methods': 'GET, POST, OPTIONS'
    }
  });
}

async function redis(env, ...args) {
  const clean=(v)=>(v||'').trim().replace(/^["']|["']$/g,'');
  const url = clean(env.UPSTASH_REDIS_REST_URL).replace(/\/+$/, '');
  const resp = await fetch(url, {
    method: 'POST',
    headers: {
      'Authorization': 'Bearer ' + clean(env.UPSTASH_REDIS_REST_TOKEN),
      'Content-Type': 'application/json'
    },
    body: JSON.stringify(args)
  });
  const data = await resp.json().catch(() => ({}));
  if (!resp.ok || data.error)
    throw new Error('Upstash error: ' + (data.error || resp.status));
  return data.result;
}
const upstashReady = (env) =>
  !!(env.UPSTASH_REDIS_REST_URL && env.UPSTASH_REDIS_REST_TOKEN);
const cleanEnv = (v) => (v || '').trim().replace(/^["']|["']$/g, '');

async function getRec(env, code) {
  const raw = await redis(env, 'HGET', HASH_KEY, code);
  return raw ? JSON.parse(raw) : null;
}
async function putRec(env, rec) {
  await redis(env, 'HSET', HASH_KEY, rec.code, JSON.stringify(rec));
}
async function listRecs(env) {
  const flat = (await redis(env, 'HGETALL', HASH_KEY)) || [];
  const out = [];
  for (let i = 0; i + 1 < flat.length; i += 2) {
    try { out.push(JSON.parse(flat[i + 1])); } catch (e) { /* lewati data rusak */ }
  }
  return out;
}
async function tryBind(env, rec, deviceId) {
  const key = 'axxa:bind:' + rec.code;
  const set = await redis(env, 'SET', key, deviceId, 'NX');
  if (set === 'OK') return { ok: true, isNew: true };
  const bound = await redis(env, 'GET', key);
  if (bound === deviceId) return { ok: true, isNew: false };
  if (!bound && rec.deviceId === deviceId) {
    await redis(env, 'SET', key, deviceId, 'NX');
    return { ok: true, isNew: false };
  }
  return { ok: false };
}

function checksum(body) {
  let s = 0;
  for (let i = 0; i < body.length; i++) s += (i + 3) * CH.indexOf(body[i]);
  return CH[s % CH.length] + CH[Math.floor(s / CH.length) % CH.length];
}
function makeCode(app) {
  const bytes = new Uint8Array(8);
  crypto.getRandomValues(bytes);
  let body = '';
  for (let i = 0; i < 8; i++) body += CH[bytes[i] % CH.length];
  return PREFIX[app] + '-' + body.slice(0, 4) + '-' + body.slice(4) + '-' + checksum(body);
}

async function sha256(str) {
  return new Uint8Array(
    await crypto.subtle.digest('SHA-256', new TextEncoder().encode(str)));
}
async function isAdmin(request, env) {
  if (!env.ADMIN_TOKEN) return false;
  const t = request.headers.get('x-admin-token') || '';
  const a = await sha256(String(t));
  const b = await sha256(env.ADMIN_TOKEN);
  let diff = 0;
  for (let i = 0; i < a.length; i++) diff |= a[i] ^ b[i];
  return diff === 0;
}

function validateRec(rec, app) {
  if (!rec) return { status: 404, error: 'Kode lisensi tidak ditemukan' };
  if (rec.app !== app)
    return { status: 400, error: 'Kode ini untuk aplikasi ' + rec.app + ', bukan ' + app };
  if (rec.revoked) return { status: 403, error: 'Kode lisensi sudah dimatikan penjual' };
  if (rec.expiresAt && Date.now() > rec.expiresAt)
    return { status: 403, error: 'Kode lisensi sudah kedaluwarsa' };
  return null;
}
async function readBody(request) {
  try { return await request.json(); } catch (e) { return {}; }
}

const SILAT_LIVE_HTML = `<!DOCTYPE html>
<html lang="id"><head><meta charset="utf-8">
<meta name="viewport" content="width=device-width,initial-scale=1">
<title>SILAT MATCH MONITOR - Live</title>
<meta property="og:title" content="SILAT MATCH MONITOR - Live">
<meta property="og:description" content="Pantau partai berjalan, atlet kita, dan pemenang langsung dari HP, tanpa install aplikasi.">
<style>
*{box-sizing:border-box;margin:0;padding:0;font-family:system-ui,Roboto,Arial,sans-serif}
body{background:#060a07;color:#fff;padding:12px;max-width:980px;margin:0 auto}
.cols{display:grid;grid-template-columns:1fr 1fr;gap:10px;align-items:start}
@media(max-width:380px){.cols{gap:7px}}
.cols .card{padding:11px 9px}
.cols .big{font-size:46px}
.cols .gelname{font-size:13px}
.cols .athlete{padding:9px;gap:8px}
.cols .vest{font-size:24px}
.cols .athlete .nm{font-size:13px}
.cols .athlete .bout{font-size:15px}
.cols .corner .nm{font-size:12px}
.cols .stat .n{font-size:20px}
.cols .running{font-size:12px}
.banner{background:linear-gradient(160deg,#12351b,#060a07 70%);border:1px solid #1e4d2a;border-radius:18px;padding:18px 14px;text-align:center;margin-bottom:12px;position:relative}
.banner .siluet{font-size:44px;line-height:1}
.banner h1{font-size:30px;font-style:italic;font-weight:900;line-height:1.05;margin-top:6px}
.banner h1 span{color:#7CFC3A;display:block}
.banner .sub{font-size:10px;letter-spacing:2px;color:#cfe3d2;margin-top:6px}
.online{position:absolute;top:12px;right:12px;background:#16a34a;color:#fff;border-radius:999px;padding:4px 10px;font-size:11px;font-weight:900}
.online.off{background:#7f1d1d}
.card{background:#0e1a10;border:1px solid #1e4d2a;border-radius:18px;padding:15px;margin-bottom:12px}
.card.glow{border-color:#facc15;box-shadow:0 0 0 2px #facc15,0 0 18px #facc1555}
.small{font-size:13px;color:#a9bfae;line-height:1.55}
.tabs{display:flex;gap:8px;overflow-x:auto;padding-bottom:4px;margin-bottom:10px}
.tab{white-space:nowrap;background:#12261a;color:#cfe3d2;padding:10px 14px;border-radius:999px;font-weight:800;font-size:14px;border:1px solid #275c35;cursor:pointer}
.tab.on{background:#22c55e;color:#04150a}
.gelname{text-align:center;font-weight:900;letter-spacing:2px;font-size:15px}
.partailabel{text-align:center;color:#facc15;font-weight:900;letter-spacing:1px;margin-top:8px}
.big{font-size:76px;font-weight:900;line-height:1;text-align:center;font-style:italic}
.running{text-align:center;color:#facc15;font-weight:800}
.athlete{display:flex;gap:12px;align-items:center;background:#0e1a10;border:1px solid #275c35;border-radius:16px;padding:13px;margin-bottom:10px}
.athlete.glow{border-color:#facc15;box-shadow:0 0 0 2px #facc15,0 0 16px #facc1544}
.vest{font-size:40px;line-height:1}
.athlete .info{flex:1;min-width:0}
.athlete .nm{font-weight:900;font-size:16px}
.athlete .cat{color:#a9bfae;font-size:12px}
.athlete .bout{color:#facc15;font-weight:900;font-size:19px;margin-top:3px}
.athlete .dist{color:#cfe3d2;font-size:13px}
.badge{display:inline-block;border-radius:9px;padding:5px 10px;font-size:12px;font-weight:900;color:#fff}
.badge.biru{background:#2563eb}.badge.merah{background:#dc2626}
.stats{display:grid;grid-template-columns:1fr 1fr;gap:10px;margin-bottom:12px}
.stat{background:#0e1a10;border:1px solid #275c35;border-radius:16px;padding:13px;text-align:center}
.stat .n{font-size:26px;font-weight:900}
.stat .l{color:#a9bfae;font-size:12px}
.vs{display:flex;gap:9px;align-items:stretch;margin-top:13px}
.corner{flex:1;background:#0a120b;border-radius:14px;padding:10px 8px;text-align:center;min-width:0}
.corner .nm{font-weight:900;font-size:15px;margin-top:7px;line-height:1.3}
.corner .asal{color:#a9bfae;font-size:12px;margin-top:2px}
.foot{text-align:center;color:#a9bfae;font-size:12px;padding:8px 0 20px;line-height:1.6}
</style></head><body>
<div class="banner">
 <div class="online off" id="onlineBadge">● OFFLINE</div>
 <div class="siluet">🥋🤼</div>
 <h1>SILAT MATCH <span>MONITOR</span></h1>
 <div class="sub">PENCAK SILAT TOURNAMENT CONTROL • LIVE</div>
 <div id="eventHead" style="margin-top:8px;font-weight:900;color:#facc15;text-align:center"></div>
</div>
<div class="tabs" id="gelTabs" style="display:none"></div>
<div id="content"><div class="card small" style="text-align:center">Memuat data pertandingan...</div></div>
<div class="foot" id="foot">Halaman pantau langsung, diperbarui otomatis.<br>AXXA SILAT MATCH MONITOR</div>
<script>
var qs=new URLSearchParams(location.search);
var room=(qs.get('room')||'').toUpperCase().replace(/[^A-Z0-9-]/g,'');
var exp=qs.get('exp')||'',sig=qs.get('sig')||'';
var state=null,activeGel='',lastRev=0;
function $(id){return document.getElementById(id)}
function esc(s){return String(s==null?'':s).replace(/[&<>"']/g,function(c){return{'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c]})}
function pad(n){return String(n).padStart(3,'0')}
function sorted(g){return (g.partai||[]).slice().sort(function(a,b){return a.no-b.no})}
function normalize(p){
 if(p.biru!==undefined||p.merah!==undefined)return p;
 var out={no:p.no,kelas:p.meta||'',biru:'',asalBiru:'',merah:'',asalMerah:'',pantau:'',menang:''};
 if(p.side==='MERAH'){out.merah=p.name||'';out.biru=p.opp||'';if(p.murid)out.pantau='MERAH';}
 else{out.biru=p.name||'';out.merah=p.opp||'';if(p.murid)out.pantau='BIRU';}
 return out;
}
function distText(sisa){
 if(sisa<0)return 'Sudah lewat';
 if(sisa===0)return 'Giliran bertanding sekarang';
 if(sisa===1)return 'Partai berikutnya';
 if(sisa===2)return 'Dua partai lagi';
 return sisa+' partai lagi';
}
function corner(side,name,asal,star,win){
 var col=side==='BIRU'?'#2563eb':'#dc2626';
 return '<div class="corner" style="border:2px solid '+col+'"><span class="badge '+(side==='BIRU'?'biru':'merah')+'">'+side+'</span>'
  +'<div class="nm">'+esc(name||'-')+(star?' ⭐':'')+(win?' 🏆':'')+'</div>'
  +(asal?'<div class="asal">'+esc(asal)+'</div>':'')+'</div>';
}
function lompatGel(i){
 var el=document.getElementById('gel-'+i);
 if(el)el.scrollIntoView({behavior:'smooth'});
}
function toggleDaftar(btn){
 var el=btn.nextElementSibling;
 var open=el.style.display!=='none';
 el.style.display=open?'none':'block';
 btn.textContent=btn.textContent.replace(open?'Tutup daftar partai':'Lihat daftar partai',open?'Lihat daftar partai':'Tutup daftar partai');
}
var GEL_COLORS=[{border:'#1e7a3a',label:'#7CFC3A',dark:'#0e2413'},{border:'#2563eb',label:'#60a5fa',dark:'#0a1a33'},{border:'#7c3aed',label:'#c084fc',dark:'#1e0f33'},{border:'#b45309',label:'#fbbf24',dark:'#2a1d03'},{border:'#be185d',label:'#f472b6',dark:'#2b0f1e'},{border:'#0f766e',label:'#2dd4bf',dark:'#04231f'}];
function renderGel(g){
 var gi=state.gelanggang.findIndex(function(x){return x.id===g.id});
 var c=GEL_COLORS[(gi<0?0:gi)%GEL_COLORS.length];
 g.partai=(g.partai||[]).map(normalize);
 var list=sorted(g);
 var nowP=list.find(function(p){return p.no===g.now});
 var sel=[];
 list.forEach(function(p){
   if(p.pantau==='BIRU')sel.push({no:p.no,kelas:p.kelas,name:p.biru,asal:p.asalBiru,side:'BIRU',win:p.menang==='BIRU'});
   if(p.pantau==='MERAH')sel.push({no:p.no,kelas:p.kelas,name:p.merah,asal:p.asalMerah,side:'MERAH',win:p.menang==='MERAH'});
 });
 var h='<div class="card" style="background:linear-gradient(160deg,'+c.dark+',#060a07 75%);border:2px solid '+c.border+'"><div class="gelname" style="color:'+c.label+'">'+esc(g.name.toUpperCase())+'</div>'
  +'<div class="partailabel" style="color:'+c.label+'">PARTAI BERJALAN</div><div class="big">'+pad(g.now)+'</div>'
  +'<div class="running">'+(list.length?('Partai sedang berlangsung ▶'+(nowP&&nowP.kelas?' • '+esc(nowP.kelas):'')):'Belum ada jadwal')+'</div>';
 if(nowP)h+='<div class="vs">'+corner('BIRU',nowP.biru,nowP.asalBiru,nowP.pantau==='BIRU',nowP.menang==='BIRU')
  +'<div style="align-self:center;font-weight:900;color:#facc15">VS</div>'
  +corner('MERAH',nowP.merah,nowP.asalMerah,nowP.pantau==='MERAH',nowP.menang==='MERAH')+'</div>';
 h+='</div>';
 h+='<div style="font-weight:900;letter-spacing:1px;margin:4px 2px 9px;color:'+c.label+'">ATLET KITA • '+esc(g.name.toUpperCase())+'</div>';
 if(!sel.length)h+='<div class="card small">Belum ada atlet kita ditandai pelatih di '+esc(g.name)+'.</div>';
 sel.sort(function(a,b){return a.no-b.no}).forEach(function(a){
   var sisa=a.no-g.now;
   h+='<div class="athlete'+(sisa===0?' glow':'')+'"><div class="vest">'+(a.side==='BIRU'?'🟦':'🟥')+'</div><div class="info"><div class="nm">'+esc(a.name)+(a.win?' 🏆 MENANG':'')+'</div><div class="cat">'+esc(a.kelas||'')+(a.kelas?' • ':'')+esc(g.name)+(a.asal?' • '+esc(a.asal):'')+'</div><div class="bout">PARTAI '+pad(a.no)+'</div><div class="dist">'+distText(sisa)+'</div></div><span class="badge '+(a.side==='BIRU'?'biru':'merah')+'">'+a.side+'</span></div>';
 });
 h+='<div class="stats"><div class="stat"><div class="n">'+sel.length+'</div><div class="l">👥 Atlet Dipantau</div></div>'
  +'<div class="stat"><div class="n">'+list.length+'</div><div class="l">🏆 Total Partai</div></div></div>';
 h+='<button class="tab" style="width:100%;text-align:center;margin:4px 0 10px" onclick="toggleDaftar(this)">📋 Lihat daftar partai ('+list.length+' partai) • '+esc(g.name.toUpperCase())+'</button>';
 h+='<div style="display:none">';
 if(!list.length)h+='<div class="card small">Belum ada partai di '+esc(g.name)+'.</div>';
 list.forEach(function(p){
   var sisa=p.no-g.now;
   h+='<div class="athlete'+(p.no===g.now?' glow':'')+'" style="'+(p.no<g.now&&!p.menang?'opacity:.45':'')+'"><div class="info"><div class="nm">Partai '+pad(p.no)+(p.no===g.now?' • TANDING':'')+(p.pantau&&sisa===2?' • H-2':'')+(p.pantau&&sisa===1?' • H-1':'')+'</div><div class="cat">'+esc(p.kelas||'')+'</div><div class="dist"><span style="color:#60a5fa;font-weight:900">BIRU</span> '+esc(p.biru||'-')+(p.pantau==='BIRU'?' ⭐':'')+(p.menang==='BIRU'?' 🏆':'')+'<br><span style="color:#f87171;font-weight:900">MERAH</span> '+esc(p.merah||'-')+(p.pantau==='MERAH'?' ⭐':'')+(p.menang==='MERAH'?' 🏆':'')+'</div></div></div>';
 });
 h+='</div>';
 return h;
}
function render(){
 if(!state||!state.gelanggang||!state.gelanggang.length){
   $('content').innerHTML='<div class="card small" style="text-align:center">Belum ada data pertandingan di ruangan ini. Pelatih belum mengisi jadwal, atau kode ruangannya salah.</div>';
   return;
 }
 var _g0=state.gelanggang[0];var _eh=$('eventHead');if(_eh&&_g0){var _parts=[_g0.title,_g0.subtitle,_g0.date,_g0.time].filter(function(x){return x&&String(x).trim()&&x!=='JADWAL PERTANDINGAN'});_eh.textContent=_parts.join(' • ');}
 var ls=state.liveStatus;
 var banner='';
 if(ls&&ls.mode){
   var jeda=ls.mode==='jeda';
   banner='<div class="card" style="border:2px solid '+(jeda?'#facc15':'#dc2626')+';background:'+(jeda?'#2a2103':'#2a0505')+';text-align:center">'
    +'<div style="font-size:28px;font-weight:900;color:'+(jeda?'#facc15':'#f87171')+'">'+(jeda?'⏸️ LIVE JADWAL DIJEDA':'⏹️ LIVE JADWAL DIHENTIKAN')+'</div>'
    +(ls.reason?'<div style="font-size:18px;font-weight:800;margin-top:9px;line-height:1.45">'+esc(ls.reason)+'</div>':'')
    +'<div class="small" style="margin-top:8px">Info dari pelatih, jadwal di bawah adalah posisi terakhir.</div></div>';
 }
 var tabs='';state.gelanggang.forEach(function(g,i){var c=GEL_COLORS[i%GEL_COLORS.length];tabs+='<div class="tab" style="border:2px solid '+c.border+';background:'+c.dark+';color:'+c.label+'" onclick="lompatGel('+i+')">'+esc(g.name)+'</div>'});
 $('gelTabs').innerHTML=tabs;
 var openIdx=[];
 document.querySelectorAll('#content > div').forEach(function(el,i){
   var fold=el.querySelector('button + div');
   if(fold&&fold.style.display==='block')openIdx.push(i);
 });
 $('content').innerHTML=banner+'<div class="cols">'+state.gelanggang.map(function(g,i){return '<div id="gel-'+i+'" style="scroll-margin-top:64px;min-width:0">'+renderGel(g)+'</div>'}).join('')+'</div>';
 openIdx.forEach(function(i){
   var el=document.getElementById('gel-'+i);
   if(!el)return;
   var btn=el.querySelector('button');var fold=el.querySelector('button + div');
   if(btn&&fold){fold.style.display='block';btn.textContent=btn.textContent.replace('Lihat daftar partai','Tutup daftar partai');}
 });
}
function pull(){
 if(!room){
   $('content').innerHTML='<div class="card small" style="text-align:center">Tautan ini belum ada kode ruangannya. Minta tautan lengkap ke pelatih.</div>';
   return;
 }
 var ctrl=new AbortController();var tm=setTimeout(function(){ctrl.abort()},8000);
 fetch('/silat/get?room='+encodeURIComponent(room)+'&since='+lastRev+'&lite=1'+(exp?'&exp='+encodeURIComponent(exp)+'&sig='+encodeURIComponent(sig):''),{signal:ctrl.signal})
 .then(function(r){clearTimeout(tm);return r.json()})
 .then(function(d){
   if(d&&d.expired){
     var b=$('onlineBadge');b.textContent='● KEDALUWARSA';b.className='online off';
     $('content').innerHTML='<div class="card" style="text-align:center"><div style="font-size:44px">⏰</div><div style="font-weight:900;font-size:18px;margin-top:8px">Link pantau sudah kedaluwarsa</div><div class="small" style="margin-top:8px">Masa berlaku link ini sudah habis. Minta link baru ke pelatih kalau masih perlu memantau.</div></div>';
     $('foot').innerHTML='AXXA SILAT MATCH MONITOR';
     clearInterval(pullTimer);
     return;
   }
   var b=$('onlineBadge');b.textContent='● ONLINE';b.className='online';
   if(d&&d.ok&&d.empty){state=null;render();}
   else if(d&&d.ok){
     if(d.state){state=d.state;render();}
     lastRev=d.rev||lastRev;
   }
   $('foot').innerHTML='Ruangan '+esc(room)+' • diperbarui otomatis tiap 5 detik<br>Terakhir cek '+new Date().toLocaleTimeString('id-ID')+(exp?'<br>Link berlaku sampai '+new Date(parseInt(exp,10)*1000).toLocaleString('id-ID'):'')+'<br>AXXA SILAT MATCH MONITOR';
 })
 .catch(function(e){
   clearTimeout(tm);
   var b=$('onlineBadge');b.textContent='● OFFLINE';b.className='online off';
   if(!state)$('content').innerHTML='<div class="card small" style="text-align:center">Jaringan lambat menjangkau server, mencoba lagi...<br>Kalau terus begini, coba pindah jaringan atau muat ulang halaman ini.</div>';
   setTimeout(pull,2000);
 });
}
pull();var pullTimer=setInterval(pull,5000);
</script></body></html>`;

// Tanda tangan link pantau AXXA SILAT: HMAC-SHA256 dari "room|exp" dengan kunci tetap.
// Aplikasi pelatih membuat tanda tangan yang sama saat menyalin link bermasa berlaku.
async function silatLiveSig(room, exp) {
  const enc = new TextEncoder();
  const key = await crypto.subtle.importKey(
    'raw', enc.encode('AXXA-SILAT-LIVE-v1'),
    { name: 'HMAC', hash: 'SHA-256' }, false, ['sign']);
  const buf = await crypto.subtle.sign('HMAC', key, enc.encode(room + '|' + exp));
  return [...new Uint8Array(buf)].map(b => b.toString(16).padStart(2, '0')).join('').slice(0, 32);
}

export default {
  async fetch(request, env) {
    try {
      const url = new URL(request.url);
      if (request.method === 'OPTIONS') return json(200, { ok: true });

      if (request.method === 'GET' &&
          (url.pathname === '/' || url.pathname === '/index.html'))
        return new Response(PANEL_HTML,
          { headers: { 'Content-Type': 'text/html; charset=utf-8' } });

      if (request.method === 'GET' && url.pathname === '/health') {
        let db = 'belum-terhubung';
        if (upstashReady(env)) {
          try { await redis(env, 'PING'); db = 'ok'; }
          catch (e) { db = String(e.message || e).slice(0, 160); }
        }
        return json(200, {
          ok: true, service: 'axxa-license-worker',
          storage: upstashReady(env) ? 'upstash' : 'belum-terhubung',
          persistent: upstashReady(env), db
        });
      }

      if (request.method === 'POST' &&
          (url.pathname === '/api/activate' || url.pathname === '/api/verify')) {
        const { code, app, deviceId } = await readBody(request);
        if (!code || !app || !deviceId)
          return json(400, { ok: false, error: 'code, app, dan deviceId wajib diisi' });
        const key = String(code).trim().toUpperCase();
        const appKey = String(app).trim().toUpperCase();
        const dev = String(deviceId);
        const rec = await getRec(env, key);
        const bad = validateRec(rec, appKey);
        if (bad) return json(bad.status, { ok: false, error: bad.error });

        if (url.pathname === '/api/activate') {
          const bind = await tryBind(env, rec, dev);
          if (!bind.ok)
            return json(409, { ok: false, error: 'Kode sudah terikat ke HP lain' });
          if (bind.isNew || rec.deviceId !== dev) {
            rec.deviceId = dev;
            if (!rec.activatedAt) rec.activatedAt = new Date().toISOString();
            await putRec(env, rec);
          }
        } else {
          const bound = (await redis(env, 'GET', 'axxa:bind:' + rec.code)) ||
            rec.deviceId || null;
          if (!bound)
            return json(409, { ok: false, error: 'Kode belum diaktivasi' });
          if (bound !== dev)
            return json(409, { ok: false, error: 'Kode sudah terikat ke HP lain' });
        }
        return json(200, { ok: true, app: rec.app, buyer: rec.buyer,
          expiresAt: rec.expiresAt || null, activatedAt: rec.activatedAt || null });
      }



      // Trial aplikasi: catat ID perangkat + tanggal mulai, longgar offline.
      if (request.method === 'POST' && url.pathname === '/api/trial') {
        const b = await readBody(request);
        const app = String(b.app || '').trim().toUpperCase();
        const dev = String(b.deviceId || '').trim();
        const days = Math.max(1, Math.min(90, parseInt(b.days, 10) || 7));
        const clientStart = parseInt(b.startedAt, 10) || 0;
        if (!app || !dev) return json(400, { ok: false, error: 'app dan deviceId wajib diisi' });
        const key = 'axxa:trial:' + app + ':' + dev;
        let rec = null;
        const raw = await redis(env, 'GET', key);
        if (raw) { try { rec = JSON.parse(raw); } catch (e) {} }
        if (!rec) {
          const now = Date.now();
          const start = clientStart > 0 && clientStart <= now ? clientStart : now;
          rec = { app, deviceId: dev, startedAt: start, days, expiresAt: start + days * 86400000 };
          await redis(env, 'SET', key, JSON.stringify(rec));
        }
        return json(200, { ok: Date.now() <= rec.expiresAt, startedAt: rec.startedAt, expiresAt: rec.expiresAt, days: rec.days });
      }

      // AXXA HT: suara PTT per ruangan, disimpan sementara di Redis.
      if (url.pathname === '/api/ht/voice' && request.method === 'POST') {
        const b = await readBody(request);
        const room = String(b.room || '').trim().toUpperCase().replace(/[^A-Z0-9_-]/g, '');
        const audio = String(b.audio || '');
        if (!room || !audio) return json(400, { ok: false, error: 'room dan audio wajib diisi' });
        if (audio.length > 900000) return json(413, { ok: false, error: 'Suara terlalu panjang, maksimal sekitar 30 detik' });
        const item = { id: Date.now() + '-' + Math.random().toString(36).slice(2, 8),
          ts: Date.now(), name: String(b.name || 'Tanpa nama').slice(0, 40),
          mime: String(b.mime || 'audio/webm').slice(0, 40), audio };
        const key = 'axxa:ht:' + room;
        await redis(env, 'RPUSH', key, JSON.stringify(item));
        await redis(env, 'LTRIM', key, -30, -1);
        await redis(env, 'EXPIRE', key, 3600);
        return json(200, { ok: true, id: item.id, ts: item.ts });
      }
      if (url.pathname === '/api/ht/voice' && request.method === 'GET') {
        const room = String(url.searchParams.get('room') || '').trim().toUpperCase().replace(/[^A-Z0-9_-]/g, '');
        const after = parseInt(url.searchParams.get('after') || '0', 10) || 0;
        if (!room) return json(400, { ok: false, error: 'room wajib diisi' });
        const raw = await redis(env, 'LRANGE', 'axxa:ht:' + room, 0, -1);
        const items = (Array.isArray(raw) ? raw : []).map(x => {
          try { return typeof x === 'string' ? JSON.parse(x) : x; } catch (e) { return null; }
        }).filter(x => x && x.ts > after);
        return json(200, { ok: true, items });
      }


      if (url.pathname === '/api/ht/presence' && request.method === 'POST') {
        const b = await readBody(request);
        const room = String(b.room || '').trim().toUpperCase().replace(/[^A-Z0-9_-]/g, '');
        const name = String(b.name || '').trim().slice(0, 40);
        if (!room || !name) return json(400, { ok: false, error: 'room dan name wajib diisi' });
        const key = 'axxa:ht:members:' + room;
        await redis(env, 'HSET', key, name, String(Date.now()));
        await redis(env, 'EXPIRE', key, 120);
        return json(200, { ok: true });
      }
      if (url.pathname === '/api/ht/presence' && request.method === 'GET') {
        const room = String(url.searchParams.get('room') || '').trim().toUpperCase().replace(/[^A-Z0-9_-]/g, '');
        if (!room) return json(400, { ok: false, error: 'room wajib diisi' });
        const raw = await redis(env, 'HGETALL', 'axxa:ht:members:' + room);
        const now = Date.now(); const members = [];
        if (Array.isArray(raw)) {
          for (let i = 0; i + 1 < raw.length; i += 2) {
            if (now - (parseInt(raw[i + 1], 10) || 0) < 30000) members.push(raw[i]);
          }
        } else if (raw && typeof raw === 'object') {
          for (const k of Object.keys(raw)) {
            if (now - (parseInt(raw[k], 10) || 0) < 30000) members.push(k);
          }
        }
        return json(200, { ok: true, members });
      }

      if (request.method === 'POST' && url.pathname === '/api/mayar/webhook') {
        const secret = cleanEnv(env.MAYAR_WEBHOOK_SECRET);
        if (!secret) return json(503, { ok: false, error: 'MAYAR_WEBHOOK_SECRET belum diisi' });
        const given = url.searchParams.get('key') || request.headers.get('x-webhook-secret') || '';
        if (given !== secret) return json(401, { ok: false, error: 'Webhook secret salah' });
        if (!upstashReady(env)) return json(503, { ok: false, error: 'Database belum terhubung' });
        const payload = await readBody(request);
        const event = payload.event || payload['event.received'] || '';
        const d = payload.data || {};
        if (event !== 'payment.received')
          return json(200, { ok: true, ignored: event || 'tanpa-event' });
        const txId = String(d.id || '');
        if (!txId) return json(400, { ok: false, error: 'id transaksi kosong' });
        const existing = await redis(env, 'GET', 'axxa:mayar:' + txId);
        if (existing) return json(200, { ok: true, duplicate: true, code: existing });
        const product = String(d.productName || '').toUpperCase();
        const appKey = product.includes('BREW') ? 'BREW'
          : product.includes('GYM') ? 'GYM' : null;
        if (!appKey) return json(200, { ok: true, ignored: 'produk-bukan-axxa' });
        let code = makeCode(appKey);
        while (await getRec(env, code)) code = makeCode(appKey);
        const rec = {
          code, app: appKey,
          buyer: d.customerName || '-', wa: d.customerMobile || '',
          email: d.customerEmail || '', source: 'mayar', mayarTxId: txId,
          deviceId: null, revoked: false, expiresAt: null,
          createdAt: new Date().toISOString(), activatedAt: null
        };
        await putRec(env, rec);
        await redis(env, 'SET', 'axxa:mayar:' + txId, code);
        let emailed = false;
        const resendKey = cleanEnv(env.RESEND_API_KEY);
        const emailFrom = cleanEnv(env.EMAIL_FROM);
        if (resendKey && emailFrom && rec.email) {
          try {
            const er = await fetch('https://api.resend.com/emails', {
              method: 'POST',
              headers: { 'Authorization': 'Bearer ' + resendKey, 'Content-Type': 'application/json' },
              body: JSON.stringify({
                from: emailFrom, to: [rec.email],
                subject: 'Kode Lisensi ' + (appKey === 'GYM' ? 'AXXA GYM' : 'AXXA Brew') + ' Kamu',
                text: 'Halo ' + rec.buyer + ',\n\nTerima kasih sudah membeli ' +
                  (appKey === 'GYM' ? 'AXXA GYM' : 'AXXA Brew') +
                  '.\n\nKode lisensi kamu: ' + code +
                  '\n\nCara aktivasi: download dan install file APK dari Mayar, buka aplikasinya, lalu masukkan kode lisensi di atas. Satu kode berlaku untuk 1 HP.\n\nAXXA Digital'
              })
            });
            emailed = er.ok;
          } catch (e) { emailed = false; }
        }
        return json(201, { ok: true, code, app: appKey, emailed });
      }

      // AXXA SILAT LIVE link pendek: /live/<KODE-RUANGAN> langsung ke halaman pantau.
      if (url.pathname.startsWith('/live/') && request.method === 'GET') {
        const roomShort = decodeURIComponent(url.pathname.slice(6)).trim().toUpperCase()
          .replace(/[^A-Z0-9-]/g, '').slice(0, 40);
        if (roomShort) {
          const target = new URL('/silat/live', url.origin);
          target.searchParams.set('room', roomShort);
          for (const k of ['exp', 'sig']) {
            const v = url.searchParams.get(k);
            if (v) target.searchParams.set(k, v);
          }
          return Response.redirect(target.toString(), 302);
        }
      }

      // AXXA SILAT LIVE: halaman pantau publik per kode ruangan, hanya baca.
      // Link bisa diberi masa berlaku: /silat/live?room=...&exp=<epoch detik>&sig=<tanda tangan>
      // Tanda tangan dibuat aplikasi pelatih dari kode ruangan + exp, dicek server di sini.
      // Link tanpa exp/sig tetap jalan (link lama), link bertanda tangan mati sesudah exp.
      if (url.pathname === '/silat/live' && request.method === 'GET') {
        return new Response(SILAT_LIVE_HTML, {
          headers: { 'Content-Type': 'text/html; charset=utf-8', 'Cache-Control': 'no-store' }
        });
      }

      // AXXA SILAT: sinkron jadwal partai antar HP pelatih per kode ruangan.
      if (url.pathname === '/silat/get' || url.pathname === '/silat/put') {
        if (!upstashReady(env))
          return json(503, { ok: false, error: 'Database belum terhubung' });
        const cleanRoom = (r) => String(r || '').trim().toUpperCase()
          .replace(/[^A-Z0-9-]/g, '').slice(0, 40);
        if (request.method === 'GET' && url.pathname === '/silat/get') {
          const room = cleanRoom(url.searchParams.get('room'));
          if (!room) return json(400, { ok: false, error: 'room wajib diisi' });
          const exp = url.searchParams.get('exp');
          const sig = url.searchParams.get('sig');
          if (exp !== null || sig !== null) {
            const expNum = parseInt(exp || '0', 10) || 0;
            const expect = await silatLiveSig(room, expNum);
            if (!sig || sig !== expect)
              return json(403, { ok: false, expired: true, error: 'Link pantau tidak valid' });
            if (Math.floor(Date.now() / 1000) > expNum)
              return json(403, { ok: false, expired: true, error: 'Link pantau sudah kedaluwarsa' });
          }
          const since = parseInt(url.searchParams.get('since') || '0', 10) || 0;
          const raw = await redis(env, 'GET', 'axxa:silat:' + room);
          if (!raw) return json(200, { ok: true, empty: true, rev: 0 });
          const rec = JSON.parse(raw);
          if (rec.rev <= since) return json(200, { ok: true, rev: rec.rev });
          if (url.searchParams.get('lite') === '1' && rec.state && Array.isArray(rec.state.gelanggang)) {
            const lite = { gelanggang: rec.state.gelanggang.map(g => ({ ...g, photo: '' })), liveStatus: rec.state.liveStatus || null };
            return json(200, { ok: true, rev: rec.rev, state: lite });
          }
          return json(200, { ok: true, rev: rec.rev, state: rec.state });
        }
        if (request.method === 'POST' && url.pathname === '/silat/put') {
          const { room: roomIn, state } = await readBody(request);
          const room = cleanRoom(roomIn);
          if (!room || !state || !Array.isArray(state.gelanggang))
            return json(400, { ok: false, error: 'room dan state.gelanggang wajib diisi' });
          const text = JSON.stringify(state);
          if (text.length > 900000)
            return json(413, { ok: false, error: 'Data jadwal/foto terlalu besar' });
          const rev = await redis(env, 'INCR', 'axxa:silat:rev:' + room);
          await redis(env, 'SET', 'axxa:silat:' + room,
            JSON.stringify({ rev, state, updatedAt: new Date().toISOString() }),
            'EX', 60 * 60 * 24 * 30);
          return json(200, { ok: true, rev });
        }
      }

      if (url.pathname.startsWith('/api/admin/')) {
        if (!(await isAdmin(request, env)))
          return json(401, { ok: false, error: 'Token admin salah' });

        if (request.method === 'POST' && url.pathname === '/api/admin/codes') {
          if (!upstashReady(env))
            return json(503, { ok: false, error: 'Database persisten (Upstash) belum terhubung. Isi UPSTASH_REDIS_REST_URL dan UPSTASH_REDIS_REST_TOKEN di Settings > Variables Worker dulu.' });
          const { app, buyer, wa, days } = await readBody(request);
          const appKey = String(app || '').trim().toUpperCase();
          if (!PREFIX[appKey])
            return json(400, { ok: false, error: 'app harus GYM, BREW, VO, TEAM, COPAS, atau RESI' });
          let code;
          do { code = makeCode(appKey); } while (await getRec(env, code));
          const d = parseInt(days, 10);
          const rec = {
            code, app: appKey, buyer: buyer || '-', wa: wa || '', deviceId: null,
            createdAt: new Date().toISOString(), activatedAt: null, revoked: false,
            expiresAt: d > 0 ? Date.now() + d * 86400000 : null
          };
          await putRec(env, rec);
          return json(201, { ok: true, code, app: appKey, buyer: rec.buyer,
            expiresAt: rec.expiresAt });
        }
        if (request.method === 'GET' && url.pathname === '/api/admin/codes') {
          const list = (await listRecs(env))
            .sort((a, b) => String(b.createdAt).localeCompare(String(a.createdAt)));
          return json(200, { ok: true, codes: list });
        }
        if (request.method === 'POST' && url.pathname === '/api/admin/delete') {
        if (!await isAdmin(request, env)) return json(401, { ok: false, error: 'Token admin salah' });
        const { code } = await readBody(request);
        const key = String(code || '').trim().toUpperCase();
        await redis(env, 'HDEL', HASH_KEY, key);
        await redis(env, 'DEL', 'axxa:bind:' + key);
        return json(200, { ok: true, code: key, deleted: true });
      }
      if (request.method === 'POST' && url.pathname === '/api/admin/revoke') {
          const { code } = await readBody(request);
          const key = String(code || '').trim().toUpperCase();
          const rec = await getRec(env, key);
          if (!rec) return json(404, { ok: false, error: 'Kode tidak ditemukan' });
          rec.revoked = true;
          await putRec(env, rec);
          return json(200, { ok: true, code: key, revoked: true });
        }
        if (request.method === 'POST' && url.pathname === '/api/admin/unbind') {
          const { code } = await readBody(request);
          const key = String(code || '').trim().toUpperCase();
          const rec = await getRec(env, key);
          if (!rec) return json(404, { ok: false, error: 'Kode tidak ditemukan' });
          await redis(env, 'DEL', 'axxa:bind:' + rec.code);
          rec.deviceId = null;
          rec.activatedAt = null;
          await putRec(env, rec);
          return json(200, { ok: true, code: key, unbound: true });
        }
      }
      return json(404, { ok: false, error: 'Endpoint tidak ditemukan' });
    } catch (e) {
      console.error(e);
      return json(500, { ok: false, error: 'Server error, coba lagi sebentar' });
    }
  }
};
