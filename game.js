const canvas = document.getElementById("gameCanvas");
const ctx = canvas.getContext("2d");
const startScreen = document.getElementById("startScreen");
const pauseScreen = document.getElementById("pauseScreen");
const gameOverScreen = document.getElementById("gameOverScreen");
const timerEl = document.getElementById("timer");
const killsEl = document.getElementById("kills");

let width = 0;
let height = 0;
let state = "menu";
let lastTime = 0;
let elapsed = 0;
let kills = 0;
let spawnTimer = 0;
let shake = 0;
let bullets = [];
let enemies = [];
let particles = [];
let keys = {};
let mouse = { x: 0, y: 0, down: false };
let shootTimer = 0;
let joystick = { x: 0, y: 0 };
let roundedRectSupported = typeof ctx.roundRect === "function";

const player = {
  x: 0, y: 0, radius: 18, speed: 235,
  angle: 0, hp: 100, maxHp: 100,
  fireCooldown: 0.16
};

function resize() {
  const rect = canvas.getBoundingClientRect();
  const ratio = Math.min(window.devicePixelRatio || 1, 2);
  width = rect.width;
  height = rect.height;
  canvas.width = width * ratio;
  canvas.height = height * ratio;
  ctx.setTransform(ratio, 0, 0, ratio, 0, 0);
  if (!player.x) {
    player.x = width / 2;
    player.y = height / 2;
  }
}

function resetGame() {
  player.x = width / 2;
  player.y = height / 2;
  player.hp = player.maxHp;
  player.angle = 0;
  elapsed = 0;
  kills = 0;
  spawnTimer = 0;
  shake = 0;
  bullets = [];
  enemies = [];
  particles = [];
  joystick = { x: 0, y: 0 };
  updateHud();
}

function startGame() {
  resetGame();
  state = "playing";
  startScreen.classList.add("hidden");
  pauseScreen.classList.remove("open");
  gameOverScreen.classList.remove("open");
  lastTime = performance.now();
}

function formatTime(seconds) {
  const mins = Math.floor(seconds / 60);
  const secs = Math.floor(seconds % 60);
  return `${String(mins).padStart(2, "0")}:${String(secs).padStart(2, "0")}`;
}

function updateHud() {
  timerEl.textContent = formatTime(elapsed);
  killsEl.textContent = kills;
}

function spawnEnemy() {
  const side = Math.floor(Math.random() * 4);
  const pad = 30;
  let x, y;
  if (side === 0) { x = Math.random() * width; y = -pad; }
  if (side === 1) { x = width + pad; y = Math.random() * height; }
  if (side === 2) { x = Math.random() * width; y = height + pad; }
  if (side === 3) { x = -pad; y = Math.random() * height; }

  const strong = Math.random() < Math.min(.12 + elapsed / 180, .32);
  enemies.push({
    x, y,
    radius: strong ? 20 : 14,
    hp: strong ? 3 : 1,
    maxHp: strong ? 3 : 1,
    speed: (strong ? 48 : 68) + Math.random() * 24 + Math.min(elapsed * .25, 45),
    angle: 0,
    hitFlash: 0
  });
}

function shoot() {
  const speed = 620;
  const angle = player.angle;
  bullets.push({
    x: player.x + Math.cos(angle) * 28,
    y: player.y + Math.sin(angle) * 28,
    vx: Math.cos(angle) * speed,
    vy: Math.sin(angle) * speed,
    radius: 4,
    life: 1.2
  });

  for (let i = 0; i < 3; i++) {
    particles.push({
      x: player.x + Math.cos(angle) * 28,
      y: player.y + Math.sin(angle) * 28,
      vx: Math.cos(angle + (Math.random() - .5) * 1) * (50 + Math.random() * 80),
      vy: Math.sin(angle + (Math.random() - .5) * 1) * (50 + Math.random() * 80),
      life: .16,
      maxLife: .16,
      color: "#ffe36a",
      radius: 2 + Math.random() * 2
    });
  }
}

