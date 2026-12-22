
"use strict";

/* ==========================================
   8-BIT HERO QUEST
   Local storage / No Node.js / No Firebase
========================================== */

const $ = id => document.getElementById(id);
const KEY = "hero_quest_save_v1";

const today = () => new Date().toLocaleDateString("sv-SE");

const uid = () =>
  Date.now().toString(36) + Math.random().toString(36).slice(2, 8);

const defaultState = () => ({
  hero: {
    level: 1,
    xp: 0,
    str: 5,
    vit: 5,
    int: 5,
    points: 0,
    job: "ビギナー",
    hp: 100,
    maxHp: 100,
    weapon: "木の剣",
    armor: "布の服",
    kills: 0,
    bestCombo: 0,
    combo: 0
  },
  tasks: [],
  discovered: [],
  selectedRegion: 0,
  sound: false,
  events: [],
  created: new Date().toISOString()
});

let state = load();
let selectedDate = today();
let recordMode = "month";
let audioContext = null;
let reminderSeen = {};
let toastTimer = null;

function load() {
  try {
    const data = JSON.parse(localStorage.getItem(KEY));
    if (data && data.hero && Array.isArray(data.tasks)) {
      return data;
    }
  } catch (e) {}
  return defaultState();
}

function save() {
  try {
    localStorage.setItem(KEY, JSON.stringify(state));
    $("saveStatus").textContent = "SAVED";
  } catch (e) {
    $("saveStatus").textContent = "SAVE ERROR";
    showToast("保存できません。端末の空き容量を確認してください。");
  }
}

/* ==========================================
   PIXEL ART GENERATOR
========================================== */

function pixel(ctx, x, y, color, size = 8) {
  ctx.fillStyle = color;
  ctx.fillRect(x, y, size, size);
}

function palette(seed) {
  const colors = [
    ["#55d7a1","#21866b","#d9ffbd"],
    ["#83caff","#3262b0","#e9f4ff"],
    ["#e5a25e","#924a38","#ffe3a2"],
    ["#c38bff","#7143a9","#f5d5ff"],
    ["#e85b68","#8d273c","#ffc5a0"],
    ["#d9d9d9","#777f9c","#ffffff"],
    ["#e8d25d","#94732c","#fff1a0"],
    ["#6aaf59","#355e36","#c8f2a0"],
    ["#ed83bf","#a33b72","#ffd7ef"],
    ["#8d9fbb","#3c4b6a","#e2ebff"]
  ];
  return colors[seed % colors.length];
}

function seeded(seed) {
  let n = seed * 9301 + 49297;
  n = (n * 233280) % 233280;
  return n / 233280;
}

const species = [
  "スライム","ゴブリン","ウルフ","バット","スパイダー",
  "スケルトン","オーク","リザード","ベア","フォックス",
  "ドラゴン","ゴースト","サソリ","コウモリ","カエル",
  "ミミック","ゴーレム","ワーム","グリフォン","デーモン",
  "ユニコーン","サーペント","マンティコア","フェアリー",
  "トロール","ケルベロス","フェニックス","イエティ",
  "クラーケン","キメラ"
];

const variants = [
  "幼体","若体","成体","剛体","紅蓮","蒼炎",
  "深淵","古代","黄金","幻影"
];

const monsters = [];

species.forEach((name, i) => {
  variants.forEach((variant, j) => {
    const id = i * 10 + j;
    monsters.push({
      id,
      name: variant + name,
      type: i,
      tier: j,
      boss: j === 9,
      color: palette(id)
    });
  });
});

