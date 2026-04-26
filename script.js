const canvas = document.getElementById("gameCanvas");
const ctx = canvas.getContext("2d");

const startOverlay = document.getElementById("startOverlay");
const gameOverOverlay = document.getElementById("gameOverOverlay");
const playButton = document.getElementById("playButton");
const restartButton = document.getElementById("restartButton");
const scoreValue = document.getElementById("scoreValue");
const livesValue = document.getElementById("livesValue");
const levelValue = document.getElementById("levelValue");
const finalScoreValue = document.getElementById("finalScoreValue");
const leftButton = document.getElementById("leftButton");
const rightButton = document.getElementById("rightButton");
const jumpButton = document.getElementById("jumpButton");

const WORLD = {
  width: canvas.width,
  height: canvas.height,
  groundY: canvas.height - 88,
  gravity: 1800,
};

const INPUT = {
  left: false,
  right: false,
  jump: false,
  jumpQueued: false,
};

const palette = {
  grass: "#44c767",
  dirt: "#b26a35",
  rock: "#4f5d75",
  coin: "#ffd166",
  enemy: "#ff5d73",
  obstacle: "#6d597a",
  speed: "#00b4d8",
  shield: "#06d6a0",
};

const game = {
  running: false,
  lastTime: 0,
  elapsed: 0,
  score: 0,
  lives: 3,
  level: 1,
  distance: 0,
  baseSpeed: 260,
  spawnTimers: {
    coin: 0,
    enemy: 0,
    obstacle: 0,
    power: 0,
  },
  entities: [],
  particles: [],
  clouds: [],
  stars: [],
  message: "",
  messageTimer: 0,
  player: null,
  audio: {
    ctx: null,
    musicTimer: null,
    musicEnabled: false,
  },
};

function resetGame() {
  game.running = false;
  game.lastTime = 0;
  game.elapsed = 0;
  game.score = 0;
  game.lives = 3;
  game.level = 1;
  game.distance = 0;
  game.baseSpeed = 260;
  game.entities = [];
  game.particles = [];
  game.message = "";
  game.messageTimer = 0;
  game.spawnTimers = {
    coin: 0,
    enemy: 0,
    obstacle: 0,
    power: 0,
  };

  game.player = {
    x: 120,
    y: WORLD.groundY - 82,
    width: 56,
    height: 82,
    velocityX: 0,
    velocityY: 0,
    moveSpeed: 310,
    jumpForce: -720,
    onGround: true,
    facing: 1,
    shieldTimer: 0,
    speedTimer: 0,
    invulnerableTimer: 0,
    blink: 0,
  };

  game.clouds = Array.from({ length: 5 }, (_, index) => ({
    x: index * 230 + 50,
    y: 70 + (index % 3) * 42,
    width: 120 + (index % 2) * 35,
    speed: 14 + index * 2,
  }));

  game.stars = Array.from({ length: 9 }, (_, index) => ({
    x: 60 + index * 98,
    y: 58 + (index % 4) * 18,
    radius: 2 + (index % 3),
  }));

  updateHud();
}

function updateHud() {
  scoreValue.textContent = Math.floor(game.score);
  livesValue.textContent = game.lives;
  levelValue.textContent = game.level;
}

function clamp(value, min, max) {
  return Math.max(min, Math.min(max, value));
}

function randomRange(min, max) {
  return Math.random() * (max - min) + min;
}

function intersects(a, b) {
  return (
    a.x < b.x + b.width &&
    a.x + a.width > b.x &&
    a.y < b.y + b.height &&
    a.y + a.height > b.y
  );
}

