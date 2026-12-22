const page = String.raw\`<!doctype html>
<html lang="vi"><head><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1">
<title>Kani Admin</title><style>
:root{color-scheme:dark;font:15px system-ui,sans-serif;background:#0b1720;color:#e8f1f5}*{box-sizing:border-box}
body{margin:0;padding:24px}main{max-width:1000px;margin:auto}header,.row{display:flex;align-items:center;justify-content:space-between;gap:12px;flex-wrap:wrap}
h1{margin:0;color:#f2d49b}h2{margin-top:0}.muted{color:#9fb1bc}.panel{background:#142631;border:1px solid #29404d;border-radius:14px;padding:18px;margin:14px 0}
input,button{font:inherit;border-radius:9px;padding:11px 13px;border:1px solid #36505e}input{background:#0d1c25;color:#fff;min-width:0;flex:1}
button{background:#f2d49b;color:#10232d;font-weight:700;cursor:pointer}button.secondary{background:#223946;color:#e8f1f5}
table{width:100%;border-collapse:collapse}th,td{text-align:left;padding:11px 8px;border-bottom:1px solid #29404d}td:last-child{text-align:right}
td button{padding:7px 10px}.hidden{display:none}.notice{min-height:22px;color:#f2d49b}.stats{display:flex;gap:10px;flex-wrap:wrap}
.stat{background:#0d1c25;padding:12px;border-radius:10px;min-width:130px}.stat b{display:block;font-size:23px}
.editgrid{display:grid;grid-template-columns:1fr 1fr;gap:12px}label{display:grid;gap:5px;color:#b7c8d0}
@media(max-width:620px){body{padding:12px}.editgrid{grid-template-columns:1fr}table{font-size:13px}th,td{padding:8px 4px}}
</style></head><body><main>
<header><div><h1>Đảo Quái · Admin</h1><div class="muted">Bảng điều khiển quản trị người chơi</div></div><button id="logout" class="secondary hidden">Đăng xuất</button></header>
<section id="login" class="panel"><h2>Đăng nhập quản trị</h2><div class="row"><input id="password" type="password" autocomplete="current-password" placeholder="Mật khẩu Admin"><button id="loginBtn">Đăng nhập</button></div><p id="loginMsg" class="notice" role="status"></p></section>
<section id="app" class="hidden"><div class="stats"><div class="stat"><span class="muted">Tài khoản</span><b id="count">—</b></div><div class="stat"><span class="muted">Tổng vàng</span><b id="totalGold">—</b></div></div>
<section class="panel"><div class="row"><h2>Người chơi</h2><input id="search" placeholder="Tìm theo tên..." aria-label="Tìm theo tên"><button id="refresh" class="secondary">Làm mới</button></div>
<div style="overflow:auto"><table><thead><tr><th>Tên</th><th>Level</th><th>Gold</th><th>Ver</th><th></th></tr></thead><tbody id="players"></tbody></table></div><p id="listMsg" class="notice" role="status"></p></section>
<section id="editor" class="panel hidden"><h2>Chỉnh sửa người chơi</h2><p id="editName" class="muted"></p><div class="editgrid">
<label>Level<input id="level" type="number" min="1" max="1000000"></label><label>Gold<input id="gold" type="number" min="0" max="2000000000"></label></div>
<p class="muted">Cập nhật đồng thời cột Level/Gold và JSON nhân vật. Phiên bản tăng để chống ghi đè dữ liệu cũ.</p>
<div class="row"><button id="save">Lưu thay đổi</button><button id="cancel" class="secondary">Hủy</button></div><p id="editMsg" class="notice" role="status"></p></section></section></main>
<script>
const $=id=>document.getElementById(id);let selected=null,rows=[];
async function call(path,options={}){const r=await fetch('/admin/api'+path,{credentials:'same-origin',...options,headers:{'content-type':'application/json',...(options.headers||{})}});const d=await r.json().catch(()=>({error:'Phản hồi không hợp lệ'}));if(!r.ok)throw Error(d.error||'Yêu cầu thất bại');return d}
function showApp(){$('login').classList.add('hidden');$('app').classList.remove('hidden');$('logout').classList.remove('hidden');load()}
async function load(){try{const d=await call('/players?q='+encodeURIComponent($('search').value));rows=d.players;$('count').textContent=d.players.length;$('totalGold').textContent=d.totalGold.toLocaleString('vi-VN');$('players').replaceChildren(...rows.map(p=>{const tr=document.createElement('tr');for(const v of [p.name,p.level,p.gold.toLocaleString('vi-VN'),p.ver]){const td=document.createElement('td');td.textContent=v;tr.append(td)}const td=document.createElement('td');const b=document.createElement('button');b.textContent='Sửa';b.onclick=()=>edit(p);td.append(b);tr.append(td);return tr}));$('listMsg').textContent=rows.length?'':'Không tìm thấy tài khoản.'}catch(e){$('listMsg').textContent=e.message}}
function edit(p){selected=p;$('editName').textContent=p.name+' · phiên bản '+p.ver;$('level').value=p.level;$('gold').value=p.gold;$('editMsg').textContent='';$('editor').classList.remove('hidden');$('editor').scrollIntoView({behavior:'smooth'})}
$('loginBtn').onclick=async()=>{try{await call('/login',{method:'POST',body:JSON.stringify({password:$('password').value})});$('password').value='';showApp()}catch(e){$('loginMsg').textContent=e.message}};
$('password').addEventListener('keydown',e=>{if(e.key==='Enter')$('loginBtn').click()});
$('logout').onclick=async()=>{try{await call('/logout',{method:'POST',body:'{}'})}finally{location.reload()}};
$('refresh').onclick=load;$('search').addEventListener('input',()=>{clearTimeout(window.searchDelay);window.searchDelay=setTimeout(load,250)});
$('cancel').onclick=()=>{$('editor').classList.add('hidden');selected=null};
$('save').onclick=async()=>{if(!selected)return;const level=Number($('level').value),gold=Number($('gold').value);if(!Number.isSafeInteger(level)||level<1||level>1000000||!Number.isSafeInteger(gold)||gold<0||gold>2000000000){$('editMsg').textContent='Level hoặc Gold không hợp lệ.';return}
$('save').disabled=true;try{const d=await call('/player',{method:'PATCH',body:JSON.stringify({name:selected.name,level,gold,expectedVer:selected.ver})});$('editMsg').textContent='Đã lưu. Phiên bản mới: '+d.ver;$('editor').classList.add('hidden');selected=null;await load()}catch(e){$('editMsg').textContent=e.message}finally{$('save').disabled=false}};
(async()=>{try{await call('/me');showApp()}catch(_){}})();
</script></body></html>\`;
function response(data,status=200,headers={}){return new Response(JSON.stringify(data),{status,headers:{"content-type":"application/json; charset=utf-8","cache-control":"no-store","x-content-type-options":"nosniff",...headers}})}
async function sign(secret,value){const key=await crypto.subtle.importKey("raw",new TextEncoder().encode(secret),{name:"HMAC",hash:"SHA-256"},false,["sign"]);const sig=await crypto.subtle.sign("HMAC",key,new TextEncoder().encode(value));return [...new Uint8Array(sig)].map(x=>x.toString(16).padStart(2,"0")).join("")}
async function token(secret){const payload=String(Date.now()+8*60*60*1000);return payload+"."+await sign(secret,payload)}
async function authenticated(req,env){const secret=env.ADMIN_SESSION_SECRET;if(!secret||secret.length<32)return false;const c=req.headers.get("Cookie")||"";const m=c.match(/(?:^|;\s*)kani_admin=([0-9]+\.[a-f0-9]+)/);if(!m)return false;const [expiry,sig]=m[1].split(".");const n=Number(expiry);if(!Number.isFinite(n)||n<Date.now()||n>Date.now()+8*60*60*1000+60000)return false;const expected=await sign(secret,expiry);if(sig.length!==expected.length)return false;let diff=0;for(let i=0;i<sig.length;i++)diff|=sig.charCodeAt(i)^expected.charCodeAt(i);return diff===0}
function originOK(req){const origin=req.headers.get("Origin");return !origin||origin===new URL(req.url).origin}
export async function handleAdmin(req,env){
 const url=new URL(req.url),path=url.pathname;
 if(path==="/admin"||path==="/admin/")return new Response(page,{headers:{"content-type":"text/html; charset=utf-8","cache-control":"no-store","x-content-type-options":"nosniff","referrer-policy":"no-referrer","content-security-policy":"default-src 'self'; style-src 'unsafe-inline'; script-src 'unsafe-inline'; base-uri 'none'; frame-ancestors 'none'"}});
 if(!env.DB)return response({error:"Thiếu D1 binding DB."},500);
 if(path==="/admin/api/login"&&req.method==="POST"){
  if(!originOK(req))return response({error:"Origin không hợp lệ."},403);
  if(!env.ADMIN_PASSWORD||!env.ADMIN_SESSION_SECRET||env.ADMIN_SESSION_SECRET.length<32)return response({error:"Chưa cấu hình ADMIN_PASSWORD và ADMIN_SESSION_SECRET (tối thiểu 32 ký tự)."},503);
  const b=await req.json().catch(()=>({})),password=String(b.password||"");
  if(password.length>256||password!==env.ADMIN_PASSWORD)return response({error:"Mật khẩu không đúng."},401);
  const t=await token(env.ADMIN_SESSION_SECRET);
  return response({ok:true},200,{"set-cookie":"kani_admin="+t+"; Path=/admin; HttpOnly; Secure; SameSite=Strict; Max-Age=28800"});
 }
 if(path==="/admin/api/logout"&&req.method==="POST"){
  if(!originOK(req))return response({error:"Origin không hợp lệ."},403);
  return response({ok:true},200,{"set-cookie":"kani_admin=; Path=/admin; HttpOnly; Secure; SameSite=Strict; Max-Age=0"});
 }
 if(!await authenticated(req,env))return response({error:"Cần đăng nhập Admin."},401);
 if(path==="/admin/api/me"&&req.method==="GET")return response({ok:true});
 if(path==="/admin/api/players"&&req.method==="GET"){
  const q=(url.searchParams.get("q")||"").trim().slice(0,40);
  const result=q?await env.DB.prepare("SELECT name,level,gold,ver FROM players WHERE name LIKE ? ORDER BY name LIMIT 200").bind("%"+q.replace(/[%_]/g,"\\$&")+"%").all():await env.DB.prepare("SELECT name,level,gold,ver FROM players ORDER BY level DESC,gold DESC LIMIT 200").all();
  const players=result.results||[];return response({players,totalGold:players.reduce((n,p)=>n+Number(p.gold||0),0)});
 }
 if(path==="/admin/api/player"&&req.method==="PATCH"){
  if(!originOK(req))return response({error:"Origin không hợp lệ."},403);
  const b=await req.json().catch(()=>null),name=String(b?.name||"").trim().normalize("NFC"),level=Number(b?.level),gold=Number(b?.gold),expectedVer=Number(b?.expectedVer);
  if(!/^[\p{L}\p{N} _]{2,16}$/u.test(name)||!Number.isSafeInteger(level)||level<1||level>1000000||!Number.isSafeInteger(gold)||gold<0||gold>2000000000||!Number.isSafeInteger(expectedVer)||expectedVer<0)return response({error:"Dữ liệu không hợp lệ."},400);
  const row=await env.DB.prepare("SELECT data,level,gold,ver FROM players WHERE name=?").bind(name).first();
  if(!row)return response({error:"Không tìm thấy tài khoản."},404);
  if(Number(row.ver)!==expectedVer)return response({error:"Dữ liệu đã thay đổi. Hãy tải lại tài khoản."},409);
  let data;try{data=JSON.parse(row.data)}catch(_){return response({error:"JSON nhân vật bị lỗi; đã hủy cập nhật."},500)}
  if(!data||typeof data!=="object"||Array.isArray(data))return response({error:"Cấu trúc nhân vật không hợp lệ."},500);
  data.level=level;data.gold=gold;
  await env.DB.prepare("CREATE TABLE IF NOT EXISTS admin_audit(id INTEGER PRIMARY KEY AUTOINCREMENT,admin TEXT NOT NULL,player_name TEXT NOT NULL,old_level INTEGER,new_level INTEGER,old_gold INTEGER,new_gold INTEGER,created_at TEXT NOT NULL)").run();
  const saved=await env.DB.prepare("UPDATE players SET data=?,level=?,gold=?,ver=ver+1 WHERE name=? AND ver=?").bind(JSON.stringify(data),level,gold,name,expectedVer).run();
  if(!saved.meta.changes)return response({error:"Xung đột phiên bản. Hãy tải lại tài khoản."},409);
  await env.DB.prepare("INSERT INTO admin_audit(admin,player_name,old_level,new_level,old_gold,new_gold,created_at) VALUES(?,?,?,?,?,?,?)").bind("admin",name,Number(row.level),level,Number(row.gold),gold,new Date().toISOString()).run();
  return response({ok:true,ver:expectedVer+1});
 }
 return response({error:"Không tìm thấy endpoint."},404);
}