function drawMonster(canvas, id, boss = false) {
  const ctx = canvas.getContext("2d");
  ctx.clearRect(0, 0, 128, 128);

  const m = monsters[id % 300];
  const c = m.color;
  const seed = id + 1;

  const bodyW = 48 + Math.floor(seeded(seed) * 24);
  const bodyH = 40 + Math.floor(seeded(seed + 3) * 25);
  const x = Math.floor((128 - bodyW) / 2);
  const y = 45 + Math.floor(seeded(seed + 7) * 12);

  // Ground shadow
  ctx.fillStyle = "#14212d";
  ctx.fillRect(26, 105, 76, 8);

  // Body silhouette
  ctx.fillStyle = c[1];
  ctx.fillRect(x - 5, y + 8, bodyW + 10, bodyH);

  ctx.fillStyle = c[0];
  ctx.fillRect(x, y, bodyW, bodyH);

  // Unique shape details
  const type = m.type % 10;

  if (type === 0) {
    // Slime
    ctx.fillRect(x + 8, y - 8, bodyW - 16, 10);
    ctx.fillStyle = c[2];
    ctx.fillRect(x + 10, y + 8, 12, 8);
  } else if (type === 1 || type === 4) {
    // Goblin / spider horns
    ctx.fillStyle = c[1];
    ctx.fillRect(x + 4, y - 15, 10, 20);
    ctx.fillRect(x + bodyW - 14, y - 15, 10, 20);
  } else if (type === 2 || type === 8) {
    // Wolf / bear ears
    ctx.fillStyle = c[1];
    ctx.fillRect(x + 3, y - 12, 17, 20);
    ctx.fillRect(x + bodyW - 20, y - 12, 17, 20);
  } else if (type === 5) {
    // Skeleton
    ctx.fillStyle = "#e8e8d8";
    ctx.fillRect(x + 12, y + 10, bodyW - 24, bodyH - 12);
  } else if (type === 10) {
    // Dragon
    ctx.fillStyle = c[1];
    ctx.fillRect(x - 25, y + 8, 30, 20);
    ctx.fillRect(x + bodyW - 5, y + 8, 30, 20);
  } else if (type === 6) {
    // Orc
    ctx.fillStyle = "#f5efca";
    ctx.fillRect(x + 12, y + bodyH - 5, 8, 14);
    ctx.fillRect(x + bodyW - 20, y + bodyH - 5, 8, 14);
  }

  // Legs
  ctx.fillStyle = c[1];
  ctx.fillRect(x + 5, y + bodyH - 2, 12, 17);
  ctx.fillRect(x + bodyW - 17, y + bodyH - 2, 12, 17);

  // Eyes
  ctx.fillStyle = "#ffffff";
  ctx.fillRect(x + 12, y + 18, 11, 12);
  ctx.fillRect(x + bodyW - 23, y + 18, 11, 12);

  ctx.fillStyle = "#17202b";
  ctx.fillRect(x + 16, y + 22, 5, 7);
  ctx.fillRect(x + bodyW - 19, y + 22, 5, 7);

  // Mouth
  ctx.fillStyle = "#38212b";
  ctx.fillRect(x + bodyW / 2 - 7, y + 34, 14, 5);

  if (boss) {
    ctx.fillStyle = "#ffd166";
    ctx.fillRect(39, 12, 10, 15);
    ctx.fillRect(79, 12, 10, 15);
    ctx.fillRect(49, 7, 30, 7);
    ctx.strokeStyle = "#ffd166";
    ctx.lineWidth = 3;
    ctx.strokeRect(x - 9, y - 8, bodyW + 18, bodyH + 18);
  }

  // Variant decoration
  if (m.tier >= 5) {
    ctx.fillStyle = c[2];
    for (let k = 0; k < 5; k++) {
      const px = x + Math.floor(seeded(seed + k * 9) * bodyW);
      const py = y + Math.floor(seeded(seed + k * 11) * bodyH);
      ctx.fillRect(px, py, 5, 5);
    }
  }
}