function spawnEntity(type) {
  const speedScale = 1 + game.level * 0.11;

  if (type === "coin") {
    game.entities.push({
      type,
      x: WORLD.width + 40,
      y: randomRange(WORLD.groundY - 180, WORLD.groundY - 58),
      width: 28,
      height: 28,
      speedX: game.baseSpeed * speedScale,
      bob: Math.random() * Math.PI * 2,
    });
  }

  if (type === "enemy") {
    const size = randomRange(46, 62);
    game.entities.push({
      type,
      x: WORLD.width + size,
      y: WORLD.groundY - size,
      width: size,
      height: size,
      speedX: game.baseSpeed * (speedScale + 0.22),
      bounce: Math.random() * Math.PI * 2,
      hitCooldown: 0,
    });
  }

  if (type === "obstacle") {
    const width = randomRange(40, 72);
    const height = randomRange(36, 66);
    game.entities.push({
      type,
      x: WORLD.width + width,
      y: WORLD.groundY - height,
      width,
      height,
      speedX: game.baseSpeed * (speedScale + 0.16),
    });
  }

  if (type === "power") {
    const isShield = Math.random() > 0.5;
    game.entities.push({
      type,
      subtype: isShield ? "shield" : "speed",
      x: WORLD.width + 36,
      y: randomRange(WORLD.groundY - 190, WORLD.groundY - 70),
      width: 34,
      height: 34,
      speedX: game.baseSpeed * speedScale,
      pulse: Math.random() * Math.PI * 2,
    });
  }
}

function createBurst(x, y, color, amount = 10) {
  for (let index = 0; index < amount; index += 1) {
    game.particles.push({
      x,
      y,
      radius: randomRange(3, 7),
      color,
      alpha: 1,
      velocityX: randomRange(-120, 120),
      velocityY: randomRange(-180, 60),
      life: randomRange(0.35, 0.7),
    });
  }
}

function takeDamage() {
  if (game.player.invulnerableTimer > 0) {
    return;
  }

  if (game.player.shieldTimer > 0) {
    game.player.shieldTimer = 0;
    game.player.invulnerableTimer = 1;
    createBurst(
      game.player.x + game.player.width / 2,
      game.player.y + game.player.height / 2,
      palette.shield,
      16
    );
    playEffect("shield");
    return;
  }

  game.lives -= 1;
  game.player.invulnerableTimer = 1.4;
  createBurst(
    game.player.x + game.player.width / 2,
    game.player.y + game.player.height / 2,
    palette.enemy,
    18
  );
  playEffect("lose");
  updateHud();

  if (game.lives <= 0) {
    finishGame();
  }
}

function finishGame() {
  game.running = false;
  finalScoreValue.textContent = Math.floor(game.score);
  gameOverOverlay.classList.add("active");
}

function applyPowerUp(entity) {
  if (entity.subtype === "shield") {
    game.player.shieldTimer = 7;
    game.message = "Shield Ready";
    game.messageTimer = 2;
    createBurst(entity.x, entity.y, palette.shield, 14);
  } else {
    game.player.speedTimer = 5;
    game.message = "Speed Boost";
    game.messageTimer = 2;
    createBurst(entity.x, entity.y, palette.speed, 14);
  }

  playEffect("power");
}

function updatePlayer(deltaTime) {
  const player = game.player;
  const speedBoost = player.speedTimer > 0 ? 1.45 : 1;
  player.velocityX = 0;

  if (INPUT.left) {
    player.velocityX = -player.moveSpeed * speedBoost;
    player.facing = -1;
  }

  if (INPUT.right) {
    player.velocityX = player.moveSpeed * speedBoost;
    player.facing = 1;
  }

  if (INPUT.jumpQueued && player.onGround) {
    player.velocityY = player.jumpForce;
    player.onGround = false;
    INPUT.jumpQueued = false;
    playEffect("jump");
  }

  player.velocityY += WORLD.gravity * deltaTime;
  player.x += player.velocityX * deltaTime;
  player.y += player.velocityY * deltaTime;

  if (player.y + player.height >= WORLD.groundY) {
    player.y = WORLD.groundY - player.height;
    player.velocityY = 0;
    player.onGround = true;
  }

  player.x = clamp(player.x, 22, WORLD.width - player.width - 22);
  player.shieldTimer = Math.max(0, player.shieldTimer - deltaTime);
  player.speedTimer = Math.max(0, player.speedTimer - deltaTime);
  player.invulnerableTimer = Math.max(0, player.invulnerableTimer - deltaTime);
  player.blink += deltaTime * 14;
}

