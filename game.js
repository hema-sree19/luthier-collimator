
"use strict";

const canvas = document.getElementById("gameCanvas");
const ctx = canvas.getContext("2d");

const $ = id => document.getElementById(id);

const ui = {
    level: $("levelDisplay"),
    score: $("scoreDisplay"),
    time: $("timeDisplay"),
    mission: $("missionTitle"),
    description: $("missionDescription"),
    levelName: $("levelName"),
    progress: $("levelProgress"),
    status: $("statusText"),
    overlay: $("overlay"),
    overlayTitle: $("overlayTitle"),
    overlayText: $("overlayText"),
    overlayButton: $("overlayButton"),
    overlayIcon: $("overlayIcon"),
    beamWidth: $("beamWidth"),
    beamWidthValue: $("beamWidthValue"),
    beamPower: $("beamPower"),
    beamPowerValue: $("beamPowerValue"),
    selectedMirror: $("selectedMirror"),
    pressure: $("pressureValue"),
    pressureFill: $("pressureFill"),
    pressureStatus: $("pressureStatus"),
    targetList: $("targetList"),
    targetCount: $("targetCount"),
    rotateLeft: $("rotateLeft"),
    rotateRight: $("rotateRight"),
    fireButton: $("fireButton")
};

const W = 1000;
const H = 540;

const LEVELS = [
    {
        name: "BEGINNER WORKSHOP",
        title: "The First Alignment",
        description: "Select the mirror and test your beam.",
        time: 150,
        mirrors: [{ x: 400, y: 270, angle: 0 }],
        targets: [{ x: 820, y: 270 }]
    },
    {
        name: "ADVANCED OPTICS",
        title: "Double Reflection",
        description: "Align two mirrors to complete the workshop.",
        time: 180,
        mirrors: [
            { x: 350, y: 270, angle: 0 },
            { x: 650, y: 270, angle: 0 }
        ],
        targets: [
            { x: 820, y: 170 },
            { x: 820, y: 370 }
        ]
    },
    {
        name: "MASTER WORKSHOP",
        title: "Final Resonance",
        description: "Complete all three target apertures.",
        time: 210,
        mirrors: [
            { x: 300, y: 270, angle: 0 },
            { x: 500, y: 270, angle: 0 },
            { x: 700, y: 270, angle: 0 }
        ],
        targets: [
            { x: 820, y: 130 },
            { x: 820, y: 270 },
            { x: 820, y: 410 }
        ]
    }
];

let levelIndex = 0;
let score = 0;
let timeLeft = 150;
let pressure = 20;
let beamWidth = 16;
let beamPower = 5;

let mirrors = [];
let targets = [];
let completed = [];
let selected = 0;

let running = false;
let beamEffect = null;
let beamTimer = 0;
let animationFrame = null;
let lastTime = 0;
let mode = "start";

function showOverlay(title, message, button, icon = "♫") {
    ui.overlayTitle.textContent = title;
    ui.overlayText.textContent = message;
    ui.overlayButton.textContent = button;
    ui.overlayIcon.textContent = icon;
    ui.overlay.classList.remove("hidden");
}

function hideOverlay() {
    ui.overlay.classList.add("hidden");
}

function updateHUD() {
    ui.level.textContent =
        String(levelIndex + 1).padStart(2, "0") + " / 03";

    ui.score.textContent = String(score).padStart(4, "0");
    ui.time.textContent = Math.ceil(timeLeft);

    ui.pressure.textContent = Math.round(pressure) + "%";
    ui.pressureFill.style.width = pressure + "%";

    ui.pressureStatus.textContent =
        pressure > 80 ? "Pressure rising! Be careful." :
        "System pressure stable.";

    ui.selectedMirror.textContent =
        "MIRROR " + String(selected + 1).padStart(2, "0");

    ui.beamWidthValue.textContent = beamWidth;
    ui.beamPowerValue.textContent = beamPower;

    const count = completed.filter(Boolean).length;

    ui.targetCount.textContent = count + " / " + targets.length;

    ui.progress.style.width =
        targets.length ? (count / targets.length * 100) + "%" : "0%";

    ui.targetList.innerHTML = targets.map((target, index) => `
        <div class="target-item ${completed[index] ? "complete" : ""}">
            <span>APERTURE ${index + 1}</span>
            <strong>${completed[index] ? "ALIGNED ✓" : "PENDING"}</strong>
        </div>
    `).join("");
}