function drawHero(canvas, battle = false) {
  const ctx = canvas.getContext("2d");
  ctx.clearRect(0, 0, 128, 128);

  const jobs = {
    "ビギナー": "#c5a078",
    "リーダー": "#61a8e8",
    "マネージャー": "#bb79e8",
    "オーナー": "#ffd166"
  };

  const armorColors = {
    "布の服": "#9d805d",
    "革の鎧": "#9b673f",
    "鉄の鎧": "#8d9bb4",
    "魔法のローブ": "#7543b9",
    "伝説の鎧": "#d9ad42"
  };

  const armor = armorColors[state.hero.armor] || "#9d805d";
  const jobColor = jobs[state.hero.job] || "#c5a078";

  // Shadow
  ctx.fillStyle = "#101b24";
  ctx.fillRect(25, 111, 78, 7);

  // Legs
  ctx.fillStyle = "#303d68";
  ctx.fillRect(43, 82, 16, 25);
  ctx.fillRect(68, 82, 16, 25);

  ctx.fillStyle = "#b48a5c";
  ctx.fillRect(39, 103, 23, 9);
  ctx.fillRect(65, 103, 23, 9);

  // Armor body
  ctx.fillStyle = armor;
  ctx.fillRect(38, 51, 53, 38);
  ctx.fillRect(31, 57, 13, 27);
  ctx.fillRect(84, 57, 13, 27);

  // Belt
  ctx.fillStyle = "#493020";
  ctx.fillRect(39, 78, 51, 7);
  ctx.fillStyle = "#f2d16a";
  ctx.fillRect(60, 77, 9, 9);

  // Head
  ctx.fillStyle = "#e6b487";
  ctx.fillRect(45, 20, 40, 35);

  // Hair
  ctx.fillStyle = "#50382c";
  ctx.fillRect(42, 17, 45, 12);
  ctx.fillRect(42, 22, 8, 16);

  // Eyes
  ctx.fillStyle = "#27354c";
  ctx.fillRect(53, 35, 5, 5);
  ctx.fillRect(73, 35, 5, 5);

  // Helmet
  if (state.hero.armor === "鉄の鎧" ||
      state.hero.armor === "伝説の鎧") {
    ctx.fillStyle = jobColor;
    ctx.fillRect(42, 13, 46, 17);
    ctx.fillRect(60, 4, 10, 14);
  }

  // Job cape
  if (state.hero.job !== "ビギナー") {
    ctx.fillStyle = jobColor;
    ctx.fillRect(28, 47, 12, 46);
    ctx.fillRect(18, 88, 22, 9);
  }

  // Weapon
  ctx.save();
  ctx.translate(91, 65);
  ctx.rotate(-0.7);

  const weaponColors = {
    "木の剣": "#b87c48",
    "鉄の剣": "#c9d6e5",
    "炎の剣": "#ff743b",
    "伝説の剣": "#ffe47b"
  };

  ctx.fillStyle = weaponColors[state.hero.weapon] || "#b87c48";
  ctx.fillRect(0, -34, 8, 39);
  ctx.fillStyle = "#e9c477";
  ctx.fillRect(-5, 3, 18, 7);
  ctx.fillStyle = "#65452d";
  ctx.fillRect(1, 10, 7, 15);
  ctx.restore();

  // Crown for owner
  if (state.hero.job === "オーナー") {
    ctx.fillStyle = "#ffda57";
    ctx.fillRect(48, 5, 34, 8);
    ctx.fillRect(48, 0, 7, 8);
    ctx.fillRect(61, -2, 7, 10);
    ctx.fillRect(75, 0, 7, 8);
  }
}

/* ==========================================
   GAME DATA
========================================== */

const regions = [
  {name:"はじまりの草原", level:1, monster:0},
  {name:"古代の森", level:3, monster:10},
  {name:"灼熱の火山", level:5, monster:20},
  {name:"氷結の大地", level:8, monster:30},
  {name:"闇の渓谷", level:12, monster:40},
  {name:"天空の城", level:16, monster:50},
  {name:"魔界の門", level:20, monster:60},
  {name:"神々の聖域", level:30, monster:90}
];

const weapons = [
  {name:"木の剣", str:0, level:1},
  {name:"鉄の剣", str:4, level:3},
  {name:"炎の剣", str:10, level:8},
  {name:"伝説の剣", str:20, level:15}
];

const armors = [
  {name:"布の服", vit:0, level:1},
  {name:"革の鎧", vit:4, level:3},
  {name:"鉄の鎧", vit:10, level:8},
  {name:"魔法のローブ", vit:8, level:12},
  {name:"伝説の鎧", vit:20, level:20}
];

const jobs = ["ビギナー","リーダー","マネージャー","オーナー"];

/* ==========================================
   REVERSIBLE COMBAT RECONSTRUCTION
========================================== */

function getCompletedTasks() {
  return state.tasks
    .filter(t => t.completed && t.completedAt)
    .sort((a,b) => a.completedAt.localeCompare(b.completedAt));
}

