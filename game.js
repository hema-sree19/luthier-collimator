
"use strict";

// ==========================================
// G1698 - LUTHIER COLLIMATOR
// Main Game Engine
// ==========================================

const canvas = document.getElementById("gameCanvas");
const ctx = canvas.getContext("2d");

const W = canvas.width;
const H = canvas.height;

const $ = id => document.getElementById(id);

let level = 1;
let score = 0;
let timeLeft = 120;
let pressure = 25;
let selectedMirror = 0;
let beamWidth = 16;
let beamPower = 5;

let running = false;
let gameOver = false;
let levelComplete = false;
let beamActive = false;
let beamSegments = [];
let particles = [];
let animationFrame = null;
let lastTime = 0;
let elapsed = 0;
let flash = 0;

let mirrors = [];
let targets = [];
let obstacles = [];

const levels = {
    1: {
        title: "The First Alignment",
        description: "Guide the beam through one adjustable mirror into the target aperture.",
        name: "BEGINNER WORKSHOP",
        time: 120,
        pressure: 20,
        source: {x: 90, y: 270},
        mirrors: [
            {x: 400, y: 270, angle: 45, length: 100}
        ],
        targets: [
            {x: 400, y: 470, radius: 32, active: false}
        ],
        obstacles: [
            {x: 200, y: 100, w: 170, h: 38},
            {x: 600, y: 80, w: 210, h: 35},
            {x: 680, y: 390, w: 120, h: 35}
        ],
        maxPressure: 90,
        required: 1
    },

    2: {
        title: "Dual Resonance",
        description: "Align two separate particle lanes into their matching target apertures.",
        name: "ADVANCED WORKSHOP",
        time: 100,
        pressure: 35,
        source: {x: 90, y: 160},
        mirrors: [
            {x: 360, y: 160, angle: 45, length: 100},
            {x: 360, y: 390, angle: -45, length: 100}
        ],
        targets: [
            {x: 360, y: 360, radius: 30, active: false},
            {x: 360, y: 190, radius: 30, active: false}
        ],
        obstacles: [
            {x: 170, y: 65, w: 150, h: 30},
            {x: 530, y: 65, w: 240, h: 35},
            {x: 540, y: 435, w: 230, h: 35},
            {x: 770, y: 200, w: 90, h: 40}
        ],
        maxPressure: 90,
        required: 2
    }
};

function loadLevel(number) {
    level = number;

    const data = levels[level];

    timeLeft = data.time;
    pressure = data.pressure;
    selectedMirror = 0;
    beamActive = false;
    beamSegments = [];
    particles = [];
    gameOver = false;
    levelComplete = false;
    running = true;
    elapsed = 0;

    mirrors = data.mirrors.map(m => ({
        ...m,
        initialAngle: m.angle
    }));

    targets = data.targets.map(t => ({
        ...t,
        active: false
    }));

    obstacles = data.obstacles;

    $("missionTitle").textContent = data.title;
    $("missionDescription").textContent = data.description;
    $("levelName").textContent = data.name;
    $("levelDisplay").textContent = `0${level} / 02`;
    $("timeDisplay").textContent = timeLeft;

    $("overlay").classList.add("hidden");
    $("statusText").textContent = "SYSTEM READY";

    updateHUD();
    renderTargets();
    draw();

    lastTime = performance.now();

    if (animationFrame) {
        cancelAnimationFrame(animationFrame);
    }

    animationFrame = requestAnimationFrame(loop);
}

// ==========================================
// BACKGROUND
// ==========================================

