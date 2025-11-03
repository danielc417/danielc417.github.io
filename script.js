// === Utility extensions (kept) ===
Array.prototype.last = function () { return this[this.length - 1]; };
Math.sinus = function (deg) { return Math.sin((deg / 180) * Math.PI); };

// === Game data ===
let phase = "waiting"; // waiting | stretching | turning | walking | transitioning | falling
let lastTimestamp;
let heroX, heroY, sceneOffset;
let platforms = [];
let sticks = [];
let trees = [];
let score = 0;

// === Config ===
const canvasCSSWidth = 700;          // visual max width (CSS will clamp smaller)
const canvasWidth = 375;             // logical game width
const canvasHeight = 375;
const platformHeight = 100;
const heroDistanceFromEdge = 10;
const paddingX = 100;
const perfectAreaSize = 10;

const backgroundSpeedMultiplier = 0.2;
const hill1BaseHeight = 100, hill1Amplitude = 10, hill1Stretch = 1;
const hill2BaseHeight = 70,  hill2Amplitude = 20, hill2Stretch = 0.5;

const stretchingSpeed = 4;
const turningSpeed = 4;
const walkingSpeed = 4;
const transitioningSpeed = 2;
const fallingSpeed = 2;

const heroWidth = 17, heroHeight = 30;

// === DOM ===
const canvas = document.getElementById("game");
const ctx = canvas.getContext("2d", { alpha: false });
const introductionElement = document.getElementById("introduction");
const perfectElement = document.getElementById("perfect");
const restartButton = document.getElementById("restart");
const scoreElement = document.getElementById("score");

// Keep canvas responsive WITHOUT taking entire page
function fitCanvasToCSS() {
  // Keep original aspect ratio (375x375), match internal pixels to CSS size * DPR
  const cssWidth = Math.min(canvas.clientWidth || canvasCSSWidth, canvasCSSWidth);
  const cssHeight = cssWidth * (canvasHeight / canvasWidth);
  canvas.style.height = cssHeight + "px";

  const dpr = window.devicePixelRatio || 1;
  canvas.width  = Math.round(cssWidth * dpr);
  canvas.height = Math.round(cssHeight * dpr);
  ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
}
window.addEventListener("resize", () => { fitCanvasToCSS(); draw(); });
fitCanvasToCSS();

// === Init ===
resetGame();

// Resets game (does not auto-start)
function resetGame() {
  phase = "waiting";
  lastTimestamp = undefined;
  sceneOffset = 0;
  score = 0;

  introductionElement.style.opacity = 1;
  perfectElement.style.opacity = 0;
  restartButton.style.display = "none";
  scoreElement.innerText = score;

  platforms = [{ x: 50, w: 50 }];
  for (let i=0;i<4;i++) generatePlatform();

  sticks = [{ x: platforms[0].x + platforms[0].w, length: 0, rotation: 0 }];

  trees = [];
  for (let i=0;i<10;i++) generateTree();

  heroX = platforms[0].x + platforms[0].w - heroDistanceFromEdge;
  heroY = 0;

  draw();
}

function generateTree() {
  const minimumGap = 30, maximumGap = 150;
  const lastTree = trees[trees.length - 1];
  let furthestX = lastTree ? lastTree.x : 0;
  const x = furthestX + minimumGap + Math.floor(Math.random() * (maximumGap - minimumGap));
  const treeColors = ["#6D8821", "#8FAC34", "#98B333"];
  const color = treeColors[Math.floor(Math.random() * 3)];
  trees.push({ x, color });
}

function generatePlatform() {
  const minimumGap = 40, maximumGap = 200, minimumWidth = 20, maximumWidth = 100;
  const lastPlatform = platforms[platforms.length - 1];
  let furthestX = lastPlatform.x + lastPlatform.w;
  const x = furthestX + minimumGap + Math.floor(Math.random() * (maximumGap - minimumGap));
  const w = minimumWidth + Math.floor(Math.random() * (maximumWidth - minimumWidth));
  platforms.push({ x, w });
}

// Keyboard: space to restart
window.addEventListener("keydown", (e) => {
  if (e.key === " ") { e.preventDefault(); resetGame(); }
});

// Mouse controls
window.addEventListener("mousedown", () => {
  if (phase === "waiting") {
    lastTimestamp = undefined;
    introductionElement.style.opacity = 0;
    phase = "stretching";
    window.requestAnimationFrame(animate);
  }
});
window.addEventListener("mouseup", () => { if (phase === "stretching") phase = "turning"; });