function rebuildGame() {
  const old = state.hero;

  let level = 1;
  let xp = 0;
  let points = 0;
  let kills = 0;
  let combo = 0;
  let bestCombo = 0;
  let enemyIndex = 0;
  let enemyHP = 100;
  let discovered = new Set();
  let events = [];

  const maxHP = 100 + old.vit * 10;

  const required = () => 100 + (level - 1) * 30;

  for (const task of getCompletedTasks()) {
    combo++;
    bestCombo = Math.max(bestCombo, combo);

    let reward = 25 + Math.floor(old.int / 5);
    xp += reward;

    while (xp >= required()) {
      xp -= required();
      level++;
      points += 3;
    }

    // Level 10, 20, 30... creates boss encounters.
    const isBoss = level >= 10 && level % 10 === 0;

    let maxEnemy = isBoss ? 300 + level * 20 : 100;
    if (enemyIndex < 0) enemyIndex = 0;

    if (enemyHP > maxEnemy) enemyHP = maxEnemy;

    let damage = 25 + old.str * 2 + (combo >= 5 ? 25 : 0);
    if (isBoss) damage *= 2;

    enemyHP -= damage;

    let defeated = false;
    if (enemyHP <= 0) {
      defeated = true;
      kills++;
      discovered.add(enemyIndex % 300);
      enemyIndex++;
      enemyHP = 100;
    }

    events.push({
      taskId: task.id,
      reward,
      damage,
      isBoss,
      defeated
    });
  }

  old.level = level;
  old.xp = xp;
  old.points = points;
  old.kills = kills;
  old.combo = combo;
  old.bestCombo = Math.max(old.bestCombo, bestCombo);
  old.maxHp = maxHP;
  old.hp = Math.min(old.hp, maxHP);

  state.discovered = [...discovered];
  state.events = events;

  return {
    level,
    xp,
    kills,
    combo,
    enemyIndex,
    enemyHP,
    events
  };
}

function attack(task) {
  const previous = state.tasks.find(t => t.id === task.id);
  if (!previous || previous.completed) return;

  task.completed = true;
  task.completedAt = new Date().toISOString();

  const result = rebuildGame();
  save();
  render();

  const event = result.events.find(e => e.taskId === task.id);
  if (event) {
    showDamage(event.damage);
    $("battleScene").classList.remove("flash");
    void $("battleScene").offsetWidth;
    $("battleScene").classList.add("flash");

    if (event.defeated) {
      showToast("モンスター撃破！ 図鑑に登録されました！");
      playSound(660);
    } else {
      showToast(event.isBoss ? "ボスに大ダメージ！" : "モンスターに攻撃！");
      playSound(440);
    }
  }

  if (state.hero.level > (result.previousLevel || 0)) {
    showToast("LEVEL UP！");
  }
}

function removeTask(id) {
  const task = state.tasks.find(t => t.id === id);
  if (!task) return;

  const wasCompleted = task.completed;

  if (!confirm(
    wasCompleted
      ? "このミッションを削除しますか？\n獲得経験値・戦闘進行も再計算されます。"
      : "このミッションを削除しますか？"
  )) return;

  state.tasks = state.tasks.filter(t => t.id !== id);
  rebuildGame();
  save();
  render();

  if (wasCompleted) {
    showToast("ミッション削除。冒険の記録を巻き戻しました。");
  }
}

/* ==========================================
   BATTLE RENDERING
========================================== */

function currentBattle() {
  const result = rebuildGame();
  const boss = result.level >= 10 && result.level % 10 === 0;

  let id = result.enemyIndex % 300;
  let hp = result.enemyHP;
  let max = 100;

  if (boss) {
    id = (result.level * 7 + 299) % 300;
    max = 300 + result.level * 20;
    hp = Math.min(hp, max);
  }

  return {id, hp, max, boss, result};
}