function drawBackground() {
    const gradient = ctx.createLinearGradient(0, 0, 0, H);
    gradient.addColorStop(0, "#12283a");
    gradient.addColorStop(1, "#08121d");

    ctx.fillStyle = gradient;
    ctx.fillRect(0, 0, W, H);

    // Workshop grid
    ctx.strokeStyle = "rgba(67,232,237,0.07)";
    ctx.lineWidth = 1;

    for (let x = 0; x < W; x += 40) {
        ctx.beginPath();
        ctx.moveTo(x, 0);
        ctx.lineTo(x, H);
        ctx.stroke();
    }

    for (let y = 0; y < H; y += 40) {
        ctx.beginPath();
        ctx.moveTo(0, y);
        ctx.lineTo(W, y);
        ctx.stroke();
    }

    // Wooden workbench
    ctx.fillStyle = "#30271f";
    ctx.fillRect(20, 490, 960, 35);

    ctx.fillStyle = "#755033";
    ctx.fillRect(20, 490, 960, 5);

    // Workshop lights
    for (let i = 0; i < 5; i++) {
        ctx.fillStyle = "rgba(67,232,237,0.08)";
        ctx.fillRect(90 + i * 190, 0, 2, 540);
    }

    // Decorative acoustic sound waves
    ctx.save();
    ctx.strokeStyle = "rgba(255,198,109,0.12)";
    ctx.lineWidth = 2;

    for (let i = 0; i < 4; i++) {
        ctx.beginPath();
        ctx.arc(500, 260, 100 + i * 22 + Math.sin(elapsed * 2) * 3, -1, 1);
        ctx.stroke();
    }

    ctx.restore();
}

// ==========================================
// WORKSHOP OBJECTS
// ==========================================

function drawSource() {
    const s = levels[level].source;

    ctx.save();
    ctx.shadowBlur = 25;
    ctx.shadowColor = "#43e8ed";

    ctx.fillStyle = "#183b50";
    ctx.fillRect(s.x - 35, s.y - 30, 65, 60);

    ctx.strokeStyle = "#43e8ed";
    ctx.lineWidth = 3;
    ctx.strokeRect(s.x - 35, s.y - 30, 65, 60);

    ctx.fillStyle = "#43e8ed";
    ctx.beginPath();
    ctx.arc(s.x, s.y, 13, 0, Math.PI * 2);
    ctx.fill();

    ctx.restore();

    ctx.fillStyle = "#d8faff";
    ctx.font = "12px Orbitron";
    ctx.fillText("SOURCE", s.x - 32, s.y + 48);
}

function drawMirrors() {
    mirrors.forEach((m, i) => {
        const rad = m.angle * Math.PI / 180;

        const dx = Math.cos(rad) * m.length / 2;
        const dy = Math.sin(rad) * m.length / 2;

        ctx.save();

        ctx.shadowBlur = i === selectedMirror ? 22 : 10;
        ctx.shadowColor = i === selectedMirror ? "#43e8ed" : "#388bff";

        ctx.strokeStyle = i === selectedMirror ? "#43e8ed" : "#a2b9d3";
        ctx.lineWidth = 9;

        ctx.beginPath();
        ctx.moveTo(m.x - dx, m.y - dy);
        ctx.lineTo(m.x + dx, m.y + dy);
        ctx.stroke();

        ctx.shadowBlur = 0;
        ctx.strokeStyle = "#ffffff";
        ctx.lineWidth = 2;

        ctx.beginPath();
        ctx.moveTo(m.x - dx, m.y - dy);
        ctx.lineTo(m.x + dx, m.y + dy);
        ctx.stroke();

        ctx.fillStyle = "#ffc66d";
        ctx.beginPath();
        ctx.arc(m.x, m.y, 9, 0, Math.PI * 2);
        ctx.fill();

        ctx.fillStyle = "#ffffff";
        ctx.font = "12px Orbitron";
        ctx.fillText(`M${i + 1}`, m.x - 12, m.y - 20);

        if (i === selectedMirror) {
            ctx.setLineDash([5, 5]);
            ctx.strokeStyle = "#43e8ed";
            ctx.lineWidth = 1;
            ctx.beginPath();
            ctx.arc(m.x, m.y, 65, 0, Math.PI * 2);
            ctx.stroke();
        }

        ctx.restore();
    });
}