function update(dt) {
  elapsed += dt;
  updateHud();

  let dx = 0;
  let dy = 0;
  if (keys.w || keys.arrowup) dy -= 1;
  if (keys.s || keys.arrowdown) dy += 1;
  if (keys.a || keys.arrowleft) dx -= 1;
  if (keys.d || keys.arrowright) dx += 1;
  dx += joystick.x;
  dy += joystick.y;

  const length = Math.hypot(dx, dy);
  if (length > 1) { dx /= length; dy /= length; }
  player.x = Math.max(player.radius, Math.min(width - player.radius, player.x + dx * player.speed * dt));
  player.y = Math.max(player.radius, Math.min(height - player.radius, player.y + dy * player.speed * dt));

  player.angle = Math.atan2(mouse.y - player.y, mouse.x - player.x);

  shootTimer -= dt;
  if (mouse.down && shootTimer <= 0) {
    shoot();
    shootTimer = player.fireCooldown;
  }

  spawnTimer -= dt;
  if (spawnTimer <= 0) {
    spawnEnemy();
    spawnTimer = Math.max(.22, .85 - elapsed * .006);
  }

  bullets.forEach(bullet => {
    bullet.x += bullet.vx * dt;
    bullet.y += bullet.vy * dt;
    bullet.life -= dt;
  });
  bullets = bullets.filter(bullet =>
    bullet.life > 0 && bullet.x > -20 && bullet.x < width + 20 && bullet.y > -20 && bullet.y < height + 20
  );

  enemies.forEach(enemy => {
    enemy.angle = Math.atan2(player.y - enemy.y, player.x - enemy.x);
    enemy.x += Math.cos(enemy.angle) * enemy.speed * dt;
    enemy.y += Math.sin(enemy.angle) * enemy.speed * dt;
    enemy.hitFlash = Math.max(0, enemy.hitFlash - dt);

    for (const bullet of bullets) {
      if (bullet.life <= 0) continue;
      if (Math.hypot(enemy.x - bullet.x, enemy.y - bullet.y) < enemy.radius + bullet.radius) {
        bullet.life = 0;
        enemy.hp--;
        enemy.hitFlash = .08;
        burst(bullet.x, bullet.y, "#ffcf55", 5);
        if (enemy.hp <= 0) {
          enemy.dead = true;
          kills++;
          shake = 5;
          burst(enemy.x, enemy.y, enemy.radius > 16 ? "#e94a5f" : "#69d5db", 12);
        }
      }
    }

    if (Math.hypot(player.x - enemy.x, player.y - enemy.y) < player.radius + enemy.radius) {
      enemy.dead = true;
      player.hp -= 18;
      shake = 10;
      burst(player.x, player.y, "#ff6b7a", 14);
      if (player.hp <= 0) endGame();
    }
  });
  enemies = enemies.filter(enemy => !enemy.dead);

  particles.forEach(particle => {
    particle.x += particle.vx * dt;
    particle.y += particle.vy * dt;
    particle.vx *= .96;
    particle.vy *= .96;
    particle.life -= dt;
  });
  particles = particles.filter(particle => particle.life > 0);
  shake *= .88;
}

function burst(x, y, color, count) {
  for (let i = 0; i < count; i++) {
    const angle = Math.random() * Math.PI * 2;
    const speed = 40 + Math.random() * 150;
    particles.push({
      x, y,
      vx: Math.cos(angle) * speed,
      vy: Math.sin(angle) * speed,
      life: .25 + Math.random() * .35,
      maxLife: .6,
      color,
      radius: 2 + Math.random() * 4
    });
  }
}

function roundedRect(context, x, y, w, h, radius) {
  if (roundedRectSupported) {
    context.roundRect(x, y, w, h, radius);
    return;
  }
  context.beginPath();
  context.moveTo(x + radius, y);
  context.lineTo(x + w - radius, y);
  context.quadraticCurveTo(x + w, y, x + w, y + radius);
  context.lineTo(x + w, y + h - radius);
  context.quadraticCurveTo(x + w, y + h, x + w - radius, y + h);
  context.lineTo(x + radius, y + h);
  context.quadraticCurveTo(x, y + h, x, y + h - radius);
  context.lineTo(x, y + radius);
  context.quadraticCurveTo(x, y, x + radius, y);
  context.closePath();
}

function endGame() {
  state = "gameover";
  mouse.down = false;
  document.getElementById("resultTime").textContent = formatTime(elapsed);
  document.getElementById("resultKills").textContent = kills;
  gameOverScreen.classList.add("open");
  updateHud();
}

