import { handleAdmin } from './admin.js';
// Đảo Quái: game cày cuốc online. Cần D1 database gắn với tên biến DB.
const ZONES = [
  { name: "Bãi Cát", need: 1, hp: 30, gold: 8, exp: 6, mobs: ["🦀", "🐚"] },
  { name: "Rừng Dừa", need: 5, hp: 120, gold: 30, exp: 18, mobs: ["🐒", "🐍"] },
  { name: "Hang Đá", need: 10, hp: 400, gold: 95, exp: 50, mobs: ["🦇", "🕷️"] },
  { name: "Núi Lửa", need: 20, hp: 1500, gold: 340, exp: 160, mobs: ["🦂", "🦎"] },
  { name: "Vực Biển", need: 35, hp: 6000, gold: 1300, exp: 550, mobs: ["🦈", "🐙"] },
];
const PETS = ["🐣", "🐢", "🦜", "🐬", "🦊", "🐉"];
const need = (l) => Math.floor(25 * l ** 1.6);
const cost = (n) => Math.floor(40 * 1.3 ** n);
const dmgOf = (p) => 6 + p.sword * 4 + p.level * 2;
const bossMax = (lv) => Math.floor(800 * lv ** 1.6);
const json = (o, s = 200) => Response.json(o, { status: s });
let ready = false;

async function setup(db) {
  if (ready) return;
  await db.batch([
    db.prepare("CREATE TABLE IF NOT EXISTS players(name TEXT PRIMARY KEY, pin TEXT, data TEXT, level INT, gold INT, ver INT)"),
    db.prepare("CREATE TABLE IF NOT EXISTS boss(id INT PRIMARY KEY, lv INT, hp INT)"),
    db.prepare("INSERT OR IGNORE INTO boss VALUES(1,1,800)"),
  ]);
  ready = true;
}

async function sha(s) {
  const b = await crypto.subtle.digest("SHA-256", new TextEncoder().encode(s));
  return [...new Uint8Array(b)].map((x) => x.toString(16).padStart(2, "0")).join("");
}

function reward(p, gold, exp) {
  p.gold += Math.floor(gold * (1 + p.pets.length * 0.1));
  p.exp += exp;
  while (p.exp >= need(p.level)) { p.exp -= need(p.level); p.level++; }
}