function drawTargets() {
    targets.forEach((t, i) => {
        ctx.save();

        ctx.shadowBlur = 22;
        ctx.shadowColor = t.active ? "#65f6b0" : "#ffbf69";

        ctx.strokeStyle = t.active ? "#65f6b0" : "#ffc66d";
        ctx.lineWidth = 5;

        ctx.beginPath();
        ctx.arc(t.x, t.y, t.radius, 0, Math.PI * 2);
        ctx.stroke();

        ctx.beginPath();
        ctx.arc(t.x, t.y, 11, 0, Math.PI * 2);
        ctx.fillStyle = t.active ? "#65f6b0" : "#ffc66d";
        ctx.fill();

        ctx.strokeStyle = "#ffffff";
        ctx.lineWidth = 2;

        ctx.beginPath();
        ctx.moveTo(t.x - 42, t.y);
        ctx.lineTo(t.x + 42, t.y);
        ctx.moveTo(t.x, t.y - 42);
        ctx.lineTo(t.x, t.y + 42);
        ctx.stroke();

        ctx.fillStyle = "#ffffff";
        ctx.font = "11px Orbitron";
        ctx.fillText(`TARGET ${i + 1}`, t.x - 38, t.y + 52);

        ctx.restore();
    });
}

function drawObstacles() {
    obstacles.forEach((o, i) => {
        ctx.save();

        ctx.fillStyle = "#332d2a";
        ctx.fillRect(o.x, o.y, o.w, o.h);

        ctx.strokeStyle = "#a47a4b";
        ctx.lineWidth = 2;
        ctx.strokeRect(o.x, o.y, o.w, o.h);

        ctx.strokeStyle = "rgba(255,198,109,.35)";

        for (let x = o.x + 8; x < o.x + o.w; x += 16) {
            ctx.beginPath();
            ctx.moveTo(x, o.y);
            ctx.lineTo(x + 10, o.y + o.h);
            ctx.stroke();
        }

        ctx.fillStyle = "#d5ad77";
        ctx.font = "10px Rajdhani";
        ctx.fillText("STRING TENSION", o.x + 5, o.y - 5);

        ctx.restore();
    });
}

// ==========================================
// BEAM PHYSICS
// ==========================================

function reflect(dx, dy, angle) {
    const nx = -Math.sin(angle);
    const ny = Math.cos(angle);

    const dot = dx * nx + dy * ny;

    return {
        x: dx - 2 * dot * nx,
        y: dy - 2 * dot * ny
    };
}

function intersectRayMirror(origin, direction, mirror) {
    const a = mirror.angle * Math.PI / 180;

    const dx = Math.cos(a) * mirror.length / 2;
    const dy = Math.sin(a) * mirror.length / 2;

    const ax = mirror.x - dx;
    const ay = mirror.y - dy;

    const bx = mirror.x + dx;
    const by = mirror.y + dy;

    const sx = bx - ax;
    const sy = by - ay;

    const cross = direction.x * sy - direction.y * sx;

    if (Math.abs(cross) < 0.0001) return null;

    const qx = ax - origin.x;
    const qy = ay - origin.y;

    const t = (qx * sy - qy * sx) / cross;
    const u = (qx * direction.y - qy * direction.x) / cross;

    if (t <= 0 || u < 0 || u > 1) return null;

    return {
        x: origin.x + direction.x * t,
        y: origin.y + direction.y * t,
        distance: t
    };
}

function calculateBeam() {
    const source = levels[level].source;

    beamSegments = [];
    targets.forEach(t => t.active = false);

    let origin = {x: source.x + 28, y: source.y};
    let direction = {x: 1, y: 0};

    const used = new Set();
    let hits = 0;

    for (let step = 0; step < mirrors.length + 1; step++) {
        let nearest = null;
        let nearestMirror = -1;

        mirrors.forEach((m, i) => {
            if (used.has(i)) return;

            const hit = intersectRayMirror(origin, direction, m);

            if (hit && (!nearest || hit.distance < nearest.distance)) {
                nearest = hit;
                nearestMirror = i;
            }
        });

        let end = nearest
            ? {x: nearest.x, y: nearest.y}
            : {
                x: origin.x + direction.x * 1200,
                y: origin.y + direction.y * 1200
            };

        // Find target intersections
        let targetHit = null;
        let targetDistance = Infinity;

        targets.forEach((t, i) => {
            if (t.active) return;

            const vx = t.x - origin.x;
            const vy = t.y - origin.y;

            const distance = vx * direction.x + vy * direction.y;

            if (distance < 0) return;

            const px = origin.x + direction.x * distance;
            const py = origin.y + direction.y * distance;

            const perpendicular = Math.hypot(px - t.x, py - t.y);

            if (perpendicular <= t.radius && distance < targetDistance) {
                targetHit = i;
                targetDistance = distance;
            }
        });

        if (targetHit !== null &&
            (!nearest || targetDistance < nearest.distance)) {

            const t = targets[targetHit];

            beamSegments.push({
                start: origin,
                end: {x: origin.x + direction.x * targetDistance,
                      y: origin.y + direction.y * targetDistance}
            });

            t.active = true;
            hits++;
            break;
        }

        beamSegments.push({start: origin, end});

        if (!nearest) break;

        used.add(nearestMirror);

        direction = reflect(
            direction.x,
            direction.y,
            mirrors[nearestMirror].angle * Math.PI / 180
        );

        const magnitude = Math.hypot(direction.x, direction.y);

        direction.x /= magnitude;
        direction.y /= magnitude;

        origin = {
            x: nearest.x + direction.x * 2,
            y: nearest.y + direction.y * 2
        };
    }

    return hits;
}