restartButton.addEventListener("click", (e) => {
  e.preventDefault();
  resetGame();
  restartButton.style.display = "none";
});

window.requestAnimationFrame(animate);

// === Loop ===
function animate(timestamp) {
  if (!lastTimestamp) { lastTimestamp = timestamp; window.requestAnimationFrame(animate); return; }

  switch (phase) {
    case "waiting": return;
    case "stretching":
      sticks.last().length += (timestamp - lastTimestamp) / stretchingSpeed;
      break;
    case "turning":
      sticks.last().rotation += (timestamp - lastTimestamp) / turningSpeed;
      if (sticks.last().rotation > 90) {
        sticks.last().rotation = 90;
        const [nextPlatform, perfectHit] = thePlatformTheStickHits();
        if (nextPlatform) {
          score += perfectHit ? 2 : 1;
          scoreElement.innerText = score;
          if (perfectHit) {
            perfectElement.style.opacity = 1;
            setTimeout(() => (perfectElement.style.opacity = 0), 800);
          }
          generatePlatform(); generateTree(); generateTree();
        }
        phase = "walking";
      }
      break;
    case "walking": {
      heroX += (timestamp - lastTimestamp) / walkingSpeed;
      const [nextPlatform] = thePlatformTheStickHits();
      if (nextPlatform) {
        const maxHeroX = nextPlatform.x + nextPlatform.w - heroDistanceFromEdge;
        if (heroX > maxHeroX) { heroX = maxHeroX; phase = "transitioning"; }
      } else {
        const maxHeroX = sticks.last().x + sticks.last().length + heroWidth;
        if (heroX > maxHeroX) { heroX = maxHeroX; phase = "falling"; }
      }
      break;
    }
    case "transitioning": {
      sceneOffset += (timestamp - lastTimestamp) / transitioningSpeed;
      const [nextPlatform] = thePlatformTheStickHits();
      if (sceneOffset > nextPlatform.x + nextPlatform.w - paddingX) {
        sticks.push({ x: nextPlatform.x + nextPlatform.w, length: 0, rotation: 0 });
        phase = "waiting";
      }
      break;
    }
    case "falling":
      if (sticks.last().rotation < 180)
        sticks.last().rotation += (timestamp - lastTimestamp) / turningSpeed;
      heroY += (timestamp - lastTimestamp) / fallingSpeed;
      const maxHeroY = platformHeight + 100 + (canvas.height / (window.devicePixelRatio||1) - canvasHeight) / 2;
      if (heroY > maxHeroY) { restartButton.style.display = "block"; return; }
      break;
    default: throw Error("Wrong phase");
  }

  draw();
  window.requestAnimationFrame(animate);
  lastTimestamp = timestamp;
}

// === Helpers ===
function thePlatformTheStickHits() {
  if (sticks.last().rotation !== 90) throw Error(`Stick is ${sticks.last().rotation}°`);
  const stickFarX = sticks.last().x + sticks.last().length;
  const platformHit = platforms.find(p => p.x < stickFarX && stickFarX < p.x + p.w);
  if (platformHit &&
      platformHit.x + platformHit.w/2 - perfectAreaSize/2 < stickFarX &&
      stickFarX < platformHit.x + platformHit.w/2 + perfectAreaSize/2) {
    return [platformHit, true];
  }
  return [platformHit, false];
}

function draw() {
  ctx.save();
  // Clear full canvas area (device pixels already handled by DPR transform)
  ctx.clearRect(0, 0, canvas.width, canvas.height);

  drawBackground();

  // Center logical game area
  const cssW = canvas.clientWidth || canvasCSSWidth;
  const cssH = (cssW * canvasHeight) / canvasWidth;
  ctx.translate((cssW - canvasWidth)/2 - sceneOffset, (cssH - canvasHeight)/2);

  drawPlatforms();
  drawHero();
  drawSticks();
  ctx.restore();
}

function drawPlatforms() {
  platforms.forEach(({ x, w }) => {
    ctx.fillStyle = "black";
    ctx.fillRect(x, canvasHeight - platformHeight, w, platformHeight + 50);
    if (sticks.last().x < x) {
      ctx.fillStyle = "#ff4757"; // accent color
      ctx.fillRect(x + w/2 - perfectAreaSize/2, canvasHeight - platformHeight, perfectAreaSize, perfectAreaSize);
    }
  });
}