function draw() {
  ctx.save();
  if (shake > .2) ctx.translate((Math.random() - .5) * shake, (Math.random() - .5) * shake);

  ctx.fillStyle = "#26364c";
  ctx.fillRect(0, 0, width, height);

  ctx.strokeStyle = "rgba(167, 189, 211, .09)";
  ctx.lineWidth = 1;
  const grid = 48;
  for (let x = 0; x < width; x += grid) {
    ctx.beginPath();
    ctx.moveTo(x, 0);
    ctx.lineTo(x, height);
    ctx.stroke();
  }
  for (let y = 0; y < height; y += grid) {
    ctx.beginPath();
    ctx.moveTo(0, y);
    ctx.lineTo(width, y);
    ctx.stroke();
  }

  ctx.fillStyle = "rgba(255, 255, 255, .025)";
  for (let i = 0; i < 18; i++) {
    const x = (i * 137.3) % width;
    const y = (i * 83.7) % height;
    ctx.fillRect(x, y, 80, 18);
  }

  for (const bullet of bullets) {
    ctx.beginPath();
    ctx.arc(bullet.x, bullet.y, bullet.radius, 0, Math.PI * 2);
    ctx.fillStyle = "#ffe36a";
    ctx.fill();
  }

  for (const enemy of enemies) {
    ctx.save();
    ctx.translate(enemy.x, enemy.y);
    ctx.rotate(enemy.angle);

    ctx.fillStyle = enemy.hitFlash > 0 ? "#fff" : (enemy.radius > 16 ? "#cf3d58" : "#ef6a63");
    ctx.beginPath();
    roundedRect(ctx, -enemy.radius, -enemy.radius * .72, enemy.radius * 2, enemy.radius * 1.44, 7);
    ctx.fill();

    ctx.fillStyle = "#9c2942";
    ctx.fillRect(-enemy.radius * .2, -enemy.radius * .25, enemy.radius * 1.55, enemy.radius * .5);
    ctx.fillStyle = "#232f43";
    ctx.beginPath();
    ctx.arc(-enemy.radius * .35, -enemy.radius * .62, enemy.radius * .32, 0, Math.PI * 2);
    ctx.arc(-enemy.radius * .35, enemy.radius * .62, enemy.radius * .32, 0, Math.PI * 2);
    ctx.fill();

    if (enemy.maxHp > 1) {
      ctx.fillStyle = "rgba(0,0,0,.28)";
      ctx.fillRect(-enemy.radius, -enemy.radius - 8, enemy.radius * 2, 4);
      ctx.fillStyle = "#ffd23f";
      ctx.fillRect(-enemy.radius, -enemy.radius - 8, enemy.radius * 2 * (enemy.hp / enemy.maxHp), 4);
    }
    ctx.restore();
  }

  ctx.save();
  ctx.translate(player.x, player.y);
  ctx.rotate(player.angle);

  ctx.fillStyle = "#0d1727";
  ctx.beginPath();
  ctx.arc(-9, -17, 7, 0, Math.PI * 2);
  ctx.arc(-9, 17, 7, 0, Math.PI * 2);
  ctx.fill();

  ctx.fillStyle = "#5cc1c7";
  ctx.beginPath();
  roundedRect(ctx, -16, -16, 32, 32, 8);
  ctx.fill();

  ctx.fillStyle = "#b9ece8";
  ctx.fillRect(4, -5, 30, 10);
  ctx.fillStyle = "#4a96a0";
  ctx.fillRect(13, -7, 22, 14);

  ctx.fillStyle = "#ffd23f";
  ctx.beginPath();
  ctx.arc(-2, 0, 8, 0, Math.PI * 2);
  ctx.fill();
  ctx.restore();

  ctx.fillStyle = "rgba(16, 26, 44, .88)";
  ctx.fillRect(20, height - 42, 124, 14);
  ctx.fillStyle = "#e94a5f";
  ctx.fillRect(20, height - 42, 124 * (player.hp / player.maxHp), 14);
  ctx.fillStyle = "#d7e1ec";
  ctx.font = "700 11px system-ui";
  ctx.fillText(`체력 ${Math.max(0, Math.ceil(player.hp))}`, 20, height - 48);

  for (const particle of particles) {
    ctx.globalAlpha = Math.max(0, particle.life / particle.maxLife);
    ctx.fillStyle = particle.color;
    ctx.beginPath();
    ctx.arc(particle.x, particle.y, particle.radius, 0, Math.PI * 2);
    ctx.fill();
  }
  ctx.globalAlpha = 1;
  ctx.restore();
}