function drawBeam() {
    beamSegments.forEach(segment => {
        ctx.save();

        ctx.lineCap = "round";
        ctx.strokeStyle = "rgba(67,232,237,.25)";
        ctx.lineWidth = beamWidth + 12;
        ctx.beginPath();
        ctx.moveTo(segment.start.x, segment.start.y);
        ctx.lineTo(segment.end.x, segment.end.y);
        ctx.stroke();

        ctx.shadowBlur = 20;
        ctx.shadowColor = "#43e8ed";
        ctx.strokeStyle = "#43e8ed";
        ctx.lineWidth = beamWidth / 3;

        ctx.beginPath();
        ctx.moveTo(segment.start.x, segment.start.y);
        ctx.lineTo(segment.end.x, segment.end.y);
        ctx.stroke();

        ctx.strokeStyle = "#ffffff";
        ctx.lineWidth = 2;

        ctx.beginPath();
        ctx.moveTo(segment.start.x, segment.start.y);
        ctx.lineTo(segment.end.x, segment.end.y);
        ctx.stroke();

        ctx.restore();
    });
}

// ==========================================
// PARTICLE SYSTEM
// ==========================================

function createParticles() {
    beamSegments.forEach(segment => {
        for (let i = 0; i < 5; i++) {
            particles.push({
                x: segment.start.x,
                y: segment.start.y,
                tx: segment.end.x,
                ty: segment.end.y,
                progress: Math.random(),
                speed: 0.003 + Math.random() * 0.004,
                size: 1 + Math.random() * 3
            });
        }
    });
}

function updateParticles() {
    particles.forEach(p => {
        p.progress += p.speed;

        if (p.progress > 1) p.progress = 0;

        p.x = p.x * 0.98 +
            (p.tx * p.progress + p.x * (1 - p.progress)) * 0.02;

        p.y = p.y * 0.98 +
            (p.ty * p.progress + p.y * (1 - p.progress)) * 0.02;
    });

    if (particles.length > 150) {
        particles.splice(0, particles.length - 150);
    }
}

function drawParticles() {
    ctx.save();

    particles.forEach(p => {
        ctx.fillStyle = "#ffffff";
        ctx.shadowBlur = 12;
        ctx.shadowColor = "#43e8ed";

        ctx.beginPath();
        ctx.arc(p.x, p.y, p.size, 0, Math.PI * 2);
        ctx.fill();
    });

    ctx.restore();
}

// ==========================================
// HUD
// ==========================================

function updateHUD() {
    $("scoreDisplay").textContent =
        String(score).padStart(4, "0");

    $("timeDisplay").textContent = Math.ceil(timeLeft);

    $("pressureValue").textContent = Math.round(pressure) + "%";

    $("pressureFill").style.width = pressure + "%";

    $("pressureFill").style.background =
        pressure >= 75 ? "#ff535d" : "#43e8ed";

    $("pressureStatus").textContent =
        pressure >= 75 ? "WARNING: Critical pressure approaching!" :
        "System pressure stable.";

    $("levelProgress").style.width =
        (targets.filter(t => t.active).length /
        targets.length * 100) + "%";

    $("targetCount").textContent =
        `${targets.filter(t => t.active).length} / ${targets.length}`;

    $("selectedMirror").textContent =
        mirrors[selectedMirror] ? `MIRROR 0${selectedMirror + 1}` : "NONE";
}