async function api(req, db) {
  await setup(db);
  const b = await req.json().catch(() => ({}));
  const name = String(b.name || "").trim().normalize("NFC");
  if (!/^[\p{L}\p{N} _]{2,16}$/u.test(name) || !/^\d{4,6}$/.test(b.pin))
    return json({ error: "Tên 2–16 chữ hoặc số, mã PIN 4–6 số." }, 400);
  const pin = await sha(name + ":" + b.pin);
  const now = Date.now();
  let row = await db.prepare("SELECT * FROM players WHERE name=?").bind(name).first();
  if (!row) {
    const fresh = { level: 1, exp: 0, gold: 0, sword: 0, camp: 0, zone: 0, hp: 30, mob: "🦀", pets: [], last: now, hit: 0, boss: 0 };
    await db.prepare("INSERT OR IGNORE INTO players VALUES(?,?,?,1,0,0)").bind(name, pin, JSON.stringify(fresh)).run();
    row = await db.prepare("SELECT * FROM players WHERE name=?").bind(name).first();
  }
  if (row.pin !== pin) return json({ error: "Tên này đã có người dùng hoặc sai mã PIN." }, 403);

  const p = JSON.parse(row.data);
  let msg = "", bossHit = 0;
  const away = Math.min(now - p.last, 8 * 3600e3);
  if (away > 120e3) {
    const g = Math.floor((away / 60e3) * (2 + p.camp * 3));
    p.gold += g;
    msg = `Trại của bạn kiếm được ${g} vàng khi bạn vắng mặt.`;
  }
  p.last = now;

  if (b.act === "hit" && now - p.hit >= 700) {
    p.hit = now;
    p.hp -= dmgOf(p);
    if (p.hp <= 0) {
      const z = ZONES[p.zone];
      reward(p, z.gold, z.exp);
      if (Math.random() < 0.02) {
        const left = PETS.filter((x) => !p.pets.includes(x));
        if (left.length) {
          const pet = left[Math.floor(Math.random() * left.length)];
          p.pets.push(pet);
          msg = `Bạn bắt được thú cưng ${pet} (thêm 10% vàng).`;
        }
      }
      p.hp = z.hp;
      p.mob = z.mobs[Math.floor(Math.random() * z.mobs.length)];
    }
  } else if (b.act === "zone") {
    const z = ZONES[b.value];
    if (z && p.level >= z.need) { p.zone = b.value; p.hp = z.hp; p.mob = z.mobs[0]; }
  } else if (b.act === "sword" || b.act === "camp") {
    const c = cost(p[b.act]);
    if (p.gold >= c) { p.gold -= c; p[b.act]++; } else msg = "Chưa đủ vàng.";
  } else if (b.act === "boss" && now - p.boss >= 5000) {
    p.boss = now;
    bossHit = dmgOf(p) * 3;
  }

  // Khóa theo phiên bản: hai tab cùng bấm thì chỉ một lần được tính
  const saved = await db.prepare("UPDATE players SET data=?, level=?, gold=?, ver=ver+1 WHERE name=? AND ver=?")
    .bind(JSON.stringify(p), p.level, p.gold, name, row.ver).run();
  if (!saved.meta.changes) return json({ error: "busy" }, 409);

  if (bossHit) {
    await db.prepare("UPDATE boss SET hp=hp-? WHERE id=1").bind(bossHit).run();
    const cur = await db.prepare("SELECT * FROM boss WHERE id=1").first();
    let bonus = Math.floor(bossHit / 2);
    if (cur.hp <= 0) {
      const next = await db.prepare("UPDATE boss SET lv=lv+1, hp=? WHERE id=1 AND lv=? AND hp<=0")
        .bind(bossMax(cur.lv + 1), cur.lv).run();
      if (next.meta.changes) { bonus += cur.lv * 300; msg = `Bạn kết liễu boss cấp ${cur.lv}!`; }
    }
    reward(p, bonus, Math.floor(bossHit / 4));
    await db.prepare("UPDATE players SET data=?, level=?, gold=?, ver=ver+1 WHERE name=?")
      .bind(JSON.stringify(p), p.level, p.gold, name).run();
  }

  const boss = await db.prepare("SELECT * FROM boss WHERE id=1").first();
  const top = await db.prepare("SELECT name, level, gold FROM players ORDER BY level DESC, gold DESC LIMIT 10").all();
  return json({
    p, msg, top: top.results,
    boss: { ...boss, max: bossMax(boss.lv) },
    info: { need: need(p.level), dmg: dmgOf(p), sword: cost(p.sword), camp: cost(p.camp), zones: ZONES.map((z) => ({ name: z.name, need: z.need, hp: z.hp })) },
  });
}

