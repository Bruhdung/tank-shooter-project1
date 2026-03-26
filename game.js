const canvas = document.getElementById('gameCanvas');
const ctx = canvas.getContext('2d');
const scoreEl = document.getElementById('score');
const livesEl = document.getElementById('lives');
const startScreen = document.getElementById('start-screen');
const gameOverScreen = document.getElementById('game-over-screen');
const startBtn = document.getElementById('start-btn');
const restartBtn = document.getElementById('restart-btn');
const finalScoreEl = document.getElementById('final-score');
const levelEl = document.getElementById('level');
const upgradeScreen = document.getElementById('upgrade-screen');
const upgradeOptionsEl = document.getElementById('upgrade-options');

// Game state
let score = 0;
let lives = 3;
let level = 1;
let xp = 0;
let xpToNextLevel = 50;
let gameRunning = false;
let gamePaused = false;
let animationId;
let spawnInterval;

// Player settings
const player = {
    x: 0,
    y: 0,
    width: 40,
    height: 40,
    angle: 0,
    speed: 4,
    color: '#00ff7f',
    bullets: []
};

let enemies = [];
let particles = [];
const keys = {};

// Handle window resizing
function resizeCanvas() {
    canvas.width = window.innerWidth;
    canvas.height = window.innerHeight;
    if (!gameRunning) {
        player.x = canvas.width / 2;
        player.y = canvas.height / 2;
    }
}

window.addEventListener('resize', resizeCanvas);
resizeCanvas();

// Input handling
window.addEventListener('keydown', (e) => keys[e.code] = true);
window.addEventListener('keyup', (e) => keys[e.code] = false);

window.addEventListener('mousemove', (e) => {
    if (!gameRunning) return;
    const rect = canvas.getBoundingClientRect();
    const mouseX = e.clientX - rect.left;
    const mouseY = e.clientY - rect.top;
    player.angle = Math.atan2(mouseY - player.y, mouseX - player.x);
});

window.addEventListener('mousedown', () => {
    if (!gameRunning) return;
    shoot();
});

class Bullet {
    constructor(x, y, angle, color = '#fff') {
        this.x = x;
        this.y = y;
        this.radius = 4;
        this.color = color;
        this.speed = 10;
        this.velocity = {
            x: Math.cos(angle) * this.speed,
            y: Math.sin(angle) * this.speed
        };
    }

    draw() {
        ctx.beginPath();
        ctx.arc(this.x, this.y, this.radius, 0, Math.PI * 2);
        ctx.fillStyle = this.color;
        ctx.fill();
        ctx.closePath();
    }

    update() {
        this.x += this.velocity.x;
        this.y += this.velocity.y;
    }
}

class Enemy {
    constructor() {
        this.radius = 20;
        this.color = '#ff4757';
        this.speed = 2 + Math.random() * 2;
        
        // Spawn from edges
        if (Math.random() < 0.5) {
            this.x = Math.random() < 0.5 ? 0 - this.radius : canvas.width + this.radius;
            this.y = Math.random() * canvas.height;
        } else {
            this.x = Math.random() * canvas.width;
            this.y = Math.random() < 0.5 ? 0 - this.radius : canvas.height + this.radius;
        }

        this.velocity = { x: 0, y: 0 };
    }

    draw() {
        ctx.beginPath();
        ctx.arc(this.x, this.y, this.radius, 0, Math.PI * 2);
        ctx.fillStyle = this.color;
        ctx.fill();
        ctx.strokeStyle = '#fff';
        ctx.lineWidth = 2;
        ctx.stroke();
        ctx.closePath();
    }

    update() {
        const angle = Math.atan2(player.y - this.y, player.x - this.x);
        this.velocity = {
            x: Math.cos(angle) * this.speed,
            y: Math.sin(angle) * this.speed
        };
        this.x += this.velocity.x;
        this.y += this.velocity.y;
    }
}

class Particle {
    constructor(x, y, color) {
        this.x = x;
        this.y = y;
        this.color = color;
        this.radius = Math.random() * 3;
        this.velocity = {
            x: (Math.random() - 0.5) * (Math.random() * 10),
            y: (Math.random() - 0.5) * (Math.random() * 10)
        };
        this.alpha = 1;
        this.friction = 0.95;
    }

    draw() {
        ctx.save();
        ctx.globalAlpha = this.alpha;
        ctx.beginPath();
        ctx.arc(this.x, this.y, this.radius, 0, Math.PI * 2);
        ctx.fillStyle = this.color;
        ctx.fill();
        ctx.restore();
    }

    update() {
        this.velocity.x *= this.friction;
        this.velocity.y *= this.friction;
        this.x += this.velocity.x;
        this.y += this.velocity.y;
        this.alpha -= 0.02;
    }
}

function shoot() {
    player.bullets.push(new Bullet(player.x, player.y, player.angle));
}

function createExplosion(x, y, color) {
    for (let i = 0; i < 15; i++) {
        particles.push(new Particle(x, y, color));
    }
}