function renderTargets() {
    const container = $("targetList");
    container.innerHTML = "";

    targets.forEach((t, i) => {
        const item = document.createElement("div");

        item.className = "target-item";

        item.innerHTML = `
            <span>TARGET 0${i + 1}</span>
            <strong id="targetStatus${i}">
                WAITING
            </strong>
        `;

        container.appendChild(item);
    });
}

function refreshTargetStatus() {
    targets.forEach((t, i) => {
        const status = $("targetStatus" + i);
        if (!status) return;

        status.textContent = t.active ? "ALIGNED ✓" : "WAITING";

        status.parentElement.classList.toggle("complete", t.active);
    });

    updateHUD();
}

// ==========================================
// BEAM TEST
// ==========================================

function fireBeam() {
    if (!running || gameOver || levelComplete) return;

    const hits = calculateBeam();

    beamActive = true;
    createParticles();

    const success = hits > 0;

    if (success) {
        score += 250 * hits;
        pressure = Math.max(0, pressure - 8);
        $("statusText").textContent = "TARGET LOCK CONFIRMED";
    } else {
        pressure += 16 + beamPower * 1.5;
        $("statusText").textContent = "BEAM MISALIGNMENT";
    }

    refreshTargetStatus();

    if (pressure >= levels[level].maxPressure) {
        pressure = 100;
        updateHUD();
        loseGame("The central pressure gauge exceeded its critical redline.");
        return;
    }

    if (targets.every(t => t.active)) {
        if (level === 1) {
            completeLevel();
        } else {
            winGame();
        }
    }

    updateHUD();
}

function completeLevel() {
    levelComplete = true;
    running = false;

    score += 500;

    showOverlay(
        "LEVEL 01 COMPLETE",
        "Excellent alignment! The first acoustic optical system is stable.",
        "NEXT LEVEL",
        "♫"
    );
}

function winGame() {
    levelComplete = true;
    running = false;

    score += 1000;

    $("statusText").textContent = "ALL TARGETS ALIGNED";

    showOverlay(
        "WORKSHOP MASTER!",
        "Both target apertures successfully aligned. Acoustic system stabilized. Final Score: " + score,
        "PLAY AGAIN",
        "🏆"
    );
}

function loseGame(message) {
    gameOver = true;
    running = false;

    $("statusText").textContent = "SYSTEM FAILURE";

    showOverlay(
        "SYSTEM OVERLOAD",
        message,
        "RESTART LEVEL",
        "⚠"
    );
}

function showOverlay(title, message, button, icon) {
    $("overlayTitle").textContent = title;
    $("overlayText").textContent = message;
    $("overlayButton").textContent = button;
    $("overlayIcon").textContent = icon;
    $("overlay").classList.remove("hidden");
}

// ==========================================
// GAME LOOP
// ==========================================

function loop(timestamp) {
    const dt = Math.min((timestamp - lastTime) / 1000, 0.05);

    lastTime = timestamp;

    if (running) {
        elapsed += dt;
        timeLeft -= dt;

        if (timeLeft <= 0) {
            timeLeft = 0;
            updateHUD();
            loseGame("Time limit reached. The acoustic alignment was not completed.");
        }

        if (level === 2) {
            // Rising string tension creates pressure over time.
            pressure += dt * 0.35;
        } else {
            pressure += dt * 0.08;
        }

        if (pressure >= 90 && running) {
            pressure = 100;
            updateHUD();
            loseGame("The central pressure gauge crossed the critical redline.");
        }

        if (beamActive) {
            updateParticles();
        }

        updateHUD();
    }

    draw();

    if (running) {
        animationFrame = requestAnimationFrame(loop);
    }
}

// ==========================================
// RENDER
// ==========================================

function draw() {
    drawBackground();
    drawObstacles();
    drawTargets();
    drawSource();
    drawMirrors();

    if (beamActive) {
        drawBeam();
        drawParticles();
    }

    // Selected mirror information
    if (mirrors[selectedMirror]) {
        const m = mirrors[selectedMirror];

        ctx.fillStyle = "#43e8ed";
        ctx.font = "13px Rajdhani";

        ctx.fillText(
            `ANGLE: ${Math.round(m.angle)}°`,
            m.x + 35,
            m.y + 35
        );
    }

    // Workshop information
    ctx.fillStyle = "rgba(255,255,255,.5)";
    ctx.font = "11px Rajdhani";

    ctx.fillText("ACOUSTIC WORKSHOP // OPTICAL BENCH", 25, 25);

    ctx.fillText(
        `BEAM POWER: ${beamPower}`,
        820,
        25
    );
}