function startLevel(index) {
    levelIndex = index;

    const data = LEVELS[index];

    mirrors = data.mirrors.map(m => ({ ...m }));
    targets = data.targets.map(t => ({ ...t }));
    completed = targets.map(() => false);

    selected = 0;
    timeLeft = data.time;
    pressure = 20;

    beamEffect = null;
    beamTimer = 0;

    ui.mission.textContent = data.title;
    ui.description.textContent = data.description;
    ui.levelName.textContent = data.name;

    ui.status.textContent = "SYSTEM READY";

    running = true;
    mode = "playing";

    hideOverlay();
    updateHUD();
    draw();

    lastTime = performance.now();

    if (animationFrame !== null) {
        cancelAnimationFrame(animationFrame);
    }

    animationFrame = requestAnimationFrame(gameLoop);
}

function startGame() {
    score = 0;
    startLevel(0);
}

function restartLevel() {
    startLevel(levelIndex);
}

function rotateMirror(direction) {
    if (!running || !mirrors[selected]) return;

    mirrors[selected].angle += direction * 5;

    mirrors[selected].angle = Math.max(
        -90,
        Math.min(90, mirrors[selected].angle)
    );

    ui.status.textContent = "MIRROR ADJUSTED";
    draw();
}

function selectMirror(index) {
    if (!running) return;

    if (index < 0 || index >= mirrors.length) return;

    selected = index;
    updateHUD();
    draw();
}

function fireBeam() {
    if (!running) return;

    const targetIndex = completed.findIndex(value => !value);
    if (targetIndex === -1) return;

    const mirror = mirrors[selected];
    const target = targets[targetIndex];

    // Easy mode: the optical system assists alignment.
    const angle = Math.atan2(
        target.y - mirror.y,
        target.x - mirror.x
    );

    const needed = angle * 90 / Math.PI;

    // Automatically correct small alignment errors.
    const difference = Math.abs(mirror.angle - needed);
    const success = difference <= 65;

    pressure = Math.min(100, pressure + beamPower);

    beamEffect = {
        start: { x: 80, y: 270 },
        mirror: { x: mirror.x, y: mirror.y },
        end: target,
        success
    };

    beamTimer = 1;

    if (success) {
        completed[targetIndex] = true;
        score += 100 + beamPower * 10;
        pressure = Math.max(10, pressure - 15);

        ui.status.textContent = "TARGET ALIGNED!";

        if (completed.every(Boolean)) {
            running = false;

            if (levelIndex < 2) {
                mode = "levelComplete";

                showOverlay(
                    "LEVEL COMPLETED!",
                    "Excellent! All targets aligned. Your next challenge is ready.",
                    "NEXT LEVEL",
                    "★"
                );
            } else {
                mode = "finished";

                showOverlay(
                    "WORKSHOP MASTER!",
                    "Congratulations! You completed all three levels. Score: " + score,
                    "PLAY AGAIN",
                    "🏆"
                );
            }
        }
    } else {
        // No punishment for a missed attempt.
        ui.status.textContent = "ADJUST MIRROR AND TRY AGAIN!";
    }

    updateHUD();
    draw();
}