function renderBattle() {
  const battle = currentBattle();
  const monster = monsters[battle.id];

  drawMonster($("monsterCanvas"), battle.id, battle.boss);
  drawHero($("battleHeroCanvas"), true);

  $("enemyName").textContent =
    (battle.boss ? "BOSS： " : "") + monster.name;

  $("enemyHPText").textContent =
    Math.max(0, battle.hp) + " / " + battle.max;

  $("enemyHPBar").style.width =
    Math.max(0, battle.hp / battle.max * 100) + "%";

  $("sceneLabel").textContent =
    battle.boss ? "BOSS BATTLE" : "STAGE " + String(battle.result.enemyIndex + 1).padStart(2,"0");

  $("killCount").textContent = battle.result.kills;
  $("combo").textContent = battle.result.combo;
  $("bestCombo").textContent = state.hero.bestCombo;

  const region = regions
    .slice()
    .reverse()
    .find(r => state.hero.level >= r.level) || regions[0];

  $("battleArea").textContent = region.name;

  if (battle.boss) {
    $("battleMessage").textContent = "WARNING! BOSS APPEARED!";
    $("battleScene").classList.add("boss-effect");
  } else {
    $("battleMessage").textContent = "MISSION → ATTACK!";
    $("battleScene").classList.remove("boss-effect");
  }
}

function showDamage(value) {
  const layer = $("damageLayer");
  const el = document.createElement("div");
  el.className = "damage-number";
  el.textContent = "-" + value;
  el.style.left = "65%";
  el.style.top = "35%";
  layer.appendChild(el);
  setTimeout(() => el.remove(), 1100);
}

/* ==========================================
   TASKS
========================================== */

function renderTasks() {
  $("selectedDate").value = selectedDate;
  $("missionDate").textContent = selectedDate;

  const tasks = state.tasks.filter(t => t.date === selectedDate);
  const done = tasks.filter(t => t.completed).length;

  $("missionProgress").style.width =
    (tasks.length ? done / tasks.length * 100 : 0) + "%";

  $("missionProgressText").textContent =
    done + " / " + tasks.length + " CLEARED";

  const list = $("taskList");
  list.innerHTML = "";

  if (!tasks.length) {
    list.innerHTML =
      '<div class="hint">この日のミッションはありません。新しいミッションを追加しよう！</div>';
  }

  tasks.forEach(task => {
    const row = document.createElement("div");
    row.className = "task" + (task.completed ? " completed" : "");

    const check = document.createElement("input");
    check.type = "checkbox";
    check.checked = task.completed;
    check.addEventListener("change", () => {
      if (check.checked) {
        attack(task);
      } else {
        // Undoing a checkbox also reverses the attack.
        task.completed = false;
        task.completedAt = null;
        rebuildGame();
        save();
        render();
        showToast("ミッションを未達成に戻しました。");
      }
    });

    const title = document.createElement("span");
    title.className = "task-title";
    title.textContent = task.title;

    const reminder = document.createElement("small");
    reminder.textContent = task.reminder
      ? " " + task.reminder
      : "";

    const del = document.createElement("button");
    del.textContent = "DELETE";
    del.addEventListener("click", () => removeTask(task.id));

    row.append(check, title, reminder, del);
    list.appendChild(row);
  });
}

function addTask() {
  const title = $("taskTitle").value.trim();
  if (!title) {
    showToast("ミッション名を入力してください。");
    return;
  }

  state.tasks.push({
    id: uid(),
    title,
    date: selectedDate,
    reminder: $("taskReminder").value,
    completed: false,
    completedAt: null,
    createdAt: new Date().toISOString()
  });

  $("taskTitle").value = "";
  $("taskReminder").value = "";
  save();
  renderTasks();
}

/* ==========================================
   REMINDERS
========================================== */

function checkReminders() {
  const now = new Date();
  const date = today();
  const time = now.toTimeString().slice(0,5);

  state.tasks.forEach(task => {
    if (
      task.date === date &&
      task.reminder === time &&
      !task.completed
    ) {
      const key = task.id + "_" + date + "_" + time;
      if (reminderSeen[key]) return;

      reminderSeen[key] = true;
      showToast("MISSION REMINDER： " + task.title);

      if ("Notification" in window &&
          Notification.permission === "granted") {
        new Notification("HERO QUEST", {
          body: "ミッション：" + task.title
        });
      }
    }
  });
}

function requestNotifications() {
  if (!("Notification" in window)) {
    showToast("このブラウザは通知に対応していません。");
    return;
  }

  Notification.requestPermission().then(permission => {
    showToast(
      permission === "granted"
        ? "通知を許可しました。アプリ起動中に通知します。"
        : "通知は許可されませんでした。画面内通知は利用できます。"
    );
  });
}

/* ==========================================
   LEVEL / STATS / EQUIPMENT
========================================== */