// ==========================================
// MIRROR CONTROLS
// ==========================================

function rotateMirror(direction) {
    if (!running || !mirrors[selectedMirror]) return;

    mirrors[selectedMirror].angle += direction * 5;

    mirrors[selectedMirror].angle =
        Math.max(-180, Math.min(180, mirrors[selectedMirror].angle));

    pressure += 1.5;

    beamActive = false;
    particles = [];

    updateHUD();
    draw();
}

$("rotateLeft").addEventListener("click", () => {
    rotateMirror(-1);
});

$("rotateRight").addEventListener("click", () => {
    rotateMirror(1);
});

$("fireButton").addEventListener("click", fireBeam);

// ==========================================
// CANVAS MOUSE SELECTION
// ==========================================

canvas.addEventListener("click", event => {
    if (!running) return;

    const rect = canvas.getBoundingClientRect();

    const x = (event.clientX - rect.left) * W / rect.width;
    const y = (event.clientY - rect.top) * H / rect.height;

    let closest = -1;
    let distance = Infinity;

    mirrors.forEach((m, i) => {
        const d = Math.hypot(x - m.x, y - m.y);

        if (d < 55 && d < distance) {
            closest = i;
            distance = d;
        }
    });

    if (closest !== -1) {
        selectedMirror = closest;
        $("selectedMirror").textContent =
            `MIRROR 0${selectedMirror + 1}`;
        draw();
    }
});

// ==========================================
// KEYBOARD
// ==========================================

document.addEventListener("keydown", event => {
    if (["ArrowLeft", "ArrowRight", " "].includes(event.key)) {
        event.preventDefault();
    }

    if (!running) return;

    switch (event.key.toLowerCase()) {
        case "arrowleft":
        case "a":
            rotateMirror(-1);
            break;

        case "arrowright":
        case "d":
            rotateMirror(1);
            break;

        case "w":
            mirrors[selectedMirror].angle += 2;
            draw();
            break;

        case "s":
            mirrors[selectedMirror].angle -= 2;
            draw();
            break;

        case " ":
            fireBeam();
            break;

        case "r":
            loadLevel(level);
            break;

        case "1":
        case "2":
            if (mirrors[Number(event.key) - 1]) {
                selectedMirror = Number(event.key) - 1;
                updateHUD();
                draw();
            }
            break;
    }
});

// ==========================================
// SLIDER CONTROLS
// ==========================================

$("beamWidth").addEventListener("input", event => {
    beamWidth = Number(event.target.value);
    $("beamWidthValue").textContent = beamWidth;
    draw();
});

$("beamPower").addEventListener("input", event => {
    beamPower = Number(event.target.value);
    $("beamPowerValue").textContent = beamPower;
});

// ==========================================
// RESTART AND LEVEL PROGRESSION
// ==========================================

$("overlayButton").addEventListener("click", () => {
    if (levelComplete && level === 1) {
        loadLevel(2);
        return;
    }

    if (levelComplete && level === 2) {
        score = 0;
        loadLevel(1);
        showOverlay(
            "LUTHIER COLLIMATOR",
            "A new workshop session is ready. Align the particle beams!",
            "START WORKSHOP",
            "♫"
        );
        running = false;
        return;
    }

    loadLevel(level);
});

// ==========================================
// INITIALIZATION
// ==========================================

function initializeGame() {
    score = 0;
    level = 1;
    drawBackground();

    showOverlay(
        "LUTHIER COLLIMATOR",
        "Welcome to the acoustic optics workshop. Align the particle beams, control pressure and complete both challenges.",
        "START WORKSHOP",
        "♫"
    );
}

initializeGame();

$("overlayButton").addEventListener("click", function startFirstLevel() {
    if (level === 1 && !running && !gameOver && !levelComplete) {
        loadLevel(1);
    }
}, {once: true});