const PAGE = `<!doctype html><html lang="vi"><meta charset="utf-8">
<meta name="viewport" content="width=device-width,initial-scale=1">
<title>Đảo Quái</title>
<link href="https://fonts.googleapis.com/css2?family=Baloo+2:wght@500;800&display=swap" rel="stylesheet">
<style>
*{box-sizing:border-box}body{margin:0;background:#12343b;color:#eafaf6;font:500 16px/1.5 'Baloo 2',sans-serif}
main{max-width:460px;margin:auto;padding:16px}h1{font-size:40px;margin:0;color:#f2d49b}h2{font-size:20px;margin:20px 0 6px}
button,input,select{font:inherit;border:0;border-radius:10px;padding:10px 14px;width:100%;margin-top:8px}
button{background:#f2d49b;color:#12343b;font-weight:800;cursor:pointer}button:focus-visible,#mob:focus-visible{outline:3px solid #fff}
#mob{font-size:96px;background:#7bc67e;border-radius:50% 50% 46% 54%;width:200px;height:200px;display:block;margin:12px auto}
#mob:active{transform:scale(.94)}.bar{height:12px;background:#0006;border-radius:9px;overflow:hidden}.bar i{display:block;height:100%;background:#ff6b57}
.two{display:flex;gap:8px}ol{padding-left:22px}.hide{display:none}#msg{min-height:24px;color:#f2d49b}
</style><main>
<h1>Đảo Quái</h1>
<div id="login"><p>Đặt tên nhân vật và mã PIN. Lần sau nhập lại đúng như vậy để chơi tiếp.</p>
<input id="name" placeholder="Tên nhân vật" maxlength="16"><input id="pin" type="password" inputmode="numeric" placeholder="Mã PIN 4–6 số" maxlength="6">
<button id="go">Vào đảo</button></div>
<p id="msg" aria-live="polite"></p>
<div id="game" class="hide">
<div id="stat"></div><div class="bar"><i id="xp"></i></div>
<select id="zone"></select>
<button id="mob" aria-label="Đánh quái"></button><div class="bar"><i id="hp"></i></div>
<button id="auto">Bật tự đánh</button>
<div class="two"><button id="sword"></button><button id="camp"></button></div>
<h2 id="bt"></h2><div class="bar"><i id="bhp"></i></div><button id="boss">Đánh boss chung</button>
<h2>Bảng xếp hạng</h2><ol id="top"></ol>
</div></main>
<script>
const $=id=>document.getElementById(id);let me,timer,busy=false;
async function send(act,value){
  if(busy||!me)return;busy=true;
  try{
    const r=await fetch('/api',{method:'POST',body:JSON.stringify({...me,act,value})});
    const d=await r.json();
    if(d.error){if(d.error!=='busy')$('msg').textContent=d.error;if(!timer&&r.status!==409&&$('game').className)me=null}
    else draw(d);
  }catch(e){$('msg').textContent='Mất kết nối, hãy thử lại.'}
  busy=false;
}
function draw({p,info,boss,top,msg}){
  $('login').className='hide';$('game').className='';if(msg)$('msg').textContent=msg;
  $('stat').textContent='Cấp '+p.level+', '+p.gold+' vàng, sát thương '+info.dmg+' '+p.pets.join('');
  $('xp').style.width=p.exp/info.need*100+'%';
  $('zone').replaceChildren(...info.zones.map((z,i)=>{const o=new Option(z.name+(p.level<z.need?' (cần cấp '+z.need+')':''),i,false,i===p.zone);o.disabled=p.level<z.need;return o}));
  $('mob').textContent=p.mob;$('hp').style.width=p.hp/info.zones[p.zone].hp*100+'%';
  $('sword').textContent='Rèn kiếm '+p.sword+': '+info.sword+' vàng';
  $('camp').textContent='Nâng trại '+p.camp+': '+info.camp+' vàng';
  $('bt').textContent='Boss cấp '+boss.lv+': còn '+Math.max(0,boss.hp)+' máu';$('bhp').style.width=Math.max(0,boss.hp)/boss.max*100+'%';
  $('top').replaceChildren(...top.map(t=>{const l=document.createElement('li');l.textContent=t.name+', cấp '+t.level+', '+t.gold+' vàng';return l}));
}
$('go').onclick=()=>{me={name:$('name').value,pin:$('pin').value};send('load')};
$('mob').onclick=()=>send('hit');$('boss').onclick=()=>send('boss');
$('sword').onclick=()=>send('sword');$('camp').onclick=()=>send('camp');
$('zone').onchange=e=>send('zone',+e.target.value);
$('auto').onclick=()=>{
  if(timer){clearInterval(timer);timer=null}else timer=setInterval(()=>{if(!document.hidden)send('hit')},1500);
  $('auto').textContent=timer?'Tắt tự đánh':'Bật tự đánh';
};
</script></html>`;

export default {
  async fetch(req, env) {
    const path = new URL(req.url).pathname;
    if (path === "/admin" || path === "/admin/" || path.startsWith("/admin/api/")) return handleAdmin(req, env);
    if (path === "/api" && req.method === "POST") {
      if (!env.DB) return json({ error: "Chưa gắn D1 với tên biến DB." }, 500);
      return api(req, env.DB);
    }
    return new Response(PAGE, { headers: { "content-type": "text/html; charset=utf-8" } });
  },
};