function renderHero() {
  const h = state.hero;
  drawHero($("heroCanvas"));

  $("heroClass").textContent = h.job.toUpperCase();
  $("level").textContent = h.level;
  $("xpText").textContent =
    h.xp + " / " + (100 + (h.level - 1) * 30) + " XP";

  $("xpBar").style.width =
    h.xp / (100 + (h.level - 1) * 30) * 100 + "%";

  $("heroHP").textContent = h.hp + " / " + h.maxHp;
  $("str").textContent = h.str;
  $("vit").textContent = h.vit;
  $("int").textContent = h.int;
  $("statPoints").textContent = h.points;

  $("equipmentText").textContent =
    "武器：" + h.weapon + " / 防具：" + h.armor;
}

function openModal(html) {
  $("modalContent").innerHTML = html;
  $("modal").classList.remove("hidden");
}

function closeModal() {
  $("modal").classList.add("hidden");
}

function openStats() {
  const h = state.hero;

  openModal(`
    <h3>STATUS ALLOCATION</h3>
    <p>残りポイント：<b>${h.points}</b></p>
    <div class="modal-option">
      <span>STR - 攻撃力</span>
      <button data-stat="str">＋ 1</button>
      <b>${h.str}</b>
    </div>
    <div class="modal-option">
      <span>VIT - 最大HP</span>
      <button data-stat="vit">＋ 1</button>
      <b>${h.vit}</b>
    </div>
    <div class="modal-option">
      <span>INT - 経験値ボーナス</span>
      <button data-stat="int">＋ 1</button>
      <b>${h.int}</b>
    </div>
  `);

  $("modalContent").querySelectorAll("[data-stat]").forEach(btn => {
    btn.onclick = () => {
      const key = btn.dataset.stat;
      if (h.points <= 0) {
        showToast("ポイントがありません。");
        return;
      }
      h[key]++;
      h.points--;
      if (key === "vit") {
        h.maxHp = 100 + h.vit * 10;
        h.hp = Math.min(h.hp + 10, h.maxHp);
      }
      save();
      openStats();
      renderHero();
      renderBattle();
    };
  });
}

function openJobs() {
  openModal(`
    <h3>CHANGE YOUR JOB</h3>
    <p>あなた自身の判断で職業を変更できます。</p>
    ${jobs.map((job,i) => `
      <div class="modal-option">
        <span>${job}</span>
        <button data-job="${i}">
          ${state.hero.job === job ? "選択中" : "変更"}
        </button>
      </div>
    `).join("")}
    <p class="hint">職業は自分の成長や役割に合わせて自由に変更できます。</p>
  `);

  $("modalContent").querySelectorAll("[data-job]").forEach(btn => {
    btn.onclick = () => {
      state.hero.job = jobs[Number(btn.dataset.job)];
      save();
      closeModal();
      render();
      showToast("職業を " + state.hero.job + " に変更！");
    };
  });
}

function openEquipment() {
  const h = state.hero;

  openModal(`
    <h3>WEAPON SHOP</h3>
    ${weapons.map(w => `
      <div class="modal-option">
        <span>${w.name} / STR +${w.str}</span>
        <button data-weapon="${w.name}" ${h.level < w.level ? "disabled" : ""}>
          ${h.weapon === w.name ? "装備中" : h.level < w.level ? "Lv不足" : "装備"}
        </button>
      </div>
    `).join("")}
    <h3>ARMOR SHOP</h3>
    ${armors.map(a => `
      <div class="modal-option">
        <span>${a.name} / VIT +${a.vit}</span>
        <button data-armor="${a.name}" ${h.level < a.level ? "disabled" : ""}>
          ${h.armor === a.name ? "装備中" : h.level < a.level ? "Lv不足" : "装備"}
        </button>
      </div>
    `).join("")}
  `);

  $("modalContent").querySelectorAll("[data-weapon]").forEach(btn => {
    btn.onclick = () => {
      h.weapon = btn.dataset.weapon;
      save();
      openEquipment();
      render();
    };
  });

  $("modalContent").querySelectorAll("[data-armor]").forEach(btn => {
    btn.onclick = () => {
      h.armor = btn.dataset.armor;
      save();
      openEquipment();
      render();
    };
  });
}