function drawHero() {
  ctx.save();
  ctx.fillStyle = "black";
  ctx.translate(heroX - heroWidth / 2, heroY + canvasHeight - platformHeight - heroHeight / 2);

  drawRoundedRect(-heroWidth/2, -heroHeight/2, heroWidth, heroHeight - 4, 5);

  // Legs
  const legDistance = 5;
  ctx.beginPath(); ctx.arc( legDistance, 11.5, 3, 0, Math.PI*2, false); ctx.fill();
  ctx.beginPath(); ctx.arc(-legDistance, 11.5, 3, 0, Math.PI*2, false); ctx.fill();

  // Eye
  ctx.beginPath(); ctx.fillStyle = "white"; ctx.arc(5, -7, 3, 0, Math.PI*2, false); ctx.fill();

  // Band
  ctx.fillStyle = "#ffd166";
  ctx.fillRect(-heroWidth/2 - 1, -12, heroWidth + 2, 4.5);
  ctx.beginPath(); ctx.moveTo(-9, -14.5); ctx.lineTo(-17, -18.5); ctx.lineTo(-14, -8.5); ctx.fill();
  ctx.beginPath(); ctx.moveTo(-10, -10.5); ctx.lineTo(-15, -3.5); ctx.lineTo(-5, -7); ctx.fill();
  ctx.restore();
}

function drawRoundedRect(x, y, w, h, r) {
  ctx.beginPath();
  ctx.moveTo(x, y + r);
  ctx.lineTo(x, y + h - r);
  ctx.arcTo(x, y + h, x + r, y + h, r);
  ctx.lineTo(x + w - r, y + h);
  ctx.arcTo(x + w, y + h, x + w, y + h - r, r);
  ctx.lineTo(x + w, y + r);
  ctx.arcTo(x + w, y, x + w - r, y, r);
  ctx.lineTo(x + r, y);
  ctx.arcTo(x, y, x, y + r, r);
  ctx.fill();
}

function drawSticks() {
  sticks.forEach((stick) => {
    ctx.save();
    ctx.translate(stick.x, canvasHeight - platformHeight);
    ctx.rotate((Math.PI / 180) * stick.rotation);
    ctx.beginPath();
    ctx.lineWidth = 2;
    ctx.strokeStyle = "#7cf0ff";
    ctx.moveTo(0, 0);
    ctx.lineTo(0, -stick.length);
    ctx.stroke();
    ctx.restore();
  });
}

function drawBackground() {
  // Use canvas dimensions (not window) so it NEVER consumes whole page visually
  const w = canvas.clientWidth || canvasCSSWidth;
  const h = (w * canvasHeight) / canvasWidth;

  const grad = ctx.createLinearGradient(0, 0, 0, h);
  grad.addColorStop(0, "#BBD691");
  grad.addColorStop(1, "#FEF1E1");
  ctx.fillStyle = grad;
  ctx.fillRect(0, 0, w, h);

  drawHill(hill1BaseHeight, hill1Amplitude, hill1Stretch, "#95C629", w, h);
  drawHill(hill2BaseHeight, hill2Amplitude, hill2Stretch, "#659F1C", w, h);
  trees.forEach((t) => drawTree(t.x, t.color, w, h));
}

function drawHill(baseHeight, amplitude, stretch, color, w, h) {
  ctx.beginPath();
  ctx.moveTo(0, h);
  ctx.lineTo(0, getHillY(0, baseHeight, amplitude, stretch, h));
  for (let i = 0; i < w; i++) ctx.lineTo(i, getHillY(i, baseHeight, amplitude, stretch, h));
  ctx.lineTo(w, h);
  ctx.fillStyle = color;
  ctx.fill();
}

function drawTree(x, color, w, h) {
  ctx.save();
  ctx.translate(
    (-sceneOffset * backgroundSpeedMultiplier + x) * hill1Stretch,
    getTreeY(x, hill1BaseHeight, hill1Amplitude, h)
  );
  const trunkH = 5, trunkW = 2, crownH = 25, crownW = 10;
  ctx.fillStyle = "#7D833C";
  ctx.fillRect(-trunkW/2, -trunkH, trunkW, trunkH);
  ctx.beginPath();
  ctx.moveTo(-crownW/2, -trunkH);
  ctx.lineTo(0, -(trunkH + crownH));
  ctx.lineTo(crownW/2, -trunkH);
  ctx.fillStyle = color;
  ctx.fill();
  ctx.restore();
}

function getHillY(x, baseHeight, amplitude, stretch, h) {
  const baseY = h - baseHeight;
  return Math.sinus((sceneOffset * backgroundSpeedMultiplier + x) * stretch) * amplitude + baseY;
}
function getTreeY(x, baseHeight, amplitude, h) {
  const baseY = h - baseHeight;
  return Math.sinus(x) * amplitude + baseY;
}