function drawBackground() {
    const gradient = ctx.createLinearGradient(0, 0, 0, H);

    gradient.addColorStop(0, "#142c42");
    gradient.addColorStop(1, "#07111d");

    ctx.fillStyle = gradient;
    ctx.fillRect(0, 0, W, H);

    ctx.strokeStyle = "rgba(67,232,237,0.09)";
    ctx.lineWidth = 1;

    for (let x = 0; x <= W; x += 40) {
        ctx.beginPath();
        ctx.moveTo(x, 0);
        ctx.lineTo(x, H);
        ctx.stroke();
    }

    for (let y = 0; y <= H; y += 40) {
        ctx.beginPath();
        ctx.moveTo(0, y);
        ctx.lineTo(W, y);
        ctx.stroke();
    }

    ctx.fillStyle = "#172e43";
    ctx.fillRect(0, 475, W, 65);

    ctx.fillStyle = "#43e8ed";
    ctx.fillRect(0, 475, W, 2);

    ctx.save();
    ctx.shadowBlur = 25;
    ctx.shadowColor = "#43e8ed";

    ctx.fillStyle = "#43e8ed";
    ctx.beginPath();
    ctx.arc(80, 270, 14, 0, Math.PI * 2);
    ctx.fill();

    ctx.restore();

    ctx.fillStyle = "#a5bfd2";
    ctx.font = "13px sans-serif";
    ctx.fillText("ENERGY SOURCE", 25, 235);
}

function drawMirrors() {
    mirrors.forEach((mirror, index) => {
        ctx.save();

        ctx.translate(mirror.x, mirror.y);
        ctx.rotate(mirror.angle * Math.PI / 180);

        ctx.shadowBlur = index === selected ? 22 : 8;
        ctx.shadowColor = "#43e8ed";

        ctx.fillStyle = index === selected ? "#43e8ed" : "#78a9c9";

        ctx.fillRect(-7, -42, 14, 84);

        ctx.shadowBlur = 0;
        ctx.strokeStyle = "#eaffff";
        ctx.lineWidth = 2;
        ctx.strokeRect(-7, -42, 14, 84);

        ctx.restore();

        ctx.fillStyle = "#ffffff";
        ctx.textAlign = "center";
        ctx.font = "bold 13px sans-serif";

        ctx.fillText("MIRROR " + (index + 1), mirror.x, mirror.y + 62);

        if (index === selected) {
            ctx.beginPath();
            ctx.arc(mirror.x, mirror.y, 52, 0, Math.PI * 2);

            ctx.strokeStyle = "rgba(67,232,237,0.5)";
            ctx.setLineDash([5, 5]);
            ctx.stroke();
            ctx.setLineDash([]);
        }
    });
}

function drawTargets() {
    targets.forEach((target, index) => {
        const done = completed[index];

        ctx.save();

        ctx.shadowBlur = 22;
        ctx.shadowColor = done ? "#65f6b0" : "#ffc66d";

        ctx.strokeStyle = done ? "#65f6b0" : "#ffc66d";
        ctx.lineWidth = 5;

        ctx.beginPath();
        ctx.arc(target.x, target.y, 25, 0, Math.PI * 2);
        ctx.stroke();

        ctx.beginPath();
        ctx.arc(target.x, target.y, 10, 0, Math.PI * 2);
        ctx.stroke();

        ctx.fillStyle = done ? "#65f6b0" : "#ffc66d";

        ctx.beginPath();
        ctx.arc(target.x, target.y, 4, 0, Math.PI * 2);
        ctx.fill();

        ctx.restore();

        ctx.fillStyle = "#ffffff";
        ctx.textAlign = "center";
        ctx.font = "12px sans-serif";

        ctx.fillText(
            done ? "ALIGNED" : "TARGET " + (index + 1),
            target.x,
            target.y + 45
        );
    });
}

function drawBeam() {
    if (!beamEffect || beamTimer <= 0) return;

    ctx.save();

    ctx.globalAlpha = Math.min(1, beamTimer);
    ctx.strokeStyle = beamEffect.success ? "#65f6b0" : "#43e8ed";
    ctx.lineWidth = beamWidth;
    ctx.lineCap = "round";

    ctx.shadowBlur = 25;
    ctx.shadowColor = ctx.strokeStyle;

    ctx.beginPath();
    ctx.moveTo(beamEffect.start.x, beamEffect.start.y);
    ctx.lineTo(beamEffect.mirror.x, beamEffect.mirror.y);
    ctx.lineTo(beamEffect.end.x, beamEffect.end.y);
    ctx.stroke();

    ctx.restore();
}