function updateEntities(deltaTime) {
  game.spawnTimers.coin -= deltaTime;
  game.spawnTimers.enemy -= deltaTime;
  game.spawnTimers.obstacle -= deltaTime;
  game.spawnTimers.power -= deltaTime;

  const difficultyFactor = Math.min(1.5, game.elapsed / 45);

  if (game.spawnTimers.coin <= 0) {
    spawnEntity("coin");
    game.spawnTimers.coin = randomRange(0.7, 1.45) - difficultyFactor * 0.16;
  }

  if (game.spawnTimers.enemy <= 0) {
    spawnEntity("enemy");
    game.spawnTimers.enemy = randomRange(1.2, 2.1) - difficultyFactor * 0.24;
  }

  if (game.spawnTimers.obstacle <= 0) {
    spawnEntity("obstacle");
    game.spawnTimers.obstacle = randomRange(1.5, 2.8) - difficultyFactor * 0.22;
  }

  if (game.spawnTimers.power <= 0) {
    spawnEntity("power");
    game.spawnTimers.power = randomRange(7.5, 11);
  }

  game.entities = game.entities.filter((entity) => entity.x + entity.width > -80);

  for (const entity of game.entities) {
    entity.x -= entity.speedX * deltaTime;

    if (entity.type === "coin") {
      entity.bob += deltaTime * 8;
      entity.y += Math.sin(entity.bob) * 24 * deltaTime;
    }

    if (entity.type === "enemy") {
      entity.bounce += deltaTime * 10;
    }

    if (entity.type === "power") {
      entity.pulse += deltaTime * 8;
    }

    if (intersects(game.player, entity)) {
      if (entity.type === "coin") {
        game.score += 10;
        createBurst(entity.x, entity.y, palette.coin, 12);
        playEffect("collect");
        entity.collected = true;
      }

      if (entity.type === "power") {
        applyPowerUp(entity);
        entity.collected = true;
      }

      if (entity.type === "enemy" || entity.type === "obstacle") {
        takeDamage();
        entity.collected = true;
      }
    }
  }

  game.entities = game.entities.filter((entity) => !entity.collected);
}

function updateParticles(deltaTime) {
  game.particles = game.particles.filter((particle) => particle.life > 0);

  for (const particle of game.particles) {
    particle.life -= deltaTime;
    particle.alpha = Math.max(0, particle.life * 1.4);
    particle.x += particle.velocityX * deltaTime;
    particle.y += particle.velocityY * deltaTime;
    particle.velocityY += 420 * deltaTime;
  }
}

function updateBackground(deltaTime) {
  for (const cloud of game.clouds) {
    cloud.x -= cloud.speed * deltaTime;

    if (cloud.x + cloud.width < -40) {
      cloud.x = WORLD.width + randomRange(30, 140);
      cloud.y = randomRange(40, 160);
    }
  }
}

function updateLevel() {
  game.level = 1 + Math.floor(game.elapsed / 18);
  game.baseSpeed = 260 + Math.min(180, game.elapsed * 3.5);
}

function update(deltaTime) {
  if (!game.running) {
    return;
  }

  game.elapsed += deltaTime;
  game.distance += game.baseSpeed * deltaTime;
  game.score += deltaTime * 2.2;

  updateLevel();
  updatePlayer(deltaTime);
  updateEntities(deltaTime);
  updateParticles(deltaTime);
  updateBackground(deltaTime);
  updateHud();

  game.messageTimer = Math.max(0, game.messageTimer - deltaTime);
  if (game.messageTimer === 0) {
    game.message = "";
  }
}

function drawSky() {
  const gradient = ctx.createLinearGradient(0, 0, 0, WORLD.height);
  gradient.addColorStop(0, "#84ddff");
  gradient.addColorStop(0.55, "#c6f5ff");
  gradient.addColorStop(0.56, "#f5dd7b");
  gradient.addColorStop(1, "#f6ba63");
  ctx.fillStyle = gradient;
  ctx.fillRect(0, 0, WORLD.width, WORLD.height);

  ctx.fillStyle = "rgba(255, 255, 255, 0.55)";
  for (const star of game.stars) {
    ctx.beginPath();
    ctx.arc(star.x, star.y, star.radius, 0, Math.PI * 2);
    ctx.fill();
  }

  for (const cloud of game.clouds) {
    ctx.fillStyle = "rgba(255, 255, 255, 0.88)";
    drawCloud(cloud.x, cloud.y, cloud.width);
  }
}