/* ==========================================
   WORLD MAP
========================================== */

function renderMap() {
  const map = $("worldMap");
  map.innerHTML = "";

  regions.forEach((region, i) => {
    const unlocked = state.hero.level >= region.level;
    const el = document.createElement("div");

    el.className =
      "region " + (unlocked ? "" : "locked") +
      (state.selectedRegion === i ? " active" : "");

    const name = document.createElement("b");
    name.textContent = region.name;

    const lv = document.createElement("div");
    lv.textContent = "必要レベル：" + region.level;

    const btn = document.createElement("button");
    btn.textContent = unlocked
      ? state.selectedRegion === i ? "探索中" : "探索する"
      : "LOCKED";

    btn.disabled = !unlocked;
    btn.onclick = () => {
      state.selectedRegion = i;
      save();
      renderMap();
      showToast(region.name + " に移動しました。");
    };

    el.append(name, lv, btn);
    map.appendChild(el);
  });
}

/* ==========================================
   MONSTER ENCYCLOPEDIA
========================================== */

function renderBook() {
  $("discovered").textContent = state.discovered.length;

  const book = $("monsterBook");
  book.innerHTML = "";

  monsters.forEach(monster => {
    const found = state.discovered.includes(monster.id);
    const item = document.createElement("div");
    item.className = "book-entry" + (found ? "" : " unknown");

    const canvas = document.createElement("canvas");
    canvas.width = 128;
    canvas.height = 128;

    if (found) {
      drawMonster(canvas, monster.id, monster.boss);
    } else {
      const ctx = canvas.getContext("2d");
      ctx.fillStyle = "#30394a";
      ctx.fillRect(24, 20, 80, 90);
      ctx.fillStyle = "#8994a4";
      ctx.font = "60px monospace";
      ctx.fillText("?", 47, 86);
    }

    const name = document.createElement("small");
    name.textContent = found ? monster.name : "？？？？";

    item.append(canvas, name);
    book.appendChild(item);
  });
}

/* ==========================================
   RECORDS
========================================== */

function renderRecords() {
  const now = new Date();

  const prefix = recordMode === "month"
    ? now.toISOString().slice(0,7)
    : now.toISOString().slice(0,4);

  const tasks = state.tasks.filter(t =>
    t.completed && t.date.startsWith(prefix)
  );

  const completed = tasks.length;
  const days = new Set(tasks.map(t => t.date)).size;

  const data = [
    ["達成ミッション", completed],
    ["冒険した日数", days],
    ["獲得経験値", tasks.reduce((s,t) => s + 25 + Math.floor(state.hero.int / 5), 0)],
    ["達成率", state.tasks.filter(t => t.date.startsWith(prefix)).length
      ? Math.round(completed / state.tasks.filter(t => t.date.startsWith(prefix)).length * 100) + "%"
      : "0%"],
    ["現在のレベル", state.hero.level],
    ["モンスター撃破", state.hero.kills]
  ];

  $("recordContent").innerHTML = `
    <div class="record-grid">
      ${data.map(([label,value]) => `
        <div class="record-card">${label}<b>${value}</b></div>
      `).join("")}
    </div>
  `;
}

/* ==========================================
   RENDER ALL
========================================== */

function render() {
  rebuildGame();
  renderHero();
  renderBattle();
  renderTasks();
  renderMap();
  renderBook();
  renderRecords();
  renderEquipment();
}

function renderEquipment() {
  const container = $("equipmentList");
  container.innerHTML = "";

  [
    "武器：" + state.hero.weapon,
    "防具：" + state.hero.armor,
    "職業：" + state.hero.job
  ].forEach(value => {
    const row = document.createElement("div");
    row.className = "equipment-item";
    row.textContent = value;
    container.appendChild(row);
  });
}

/* ==========================================
   SOUND / UI
========================================== */

function playSound(freq) {
  if (!state.sound) return;

  try {
    audioContext ||= new (window.AudioContext || window.webkitAudioContext)();
    const osc = audioContext.createOscillator();
    const gain = audioContext.createGain();

    osc.frequency.value = freq;
    osc.type = "square";
    gain.gain.value = 0.04;

    osc.connect(gain);
    gain.connect(audioContext.destination);

    osc.start();
    osc.stop(audioContext.currentTime + .12);
  } catch (e) {}
}