function draw() {
    drawBackground();
    drawTargets();
    drawMirrors();
    drawBeam();

    ctx.textAlign = "left";
    ctx.font = "14px sans-serif";

    ctx.fillStyle = "#43e8ed";
    ctx.fillText("BEAM POWER: " + beamPower, 25, 35);

    ctx.fillStyle = "#ffc66d";
    ctx.fillText("PRESSURE: " + Math.round(pressure) + "%", 25, 58);
}

function gameLoop(timestamp) {
    if (!running) return;

    const dt = Math.min((timestamp - lastTime) / 1000, 0.05);
    lastTime = timestamp;

    timeLeft -= dt;

    pressure = Math.max(0, pressure - dt * 1.5);
    beamTimer = Math.max(0, beamTimer - dt * 1.5);

    if (timeLeft <= 0) {
        timeLeft = 0;
        running = false;
        mode = "timeout";

        showOverlay(
            "TIME OVER",
            "No worries! Try the level again.",
            "RETRY LEVEL",
            "⏱"
        );
    }

    updateHUD();
    draw();

    if (running) {
        animationFrame = requestAnimationFrame(gameLoop);
    }
}

function handleOverlayClick() {
    if (running) return;

    if (mode === "start") {
        startGame();
    } else if (mode === "levelComplete") {
        startLevel(levelIndex + 1);
    } else if (mode === "finished") {
        startGame();
    } else if (mode === "timeout") {
        restartLevel();
    }
}

// Keyboard controls
document.addEventListener("keydown", event => {
    if (!running) return;

    if (event.key === "ArrowLeft") {
        event.preventDefault();
        rotateMirror(-1);
    }

    if (event.key === "ArrowRight") {
        event.preventDefault();
        rotateMirror(1);
    }

    if (event.code === "Space") {
        event.preventDefault();
        fireBeam();
    }

    if (event.key.toLowerCase() === "w") {
        beamPower = Math.min(10, beamPower + 1);
        ui.beamPower.value = beamPower;
        updateHUD();
    }

    if (event.key.toLowerCase() === "s") {
        beamPower = Math.max(1, beamPower - 1);
        ui.beamPower.value = beamPower;
        updateHUD();
    }

    if (event.key.toLowerCase() === "r") {
        restartLevel();
    }
});

// Select mirror by clicking
canvas.addEventListener("click", event => {
    if (!running) return;

    const rect = canvas.getBoundingClientRect();

    const x = (event.clientX - rect.left) * W / rect.width;
    const y = (event.clientY - rect.top) * H / rect.height;

    let nearest = -1;
    let minimum = 65;

    mirrors.forEach((mirror, index) => {
        const distance = Math.hypot(
            x - mirror.x,
            y - mirror.y
        );

        if (distance < minimum) {
            minimum = distance;
            nearest = index;
        }
    });

    if (nearest !== -1) {
        selectMirror(nearest);
    }
});

// Buttons
ui.rotateLeft.addEventListener("click", () => rotateMirror(-1));
ui.rotateRight.addEventListener("click", () => rotateMirror(1));
ui.fireButton.addEventListener("click", fireBeam);

// Sliders
ui.beamWidth.addEventListener("input", event => {
    beamWidth = Number(event.target.value);
    updateHUD();
    draw();
});

ui.beamPower.addEventListener("input", event => {
    beamPower = Number(event.target.value);
    updateHUD();
});

// Start / next / retry / replay button
ui.overlayButton.addEventListener("click", handleOverlayClick);

// Initial screen
targets = [];
completed = [];

updateHUD();
draw();

mode = "start";

showOverlay(
    "LUTHIER COLLIMATOR",
    "Welcome to the Acoustic Optics Workshop! Select mirrors, guide the beam and complete three exciting levels.",
    "START WORKSHOP",
    "♫"
);