function drawCloud(x, y, width) {
  const height = width * 0.42;
  ctx.beginPath();
  ctx.arc(x, y, height * 0.45, Math.PI * 0.5, Math.PI * 1.5);
  ctx.arc(x + width * 0.22, y - height * 0.32, height * 0.48, Math.PI, Math.PI * 2);
  ctx.arc(x + width * 0.48, y - height * 0.18, height * 0.56, Math.PI, Math.PI * 2);
  ctx.arc(x + width * 0.76, y, height * 0.42, Math.PI * 1.5, Math.PI * 0.5);
  ctx.closePath();
  ctx.fill();
}

function drawGround() {
  ctx.fillStyle = palette.dirt;
  ctx.fillRect(0, WORLD.groundY, WORLD.width, WORLD.height - WORLD.groundY);

  ctx.fillStyle = palette.grass;
  ctx.fillRect(0, WORLD.groundY - 16, WORLD.width, 18);

  ctx.fillStyle = "rgba(0, 0, 0, 0.06)";
  for (let x = 0; x < WORLD.width; x += 90) {
    ctx.fillRect(x - (game.distance * 0.35) % 90, WORLD.groundY + 22, 36, 10);
  }
}

function drawPlayer() {
  const player = game.player;
  const flashing =
    player.invulnerableTimer > 0 && Math.sin(player.blink * 2.8) > 0.4;

  if (flashing) {
    return;
  }

  ctx.save();
  ctx.translate(player.x + player.width / 2, player.y + player.height / 2);
  ctx.scale(player.facing, 1);

  ctx.fillStyle = "#2563eb";
  roundRect(-18, -12, 36, 42, 16);
  ctx.fill();

  ctx.fillStyle = "#ffd4a3";
  ctx.beginPath();
  ctx.arc(0, -24, 18, 0, Math.PI * 2);
  ctx.fill();

  ctx.fillStyle = "#1f2937";
  ctx.beginPath();
  ctx.arc(6, -28, 3.2, 0, Math.PI * 2);
  ctx.fill();

  ctx.fillStyle = "#f97316";
  roundRect(-20, 28, 14, 30, 8);
  ctx.fill();
  roundRect(6, 28, 14, 30, 8);
  ctx.fill();

  ctx.fillStyle = "#60a5fa";
  roundRect(-34, -6, 14, 32, 8);
  ctx.fill();
  roundRect(20, -6, 14, 32, 8);
  ctx.fill();

  if (player.shieldTimer > 0) {
    ctx.strokeStyle = "rgba(6, 214, 160, 0.8)";
    ctx.lineWidth = 5;
    ctx.beginPath();
    ctx.arc(0, 8, 48 + Math.sin(game.elapsed * 8) * 2, 0, Math.PI * 2);
    ctx.stroke();
  }

  ctx.restore();
}