function update() {
    if (!gameRunning) return;

    // Player movement
    if (keys['KeyW'] || keys['ArrowUp']) player.y -= player.speed;
    if (keys['KeyS'] || keys['ArrowDown']) player.y += player.speed;
    if (keys['KeyA'] || keys['ArrowLeft']) player.x -= player.speed;
    if (keys['KeyD'] || keys['ArrowRight']) player.x += player.speed;

    // Keep player in bounds
    player.x = Math.max(player.width/2, Math.min(canvas.width - player.width/2, player.x));
    player.y = Math.max(player.height/2, Math.min(canvas.height - player.height/2, player.y));

    // Update bullets
    player.bullets.forEach((bullet, index) => {
        bullet.update();
        if (bullet.x < 0 || bullet.x > canvas.width || bullet.y < 0 || bullet.y > canvas.height) {
            player.bullets.splice(index, 1);
        }
    });

    // Update enemies
    enemies.forEach((enemy, eIndex) => {
        enemy.update();

        // Check player collision
        const dist = Math.hypot(player.x - enemy.x, player.y - enemy.y);
        if (dist - enemy.radius - player.width / 2 < 1) {
            enemies.splice(eIndex, 1);
            createExplosion(player.x, player.y, player.color);
            lives--;
            livesEl.textContent = lives;
            if (lives <= 0) gameOver();
        }

        // Check bullet collision
        player.bullets.forEach((bullet, bIndex) => {
            const dist = Math.hypot(bullet.x - enemy.x, bullet.y - enemy.y);
            if (dist - enemy.radius - bullet.radius < 1) {
                createExplosion(enemy.x, enemy.y, enemy.color);
                enemies.splice(eIndex, 1);
                player.bullets.splice(bIndex, 1);
                score += 10;
                scoreEl.textContent = score;
                xp += 10;
                if (xp >= xpToNextLevel) {
                    levelUp();
                }
            }
        });
    });

    // Update particles
    particles.forEach((particle, index) => {
        if (particle.alpha <= 0) {
            particles.splice(index, 1);
        } else {
            particle.update();
        }
    });
}

function draw() {
    ctx.clearRect(0, 0, canvas.width, canvas.height);

    // Draw grid for better depth
    ctx.strokeStyle = 'rgba(255, 255, 255, 0.05)';
    ctx.lineWidth = 1;
    const gridSize = 50;
    for(let x=0; x<canvas.width; x+=gridSize) {
        ctx.beginPath(); ctx.moveTo(x, 0); ctx.lineTo(x, canvas.height); ctx.stroke();
    }
    for(let y=0; y<canvas.height; y+=gridSize) {
        ctx.beginPath(); ctx.moveTo(0, y); ctx.lineTo(canvas.width, y); ctx.stroke();
    }

    // Draw particles
    particles.forEach(p => p.draw());

    // Draw enemies
    enemies.forEach(e => e.draw());

    // Draw bullets
    player.bullets.forEach(b => b.draw());

    // Draw player tank
    ctx.save();
    ctx.translate(player.x, player.y);
    ctx.rotate(player.angle);
    
    // Tank body
    ctx.fillStyle = player.color;
    ctx.fillRect(-player.width/2, -player.height/2, player.width, player.height);
    
    // Tank turret
    ctx.fillStyle = '#fff';
    ctx.fillRect(0, -5, 30, 10);
    
    ctx.restore();
}

function levelUp() {
    level++;
    xp = 0;
    xpToNextLevel = Math.floor(xpToNextLevel * 1.5);
    levelEl.textContent = level;
    pauseGameForUpgrade();
}

function gameLoop() {
    if (gamePaused) return;
    update();
    draw();
    animationId = requestAnimationFrame(gameLoop);
}

function spawnEnemy() {
    enemies.push(new Enemy());
}

const upgrades = [
    { name: 'Increased Fire Rate', apply: () => player.fireRate = (player.fireRate || 1000) * 0.8 },
    { name: 'Faster Bullets', apply: () => player.bulletSpeed = (player.bulletSpeed || 10) * 1.2 },
    { name: 'Increased Speed', apply: () => player.speed *= 1.15 },
    { name: 'Health Pack', apply: () => lives++ },
];

function pauseGameForUpgrade() {
    gamePaused = true;
    upgradeScreen.classList.remove('hidden');
    upgradeOptionsEl.innerHTML = '';

    const availableUpgrades = [...upgrades].sort(() => 0.5 - Math.random()).slice(0, 3);

    availableUpgrades.forEach(upgrade => {
        const button = document.createElement('button');
        button.textContent = upgrade.name;
        button.onclick = () => {
            upgrade.apply();
            resumeGame();
        };
        upgradeOptionsEl.appendChild(button);
    });
}

function resumeGame() {
    gamePaused = false;
    upgradeScreen.classList.add('hidden');
    gameLoop();
}

function startGame() {
    score = 0;
    lives = 3;
    level = 1;
    xp = 0;
    xpToNextLevel = 50;
    player.speed = 4;
    player.fireRate = 1000;
    player.bulletSpeed = 10;

    scoreEl.textContent = score;
    livesEl.textContent = lives;
    levelEl.textContent = level;
    enemies = [];
    player.bullets = [];
    particles = [];
    player.x = canvas.width / 2;
    player.y = canvas.height / 2;
    gameRunning = true;
    startScreen.classList.add('hidden');
    gameOverScreen.classList.add('hidden');
    
    if (spawnInterval) clearInterval(spawnInterval);
    spawnInterval = setInterval(spawnEnemy, 1500);
    
    gameLoop();
}

function gameOver() {
    gameRunning = false;
    cancelAnimationFrame(animationId);
    clearInterval(spawnInterval);
    finalScoreEl.textContent = score;
    gameOverScreen.classList.remove('hidden');
}

startBtn.addEventListener('click', startGame);
restartBtn.addEventListener('click', startGame);