function loop(time) {
  const dt = Math.min((time - lastTime) / 1000 || 0, .033);
  lastTime = time;
  if (state === "playing") update(dt);
  draw();
  requestAnimationFrame(loop);
}

window.addEventListener("resize", resize);
window.addEventListener("keydown", event => {
  const key = event.key.toLowerCase();
  keys[key] = true;
  if (["w", "a", "s", "d", "arrowup", "arrowdown", "arrowleft", "arrowright"].includes(key)) {
    event.preventDefault();
  }
  if (event.key === "Escape") togglePause();
});
window.addEventListener("keyup", event => {
  keys[event.key.toLowerCase()] = false;
});
window.addEventListener("blur", () => {
  keys = {};
  mouse.down = false;
});

canvas.addEventListener("mousemove", event => {
  const rect = canvas.getBoundingClientRect();
  mouse.x = event.clientX - rect.left;
  mouse.y = event.clientY - rect.top;
});
canvas.addEventListener("mousedown", () => { mouse.down = true; });
window.addEventListener("mouseup", () => { mouse.down = false; });
canvas.addEventListener("contextmenu", event => event.preventDefault());

canvas.addEventListener("touchmove", event => {
  const touch = event.touches[0];
  if (!touch) return;
  const rect = canvas.getBoundingClientRect();
  mouse.x = touch.clientX - rect.left;
  mouse.y = touch.clientY - rect.top;
  player.angle = Math.atan2(mouse.y - player.y, mouse.x - player.x);
}, { passive: true });

document.getElementById("startButton").addEventListener("click", startGame);
document.getElementById("restartButton").addEventListener("click", startGame);
document.getElementById("pauseRestartButton").addEventListener("click", startGame);
document.getElementById("pauseButton").addEventListener("click", togglePause);
document.getElementById("resumeButton").addEventListener("click", togglePause);

function togglePause() {
  if (state === "playing") {
    state = "paused";
    pauseScreen.classList.add("open");
  } else if (state === "paused") {
    state = "playing";
    pauseScreen.classList.remove("open");
    lastTime = performance.now();
  }
}

const joystickEl = document.getElementById("joystick");
const joystickKnob = document.getElementById("joystickKnob");
let joystickPointer = null;

joystickEl.addEventListener("pointerdown", event => {
  joystickPointer = event.pointerId;
  joystickEl.setPointerCapture(event.pointerId);
  updateJoystick(event);
});
joystickEl.addEventListener("pointermove", event => {
  if (event.pointerId === joystickPointer) updateJoystick(event);
});
joystickEl.addEventListener("pointerup", event => {
  if (event.pointerId !== joystickPointer) return;
  joystickPointer = null;
  joystick = { x: 0, y: 0 };
  joystickKnob.style.transform = "translate(0, 0)";
});

function updateJoystick(event) {
  const rect = joystickEl.getBoundingClientRect();
  let dx = event.clientX - (rect.left + rect.width / 2);
  let dy = event.clientY - (rect.top + rect.height / 2);
  const distance = Math.hypot(dx, dy);
  const max = 28;
  if (distance > max) {
    dx = dx / distance * max;
    dy = dy / distance * max;
  }
  joystick.x = dx / max;
  joystick.y = dy / max;
  joystickKnob.style.transform = `translate(${dx}px, ${dy}px)`;
}

const fireButton = document.getElementById("fireButton");
fireButton.addEventListener("pointerdown", event => {
  event.preventDefault();
  mouse.down = true;
  if (state === "playing") {
    const nearest = enemies.reduce((target, enemy) => {
      if (!target) return enemy;
      return Math.hypot(enemy.x - player.x, enemy.y - player.y) <
        Math.hypot(target.x - player.x, target.y - player.y) ? enemy : target;
    }, null);
    if (nearest) {
      mouse.x = nearest.x;
      mouse.y = nearest.y;
      player.angle = Math.atan2(nearest.y - player.y, nearest.x - player.x);
    }
  }
});
fireButton.addEventListener("pointerup", () => { mouse.down = false; });
fireButton.addEventListener("pointercancel", () => { mouse.down = false; });

resize();
mouse.x = width / 2 + 100;
mouse.y = height / 2;
requestAnimationFrame(loop);