function drawEntities() {
  for (const entity of game.entities) {
    if (entity.type === "coin") {
      ctx.save();
      ctx.translate(entity.x + entity.width / 2, entity.y + entity.height / 2);
      ctx.rotate(game.elapsed * 4);
      ctx.fillStyle = palette.coin;
      ctx.beginPath();
      ctx.arc(0, 0, entity.width / 2, 0, Math.PI * 2);
      ctx.fill();
      ctx.fillStyle = "#fff4bf";
      ctx.fillRect(-4, -10, 8, 20);
      ctx.restore();
    }

    if (entity.type === "enemy") {
      ctx.save();
      ctx.translate(entity.x + entity.width / 2, entity.y + entity.height / 2);
      ctx.translate(0, Math.sin(entity.bounce) * 4);
      ctx.fillStyle = palette.enemy;
      roundRect(-entity.width / 2, -entity.height / 2, entity.width, entity.height, 18);
      ctx.fill();
      ctx.fillStyle = "#fff";
      ctx.beginPath();
      ctx.arc(-10, -6, 6, 0, Math.PI * 2);
      ctx.arc(10, -6, 6, 0, Math.PI * 2);
      ctx.fill();
      ctx.fillStyle = "#1f2937";
      ctx.beginPath();
      ctx.arc(-8, -6, 2.5, 0, Math.PI * 2);
      ctx.arc(12, -6, 2.5, 0, Math.PI * 2);
      ctx.fill();
      ctx.fillStyle = "#7f1d1d";
      ctx.fillRect(-14, 12, 28, 6);
      ctx.restore();
    }

    if (entity.type === "obstacle") {
      ctx.fillStyle = palette.obstacle;
      roundRect(entity.x, entity.y, entity.width, entity.height, 12);
      ctx.fill();
      ctx.fillStyle = "#b8a1d0";
      ctx.fillRect(entity.x + 8, entity.y + 10, entity.width - 16, 8);
    }

    if (entity.type === "power") {
      ctx.save();
      ctx.translate(entity.x + entity.width / 2, entity.y + entity.height / 2);
      const scale = 1 + Math.sin(entity.pulse) * 0.08;
      ctx.scale(scale, scale);
      ctx.fillStyle = entity.subtype === "shield" ? palette.shield : palette.speed;
      ctx.beginPath();
      ctx.arc(0, 0, entity.width / 2, 0, Math.PI * 2);
      ctx.fill();
      ctx.fillStyle = "#ffffff";
      ctx.font = "bold 20px 'Baloo 2'";
      ctx.textAlign = "center";
      ctx.textBaseline = "middle";
      ctx.fillText(entity.subtype === "shield" ? "S" : "B", 0, 1);
      ctx.restore();
    }
  }
}

function drawParticles() {
  for (const particle of game.particles) {
    ctx.fillStyle = hexToRgba(particle.color, particle.alpha);
    ctx.beginPath();
    ctx.arc(particle.x, particle.y, particle.radius, 0, Math.PI * 2);
    ctx.fill();
  }
}

function drawWorldText() {
  if (!game.message) {
    return;
  }

  ctx.fillStyle = "rgba(18, 48, 77, 0.82)";
  ctx.font = "700 26px 'Baloo 2'";
  ctx.textAlign = "center";
  ctx.fillText(game.message, WORLD.width / 2, 58);
}

function render() {
  drawSky();
  drawGround();
  drawEntities();
  drawParticles();
  drawPlayer();
  drawWorldText();
}

function gameLoop(timestamp) {
  const deltaTime = Math.min(0.03, (timestamp - game.lastTime) / 1000 || 0);
  game.lastTime = timestamp;

  update(deltaTime);
  render();
  requestAnimationFrame(gameLoop);
}

function roundRect(x, y, width, height, radius) {
  ctx.beginPath();
  ctx.moveTo(x + radius, y);
  ctx.arcTo(x + width, y, x + width, y + height, radius);
  ctx.arcTo(x + width, y + height, x, y + height, radius);
  ctx.arcTo(x, y + height, x, y, radius);
  ctx.arcTo(x, y, x + width, y, radius);
  ctx.closePath();
}

function hexToRgba(hex, alpha) {
  const value = hex.replace("#", "");
  const integer = parseInt(value, 16);
  const r = (integer >> 16) & 255;
  const g = (integer >> 8) & 255;
  const b = integer & 255;
  return `rgba(${r}, ${g}, ${b}, ${alpha})`;
}

function ensureAudio() {
  if (game.audio.ctx) {
    return;
  }

  const AudioContextClass = window.AudioContext || window.webkitAudioContext;
  if (!AudioContextClass) {
    return;
  }

  game.audio.ctx = new AudioContextClass();
}

function playTone(options) {
  ensureAudio();
  const audioCtx = game.audio.ctx;

  if (!audioCtx) {
    return;
  }

  if (audioCtx.state === "suspended") {
    audioCtx.resume();
  }

  const oscillator = audioCtx.createOscillator();
  const gainNode = audioCtx.createGain();
  const now = audioCtx.currentTime;

  oscillator.type = options.type || "sine";
  oscillator.frequency.setValueAtTime(options.frequency, now);
  if (options.frequencyEnd) {
    oscillator.frequency.exponentialRampToValueAtTime(options.frequencyEnd, now + options.duration);
  }

  gainNode.gain.setValueAtTime(options.volume || 0.001, now);
  gainNode.gain.exponentialRampToValueAtTime(options.peak || 0.08, now + 0.02);
  gainNode.gain.exponentialRampToValueAtTime(0.001, now + options.duration);

  oscillator.connect(gainNode);
  gainNode.connect(audioCtx.destination);
  oscillator.start(now);
  oscillator.stop(now + options.duration);
}