function showToast(message) {
  const toast = $("toast");
  toast.textContent = message;
  toast.style.display = "block";

  clearTimeout(toastTimer);
  toastTimer = setTimeout(() => {
    toast.style.display = "none";
  }, 2800);
}

/* ==========================================
   SAVE / IMPORT / EXPORT
========================================== */

function exportData() {
  const blob = new Blob(
    [JSON.stringify(state, null, 2)],
    {type:"application/json"}
  );

  const url = URL.createObjectURL(blob);
  const a = document.createElement("a");
  a.href = url;
  a.download = "hero-quest-backup.json";
  a.click();

  setTimeout(() => URL.revokeObjectURL(url), 1000);
}

function importData(file) {
  const reader = new FileReader();

  reader.onload = () => {
    try {
      const data = JSON.parse(reader.result);

      if (!data.hero || !Array.isArray(data.tasks)) {
        throw new Error("Invalid save");
      }

      if (!confirm("現在のセーブデータを置き換えますか？")) return;

      state = data;
      state.hero.job = jobs.includes(state.hero.job)
        ? state.hero.job : "ビギナー";

      rebuildGame();
      save();
      render();
      showToast("データを読み込みました！");
    } catch (e) {
      showToast("データを読み込めませんでした。");
    }
  };

  reader.readAsText(file);
}

/* ==========================================
   EVENT LISTENERS
========================================== */

$("addTaskButton").addEventListener("click", addTask);

$("taskTitle").addEventListener("keydown", e => {
  if (e.key === "Enter") addTask();
});

$("selectedDate").addEventListener("change", e => {
  selectedDate = e.target.value || today();
  renderTasks();
});

$("prevDay").onclick = () => {
  const d = new Date(selectedDate + "T12:00:00");
  d.setDate(d.getDate() - 1);
  selectedDate = d.toLocaleDateString("sv-SE");
  renderTasks();
};

$("nextDay").onclick = () => {
  const d = new Date(selectedDate + "T12:00:00");
  d.setDate(d.getDate() + 1);
  selectedDate = d.toLocaleDateString("sv-SE");
  renderTasks();
};

$("todayButton").onclick = () => {
  selectedDate = today();
  renderTasks();
};

$("statButton").onclick = openStats;
$("jobButton").onclick = openJobs;
$("equipmentButton").onclick = openEquipment;

$("closeModal").onclick = closeModal;

$("modal").addEventListener("click", e => {
  if (e.target === $("modal")) closeModal();
});

$("exportButton").onclick = exportData;

$("importButton").onclick = () => $("importFile").click();

$("importFile").addEventListener("change", e => {
  if (e.target.files[0]) importData(e.target.files[0]);
  e.target.value = "";
});

$("soundButton").onclick = () => {
  state.sound = !state.sound;
  $("soundButton").textContent =
    "サウンド：" + (state.sound ? "ON" : "OFF");
  save();
  playSound(500);
};

$("resetButton").onclick = () => {
  if (!confirm("全ての冒険データを初期化しますか？")) return;
  if (!confirm("本当に初期化しますか？この操作は取り消せません。")) return;

  state = defaultState();
  selectedDate = today();
  save();
  render();
  showToast("新しい冒険が始まりました。");
};

document.querySelectorAll("[data-record]").forEach(btn => {
  btn.onclick = () => {
    recordMode = btn.dataset.record;

    document.querySelectorAll("[data-record]").forEach(b =>
      b.classList.toggle("active", b === btn)
    );

    renderRecords();
  };
});

/* ==========================================
   START GAME
========================================== */

function startGame() {
  if (!state.hero.job) state.hero.job = "ビギナー";

  if (state.sound) {
    $("soundButton").textContent = "サウンド：ON";
  }

  // Reminders are checked while the app is open.
  checkReminders();
  setInterval(checkReminders, 15000);

  // Ask for notification permission only after user action.
  const reminderButton = document.createElement("button");
  reminderButton.textContent = "通知を許可";
  reminderButton.style.marginTop = "8px";
  reminderButton.onclick = requestNotifications;
  $("settings").appendChild?.(reminderButton);

  render();
  save();
}

startGame();