function playEffect(type) {
  const effects = {
    jump: () => playTone({ frequency: 420, frequencyEnd: 680, duration: 0.16, type: "triangle", peak: 0.07 }),
    collect: () => playTone({ frequency: 760, frequencyEnd: 980, duration: 0.11, type: "square", peak: 0.05 }),
    lose: () => playTone({ frequency: 220, frequencyEnd: 90, duration: 0.45, type: "sawtooth", peak: 0.08 }),
    shield: () => playTone({ frequency: 540, frequencyEnd: 240, duration: 0.25, type: "triangle", peak: 0.06 }),
    power: () => playTone({ frequency: 380, frequencyEnd: 860, duration: 0.2, type: "triangle", peak: 0.07 }),
  };

  effects[type]?.();
}

function startMusicLoop() {
  ensureAudio();
  const audioCtx = game.audio.ctx;

  if (!audioCtx || game.audio.musicEnabled) {
    return;
  }

  game.audio.musicEnabled = true;
  const melody = [
    [262, 0.22],
    [330, 0.22],
    [392, 0.22],
    [523, 0.32],
    [392, 0.22],
    [330, 0.22],
    [294, 0.22],
    [349, 0.32],
  ];

  let noteIndex = 0;
  game.audio.musicTimer = window.setInterval(() => {
    if (!game.running) {
      return;
    }

    const [frequency, duration] = melody[noteIndex];
    playTone({
      frequency,
      frequencyEnd: frequency * 1.01,
      duration,
      type: "triangle",
      peak: 0.026,
      volume: 0.001,
    });
    noteIndex = (noteIndex + 1) % melody.length;
  }, 250);
}

function startGame() {
  resetGame();
  INPUT.left = false;
  INPUT.right = false;
  INPUT.jump = false;
  INPUT.jumpQueued = false;
  game.running = true;
  startOverlay.classList.remove("active");
  gameOverOverlay.classList.remove("active");
  ensureAudio();
  startMusicLoop();
}

function setInputState(key, active) {
  if (key === "left") {
    INPUT.left = active;
  }

  if (key === "right") {
    INPUT.right = active;
  }

  if (key === "jump") {
    INPUT.jump = active;
    if (active) {
      INPUT.jumpQueued = true;
    }
  }
}

function bindTouchControl(button, key) {
  const start = (event) => {
    event.preventDefault();
    setInputState(key, true);
  };

  const end = (event) => {
    event.preventDefault();
    setInputState(key, false);
  };

  button.addEventListener("pointerdown", start);
  button.addEventListener("pointerup", end);
  button.addEventListener("pointerleave", end);
  button.addEventListener("pointercancel", end);
}

window.addEventListener("keydown", (event) => {
  if (["ArrowLeft", "a", "A"].includes(event.key)) {
    setInputState("left", true);
  }

  if (["ArrowRight", "d", "D"].includes(event.key)) {
    setInputState("right", true);
  }

  if (["ArrowUp", "w", "W", " "].includes(event.key)) {
    event.preventDefault();
    setInputState("jump", true);
  }
});

window.addEventListener("keyup", (event) => {
  if (["ArrowLeft", "a", "A"].includes(event.key)) {
    setInputState("left", false);
  }

  if (["ArrowRight", "d", "D"].includes(event.key)) {
    setInputState("right", false);
  }

  if (["ArrowUp", "w", "W", " "].includes(event.key)) {
    event.preventDefault();
    setInputState("jump", false);
  }
});

playButton.addEventListener("click", startGame);
restartButton.addEventListener("click", startGame);

bindTouchControl(leftButton, "left");
bindTouchControl(rightButton, "right");
bindTouchControl(jumpButton, "jump");

resetGame();
render();
requestAnimationFrame(gameLoop);
