// =================================
//      DOM ELEMENT REFERENCES
// =================================
const canvas = document.getElementById('gameCanvas');
const ctx = canvas.getContext('2d');
const restartBtn = document.getElementById('restart-btn');
const pauseBtn = document.getElementById('pause-btn');
const livesDisplay = document.getElementById('lives');
const scoreDisplay = document.getElementById('score');
const shieldsDisplay = document.getElementById('shields');
const skillDisplay = document.getElementById('skill');
const targetDisplay = document.getElementById('target');
const skillTimerContainer = document.getElementById('skill-timer-container');
const skillTimerBar = document.getElementById('skill-timer-bar');
const slowMotionTimerContainer = document.getElementById('slow-motion-timer-container'); // Ya existe, lo reutilizamos
const slowMotionTimerBar = document.getElementById('slow-motion-timer-bar'); // Ya existe, lo reutilizamos
const phaseCooldownDisplay = document.getElementById('phase-cooldown-display');
const comboDisplay = document.getElementById('combo-display');
const comboText = document.getElementById('combo-text');
const comboTimerBar = document.getElementById('combo-timer-bar');
const bossHealthDisplay = document.getElementById('boss-health');
const gloryEchoesDisplay = document.getElementById('glory-echoes-display');
const coinsDisplay = document.getElementById('coins-display');
const speedDisplay = document.getElementById('speed-display');
const highScoreDisplay = document.getElementById('high-score');

// Referencias a los contenedores principales
const mainMenu = document.getElementById('main-menu');
const characterSelectMenu = document.getElementById('character-select');
const gameContainer = document.getElementById('game-container');

// =================================
//      GAME CONSTANTS
// =================================
const BOSS_SCORE_TARGET = 5000; // El jefe de cada nivel aparece a los 5000 puntos.
const SKILL_DURATION = 10000; // 10 segundos
const SLOW_MOTION_DURATION = 2000; // 2 segundos de cámara lenta
const PLAYER_FIRE_RATE = 120; // ms entre disparos del jugador
const ROGUE_FIRE_RATE = 80; // ms entre disparos para el Pícaro (más rápido)
const AUTO_SHOOT_RATE = 15; // frames entre disparos automáticos
const BOSS_WARNING_DURATION = 3000; // 3 segundos de advertencia
const PLAYER_INVINCIBILITY_DURATION = 2000; // 2 segundos
const DAMAGE_EFFECT_DURATION = 30; // frames
const POWERUP_SPAWN_INTERVAL = 13000; // ms
const MAX_SHIELDS = 10; // Máximo de escudos acumulables
const MESSAGE_DURATION = 2000; // 2 segundos
const COMBO_DURATION = 2000; // 2 segundos para mantener el combo
const PHASE_DURATION = 500; // 0.5 segundos de intangibilidad
const PHASE_COOLDOWN = 2500; // 2.5 segundos de enfriamiento (Balanceado)
const ROGUE_BLADES_DURATION = 5000; // 5 segundos de duración
const ROGUE_BLADES_COOLDOWN = 10000; // 10 segundos de enfriamiento
const ROGUE_BLADES_RADIUS = 60; // Radio de giro de las cuchillas
const DASH_DURATION = 200; // ms
const DASH_COOLDOWN = 1000; // ms
const DASH_SPEED_MULTIPLIER = 3.5;
const DOUBLE_TAP_TIMEFRAME = 250; // ms


// Constantes para el guardado de datos
const PERMANENT_SAVE_KEY = 'guerrerosColosos_permanentSave';
const IN_PROGRESS_SAVE_KEY = 'guerrerosColosos_inProgressSave';

// Constantes de aparición de enemigos (en milisegundos)
const MINE_SPAWN_INTERVAL = 2000; // ¡Más minas!
const SPECIAL_ROCK_SPAWN_INTERVAL = 14000; // Roca de escudo
const BLUE_ROCK_SPAWN_INTERVAL = 19000;    // Roca de habilidad
const DANGER_ROCK_SPAWN_INTERVAL = 7000;   // Roca de daño x2
const CORRUPTED_ROCK_SPAWN_INTERVAL = 11000; // Roca corrupta

const POWER_UP_TYPES = {
    NOVA_CRYSTAL: 'nova-crystal', // Limpia la pantalla
    SLOW_MOTION: 'slow-motion', // Ralentiza a los enemigos
};

// ========== CLASES (ESTRUCTURA ORIENTADA A OBJETOS) ==========

class GameObject {
    constructor(x, y, size, speed, directionX = 0, directionY = 1) {
        this.x = x;
        this.y = y;
        this.size = size;
        this.speed = speed;
        this.directionX = directionX;
        this.directionY = directionY;
        this.type = 'gameobject';
        this.toBeRemoved = false;
        this.hitFlashTimer = 0;
    }

    update(deltaTime) {
        const speedFactor = deltaTime / 16.67;
        const speedMultiplier = getSpeedMultiplier();
        this.x += (this.directionX * this.speed * speedMultiplier) * 0.5 * speedFactor;
        this.y += (this.directionY * this.speed * speedMultiplier) * speedFactor;

        if (this.x - this.size < 0 || this.x + this.size > canvas.width) {
            this.directionX *= -1;
        }

        if (this.y > canvas.height + this.size) {
            this.toBeRemoved = true;
        }

        if (this.hitFlashTimer > 0) {
            this.hitFlashTimer -= deltaTime;
        }
    }

    draw(ctx, timestamp) {
        // Implementado por las clases hijas
    }
}

class Player extends GameObject {
    constructor(x, y, width, height, speed, playerIndex) {
        super(x, y, width, speed); // size = width
        this.width = width;
        this.height = height;
        this.direction = 0;
        this.playerIndex = playerIndex; // 0 for P1, 1 for P2
        this.positionHistory = []; // NUEVO: Para el rastro del Aura Espectral
    }

    update(deltaTime) {
        const speedFactor = deltaTime / 16.67;
        const playerState = gameState.players[this.playerIndex];
        if (!playerState) return;

        if (this.direction !== 0) {
            let currentSpeed = this.speed;
            if (playerState.isDashing) {
                currentSpeed *= DASH_SPEED_MULTIPLIER;
            }
            this.x += currentSpeed * this.direction * speedFactor;

            if (this.x < 0) this.x = 0;
            if (this.x > canvas.width - this.width) {
                this.x = canvas.width - this.width;
            }
        }

        // NUEVO: Guardar historial de posiciones para el Aura Espectral
        const auraId = gameState.equippedAuras[playerState.selectedChar];
        if (auraId === 'spectral_aura') {
            this.positionHistory.push({ x: this.x, y: this.y });
            if (this.positionHistory.length > 30) { // Aumentamos la longitud del rastro para un efecto más pronunciado
                this.positionHistory.shift();
            }
        }
    }

    draw(ctx, timestamp, character) {
        const playerState = gameState.players[this.playerIndex];
        if (!playerState) return;

        // --- DIBUJAR AURA EQUIPADA (DETRÁS DEL PERSONAJE) ---
        const auraId = gameState.equippedAuras[playerState.selectedChar];
        if (auraId) {
            ctx.save();
            if (auraId === 'spectral_aura') {
                drawSpectralAura(ctx, this, timestamp);
            } else if (auraId === 'conqueror_flames') {
                drawConquerorFlames(ctx, this, timestamp);
            } else if (auraId === 'void_echoes') {
                drawVoidEchoes(ctx, this, timestamp);
            }
            ctx.restore();
        }

        // Dibuja el aura de escudo si el jugador tiene escudos
        if (playerState.isDashing) {
            ctx.globalAlpha = 0.5;
            ctx.fillStyle = 'rgba(255, 255, 255, 0.8)';
            ctx.beginPath();
            ctx.arc(this.x + this.width / 2, this.y + this.height / 2, this.width / 2 + 5, 0, Math.PI * 2);
            ctx.fill();
        }
        drawShieldAura(ctx, this, timestamp, playerState.shields);
        
        // Efecto de parpadeo durante la invencibilidad general (después de ser golpeado)
        if (playerState.isInvincible && !playerState.isPhasing) { // No aplicar si está en fase
            // Parpadeo rápido para indicar invulnerabilidad
            ctx.globalAlpha = 0.5 + Math.sin(timestamp / 50) * 0.4;
        }

        // Aura especial para las Cuchillas Espectrales
        if (playerState.rogueBladesActive) {
            ctx.shadowColor = '#39ff14'; // Verde neón
            ctx.shadowBlur = 25;
            ctx.globalAlpha = 0.8 + Math.sin(timestamp / 100) * 0.2;
        }

        if (character === 'mage') {
            drawMage(this, ctx, timestamp);
        } else if (character === 'rogue') {
            drawRogue(this, ctx, timestamp);
        } else if (character === 'spectral') {
            drawSpectralGuardian(this, ctx, timestamp); // Esta función ya maneja su propio parpadeo de fase
        } else if (character === 'sentinel') {
            drawSentinel(this, ctx, timestamp);
        } else { // Por defecto, elfo
            drawPlayer(this, ctx, timestamp);
        }

        // Restablecer la opacidad global después de dibujar
        if (playerState.isInvincible || playerState.isDashing || playerState.isPhasing || playerState.rogueBladesActive || auraId) {
            ctx.globalAlpha = 1.0;
        }
    }
}

/**
 * Dibuja un aura etérea que deja un rastro de imágenes fantasmales.
 * @param {CanvasRenderingContext2D} ctx - El contexto del canvas.
 * @param {Player} player - La instancia del jugador.
 * @param {number} timestamp - El timestamp actual para animaciones.
 */
function drawSpectralAura(ctx, player, timestamp) {
    // Dibuja el rastro de "ecos" del jugador
    player.positionHistory.forEach((pos, index) => {
        const opacity = (index / player.positionHistory.length) * 0.3; // Se desvanece
        ctx.globalAlpha = opacity;

        // Dibuja una silueta simplificada del jugador en la posición histórica
        const pX = pos.x + player.width / 2;
        const pY = pos.y + player.height / 2;
        const pulse = 1 + Math.sin(timestamp / 150 + index) * 0.05;
        const radius = (player.width / 2) * pulse;

        const gradient = ctx.createRadialGradient(pX, pY, 0, pX, pY, radius);
        gradient.addColorStop(0, 'rgba(200, 225, 255, 0.8)');
        gradient.addColorStop(1, 'rgba(150, 200, 255, 0)');

        ctx.fillStyle = gradient;
        ctx.beginPath();
        ctx.arc(pX, pY, radius, 0, Math.PI * 2);
        ctx.fill();
    });

    ctx.globalAlpha = 1.0; // Restablecer opacidad
}

/**
 * Dibuja un manto de llamas ondulantes con ascuas ascendentes.
 * @param {CanvasRenderingContext2D} ctx - El contexto del canvas.
 * @param {Player} player - La instancia del jugador.
 * @param {number} timestamp - El timestamp actual para animaciones.
 */
function drawConquerorFlames(ctx, player, timestamp) {
    const pX = player.x + player.width / 2;
    const pY = player.y + player.height;

    // Manto de llamas
    for (let i = 0; i < 10; i++) {
        const angle = (i / 10) * Math.PI * 2;
        const height = 35 + Math.sin(timestamp / 150 + i * 0.5) * 20;
        const width = 8 + Math.cos(timestamp / 100 + i * 0.5) * 4;
        const xOffset = (player.width / 2.5) * Math.cos(angle + timestamp / 400);

        const gradient = ctx.createLinearGradient(pX + xOffset, pY, pX + xOffset, pY - height);
        gradient.addColorStop(0, 'rgba(255, 80, 0, 0.7)');
        gradient.addColorStop(0.7, 'rgba(255, 215, 0, 0.6)');
        gradient.addColorStop(1, 'rgba(255, 255, 150, 0)');
        ctx.fillStyle = gradient;
        ctx.beginPath();
        ctx.ellipse(pX + xOffset, pY - height / 2, width, height, 0, 0, Math.PI * 2);
        ctx.fill();
    }

    // Partículas de ascuas ascendentes
    for (let i = 0; i < 5; i++) {
        const x = pX + (Math.random() - 0.5) * player.width;
        const y = pY - ( (timestamp + i * 200) % 1000 ) / 10; // Ascienden y se reinician
        const size = Math.random() * 2 + 1;
        const opacity = 1 - (y / pY);
        ctx.fillStyle = `rgba(255, 200, 0, ${opacity})`;
        ctx.fillRect(x, y, size, size);
    }
}

/**
 * Dibuja orbes del vacío con arcos de energía crepitante.
 * @param {CanvasRenderingContext2D} ctx - El contexto del canvas.
 * @param {Player} player - La instancia del jugador.
 * @param {number} timestamp - El timestamp actual para animaciones.
 */
function drawVoidEchoes(ctx, player, timestamp) {
    const pX = player.x + player.width / 2;
    const pY = player.y + player.height / 2;

    // 1. Núcleo central pulsante del Vacío
    const corePulse = 1 + Math.sin(timestamp / 200) * 0.15;
    const coreRadius = (player.width / 2) * corePulse;
    const coreGradient = ctx.createRadialGradient(pX, pY, 0, pX, pY, coreRadius);
    coreGradient.addColorStop(0, 'rgba(75, 0, 130, 0.8)'); // Índigo
    coreGradient.addColorStop(0.7, 'rgba(26, 0, 26, 0.6)'); // Púrpura oscuro
    coreGradient.addColorStop(1, 'rgba(0, 0, 0, 0)');
    ctx.fillStyle = coreGradient;
    ctx.beginPath();
    ctx.arc(pX, pY, coreRadius, 0, Math.PI * 2);
    ctx.fill();

    // 2. Aumentamos los orbes orbitales de 3 a 5
    for (let i = 0; i < 5; i++) {
        const angle = (i / 5) * Math.PI * 2 + (timestamp / 800); // Ralentizamos un poco la rotación
        const radius = player.width / 2 + 20 + Math.sin(timestamp / 300 + i) * 5;
        const orbX = pX + Math.cos(angle) * radius;
        const orbY = pY + Math.sin(angle) * radius;

        // Orbe del vacío
        const orbSize = 6; // Hacemos los orbes un poco más pequeños para que no saturen
        const gradient = ctx.createRadialGradient(orbX, orbY, 0, orbX, orbY, orbSize);
        gradient.addColorStop(0, '#DA70D6'); // Orquídea
        gradient.addColorStop(0.5, '#9400D3'); // Violeta Oscuro
        gradient.addColorStop(1, 'rgba(75, 0, 130, 0)'); // Índigo transparente
        ctx.fillStyle = gradient;
        ctx.beginPath();
        ctx.arc(orbX, orbY, orbSize, 0, Math.PI * 2);
        ctx.fill();

        // Arcos de energía crepitante hacia el jugador
        ctx.strokeStyle = `rgba(218, 112, 214, ${0.3 + Math.random() * 0.4})`; // Orquídea con opacidad variable
        ctx.lineWidth = 1.5;
        ctx.beginPath();
        ctx.moveTo(orbX, orbY);
        // Punto de control aleatorio para curvar el arco
        const controlX = pX + (Math.random() - 0.5) * 30;
        const controlY = pY + (Math.random() - 0.5) * 30;
        ctx.quadraticCurveTo(controlX, controlY, pX, pY);
        ctx.stroke();
    }
}

function activateDash(playerIndex) {
    const pState = gameState.players[playerIndex];
    if (!pState || pState.dashCooldown > 0 || pState.isDashing) return;

    pState.isDashing = true;
    pState.isInvincible = true; // Invencible durante el dash
    pState.dashTimer = DASH_DURATION;
    pState.invincibilityTimer = Math.max(pState.invincibilityTimer, DASH_DURATION); // Extiende la invencibilidad
    pState.dashCooldown = DASH_COOLDOWN;
    // Sonido de dash
    // soundManager.play('dash');
}

class SpectralBlade extends GameObject {
    constructor(player, angleOffset) {
        // La posición inicial no importa, se recalcula cada frame.
        super(0, 0, 12, 0); // Un poco más pequeños para que 5 no saturen tanto
        this.player = player;
        this.angleOffset = angleOffset;
        this.type = 'spectral-blade';
        this.rotationAngle = 0;
        this.currentRotationSpeed = 150; // Velocidad de rotación inicial (más alto es más lento)
        this.maxRotationSpeed = 40; // Velocidad máxima de rotación (más bajo es más rápido)
        this.acceleration = 0.5; // Cuánto se acelera en cada frame
    }

    update(deltaTime, timestamp) {
        const playerCenterX = this.player.x + this.player.width / 2;
        const playerCenterY = this.player.y + this.player.height / 2;

        // Acelera la velocidad de rotación gradualmente
        if (this.currentRotationSpeed > this.maxRotationSpeed) {
            this.currentRotationSpeed -= this.acceleration * (deltaTime / 16.67);
        }

        // Órbita circular alrededor del jugador
        this.rotationAngle = (timestamp / this.currentRotationSpeed) + this.angleOffset;
        this.x = playerCenterX + Math.cos(this.rotationAngle) * ROGUE_BLADES_RADIUS;
        this.y = playerCenterY + Math.sin(this.rotationAngle) * ROGUE_BLADES_RADIUS;
    }

    draw(ctx) {
        // El shuriken gira sobre su propio eje a medida que orbita
        const selfRotation = this.rotationAngle * 3;
        drawShuriken(this.x, this.y, this.size, selfRotation);
    }
}

class Pet extends GameObject {
    constructor(player) {
        super(player.x, player.y - 50, 10, 0);
        this.owner = player;
        this.type = 'pet';
        this.angle = 0;
        this.orbitDistance = 60;
        this.cooldown = 0; // Cooldown after saving the player
        this.maxCooldown = 20000; // 20 segundos de cooldown
    }

    update(deltaTime, timestamp) {
        if (this.cooldown > 0) {
            this.cooldown -= deltaTime;
            return;
        }
        this.angle += 0.03 * (deltaTime / 16.67);
        this.x = this.owner.x + this.owner.width / 2 + Math.cos(this.angle) * this.orbitDistance;
        this.y = this.owner.y + this.owner.height / 2 + Math.sin(this.angle) * this.orbitDistance / 2; // Órbita elíptica
    }

    draw(ctx, timestamp) {
        if (this.cooldown > 0) return; // No se dibuja si está en cooldown
        drawGuardianWisp(this.x, this.y, this.size, timestamp);
    }
}
// =================================
//      GAME STATE VARIABLES
// =================================

function createPlayerState(playerIndex, isMultiplayer) {
    const x = isMultiplayer 
        ? (playerIndex === 0 ? canvas.width / 3 - 25 : canvas.width * 2 / 3 - 25)
        : canvas.width / 2 - 25;

    return {
        instance: new Player(x, canvas.height - 60, 50, 50, 7, playerIndex),
        selectedChar: 'elf',
        baseSpeed: 7,
        lives: 3,
        shields: 0,
        skillActive: false,
        skillTimer: 0,
        isInvincible: false,
        invincibilityTimer: 0,
        lastShotTime: 0,
        // Habilidades especiales
        isPhasing: false,
        phaseTimer: 0,
        phaseCooldown: 0,
        rogueBladesActive: false,
        rogueBladesTimer: 0,
        rogueBladesCooldown: 0,
        // Dash state for the fox pet
        lastMoveKey: null,
        lastMoveKeyTime: 0,
        isDashing: false,
        dashTimer: 0,
        dashCooldown: 0,
        rogueAbilityChoice: getPermanentSaveData().rogueAbilityChoice || 'blades', // 'blades' o 'pulse'

    };
}

function getInitialGameState() {
    return {
        running: true,
        paused: false,
        victory: false,
        levelsCompleted: 0,
        currentLevel: 1,
        isMultiplayer: false,
        
        // Score
        score: 0,
        totalScore: 0,
        totalBossBonus: 0,
        comboCount: 0,
        bossKills: {}, // Para rastrear las muertes de jefes
        comboTimer: 0,
        scoreMultiplier: 1,
        newHighScoreAchieved: false,
        coins: 0, // Vuelve a 0
        gloryEchoes: 0, // Nueva moneda para skins
        spectralDiamonds: 0, // Moneda para comprar la mascota
        equippedAuras: {}, // Mapeo de: { charId: auraId }
        equippedPet: null, // ID de la mascota equipada
        achievements: {}, // Para rastrear logros desbloqueados
        unlockedCoinAchievements: {}, // Para los nuevos logros de monedas
        totalEnemiesDestroyed: 0, // Contador permanente de enemigos
        totalCoinsSpent: 0, // Contador permanente de fragmentos gastados
        enemiesDestroyedThisRun: 0, // Contador para logros

        players: [createPlayerState(0, false)], // Start with one player, single player mode by default

        // Level state
        rockSpeed: 1,
        lastSpeedIncreaseScore: 0, // Para el aumento progresivo de velocidad
        bossDefeated: false,
        isTransitioning: false,
        damageTakenThisLevel: false, // Para el logro "Intocable"
        bossWarningActive: false,
        bossWarningTimer: 0,
        bossToSpawn: 0,
        boss: null,
        message: '',
        countdown: 0,
        messageTimer: 0,
    };
}

let gameState = getInitialGameState();

// Arrays de objetos del juego
let gameObjects = [];
let playerProjectiles = []; // Array unificado para proyectiles del jugador
let groundSpikes = [];
let meteorTargets = [];
let stars = [];
let explosions = [];
let fireballs = [];
let unlockedEnemyTiers = [];
let spectralBlades = [];

let dashParticles = [];
let floatingTexts = []; // Declaración de la variable movida aquí

function drawFloatingTexts(ctx) { // Definición de la función movida aquí
    floatingTexts.forEach(ft => {
        ctx.save();
        ctx.textAlign = 'center';
        ctx.font = ft.font || 'bold 20px Arial';
        
        // Usar el color definido en el objeto, con fallback al color de combo
        const color = ft.color || '255, 71, 87'; // RGB para el rojo del combo

        ctx.fillStyle = `rgba(${color}, ${ft.opacity})`;
        ctx.shadowColor = `rgba(${color}, ${ft.opacity})`;
        ctx.shadowBlur = 10;
        ctx.fillText(ft.text, ft.x, ft.y);
        ctx.restore();
    });
}

function showPlayerNotification(text, playerIndex = 0, color = '46, 204, 113') { // Verde por defecto
    const player = gameState.players[playerIndex]?.instance;
    if (!player) return;
    floatingTexts.push({ text, color, x: player.x + player.width / 2, y: player.y, lifeTimer: 2000, vy: -1, opacity: 1, font: 'bold 18px "Cinzel", serif' });
}

function updateFloatingTexts(deltaTime) {
    for (let i = floatingTexts.length - 1; i >= 0; i--) {
        const ft = floatingTexts[i];
        ft.y += ft.vy * (deltaTime / 16.67);
        ft.lifeTimer -= deltaTime;
        if (ft.lifeTimer <= 0) {
            floatingTexts.splice(i, 1);
        } else {
            ft.opacity = ft.lifeTimer / 1000; // Fade out over 1 second
        }
    }
}

function createDashParticle(player) {
    dashParticles.push({
        x: player.x + player.width / 2 + (Math.random() - 0.5) * player.width,
        y: player.y + player.height / 2 + (Math.random() - 0.5) * player.height,
        size: Math.random() * 3 + 1,
        life: 200, // ms
        maxLife: 200,
    });
}

function updateAndDrawDashParticles(deltaTime, ctx) {
    for (let i = dashParticles.length - 1; i >= 0; i--) {
        const p = dashParticles[i];
        p.life -= deltaTime;
        if (p.life <= 0) {
            dashParticles.splice(i, 1);
        } else {
            ctx.fillStyle = `rgba(255, 255, 255, ${p.life / p.maxLife})`;
            ctx.fillRect(p.x, p.y, p.size, p.size);
        }
    }
}
let backgroundParticles = []; // Para brasas, niebla, etc.

// Temporizadores para la aparición de objetos
let mineSpawnTimer = 0;
let specialRockSpawnTimer = 0;
let blueRockSpawnTimer = 0;
let dangerRockSpawnTimer = 0;
let corruptedRockSpawnTimer = 0;
let powerUpSpawnTimer = 0;
let unlockedPowerUps = [];

// ========== GESTOR DE SONIDO ==========
const soundManager = {
    sounds: {},
    load: function(name, path) {
        this.sounds[name] = new Audio(path);
        this.sounds[name].preload = 'auto';
    },
    play: function(name) {
        if (this.sounds[name]) {
            // Clonamos el nodo de audio para permitir que el mismo sonido se reproduzca varias veces simultáneamente (ej. disparos rápidos)
            const sound = this.sounds[name].cloneNode();
            sound.play().catch(e => console.error(`No se pudo reproducir el sonido: ${name}`, e));
        }
    }
};

// ========== SISTEMA DE LOGROS (MISIONES) ==========
const ACHIEVEMENTS = {
    // ID del logro: { nombre, descripción, recompensa }
    'score_10k': { name: "Puntaje Notable", desc: "Alcanza una puntuación total de 10,000.", reward: { glory: 50 } },
    'score_50k': { name: "Puntuación Legendaria", desc: "Alcanza una puntuación total de 50,000.", reward: { glory: 150 } },
    'combo_50': { name: "Frenesí de Combos", desc: "Alcanza un combo de 50x en una partida.", reward: { glory: 75 } },
    'combo_25': { name: "Maestro del Combo", desc: "Alcanza un combo de 25x en una partida.", reward: { glory: 25 } },
    'combo_100': { name: "Maestría de Combos", desc: "Alcanza un combo de 100x en una partida.", reward: { glory: 200 } },
    'defeat_boss1': { name: "Domador de Llamas", desc: "Derrota al Dragón Infernal.", reward: { glory: 100 } },
    'defeat_boss2': { name: "Caminante de Sombras", desc: "Derrota al Dragón de las Sombras.", reward: { glory: 150 } },
    'defeat_boss3': { name: "Rompecristales", desc: "Derrota al Gólem de Cristal.", reward: { glory: 200 } },
    'defeat_boss4': { name: "Conquistador del Vacío", desc: "Derrota a la Sierpe del Vacío.", reward: { glory: 250 } },
    'defeat_boss5': { name: "Salvador de Aethel", desc: "Derrota a la Aberración del Vacío.", reward: { glory: 500 } },
    'unlock_all_chars': { name: "Líder de la Resistencia", desc: "Desbloquea a todos los héroes.", reward: { glory: 300 } },
    'no_hit_boss': { name: "Intocable", desc: "Derrota a un jefe sin recibir daño en ese nivel.", reward: { glory: 150 } },
    'shop_first_upgrade': { name: "Mejorando el Arsenal", desc: "Compra tu primera mejora permanente en la tienda.", reward: { glory: 20 } },
    'max_upgrade': { name: "Arsenales al Máximo", desc: "Lleva cualquier mejora permanente a su nivel máximo.", reward: { glory: 100 } },
    'buy_pet': { name: "Amigo Fiel", desc: "Adquiere tu primera mascota de prestigio.", reward: { glory: 50 } },
    'kill_boss1_10': { name: "Cazador Infernal", desc: "Derrota al Dragón Infernal 10 veces.", reward: { glory: 200 } },
    'kill_boss2_10': { name: "Exterminador de Sombras", desc: "Derrota al Dragón de las Sombras 10 veces.", reward: { glory: 250 } },
    'kill_boss3_10': { name: "Pulverizador de Cristal", desc: "Derrota al Gólem de Cristal 10 veces.", reward: { glory: 300 } },
    'kill_boss4_10': { name: "Azote del Vacío", desc: "Derrota a la Sierpe del Vacío 10 veces.", reward: { glory: 350 } },
    'kill_boss5_10': { name: "Guardián de Aethel", desc: "Derrota a la Aberración del Vacío 10 veces.", reward: { glory: 600 } },
    'destroy_total_500': { name: "Exterminador de Plagas", desc: "Destruye 500 enemigos en total.", reward: { glory: 100 } },
    'destroy_total_1000': { name: "Azote Colosal", desc: "Destruye 1,000 enemigos en total.", reward: { glory: 250 } },
    'spend_coins_50k': { name: "Gran Inversor", desc: "Gasta 50,000 Fragmentos Colosales en total.", reward: { glory: 150 } },
};

function checkAchievement(id) {
    if (gameState.achievements[id]) return; // Ya desbloqueado

    const achievement = ACHIEVEMENTS[id];
    if (!achievement) return;

    // Otorgar recompensa
    if (achievement.reward.glory) {
        gameState.gloryEchoes += achievement.reward.glory;
    }

    // Marcar como desbloqueado
    gameState.achievements[id] = { unlocked: true, date: new Date().toLocaleDateString() };
    
    // Mostrar notificación
    const toast = document.getElementById('achievement-toast');
    toast.innerHTML = `🏆 ¡Misión Cumplida!<br>${achievement.name}`;
    toast.className = "toast show";
    setTimeout(() => { toast.className = toast.className.replace("show", ""); }, 3000);

    saveGame(); // Guardar el progreso de los logros
}

// ========== SISTEMA DE LOGROS DE MONEDAS (NUEVO) ==========
const COIN_ACHIEVEMENTS = {
    'destroy_10': { name: "Primeros Pasos", desc: "Destruye 10 enemigos en una partida.", reward: 100, condition: (state) => state.enemiesDestroyedThisRun >= 10 },
    'destroy_100': { name: "Limpieza de Plagas", desc: "Destruye 100 enemigos en una partida.", reward: 500, condition: (state) => state.enemiesDestroyedThisRun >= 100 },
    'collect_50': { name: "Avaricia Inicial", desc: "Recoge 50 Fragmentos en una partida.", reward: 150, condition: (state) => state.coins >= 50 },
    'collect_250': { name: "Fiebre del Oro", desc: "Recoge 250 Fragmentos en una partida.", reward: 750, condition: (state) => state.coins >= 250 },
    'combo_30': { name: "Racha Caliente", desc: "Alcanza un combo de 30x.", reward: 300, condition: (state) => state.comboCount >= 30 },
    'combo_100': { name: "Frenesí Imparable", desc: "Alcanza un combo de 100x.", reward: 2000, condition: (state) => state.comboCount >= 100 },
    'chain_reaction_3': { name: "Reacción en Cadena", desc: "Destruye 3 enemigos con una sola explosión de mina.", reward: 400, condition: (state, data) => data?.enemiesInExplosion >= 3 },
    'no_hit_level': { name: "Intocable", desc: "Completa un nivel sin recibir daño.", reward: 1500, condition: (state) => !state.damageTakenThisLevel && state.bossDefeated },
    'total_coins_50k': { name: "Millonario Colosal", desc: "Acumula 50,000 Fragmentos en total.", reward: 5000, condition: (state) => (parseInt(localStorage.getItem('colossalCoins') || '0', 10)) >= 50000 },
};

function checkCoinAchievement(id, data = {}) {
    if (gameState.unlockedCoinAchievements[id]) return;
    const achievement = COIN_ACHIEVEMENTS[id];
    if (achievement && achievement.condition(gameState, data)) {
        gameState.coins += achievement.reward;
        gameState.unlockedCoinAchievements[id] = { unlocked: true, date: new Date().toLocaleDateString() };
        const toast = document.getElementById('coin-achievement-toast');
        toast.innerHTML = `🏆 ¡Logro Desbloqueado!<br>${achievement.name} (+${achievement.reward} 🪙)`;
        toast.className = "toast coin-toast show";
        setTimeout(() => { toast.className = toast.className.replace("show", ""); }, 3000);
        saveGame();
    }
}

// ========== DEFINICIÓN DE ARTÍCULOS DE LA TIENDA ==========
const shopItems = {
    consumables: [
        {
            id: 'consumable_life',
            name: 'Vida Adicional',
            desc: 'Empieza tu próxima partida con una vida extra.',
            price: 2500,
            icon: '❤️',
            effect: (state) => { state.players.forEach(p => { if(p) p.lives++; }); }
        },
        {
            id: 'consumable_shield',
            name: 'Escudo Inicial',
            desc: 'Empieza tu próxima partida con un escudo.',
            price: 1500,
            icon: '🛡️',
            effect: (state) => { state.players.forEach(p => { if(p) p.shields++; }); }
        },
    ],
    upgrades: [
        {
            id: 'perm_firerate',
            name: 'Cadencia de Fuego',
            desc: 'Aumenta permanentemente la velocidad de disparo un 5% por nivel.',
            basePrice: 5000,
            maxLevel: 5,
            icon: '🔥',
            effect: (state, level) => { /* El efecto se aplica en getFireRateMultiplier */ }
        },
        {
            id: 'perm_powerup',
            name: 'Duración de Poder',
            desc: 'Aumenta permanentemente la duración de los power-ups un 10% por nivel.',
            basePrice: 4000,
            maxLevel: 5,
            icon: '⏱️',
            effect: (state, level) => { /* El efecto se aplica en getSkillDurationMultiplier */ }
        },
        {
            id: 'perm_start_coins',
            name: 'Bolsa de Coloso',
            desc: 'Empieza cada partida con 50 Fragmentos adicionales por nivel.',
            basePrice: 10000,
            maxLevel: 10,
            icon: '💰',
            effect: (state, level) => { state.coins += 50 * level; }
        },
        {
            id: 'buy_diamond',
            name: 'Intercambio Espectral',
            desc: 'Intercambia 10,000 Fragmentos por 1 Diamante Espectral.',
            price: 5000,
            icon: '💎',
            effect: (state) => { state.spectralDiamonds++; }
        }
    ],
    prestige: [ // Nueva categoría para Ecos de Gloria
        { id: 'spectral_aura', name: 'Aura Espectral', desc: 'Un aura de poder puro que emana del héroe.', price: 2000, currency: 'gloryEchoes', icon: '✨' },
        { id: 'conqueror_flames', name: 'Llamas del Conquistador', desc: 'Un aura llameante que arde con la furia de la victoria.', price: 3500, currency: 'gloryEchoes', icon: '🔥' },
        { id: 'void_echoes', name: 'Ecos del Vacío', desc: 'Fragmentos de oscuridad giran alrededor del portador.', price: 5000, currency: 'gloryEchoes', icon: '🌀' },
    ],
    special: [ // Renombrado a "Tesoros" en el HTML
        { id: 'pet_wisp', name: 'Mascota: Wisp Guardián', desc: 'Un fiel compañero que tiene una pequeña probabilidad de anular un golpe mortal.', price: 25, currency: 'spectralDiamonds', icon: '👻' },
        { id: 'pet_fox', name: 'Mascota: Zorro Veloz', desc: 'Otorga una habilidad de dash para esquivar peligros.', price: 50, currency: 'spectralDiamonds', icon: '🦊' }
    ],
};

class SwiftfootFox extends GameObject {
    constructor(player) {
        super(player.x, player.y - 50, 12, 0);
        this.owner = player;
        this.type = 'pet_fox';
    }
    update(deltaTime, timestamp) {
        this.x = this.owner.x + this.owner.width / 2 - 40;
        this.y = this.owner.y + this.owner.height;
    }
    draw(ctx, timestamp) { drawSwiftfootFox(this.x, this.y, this.size, timestamp); }
}

function addScore(points, x, y) {
    gameState.score += Math.round(points * gameState.scoreMultiplier);
}

function increaseCombo(x, y) {
    gameState.comboCount++;
    gameState.comboTimer = COMBO_DURATION;
    gameState.scoreMultiplier = 1 + Math.floor(gameState.comboCount / 10) * 0.5;

    if (gameState.comboCount > 2 && x !== undefined && y !== undefined) {
        floatingTexts.push({
            text: `x${gameState.comboCount} Combo!`,
            x: x, y: y,
            lifeTimer: 1000, vy: -1, opacity: 1
        });
    }

    // Comprobar logros de combo
    if (gameState.comboCount >= 25) checkAchievement('combo_25');
    if (gameState.comboCount >= 50) checkAchievement('combo_50');
    if (gameState.comboCount >= 100) checkAchievement('combo_100');
}

let purchasedUpgrades = JSON.parse(localStorage.getItem('purchasedUpgrades')) || {}; // Ahora es un objeto
let purchasedConsumables = JSON.parse(localStorage.getItem('purchasedConsumables')) || [];
let purchasedSpecial = JSON.parse(localStorage.getItem('purchasedSpecial')) || [];
let activePet2 = null;
let activePet = null;

function applyPermanentUpgrades(state) {
    for (const upgradeId in purchasedUpgrades) {
        const level = purchasedUpgrades[upgradeId] || 0;
        const upgrade = shopItems.upgrades.find(item => item.id === upgradeId);
        if (upgrade && upgrade.effect && !upgrade.id.startsWith('buy_diamond')) {
            upgrade.effect(state, level);
        }
    }
}

function setupActivePet() {
    // Clear existing pets first
    activePet = null;
    activePet2 = null;

    const createPetForPlayer = (playerIndex) => {
        if (!gameState.players[playerIndex] || !gameState.equippedPet) return null;

        let petInstance = null;
        if (gameState.equippedPet === 'pet_wisp') {
            petInstance = new Pet(gameState.players[playerIndex].instance);
        } else if (gameState.equippedPet === 'pet_fox') {
            petInstance = new SwiftfootFox(gameState.players[playerIndex].instance);
        }
        return petInstance;
    };
    
    
    gameState.players.forEach((pState, index) => { if(pState) { index === 0 ? activePet = createPetForPlayer(0) : activePet2 = createPetForPlayer(1); }});
}

function applyConsumables(state) {
    purchasedConsumables.forEach(consumableId => {
        const consumable = shopItems.consumables.find(item => item.id === consumableId); // This needs to be applied per-player
        if (consumable && consumable.effect) {
            consumable.effect(state);
        }
    });
    purchasedConsumables = []; // Los consumibles se usan y se eliminan
}

function getFireRateMultiplier() {
    let multiplier = 1.0;
    if (purchasedUpgrades['perm_firerate']) multiplier *= (1 + 0.05 * purchasedUpgrades['perm_firerate']);
    // Añadir más mejoras aquí
    return multiplier;
}

function getSkillDurationMultiplier() {
    let multiplier = 1.0;
    if (purchasedUpgrades['perm_powerup']) multiplier *= (1 + 0.10 * purchasedUpgrades['perm_powerup']);
    // Añadir más mejoras aquí
    return multiplier;
}

function saveShopProgress() {
    localStorage.setItem('colossalCoins', gameState.coins.toString());
    localStorage.setItem('purchasedUpgrades', JSON.stringify(purchasedUpgrades));
    localStorage.setItem('spectralDiamonds', gameState.spectralDiamonds.toString());
    localStorage.setItem('gloryEchoes', gameState.gloryEchoes.toString());
    localStorage.setItem('purchasedConsumables', JSON.stringify(purchasedConsumables));
    localStorage.setItem('purchasedSpecial', JSON.stringify(purchasedSpecial));
    localStorage.setItem('equippedAuras', JSON.stringify(gameState.equippedAuras));
    localStorage.setItem('achievements', JSON.stringify(gameState.achievements));
    localStorage.setItem('unlockedCoinAchievements', JSON.stringify(gameState.unlockedCoinAchievements));
}

function loadShopProgress() {
    gameState.coins = parseInt(localStorage.getItem('colossalCoins') || '0', 10);
    gameState.spectralDiamonds = parseInt(localStorage.getItem('spectralDiamonds') || '0', 10);
    gameState.gloryEchoes = parseInt(localStorage.getItem('gloryEchoes') || '0', 10);
    purchasedUpgrades = JSON.parse(localStorage.getItem('purchasedUpgrades') || '{}');
    purchasedConsumables = JSON.parse(localStorage.getItem('purchasedConsumables') || '[]');
    purchasedSpecial = JSON.parse(localStorage.getItem('purchasedSpecial') || '[]');
    gameState.equippedAuras = JSON.parse(localStorage.getItem('equippedAuras') || '{}');
    gameState.achievements = JSON.parse(localStorage.getItem('achievements') || '{}');
    gameState.unlockedCoinAchievements = JSON.parse(localStorage.getItem('unlockedCoinAchievements') || '{}');
    applyPermanentUpgrades(gameState);
    setupActivePet();
}

class Mine extends GameObject {
    constructor(x, y, size, speed, directionX, directionY) {
        super(x, y, size, speed, directionX, directionY);
        this.type = 'explosive';
    }

    draw(ctx, timestamp) {
        drawMine(this.x, this.y, this.size, timestamp);
    }
}

class ShadowSpike extends GameObject {
    constructor(x, y, size, speed, directionX, directionY) {
        super(x, y, size, speed, directionX, directionY);
        this.type = 'shadow-spike';
        this.damage = 1;
        this.rotation = Math.atan2(directionY, directionX) + Math.PI / 2;
    }

    draw(ctx, timestamp) {
        drawShadowSpike(this.x, this.y, this.size, this.rotation);
    }
}

class FloatingCrystal extends GameObject {
    constructor(x, y, size, speed, directionX, directionY) {
        super(x, y, size, speed, directionX, directionY);
        this.type = 'floating-crystal';
        this.damage = 1;
    }
    
    update(deltaTime) {
        super.update(deltaTime);
        // Add some erratic sine wave movement
        const time = performance.now() / 500;
        this.x += Math.sin(time * this.speed) * 0.5;
    }

    draw(ctx, timestamp) {
        drawFloatingCrystal(this.x, this.y, this.size, timestamp);
    }
}

class VoidFragment extends GameObject {
    constructor(x, y, size, speed, directionX, directionY) {
        super(x, y, size, speed, directionX, directionY);
        this.type = 'void-fragment';
        this.damage = 2; // Más peligrosos que los enemigos comunes
        this.lifeTime = 6000; // Duran 6 segundos en pantalla
        this.changeDirectionTimer = 500; // Cambian de dirección cada 0.5s
    }

    update(deltaTime) {
        this.lifeTime -= deltaTime;
        this.changeDirectionTimer -= deltaTime;

        // Lógica de movimiento caótico
        if (this.changeDirectionTimer <= 0) {
            this.directionX = (Math.random() - 0.5) * 2; // Valor aleatorio entre -1 y 1
            this.changeDirectionTimer = Math.random() * 400 + 200; // Cambia de nuevo en 0.2-0.6s
        }

        super.update(deltaTime); // Aplica el movimiento base

        if (this.lifeTime <= 0) {
            this.toBeRemoved = true;
        }
    }

    draw(ctx, timestamp) {
        drawVoidFragment(this.x, this.y, this.size, timestamp);
    }
}

class VoidLeech extends GameObject {
    constructor(x, y, size, speed, directionX, directionY) {
        super(x, y, size, speed, directionX, directionY);
        this.type = 'void-leech';
        this.damage = 1;
        this.homingStrength = 0.01; // Weaker homing than VoidOrb
        this.isHoming = true; // Habilitar el seguimiento por defecto
    }

    update(deltaTime) {
        // Slight homing towards player
        const target = getTargetPlayer();
        if (!target) return; // No target, do nothing.
        const speedFactor = deltaTime / 16.67;
        const angleToPlayer = Math.atan2((target.y + target.height / 2) - this.y, (target.x + target.width / 2) - this.x);
        const currentAngle = Math.atan2(this.directionY, this.directionX);
        
        let angleDiff = angleToPlayer - currentAngle;
        while (angleDiff > Math.PI) angleDiff -= 2 * Math.PI;
        while (angleDiff < -Math.PI) angleDiff += 2 * Math.PI;

        // Reduce homing strength as the leech gets closer to the player's vertical position.
        // This makes them "commit" to a path, allowing for dodges.
        const distToPlayerY = (target.y + target.height / 2) - this.y;
        let effectiveHoming = this.homingStrength;
        if (this.y > target.y + target.height / 2) {
            this.isHoming = false; // Dejar de seguir una vez que sobrepasa al jugador
        }

        if (!this.isHoming) { effectiveHoming = 0; }

        const newAngle = currentAngle + angleDiff * effectiveHoming;
        this.directionX = Math.cos(newAngle);
        this.directionY = Math.sin(newAngle);

        this.x += this.directionX * this.speed * speedFactor;
        this.y += this.directionY * this.speed * speedFactor;

        if (this.y > canvas.height + this.size) {
            this.toBeRemoved = true;
        }
    }

    draw(ctx, timestamp) {
        drawVoidLeech(this.x, this.y, this.size, timestamp);
    }
}

class VoidLashProjectile extends GameObject {
    constructor(directionX) {
        const speed = 12 + Math.random() * 5; // Velocidad variable
        const x = directionX > 0 ? -30 : canvas.width + 30; // Empieza fuera de la pantalla
        super(x, canvas.height / 2, 15, 0, directionX, 0); // y es el centro, el ancho es 15
        this.height = canvas.height; // Ocupa toda la altura
        this.type = 'void-lash-projectile';
        this.damage = 2; // Daño reducido ya que es más grande
        this.maxSpeed = speed;
        this.acceleration = 0.8; // Aceleración un poco más rápida
        this.stopping = false;
        this.fadeTimer = 200; // Tiempo para desvanecerse
        this.maxFadeTime = 200;
    }

    update(deltaTime) {
        const speedFactor = deltaTime / 16.67;
        const speedMultiplier = getSpeedMultiplier();

        // Si está frenando, reduce la velocidad y el temporizador de desvanecimiento
        if (this.stopping) {
            this.speed *= 0.9; // Frena rápidamente
            this.fadeTimer -= deltaTime;
            if (this.fadeTimer <= 0) {
                this.toBeRemoved = true;
            }
        } else {
            // Acelera suavemente hasta su velocidad máxima
            if (this.speed < this.maxSpeed) {
                this.speed += this.acceleration * speedFactor;
            }
            this.x += this.directionX * this.speed * speedMultiplier * speedFactor;

            // Comprueba si ha llegado al centro para empezar a frenar
            const middle = canvas.width / 2;
            if ((this.directionX > 0 && this.x >= middle) || (this.directionX < 0 && this.x <= middle)) {
                this.x = middle; // Clavarlo en el medio
                this.stopping = true;
            }
        }
    }

    draw(ctx) {
        // Dibuja el látigo con un efecto de desvanecimiento si está frenando
        const alpha = this.stopping ? (this.fadeTimer / this.maxFadeTime) : 0.9;
        drawVoidLashProjectile(this.x, this.y, this.size, this.height, alpha);
    }
}

class Coin extends GameObject {
    constructor(x, y, value) {
        super(x, y, 8, 2, (Math.random() - 0.5) * 2, -3); // Sale disparada hacia arriba y a los lados
        this.type = 'coin';
        this.value = value;
        this.gravity = 0.2;
        this.bounces = 0;
        this.maxBounces = 1;
        this.lifeTimer = 5000; // 5 segundos para recogerla
    }

    update(deltaTime) {
        const speedFactor = deltaTime / 16.67;
        this.directionY += this.gravity * speedFactor; // Aplicar gravedad
        this.x += this.directionX * this.speed * speedFactor;
        this.y += this.directionY * this.speed * speedFactor;

        // Rebote en el suelo
        if (this.y + this.size > canvas.height && this.bounces < this.maxBounces) {
            this.y = canvas.height - this.size;
            this.directionY *= -0.5; // Pierde energía al rebotar
            this.directionX *= 0.8;
            this.bounces++;
        }

        this.lifeTimer -= deltaTime;
        if (this.lifeTimer <= 0) this.toBeRemoved = true;
    }

    draw(ctx, timestamp) {
        drawCoin(this.x, this.y, this.size, timestamp);
    }
}

class VoidSpitter extends GameObject {
    constructor(x, y, size, speed) {
        super(x, y, size, speed, 0, 1); // Se mueve recto hacia abajo
        this.type = 'void-spitter';
        this.damage = 2; // Daño por colisión
        this.shootCooldown = 2500; // Dispara cada 2.5 segundos
        this.shootTimer = Math.random() * 2500; // Cooldown inicial aleatorio
        this.hitsRequired = 3;
        this.hits = 0;
    }

    update(deltaTime) {
        super.update(deltaTime);

        this.shootTimer -= deltaTime;
        if (this.shootTimer <= 0 && this.y > 0) { // No dispara si está fuera de la pantalla
            this.shoot();
            this.shootTimer = this.shootCooldown;
        }
    }

    shoot() {
        const projectileSpeed = 2.5;
        const projectileSize = 8;
        // Dispara recto hacia abajo
        const newSpit = new VoidSpit(this.x, this.y + this.size, projectileSize, projectileSpeed, 0, 1);
        gameObjects.push(newSpit);
    }

    draw(ctx, timestamp) {
        drawVoidSpitter(this.x, this.y, this.size, timestamp, this.hits);
        if (this.hitFlashTimer > 0) {
            ctx.fillStyle = 'rgba(255, 255, 255, 0.5)';
            ctx.beginPath();
            ctx.arc(this.x, this.y, this.size, 0, Math.PI * 2);
            ctx.fill();
        }
    }
}

class VoidSpit extends GameObject {
    constructor(x, y, size, speed, directionX, directionY) {
        super(x, y, size, speed, directionX, directionY);
        this.type = 'void-spit';
        this.damage = 1;
    }

    draw(ctx, timestamp) {
        drawVoidSpit(this.x, this.y, this.size, timestamp);
    }
}

class SpecialRock extends GameObject {
    constructor(x, y, size, speed, directionX, directionY) {
        super(x, y, size, speed, directionX, directionY);
        this.type = 'special-rock';
        this.hitsRequired = 3;
        this.hits = 0;
        this.damage = 1; // Daño que hace al jugador si choca
    }

    draw(ctx, timestamp) {
        drawSpecialRock(this.x, this.y, this.size, this.hitsRequired - this.hits);
        if (this.hitFlashTimer > 0) {
            ctx.fillStyle = 'rgba(255, 255, 255, 0.5)';
            ctx.beginPath();
            ctx.arc(this.x, this.y, this.size, 0, Math.PI * 2);
            ctx.fill();
        }
    }
}

class BlueRock extends GameObject {
    constructor(x, y, size, speed, directionX, directionY) {
        super(x, y, size, speed, directionX, directionY);
        this.type = 'triple-shot';
    }

    draw(ctx, timestamp) {
        drawBlueRock(this.x, this.y, this.size);
    }
}

class DangerRock extends GameObject {
    constructor(x, y, size, speed, directionX, directionY) {
        super(x, y, size, speed, directionX, directionY);
        this.type = 'double-damage';
        this.damage = 2;
    }

    draw(ctx, timestamp) {
        drawDangerRock(this.x, this.y, this.size);
    }
}

class CorruptedRock extends GameObject {
    constructor(x, y, size, speed, directionX, directionY, damage) {
        super(x, y, size, speed, directionX, directionY);
        this.type = 'corrupted';
        this.damage = damage;
        this.hitsRequired = 2;
        this.hits = 0;
    }

    draw(ctx, timestamp) {
        // Pasamos los golpes actuales para que el dibujo pueda reflejar el daño.
        drawCorruptedRock(this.x, this.y, this.size, this.damage, timestamp, this.hits);
        if (this.hitFlashTimer > 0) {
            ctx.fillStyle = 'rgba(255, 255, 255, 0.5)';
            ctx.beginPath();
            ctx.arc(this.x, this.y, this.size, 0, Math.PI * 2);
            ctx.fill();
        }
    }
}

class NovaCrystal extends GameObject {
    constructor(x, y, size, speed, directionX, directionY) {
        super(x, y, size, speed, directionX, directionY);
        this.type = 'nova-crystal';
    }

    draw(ctx, timestamp) {
        drawNovaCrystal(this.x, this.y, this.size, timestamp);
    }
}

class SlowPowerUp extends GameObject {
    constructor(x, y, size, speed, directionX, directionY) {
        super(x, y, size, speed, directionX, directionY);
        this.type = 'slow-motion';
    }

    draw(ctx, timestamp) {
        drawSlowPowerUp(this.x, this.y, this.size, timestamp);
    }
}

class Meteor extends GameObject {
    constructor(x, y, size, speed, directionX, directionY) {
        super(x, y, size, speed, directionX, directionY);
        this.type = 'meteor';
        this.damage = 2;
    }

    draw(ctx, timestamp) {
        drawMeteor(this.x, this.y, this.size);
    }
}

class PlayerFireball {
    constructor(x, y, speed, angle = 0) {
        this.x = x;
        this.y = y;
        this.speed = speed;
        this.angle = angle;
        this.size = 12;
        this.toBeRemoved = false;
        this.type = 'player-fireball'; // Para la detección de colisiones
    }

    update(deltaTime) {
        const speedFactor = deltaTime / 16.67;
        // Lógica de movimiento con ángulo, igual que las flechas
        this.x += Math.sin(this.angle) * this.speed * speedFactor;
        this.y -= Math.cos(this.angle) * this.speed * speedFactor;

        if (this.y < 0 || this.x < 0 || this.x > canvas.width) {
            this.toBeRemoved = true;
        }
    }

    draw(ctx) {
        // Reutilizamos el dibujo de la bola de fuego del jefe, pero podríamos darle un color distinto
        // Para este caso, usaremos el mismo para que el jugador sienta que usa el poder del jefe.
        drawFireball(this.x, this.y, this.size);
    }
}

class SoulSpear {
    constructor(x, y, angle = 0) {
        this.x = x;
        this.y = y;
        this.speed = 14;
        this.width = 8;
        this.height = 30;
        this.toBeRemoved = false;
        this.type = 'soul-spear';
        this.angle = angle;
    }

    update(deltaTime) {
        const speedFactor = deltaTime / 16.67;
        this.x += Math.sin(this.angle) * this.speed * speedFactor;
        this.y -= Math.cos(this.angle) * this.speed * speedFactor;
        if (this.y < -this.height || this.x < 0 || this.x > canvas.width) {
            this.toBeRemoved = true;
        }
    }

    draw(ctx) {
        drawSoulSpear(this.x, this.y, this.width, this.height, this.angle);
    }
}

class TridentBolt {
    constructor(x, y, angle = 0) {
        this.x = x;
        this.y = y;
        this.speed = 25; // Muy rápido
        this.width = 10;
        this.height = 40;
        this.toBeRemoved = false;
        this.type = 'trident-bolt';
        this.angle = angle;
    }

    update(deltaTime) {
        const speedFactor = deltaTime / 16.67;
        this.x += Math.sin(this.angle) * this.speed * speedFactor;
        this.y -= Math.cos(this.angle) * this.speed * speedFactor;
        if (this.y < -this.height || this.x < 0 || this.x > canvas.width) {
            this.toBeRemoved = true;
        }
    }

    draw(ctx) {
        // Pasamos el ángulo para que el rayo se dibuje inclinado
        drawTridentBolt(this.x, this.y, this.width, this.height, this.angle);
    }
}

class Arrow {
    constructor(x, y, speed, side, angle) {
        this.x = x;
        this.y = y;
        this.speed = speed;
        this.side = side;
        this.angle = angle;
        this.toBeRemoved = false;
    }

    update(deltaTime) {
        const speedFactor = deltaTime / 16.67;
        this.x += Math.sin(this.angle) * this.speed * speedFactor;
        this.y -= Math.cos(this.angle) * this.speed * speedFactor;

        if (this.y < 0 || this.x < 0 || this.x > canvas.width || this.y > canvas.height) {
            this.toBeRemoved = true; 
        }
    }

    draw(ctx) {
        drawArrow(this.x, this.y, this.side);
    }
}

function dealDamageToPlayer(playerIndex, amount) { // playerIndex is 0 or 1
    const playerState = gameState.players[playerIndex]; // TODO: Check player
    if (!playerState || playerState.isInvincible || !gameState.running) return;

    // Habilidad de la mascota "Wisp Guardián"
    if (playerState.isPhasing) return; // No se puede dañar mientras está en fase
    const pet = playerIndex === 0 ? activePet : activePet2;
    if (pet && pet.cooldown <= 0 && Math.random() < 0.10) {
        playerState.isInvincible = true;
        playerState.invincibilityTimer = 10000; // 10s de invencibilidad
        pet.cooldown = pet.maxCooldown;
        showPlayerNotification(`¡Wisp Guardián!`, playerIndex, '255, 215, 0'); // Notificación dorada
        soundManager.play('powerUp'); // Sonido de salvación
        return; // Se anula el daño
    }

    soundManager.play('playerHit');
    // El combo ya no se resetea, pero se reduce el tiempo
    gameState.comboTimer -= COMBO_DURATION / 2; // Pierde la mitad de la barra de tiempo

    gameState.damageTakenThisLevel = true;

    let damageLeft = amount;

    // Take from shields first
    if (playerState.shields > 0) {
        const shieldDamage = Math.min(playerState.shields, damageLeft);
        playerState.shields -= shieldDamage;
        damageLeft -= shieldDamage;
    }

    // Take from lives if damage remains
    if (damageLeft > 0) {
        playerState.lives -= damageLeft;
    }

    // Grant invincibility frames
    playerState.isInvincible = true;
    playerState.invincibilityTimer = PLAYER_INVINCIBILITY_DURATION;

    if (playerState.lives <= 0) {
        playerState.lives = 0;
        gameOver();
    }
    updateUI();
}

function checkBladeCollision(blade, object) {
    // Usar una colisión más genérica para cubrir diferentes tipos de proyectiles
    const objectRadius = object.size || (object.width / 2) || 10; // Usar tamaño, ancho o un valor por defecto
    const bladeRadius = blade.size;

    // Para proyectiles verticales como el VoidLash, hacemos una comprobación rectangular
    if (object.type === 'void-lash-projectile') {
        return blade.x > object.x - object.size / 2 - bladeRadius &&
               blade.x < object.x + object.size / 2 + bladeRadius &&
               blade.y > object.y - object.height / 2 - bladeRadius &&
               blade.y < object.y + object.height / 2 + bladeRadius;
    }

    return Math.hypot(blade.x - object.x, blade.y - object.y) < (bladeRadius + objectRadius);
}

function handleSpectralBladesCollisions() { //TODO: Refactor for P2
    if (spectralBlades.length === 0) return;

    // Lista completa de objetos y proyectiles enemigos que pueden ser destruidos
    const destructibleTypes = [
        'crystal-shard', 'void-orb', 'void-lash-projectile', 'shadow-spike',
        'void-fragment', 'void-leech', 'void-spit', 'explosive', 'meteor',
        'double-damage', 'corrupted', 'floating-crystal'
    ];

    const destructibleObjects = gameObjects.filter(o =>
        destructibleTypes.includes(o.type)
    );

    // También incluimos los proyectiles de jefe que no están en gameObjects
    const enemyProjectiles = [...fireballs, ...destructibleObjects];
    
    spectralBlades.forEach(blade => {
        enemyProjectiles.forEach(proj => {
            // No destruir al jefe con las cuchillas
            if (proj === gameState.boss) return;

            if (!proj.toBeRemoved && checkBladeCollision(blade, proj)) {
                proj.toBeRemoved = true; // Marcar para eliminar
                createExplosion(proj.x, proj.y);
                if (Math.random() < 0.02) gameState.coins++; // 2% de probabilidad de moneda por bloqueo
                addScore(5, proj.x, proj.y); // Pequeña recompensa por bloquear
            }
        });
    });
}

class Dagger {
    constructor(x, y, speed, angle) {
        this.x = x;
        this.y = y;
        this.speed = speed;
        this.angle = angle;
        this.size = 5; // Daggers are small
        this.toBeRemoved = false;
        this.type = 'dagger';
    }

    update(deltaTime) {
        const speedFactor = deltaTime / 16.67;
        this.x += Math.sin(this.angle) * this.speed * speedFactor;
        this.y -= Math.cos(this.angle) * this.speed * speedFactor;

        if (this.y < 0 || this.x < 0 || this.x > canvas.width) {
            this.toBeRemoved = true;
        }
    }

    draw(ctx) {
        drawDagger(this.x, this.y, this.angle);
    }
}

class CrystalShard extends GameObject {
    constructor(x, y, speed, angle) {
        super(x, y, 15, speed);
        this.angle = angle;
        this.type = 'crystal-shard'; // Tipo para colisiones
        this.damage = 4;
    }

    update(deltaTime) {
        const speedFactor = deltaTime / 16.67;
        this.x += Math.cos(this.angle) * this.speed * speedFactor;
        this.y += Math.sin(this.angle) * this.speed * speedFactor;
        if (this.y > canvas.height + this.size || this.x < -this.size || this.x > canvas.width + this.size) {
            this.toBeRemoved = true;
        }
    }

    draw(ctx) {
        drawCrystalShard(this.x, this.y, this.size, this.angle);
    }
}

class VoidOrb extends GameObject {
    constructor(x, y) {
        super(x, y, 15, 2); // size 15, speed 2
        this.type = 'void-orb';
        this.damage = 4;
        this.homingStrength = 0.02; // How quickly it turns
        this.isHoming = true; // El orbe empieza persiguiendo
    }

    update(deltaTime) {
        const target = getTargetPlayer();
        if (!target) return; // Safety check
        const speedFactor = deltaTime / 16.67; // TODO: Check player
        
        // Si el orbe ya pasó al jugador (está por debajo), deja de seguirlo.
        if (this.y > target.y + target.height / 2) {
            this.isHoming = false;
        }

        if (this.isHoming) { // Solo ajusta el ángulo si debe seguir al jugador
            const angleToPlayer = Math.atan2((target.y + target.height / 2) - this.y, (target.x + target.width / 2) - this.x);
            const currentAngle = Math.atan2(this.directionY, this.directionX); let angleDiff = angleToPlayer - currentAngle;
            // Normalize angle difference
            while (angleDiff > Math.PI) angleDiff -= 2 * Math.PI; while (angleDiff < -Math.PI) angleDiff += 2 * Math.PI; const newAngle = currentAngle + angleDiff * this.homingStrength;

            this.directionX = Math.cos(newAngle);
            this.directionY = Math.sin(newAngle);
        }

        this.x += this.directionX * this.speed * speedFactor;
        this.y += this.directionY * this.speed * speedFactor;

        if (this.y > canvas.height + this.size || this.y < -this.size || this.x < -this.size || this.x > canvas.width + this.size) {
            this.toBeRemoved = true;
        }
    }

    draw(ctx) {
        drawVoidOrb(this.x, this.y, this.size);
    }
}

function getTargetPlayer() {
    // Filtra jugadores que están activos
    const activePlayers = gameState.players.filter(p => p && p.instance);
    if (activePlayers.length === 0) return null;
    if (activePlayers.length === 1) return activePlayers[0].instance;
    // Si hay más de uno, elige uno al azar
    return activePlayers[Math.floor(Math.random() * activePlayers.length)].instance;
}

class GroundSpikeTarget extends GameObject {
    constructor(x) {
        super(x, canvas.height, 25, 0);
        this.type = 'ground-spike-target';
        this.timer = 1200; // Duración del aviso
        this.maxTime = 1200;
    }

    update(deltaTime) {
        this.timer -= deltaTime;
        if (this.timer <= 0) {
            // Al expirar, crea el pincho real
            const newSpike = new GroundSpike(this.x);
            gameObjects.push(newSpike);
            this.toBeRemoved = true;
        }
    }

    draw(ctx) {
        drawGroundSpikeTarget(this);
    }
}

function drawGroundSpikeTarget(target) {
    const pulse = Math.abs(Math.sin(target.timer / 100));
    ctx.fillStyle = `rgba(255, 100, 100, ${0.5 + pulse * 0.5})`;
    ctx.beginPath();
    ctx.arc(target.x, canvas.height, 30, 0, Math.PI * 2);
    ctx.fill();
}
class GroundSpike extends GameObject {
    constructor(x) {
        super(x, canvas.height, 25, 0);
        this.type = 'ground-spike';
        this.damage = 1;
        this.lifetime = 1500; // El pincho durará 1.5 segundos
    }

    update(deltaTime) {
        this.lifetime -= deltaTime;
        if (this.lifetime <= 0) {
            this.toBeRemoved = true;
        }
    }

    draw(ctx) {
        drawGroundSpike(this.x, this.y, this.size);
    }
}

// ========== FUNCIONES DE DIBUJO MEJORADAS (SIN IMÁGENES) ==========

function drawPlayer(player, ctx, time) {
    const pX = player.x + player.width / 2;
    const idleBob = Math.sin(time / 200) * 2; // Animación de respiración
    const pY = player.y + player.height / 2 + idleBob;

    // Botas
    ctx.fillStyle = '#5D4037'; // Marrón oscuro
    ctx.fillRect(player.x + 5, player.y + player.height - 10, 15, 10);
    ctx.fillRect(player.x + player.width - 20, player.y + player.height - 10, 15, 10);

    // Túnica (cuerpo)
    const tunicGradient = ctx.createLinearGradient(pX, player.y + 20, pX, player.y + player.height);
    tunicGradient.addColorStop(0, '#27AE60'); // Verde más brillante
    tunicGradient.addColorStop(1, '#1E8449'); // Verde más oscuro
    ctx.fillStyle = tunicGradient;
    ctx.beginPath();
    ctx.moveTo(pX - 20, player.y + 25);
    ctx.lineTo(pX + 20, player.y + 25);
    ctx.lineTo(pX + 15, player.y + player.height - 10);
    ctx.lineTo(pX - 15, player.y + player.height - 10);
    ctx.closePath();
    ctx.fill();

    // Cinturón
    ctx.fillStyle = '#795548'; // Marrón
    ctx.fillRect(player.x + 10, player.y + 45, player.width - 20, 8);
    // Hebilla del cinturón
    ctx.fillStyle = '#FFC107'; // Dorado
    ctx.fillRect(pX - 5, player.y + 43, 10, 12);
    ctx.fillStyle = '#795548';
    ctx.fillRect(pX - 2, player.y + 45, 4, 8);

    // Cabeza
    ctx.fillStyle = '#ffdbac';
    ctx.beginPath();
    ctx.arc(pX, pY - 20, 15, 0, Math.PI * 2);
    ctx.fill();

    // Orejas de elfo puntiagudas
    ctx.beginPath();
    ctx.moveTo(pX - 14, pY - 20);
    ctx.lineTo(pX - 25, pY - 30);
    ctx.lineTo(pX - 12, pY - 25);
    ctx.fill();

    ctx.beginPath();
    ctx.moveTo(pX + 14, pY - 20);
    ctx.lineTo(pX + 25, pY - 30);
    ctx.lineTo(pX + 12, pY - 25);
    ctx.fill();

    // Capucha
    const hoodGradient = ctx.createLinearGradient(pX, player.y, pX, player.y + 30);
    hoodGradient.addColorStop(0, '#196F3D');
    hoodGradient.addColorStop(1, '#145A32');
    ctx.fillStyle = hoodGradient;
    ctx.beginPath();
    ctx.arc(pX, pY - 20, 18, Math.PI * 0.8, Math.PI * 2.2);
    ctx.fill();

    // Pelo
    const hairGradient = ctx.createLinearGradient(pX, pY - 35, pX, pY - 20);
    hairGradient.addColorStop(0, '#F1C40F'); // Rubio
    hairGradient.addColorStop(1, '#B8860B'); // Rubio oscuro
    ctx.fillStyle = hairGradient;
    ctx.beginPath();
    ctx.moveTo(pX - 13, pY - 32);
    ctx.quadraticCurveTo(pX, pY - 38, pX + 13, pY - 32);
    ctx.lineTo(pX + 10, pY - 20);
    ctx.quadraticCurveTo(pX, pY - 25, pX - 10, pY - 20);
    ctx.closePath();
    ctx.fill();

    // Ojos
    ctx.fillStyle = '#2c3e50';
    ctx.beginPath();
    ctx.arc(pX - 5, pY - 18, 2, 0, Math.PI * 2);
    ctx.arc(pX + 5, pY - 18, 2, 0, Math.PI * 2);
    ctx.fill();

    // Brazos
    ctx.fillStyle = '#ffdbac'; // Color piel
    ctx.fillRect(pX - 22, player.y + 25, 10, 25); // Brazo izquierdo
    ctx.fillRect(pX + 12, player.y + 25, 10, 25); // Brazo derecho

    // Arco
    const bowGradient = ctx.createLinearGradient(pX - 15, player.y + player.height - 10, pX + 15, player.y + player.height - 10);
    bowGradient.addColorStop(0, '#a9cce3');
    bowGradient.addColorStop(0.5, '#f4f6f6');
    bowGradient.addColorStop(1, '#a9cce3');
    ctx.strokeStyle = bowGradient;
    ctx.lineWidth = 5;
    ctx.beginPath();
    ctx.moveTo(pX, player.y + 20);
    ctx.quadraticCurveTo(pX - 30, pY + 5, pX, player.y + 50);
    ctx.stroke();

    // Cuerda del arco
    ctx.strokeStyle = '#f0f0f0';
    ctx.lineWidth = 1;
    ctx.beginPath();
    ctx.moveTo(pX, player.y + 20);
    ctx.lineTo(pX, player.y + 50);
    ctx.stroke();
}

function drawArrow(x, y, side = 'center') {
    ctx.save();
    ctx.translate(x, y);
    ctx.rotate(side === 'center' ? 0 : (side === 'left' ? -25 * Math.PI / 180 : 25 * Math.PI / 180));

    // Rastro brillante
    const trailGradient = ctx.createLinearGradient(0, 0, 0, 40);
    trailGradient.addColorStop(0, 'rgba(255, 223, 186, 0.5)');
    trailGradient.addColorStop(1, 'rgba(255, 223, 186, 0)');
    ctx.fillStyle = trailGradient;
    ctx.fillRect(-3, 0, 6, 40);

    // Flecha con efecto 3D
    const arrowGradient = ctx.createLinearGradient(0, 0, 0, -20);
    arrowGradient.addColorStop(0, '#c0392b');
    arrowGradient.addColorStop(0.5, '#e74c3c');
    arrowGradient.addColorStop(1, '#c0392b');
    ctx.fillStyle = arrowGradient;
    ctx.fillRect(-2, 0, 4, -20);

    // Punta de la flecha
    ctx.beginPath();
    ctx.moveTo(-2, -20);
    ctx.lineTo(2, -20);
    ctx.lineTo(0, -25);
    ctx.closePath();
    ctx.fill();

    // Brillo en la punta (sin sombra para rendimiento)
    ctx.fillStyle = '#ffff99';
    ctx.beginPath();
    ctx.moveTo(0, -25);
    ctx.lineTo(-2, -20);
    ctx.lineTo(2, -20);
    ctx.closePath();
    ctx.fill();

    ctx.restore();
}

function drawMage(player, ctx, time) {
    const pX = player.x + player.width / 2;
    const idleBob = Math.sin(time / 200) * 2;
    const pY = player.y + player.height / 2 + idleBob;

    // Túnica
    const robeGradient = ctx.createLinearGradient(pX, player.y, pX, player.y + player.height);
    robeGradient.addColorStop(0, '#4a148c'); // Púrpura oscuro
    robeGradient.addColorStop(1, '#311b92'); // Púrpura más profundo
    ctx.fillStyle = robeGradient;
    ctx.beginPath();
    ctx.moveTo(pX - 25, player.y + 20);
    ctx.lineTo(pX + 25, player.y + 20);
    ctx.lineTo(pX + 20, player.y + player.height);
    ctx.lineTo(pX - 20, player.y + player.height);
    ctx.closePath();
    ctx.fill();

    // Fajín
    ctx.fillStyle = '#ffd700'; // Dorado
    ctx.fillRect(player.x + 5, player.y + 40, player.width - 10, 8);

    // Cabeza
    ctx.fillStyle = '#ffdbac';
    ctx.beginPath();
    ctx.arc(pX, pY - 20, 15, 0, Math.PI * 2);
    ctx.fill();

    // Sombrero puntiagudo
    ctx.fillStyle = '#311b92';
    ctx.beginPath();
    ctx.moveTo(pX - 20, pY - 25);
    ctx.lineTo(pX + 20, pY - 25);
    ctx.lineTo(pX, pY - 60);
    ctx.closePath();
    ctx.fill();
    // Banda del sombrero
    ctx.fillStyle = '#ffd700';
    ctx.fillRect(pX - 20, pY - 28, 40, 5);

    // Barba
    ctx.fillStyle = '#d3d3d3'; // Gris claro
    ctx.beginPath();
    ctx.moveTo(pX - 12, pY - 15);
    ctx.quadraticCurveTo(pX - 15, pY + 10, pX - 5, pY + 15);
    ctx.quadraticCurveTo(pX, pY + 20, pX + 5, pY + 15);
    ctx.quadraticCurveTo(pX + 15, pY + 10, pX + 12, pY - 15);
    ctx.closePath();
    ctx.fill();

    // Ojos
    ctx.fillStyle = '#2c3e50';
    ctx.beginPath();
    ctx.arc(pX - 5, pY - 18, 2, 0, Math.PI * 2);
    ctx.arc(pX + 5, pY - 18, 2, 0, Math.PI * 2);
    ctx.fill();

    // Manos (con energía)
    ctx.fillStyle = 'rgba(255, 165, 0, 0.8)';
    ctx.fillRect(pX - 22, player.y + 25, 10, 15); // Mano izquierda
    ctx.fillRect(pX + 12, player.y + 25, 10, 15); // Mano derecha
}

function drawRogue(player, ctx, time) {
    const pX = player.x + player.width / 2;
    const idleBob = Math.sin(time / 180) * 2; // Faster bobbing
    const pY = player.y + player.height / 2 + idleBob;

    // Dark clothing
    const clothingGradient = ctx.createLinearGradient(pX, player.y, pX, player.y + player.height);
    clothingGradient.addColorStop(0, '#333');
    clothingGradient.addColorStop(1, '#1a1a1a');
    ctx.fillStyle = clothingGradient;
    ctx.beginPath();
    ctx.moveTo(pX - 18, player.y + 25);
    ctx.lineTo(pX + 18, player.y + 25);
    ctx.lineTo(pX + 15, player.y + player.height);
    ctx.lineTo(pX - 15, player.y + player.height);
    ctx.closePath();
    ctx.fill();

    // Leather belt with daggers
    ctx.fillStyle = '#5D4037';
    ctx.fillRect(player.x + 8, player.y + 45, player.width - 16, 10);
    // Dagger hilts on belt
    ctx.fillStyle = '#4d2600';
    ctx.fillRect(pX - 15, player.y + 46, 4, 8);
    ctx.fillRect(pX + 11, player.y + 46, 4, 8);

    // Head and Hood
    ctx.fillStyle = '#222';
    ctx.beginPath();
    ctx.arc(pX, pY - 20, 18, Math.PI, Math.PI * 2);
    ctx.closePath();
    ctx.fill();

    // Face shadow
    ctx.fillStyle = 'rgba(0,0,0,0.5)';
    ctx.beginPath();
    ctx.arc(pX, pY - 20, 15, 0, Math.PI * 2);
    ctx.fill();

    // Glowing eyes
    ctx.fillStyle = '#39ff14'; // Neon green
    ctx.shadowColor = '#39ff14';
    ctx.shadowBlur = 10;
    ctx.beginPath();
    ctx.arc(pX - 6, pY - 22, 2.5, 0, Math.PI * 2);
    ctx.arc(pX + 6, pY - 22, 2.5, 0, Math.PI * 2);
    ctx.fill();
    ctx.shadowBlur = 0;

    // Arms
    ctx.fillStyle = '#444';
    ctx.fillRect(pX - 22, player.y + 25, 10, 25);
    ctx.fillRect(pX + 12, player.y + 25, 10, 25);
}

function drawDagger(x, y, angle) {
    ctx.save();
    ctx.translate(x, y);
    ctx.rotate(angle);

    // Blade with metallic sheen
    const bladeGradient = ctx.createLinearGradient(0, -15, 0, 0);
    bladeGradient.addColorStop(0, '#f0f0f0');
    bladeGradient.addColorStop(1, '#a0a0a0');
    ctx.fillStyle = bladeGradient;
    ctx.beginPath();
    ctx.moveTo(0, -15);
    ctx.lineTo(-2, 0);
    ctx.lineTo(2, 0);
    ctx.closePath();
    ctx.fill();

    // Hilt
    ctx.fillStyle = '#4d2600';
    ctx.fillRect(-3, 0, 6, 3);

    ctx.restore();
}

function drawShuriken(x, y, size, angle) {
    ctx.save();
    ctx.translate(x, y);
    ctx.rotate(angle);

    const bladeColor = '#adb5bd'; // Un gris metálico
    const edgeColor = '#f8f9fa';  // Un borde brillante

    ctx.fillStyle = bladeColor;
    ctx.strokeStyle = edgeColor;
    ctx.lineWidth = 1.5;
    ctx.shadowColor = '#dee2e6';
    ctx.shadowBlur = 5;

    // Dibuja 4 aspas para formar el shuriken
    for (let i = 0; i < 4; i++) {
        ctx.rotate(Math.PI / 2);
        ctx.beginPath();
        ctx.moveTo(0, 0);
        ctx.lineTo(-size / 2, -size / 2);
        ctx.lineTo(0, -size);
        ctx.lineTo(size / 2, -size / 2);
        ctx.closePath();
        ctx.fill();
        ctx.stroke();
    }

    ctx.restore();
}

function drawSentinel(player, ctx, time) {
    const pX = player.x + player.width / 2;
    const idleBob = Math.sin(time / 200) * 2;
    const pY = player.y + player.height / 2 + idleBob;

    // Armadura
    const armorGradient = ctx.createLinearGradient(pX, player.y, pX, player.y + player.height);
    armorGradient.addColorStop(0, '#e0e0e0'); // Plata claro
    armorGradient.addColorStop(1, '#757575'); // Gris oscuro
    ctx.fillStyle = armorGradient;
    ctx.fillRect(player.x + 10, player.y + 20, player.width - 20, player.height - 20);

    // Hombreras
    ctx.beginPath();
    ctx.arc(pX - 15, player.y + 25, 10, Math.PI, Math.PI * 2);
    ctx.arc(pX + 15, player.y + 25, 10, Math.PI, Math.PI * 2);
    ctx.fill();

    // Casco
    ctx.fillStyle = '#bdbdbd';
    ctx.fillRect(pX - 15, pY - 35, 30, 20);
    ctx.beginPath();
    ctx.moveTo(pX, pY - 45);
    ctx.lineTo(pX - 5, pY - 35);
    ctx.lineTo(pX + 5, pY - 35);
    ctx.closePath();
    ctx.fill();

    // Visor brillante
    const visorGradient = ctx.createLinearGradient(pX - 10, 0, pX + 10, 0);
    visorGradient.addColorStop(0, '#00eaff');
    visorGradient.addColorStop(0.5, '#ffffff');
    visorGradient.addColorStop(1, '#00eaff');
    ctx.fillStyle = visorGradient;
    ctx.fillRect(pX - 10, pY - 28, 20, 5);

    // Tridente
    ctx.save();
    ctx.translate(pX + 10, player.y + 30); // Mover el origen a la mano
    ctx.rotate(0.2); // Ligeramente inclinado
    ctx.strokeStyle = '#ffd700';
    ctx.lineWidth = 4;
    ctx.beginPath();
    // Asta
    ctx.moveTo(0, -20);
    ctx.lineTo(0, 20);
    // Puntas
    ctx.moveTo(0, -20);
    ctx.lineTo(0, -35);
    ctx.moveTo(0, -20);
    ctx.lineTo(-10, -30);
    ctx.moveTo(0, -20);
    ctx.lineTo(10, -30);
    ctx.stroke();
    ctx.restore();
}

function drawTridentBolt(x, y, width, height, angle = 0) {
    ctx.save();
    ctx.translate(x, y);
    ctx.rotate(angle);

    const gradient = ctx.createLinearGradient(-width / 2, 0, width / 2, 0);
    gradient.addColorStop(0, 'rgba(0, 234, 255, 0)');
    gradient.addColorStop(0.5, 'rgba(255, 255, 255, 1)');
    gradient.addColorStop(1, 'rgba(0, 234, 255, 0)');
    ctx.strokeStyle = gradient;
    ctx.lineWidth = width;
    ctx.shadowColor = '#00eaff';
    ctx.shadowBlur = 20;

    ctx.beginPath();
    ctx.moveTo(0, 0);
    for (let i = 1; i <= 10; i++) {
        ctx.lineTo((Math.random() - 0.5) * 10, -(i / 10) * height);
    }
    ctx.stroke();
    ctx.restore();
}

function drawSpectralGuardian(player, ctx, time) {
    const pX = player.x + player.width / 2;
    const idleBob = Math.sin(time / 250) * 2;
    const pY = player.y + player.height / 2 + idleBob;
    const playerState = gameState.players.find(p => p?.instance === player);

    ctx.save();

    // Contorno de neón blanco para destacar su estatus especial
    ctx.shadowColor = '#ffffff';
    ctx.shadowBlur = 15;
    
    // --- NUEVA ANIMACIÓN DE PULSO ESPECTRAL ---
    if (playerState && playerState.isPhasing) {
        // 1. El personaje se vuelve etéreo y parpadea
        ctx.globalAlpha = 0.4 + Math.sin(time / 50) * 0.2;
        ctx.shadowColor = '#00eaff';
        ctx.shadowBlur = 25;

        // 2. Se dibuja una onda de energía expansiva
        const phaseProgress = 1 - (playerState.phaseTimer / PHASE_DURATION); // 0 a 1
        const pulseRadius = phaseProgress * 100; // El radio crece hasta 100px
        const pulseOpacity = 1 - phaseProgress; // Se desvanece a medida que se expande

        const pulseGradient = ctx.createRadialGradient(pX, pY, pulseRadius * 0.5, pX, pY, pulseRadius);
        pulseGradient.addColorStop(0, `rgba(0, 234, 255, 0)`);
        pulseGradient.addColorStop(0.8, `rgba(0, 234, 255, ${pulseOpacity * 0.5})`);
        pulseGradient.addColorStop(1, `rgba(0, 234, 255, 0)`);

        ctx.fillStyle = pulseGradient;
        ctx.beginPath();
        ctx.arc(pX, pY, pulseRadius, 0, Math.PI * 2);
        ctx.fill();
    }

    // Armadura de Paladín (Plata y Oro)
    const armorGradient = ctx.createLinearGradient(pX, player.y, pX, player.y + player.height);
    armorGradient.addColorStop(0, '#f0f0f0'); // Plata brillante
    armorGradient.addColorStop(1, '#a0a0a0'); // Plata oscura
    ctx.fillStyle = armorGradient;

    // Pechera
    ctx.fillRect(pX - 15, player.y + 20, 30, 25);

    // Hombreras doradas
    ctx.fillStyle = '#ffd700';
    ctx.beginPath();
    ctx.arc(pX - 15, player.y + 20, 10, Math.PI, Math.PI * 2);
    ctx.arc(pX + 15, player.y + 20, 10, Math.PI, Math.PI * 2);
    ctx.fill();

    // Casco con cresta
    ctx.fillStyle = '#e0e0e0'; // Plata
    ctx.fillRect(pX - 12, pY - 35, 24, 20); // Casco base
    ctx.fillStyle = '#00eaff';
    ctx.shadowColor = '#00eaff';
    ctx.shadowBlur = 10;
    ctx.fillRect(pX - 1, pY - 45, 2, 10); // Cresta de energía
    ctx.shadowBlur = 0;

    // Visor brillante
    ctx.fillStyle = '#00eaff';
    ctx.fillRect(pX - 8, pY - 28, 16, 4);

    // Pequeño escudo en el brazo izquierdo
    ctx.fillStyle = '#a0a0a0'; // Plata oscura
    ctx.beginPath();
    ctx.ellipse(player.x, player.y + 35, 8, 12, 0, 0, Math.PI * 2);
    ctx.fill();
    ctx.strokeStyle = '#ffd700'; // Borde dorado
    ctx.lineWidth = 2;
    ctx.stroke();

    // Lanza en la mano derecha
    ctx.save();
    ctx.translate(pX + 15, player.y + 30); // Posición de la mano derecha
    ctx.rotate(0.15); // Inclinación hacia afuera
    
    // Asta de la lanza
    const spearGrad = ctx.createLinearGradient(0, -20, 0, 20);
    spearGrad.addColorStop(0, '#f0f0f0');
    spearGrad.addColorStop(1, '#a0a0a0');
    ctx.strokeStyle = spearGrad;
    ctx.lineWidth = 3;
    ctx.beginPath();
    ctx.moveTo(0, -20);
    ctx.lineTo(0, 20);
    ctx.stroke();

    // Punta de la lanza
    ctx.fillStyle = '#00eaff';
    ctx.beginPath();
    ctx.moveTo(0, -20);
    ctx.lineTo(-3, -12);
    ctx.lineTo(3, -12);
    ctx.closePath();
    ctx.fill();
    ctx.restore();

    ctx.restore();
}

function drawSoulSpear(x, y, width, height, angle = 0) {
    ctx.save();
    ctx.translate(x, y);
    ctx.rotate(angle);
    
    // Rastro de la lanza
    const trailGradient = ctx.createLinearGradient(0, 0, 0, height * 1.5);
    trailGradient.addColorStop(0, 'rgba(0, 234, 255, 0.5)');
    trailGradient.addColorStop(1, 'rgba(0, 234, 255, 0)');
    ctx.fillStyle = trailGradient;
    ctx.fillRect(-width / 2, 0, width, height * 1.5);

    // Cabeza de la lanza
    ctx.shadowColor = '#00eaff';
    ctx.shadowBlur = 15;
    
    const spearGradient = ctx.createLinearGradient(0, -height, 0, 0);
    spearGradient.addColorStop(0, '#FFFFFF');
    spearGradient.addColorStop(1, '#00eaff');
    ctx.fillStyle = spearGradient;

    ctx.beginPath();
    ctx.moveTo(0, -height); // Punta
    ctx.lineTo(-width, -height / 3);
    ctx.lineTo(width, -height / 3);
    ctx.closePath();
    ctx.fill();

    ctx.restore();
}

function drawSwiftfootFox(x, y, size, timestamp) {
    ctx.save();
    const idleBob = Math.sin(timestamp / 150) * 2;

    // Tail
    ctx.fillStyle = '#D2691E'; // Chocolate
    ctx.beginPath();
    ctx.moveTo(x + size * 0.8, y + idleBob);
    ctx.quadraticCurveTo(x + size * 2.5, y - size * 1.5 + idleBob, x + size * 2, y + size * 1.5 + idleBob);
    ctx.quadraticCurveTo(x + size * 1.5, y + size * 0.5 + idleBob, x + size * 0.8, y + idleBob);
    ctx.fill();
    // Tail tip
    ctx.fillStyle = 'white';
    ctx.beginPath();
    ctx.arc(x + size * 2.2, y + size * 1.2 + idleBob, size * 0.6, 0, Math.PI * 2);
    ctx.fill();

    // Body
    ctx.fillStyle = '#FF8C00'; // DarkOrange
    ctx.beginPath();
    ctx.ellipse(x, y + idleBob, size * 1.2, size, 0, 0, Math.PI * 2);
    ctx.fill();

    // Ears
    ctx.fillStyle = '#4d2600'; // Dark brown for inner ear
    ctx.beginPath();
    ctx.moveTo(x - size * 0.5, y - size * 0.8 + idleBob);
    ctx.lineTo(x - size * 0.9, y - size * 1.5 + idleBob);
    ctx.lineTo(x - size * 0.1, y - size * 0.9 + idleBob);
    ctx.closePath();
    ctx.fill();
    ctx.beginPath();
    ctx.moveTo(x + size * 0.5, y - size * 0.8 + idleBob);
    ctx.lineTo(x + size * 0.9, y - size * 1.5 + idleBob);
    ctx.lineTo(x + size * 0.1, y - size * 0.9 + idleBob);
    ctx.closePath();
    ctx.fill();

    // Face
    ctx.fillStyle = 'white';
    ctx.beginPath();
    ctx.moveTo(x, y + size * 0.5 + idleBob);
    ctx.lineTo(x - size * 0.8, y - size * 0.2 + idleBob);
    ctx.lineTo(x + size * 0.8, y - size * 0.2 + idleBob);
    ctx.closePath();
    ctx.fill();

    ctx.restore();
}

function drawGuardianWisp(x, y, size, timestamp) {
    ctx.save();
    const pulse = 1 + Math.sin(timestamp / 150) * 0.2;
    const rotation = timestamp / 500;

    // Aura exterior
    const auraGradient = ctx.createRadialGradient(x, y, 0, x, y, size * 2 * pulse);
    auraGradient.addColorStop(0, 'rgba(0, 255, 255, 0.6)');
    auraGradient.addColorStop(1, 'rgba(0, 255, 255, 0)');
    ctx.fillStyle = auraGradient;
    ctx.beginPath();
    ctx.arc(x, y, size * 2 * pulse, 0, Math.PI * 2);
    ctx.fill();

    // Núcleo
    ctx.fillStyle = 'white';
    ctx.beginPath();
    ctx.arc(x, y, size * pulse, 0, Math.PI * 2);
    ctx.fill();

    // Partículas orbitales
    ctx.fillStyle = 'rgba(200, 255, 255, 0.8)';
    const p1x = x + Math.cos(rotation) * size * 1.5;
    const p1y = y + Math.sin(rotation) * size * 1.5;
    ctx.fillRect(p1x - 1, p1y - 1, 2, 2);
    ctx.restore();
}

class DevouringSingularity extends GameObject {
    constructor(x, y) {
        super(x, y, 5, 0);
        this.type = 'singularity';
        this.maxRadius = 100;
        this.lifeTimer = 4000; // 4 segundos de vida
        this.pullStrength = 0.8; // Fuerza de atracción
        this.damage = 5; // Mucho daño si te pilla la explosión
    }

    update(deltaTime) {
        this.lifeTimer -= deltaTime;

        // Crece hasta la mitad de su vida, luego se mantiene
        if (this.lifeTimer > 2000) {
            this.size += 0.5 * (deltaTime / 16.67);
        }

        // Atraer al jugador
        gameState.players.forEach(pState => {
            const dx = this.x - (pState.instance.x + pState.instance.width / 2);
            const dy = this.y - (pState.instance.y + pState.instance.height / 2);
            const distance = Math.sqrt(dx * dx + dy * dy);
            // El rango de atracción es mayor para que sea una amenaza real
            if (distance < this.maxRadius * 3) { 
                // La atracción solo afecta al eje X, ya que el jugador no se mueve verticalmente.
                pState.instance.x += (dx / distance) * this.pullStrength * (1 - distance / (this.maxRadius * 2.5));
            }
        });
        if (this.lifeTimer <= 0) {
            // Explosión al morir
            createExplosion(this.x, this.y, this.maxRadius);
            this.toBeRemoved = true;
        }
    }

    draw(ctx, timestamp) {
        drawDevouringSingularity(this, timestamp);
    }
}

class VoidLashWarning extends GameObject {
    constructor(y, duration, side) {
        const x = side === 'left' ? 30 : canvas.width - 30;
        super(x, canvas.height / 2, 0, 0); // El aviso ahora aparece en el centro vertical
        this.type = 'void-lash-warning';
        this.duration = duration;
        this.timer = duration; // El timer se mantiene
        this.side = side; // 'left' or 'right'
    }

    update(deltaTime) {
        this.timer -= deltaTime;
        if (this.timer <= 0) {
            // Al expirar, crea el latigazo real
            const newLash = new VoidLashProjectile(this.side === 'left' ? 1 : -1);
            gameObjects.push(newLash);
            this.toBeRemoved = true;
        }
    }

    draw(ctx, timestamp) {
        drawVoidLashWarning(this, timestamp);
    }
}

class SingularityWarning extends GameObject {
    constructor(x, y, duration) {
        super(x, y, 0, 0); // size and speed are not relevant
        this.type = 'singularity-warning';
        this.duration = duration;
        this.timer = duration;
    }

    update(deltaTime) {
        this.timer -= deltaTime;
        if (this.timer <= 0) {
            // Al expirar, crea la singularidad real
            gameObjects.push(new DevouringSingularity(this.x, this.y));
            this.toBeRemoved = true;
        }
    }

    draw(ctx, timestamp) {
        drawSingularityWarning(this, timestamp);
    }
}

class BeamWarning extends GameObject {
    constructor(x, y, angle, duration) {
        super(x, y, 0, 0); // size and speed are not relevant
        this.type = 'beam-warning';
        this.angle = angle;
        this.duration = duration;
        this.timer = duration;
    }

    update(deltaTime) {
        this.timer -= deltaTime;
        if (this.timer <= 0) {
            // Al expirar, activa el ataque de rayo real
            gameState.boss.isBeaming = true;
            gameState.boss.currentAttack = 'beam';
            gameState.boss.beamDuration = 5000; // 5 segundos de rayo
            gameState.boss.beamAngle = this.angle; // Empieza en el ángulo de la advertencia // TODO: Check player
            const targetPlayer = (gameState.isMultiplayer && gameState.players[1] && Math.random() < 0.5) 
                ? gameState.players[1].instance 
                : gameState.players[0].instance;
            gameState.boss.beamSweepDirection = (targetPlayer.x < canvas.width / 2) ? 1 : -1; // Barre hacia el jugador
            this.toBeRemoved = true;
        }
    }

    draw(ctx) {
        drawBeamWarning(this);
    }
}

function drawCrystalShard(x, y, size, angle) {
    ctx.save();
    ctx.translate(x, y);
    ctx.rotate(angle + Math.PI / 2);

    const shardGradient = ctx.createLinearGradient(0, -size, 0, size);
    shardGradient.addColorStop(0, '#ffffff');
    shardGradient.addColorStop(0.5, '#add8e6');
    shardGradient.addColorStop(1, '#87ceeb');
    ctx.fillStyle = shardGradient;

    ctx.beginPath();
    ctx.moveTo(0, -size);
    ctx.lineTo(-size / 3, size);
    ctx.lineTo(size / 3, size);
    ctx.closePath();
    ctx.fill();

    ctx.restore();
}

function drawGroundSpike(x, y, size) {
    ctx.save();
    ctx.shadowColor = 'cyan';
    ctx.shadowBlur = 15;

    const spikeGradient = ctx.createLinearGradient(x, y, x, y - size * 4);
    spikeGradient.addColorStop(0, 'rgba(70, 130, 180, 0.8)'); // SteelBlue
    spikeGradient.addColorStop(0.7, 'rgba(173, 216, 230, 0.9)'); // LightBlue
    spikeGradient.addColorStop(1, 'rgba(255, 255, 255, 1)');
    ctx.fillStyle = spikeGradient;

    ctx.beginPath();
    ctx.moveTo(x - size, y);
    ctx.lineTo(x, y - size * 4);
    ctx.lineTo(x + size, y);
    ctx.closePath();
    ctx.fill();
    ctx.restore();
}

function drawVoidOrb(x, y, size) {
    ctx.save();
    const pulse = 1 + Math.sin(Date.now() / 150) * 0.15;
    const gradient = ctx.createRadialGradient(x, y, 0, x, y, size * pulse);
    gradient.addColorStop(0, '#ff00ff'); // Magenta core
    gradient.addColorStop(0.5, '#4B0082'); // Indigo
    gradient.addColorStop(1, 'rgba(0,0,0,0)');
    
    ctx.shadowColor = '#ff00ff';
    ctx.shadowBlur = 20;
    ctx.fillStyle = gradient;
    ctx.beginPath();
    ctx.arc(x, y, size * pulse, 0, Math.PI * 2);
    ctx.fill();
    ctx.restore();
}

VoidOrb.prototype.draw = function(ctx) {
    drawVoidOrb(this.x, this.y, this.size);
};

function drawShieldAura(ctx, p, time, pShields) {
    if (pShields <= 0) return;

    const pX = p.x + p.width / 2;
    const pY = p.y + p.height / 2;

    const pulse = 1 + Math.sin(time / 200) * 0.1; // Pulso suave
    const auraRadius = (p.width / 2 + 15) * pulse;
    
    // Cuantos más escudos, más opaca y sólida el aura
    const alpha = Math.min(0.2 + (pShields * 0.08), 0.7); 

    ctx.save();
    
    const gradient = ctx.createRadialGradient(pX, pY, p.width / 2, pX, pY, auraRadius);
    gradient.addColorStop(0, `rgba(255, 215, 0, ${alpha})`); // Dorado
    gradient.addColorStop(1, 'rgba(255, 215, 0, 0)');

    ctx.fillStyle = gradient;
    ctx.beginPath();
    ctx.arc(pX, pY, auraRadius, 0, Math.PI * 2);
    ctx.fill();
    
    ctx.restore();
}

function drawMine(x, y, size, time) { // Rediseñado como Roca Infernal
    ctx.save();
    ctx.translate(x, y);

    // Cuerpo de roca irregular y oscura
    const rockGradient = ctx.createRadialGradient(0, 0, 0, 0, 0, size);
    rockGradient.addColorStop(0, '#4a2a2a'); // Marrón oscuro rojizo
    rockGradient.addColorStop(1, '#1a0a0a'); // Casi negro
    ctx.fillStyle = rockGradient;

    ctx.beginPath();
    const points = 8;
    for (let i = 0; i < points; i++) {
        const angle = i * (Math.PI * 2 / points);
        const radius = size * (0.9 + (Math.sin(i * 2.5) * 0.2)); // Forma dentada consistente
        const pointX = Math.cos(angle) * radius;
        const pointY = Math.sin(angle) * radius;
        if (i === 0) {
            ctx.moveTo(pointX, pointY);
        } else {
            ctx.lineTo(pointX, pointY);
        }
    }
    ctx.closePath();
    ctx.fill();

    // Núcleo de lava pulsante
    const pulse = Math.abs(Math.sin(time / 150));
    const coreGradient = ctx.createRadialGradient(0, 0, 0, 0, 0, size * 0.6);
    coreGradient.addColorStop(0, `rgba(255, 255, 100, ${0.8 + pulse * 0.2})`); // Amarillo brillante
    coreGradient.addColorStop(0.5, `rgba(255, 100, 0, ${0.7 + pulse * 0.2})`); // Naranja
    coreGradient.addColorStop(1, `rgba(200, 0, 0, 0)`);
    ctx.fillStyle = coreGradient;
    ctx.beginPath();
    ctx.arc(0, 0, size * (0.5 + pulse * 0.2), 0, Math.PI * 2);
    ctx.fill();

    ctx.restore();
}

function drawShadowSpike(x, y, size, rotation) {
    ctx.save();
    ctx.translate(x, y);
    ctx.rotate(rotation);

    const gradient = ctx.createLinearGradient(0, -size, 0, size);
    gradient.addColorStop(0, '#9400D3'); // DarkViolet
    gradient.addColorStop(0.5, '#4B0082'); // Indigo
    gradient.addColorStop(1, '#2a2a2a');
    ctx.fillStyle = gradient;

    ctx.shadowColor = '#DA70D6'; // Orchid
    ctx.shadowBlur = 15;

    ctx.beginPath();
    ctx.moveTo(0, -size); // Tip
    ctx.lineTo(-size / 2, size);
    ctx.lineTo(size / 2, size);
    ctx.closePath();
    ctx.fill();

    ctx.restore();
}

function drawFloatingCrystal(x, y, size, timestamp) {
    ctx.save();
    ctx.translate(x, y);
    ctx.rotate(timestamp / 800);

    const gradient = ctx.createLinearGradient(-size, -size, size, size);
    gradient.addColorStop(0, 'rgba(255, 255, 255, 0.9)');
    gradient.addColorStop(0.5, 'rgba(173, 216, 230, 0.8)'); // LightBlue
    gradient.addColorStop(1, 'rgba(70, 130, 180, 0.9)'); // SteelBlue
    ctx.fillStyle = gradient;
    
    ctx.shadowColor = 'cyan';
    ctx.shadowBlur = 20;

    // Main crystal body
    ctx.beginPath();
    ctx.moveTo(0, -size);
    ctx.lineTo(size, 0);
    ctx.lineTo(0, size);
    ctx.lineTo(-size, 0);
    ctx.closePath();
    ctx.fill();

    // Facets
    ctx.strokeStyle = 'rgba(255, 255, 255, 0.5)';
    ctx.lineWidth = 1.5;
    ctx.beginPath();
    ctx.moveTo(0, -size); ctx.lineTo(0, size);
    ctx.moveTo(-size, 0); ctx.lineTo(size, 0);
    ctx.stroke();

    ctx.restore();
}

function drawVoidLeech(x, y, size, timestamp) { // Corregido para apuntar hacia abajo
    ctx.save();
    const pulse = Math.sin(timestamp / 200) * 0.1;
    const bodyLength = size * 2.5;

    // Body
    const gradient = ctx.createLinearGradient(x, y, x, y + bodyLength);
    gradient.addColorStop(0, '#483D8B'); // DarkSlateBlue
    gradient.addColorStop(1, '#1A001A'); // Dark Purple
    ctx.fillStyle = gradient;

    ctx.shadowColor = '#FF00FF'; // Magenta
    ctx.shadowBlur = 15;

    ctx.beginPath();
    ctx.ellipse(x, y + bodyLength / 2, size * (0.5 + pulse), bodyLength / 2, 0, 0, Math.PI * 2);
    ctx.fill();

    // "Eye"
    ctx.fillStyle = '#FF00FF';
    ctx.beginPath();
    ctx.arc(x, y + bodyLength - size / 2, size * 0.3, 0, Math.PI * 2);
    ctx.fill();

    ctx.restore();
}

function drawVoidLashProjectile(x, y, width, height, alpha = 1) {
    // Rediseñado para parecer una grieta en el vacío
    ctx.save();
    const gradient = ctx.createLinearGradient(x, y - height / 2, x, y + height / 2);
    gradient.addColorStop(0, 'rgba(218, 112, 214, 0)'); // Orchid transparente
    gradient.addColorStop(0.2, '#9400D3'); // DarkViolet
    gradient.addColorStop(0.8, '#9400D3');
    gradient.addColorStop(1, 'rgba(218, 112, 214, 0)');
    
    ctx.globalAlpha = alpha;
    ctx.strokeStyle = gradient;
    ctx.lineWidth = width;
    ctx.shadowColor = '#DA70D6';
    ctx.shadowBlur = 20;
    
    ctx.beginPath();
    ctx.moveTo(x, y - height / 2);
    // Añade irregularidades para que parezca una grieta
    for (let i = 0; i <= height; i += 10) {
        ctx.lineTo(x + (Math.random() - 0.5) * 15, y - height / 2 + i);
    }
    ctx.lineTo(x, y + height / 2);
    ctx.stroke();
    
    ctx.restore();
}

function drawSpecialRock(x, y, size, hitsLeft) {
    // Roca con gradiente de metal
    const gradient = ctx.createLinearGradient(x - size, y - size, x + size, y + size);
    gradient.addColorStop(0, '#d1d1d1');
    gradient.addColorStop(0.5, '#f0f0f0');
    gradient.addColorStop(1, '#d1d1d1');
    ctx.fillStyle = gradient;
    ctx.beginPath();
    ctx.arc(x, y, size, 0, Math.PI * 2);
    ctx.fill();
    
    // Borde brillante de oro
    ctx.strokeStyle = '#ffd700';
    ctx.lineWidth = 3;
    ctx.beginPath();
    ctx.arc(x, y, size - 3, 0, Math.PI * 2);
    ctx.stroke();
    
    // Icono de escudo
    ctx.fillStyle = '#ffd700';
    ctx.font = '20px Arial';
    ctx.textAlign = 'center';
    ctx.fillText('🛡️', x, y + 5);
    
    // Contador de golpes
    ctx.fillStyle = '#000000';
    ctx.font = '12px Arial';
    ctx.fillText(hitsLeft.toString(), x - 8, y - 5);
}

function drawBlueRock(x, y, size) {
    // Roca de poder con efecto de neón
    const gradient = ctx.createRadialGradient(x, y, 0, x, y, size);
    gradient.addColorStop(0, '#00eaff');
    gradient.addColorStop(1, '#0073e6');
    ctx.fillStyle = gradient;
    ctx.beginPath();
    ctx.arc(x, y, size, 0, Math.PI * 2);
    ctx.fill();
    
    // Borde de neón
    ctx.strokeStyle = '#ffffff';
    ctx.lineWidth = 2;
    ctx.beginPath();
    ctx.arc(x, y, size, 0, Math.PI * 2);
    ctx.stroke();
    
    // Símbolo de electricidad
    ctx.fillStyle = '#ffffff';
    ctx.font = '18px Arial';
    ctx.textAlign = 'center';
    ctx.fillText('⚡', x, y + 5);
}

function drawDangerRock(x, y, size) {
    // Cuerpo con gradiente oscuro
    const gradient = ctx.createRadialGradient(x, y, 0, x, y, size);
    gradient.addColorStop(0, '#333333');
    gradient.addColorStop(1, '#000000');
    ctx.fillStyle = gradient;
    ctx.beginPath();
    ctx.arc(x, y, size, 0, Math.PI * 2);
    ctx.fill();
    
    // Borde de advertencia
    ctx.strokeStyle = '#ff0000';
    ctx.lineWidth = 3;
    ctx.beginPath();
    ctx.arc(x, y, size, 0, Math.PI * 2);
    ctx.stroke();
    
    // Cráneo y huesos
    ctx.fillStyle = '#ffffff';
    ctx.font = '20px Arial';
    ctx.textAlign = 'center';
    ctx.fillText('☠️', x, y + 5);
}

function drawCorruptedRock(x, y, size, damage, time, hits = 0) {
    const colors = [
        '#FF00FF', // Daño 2 (Magenta)
        '#FF4500', // Daño 3 (Naranja-Rojo)
        '#DA70D6', // Daño 4 (Orquídea)
        '#DC143C'  // Daño 5 (Carmesí)
    ];
    const color = colors[damage - 2] || '#FFFFFF'; // Blanco por defecto si el daño es > 5

    ctx.save();
    // Brillo pulsante
    const pulse = 1 + Math.sin(time / 150) * 0.1;
    ctx.shadowColor = color;
    ctx.shadowBlur = 20 * pulse;

    // Cuerpo principal
    const gradient = ctx.createRadialGradient(x, y, 0, x, y, size);
    gradient.addColorStop(0, '#4B0082'); // Índigo
    gradient.addColorStop(1, '#1A001A'); // Púrpura oscuro
    ctx.fillStyle = gradient;

    // Si la roca ha sido golpeada, la hacemos un poco transparente para indicar daño.
    if (hits > 0) {
        ctx.globalAlpha = 0.6;
    }

    ctx.beginPath();
    ctx.arc(x, y, size, 0, Math.PI * 2);
    ctx.fill();

    // Grietas con energía
    ctx.strokeStyle = hits > 0 ? '#FFFFFF' : color; // Las grietas se vuelven blancas al ser dañadas
    ctx.lineWidth = 1.5;
    for (let i = 0; i < 5; i++) {
        ctx.beginPath();
        const angle = (i * Math.PI * 2 / 5) + (time / 1000);
        ctx.moveTo(x, y);
        ctx.lineTo(x + Math.cos(angle) * size, y + Math.sin(angle) * size);
        ctx.stroke();
    }
    
    // Número de daño
    ctx.fillStyle = 'white';
    ctx.font = 'bold 14px Arial';
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    ctx.fillText(damage, x, y);

    ctx.restore();
    // Restauramos la opacidad global por si la cambiamos.
    ctx.globalAlpha = 1.0;
}

function drawExplosion(x, y, radius) {
    // Onda de choque
    const shockwaveRadius = radius * 1.5;
    const shockwaveAlpha = Math.max(0, 1 - (radius / 40));
    ctx.strokeStyle = `rgba(255, 200, 100, ${shockwaveAlpha})`;
    ctx.lineWidth = 3;
    ctx.beginPath();
    ctx.arc(x, y, shockwaveRadius, 0, Math.PI * 2);
    ctx.stroke();

    // Explosión principal
    const gradient = ctx.createRadialGradient(x, y, 0, x, y, radius);
    gradient.addColorStop(0, 'rgba(255, 255, 255, 1)');
    gradient.addColorStop(0.3, '#ffff00');
    gradient.addColorStop(0.7, '#ff6600');
    gradient.addColorStop(1, 'rgba(255, 102, 0, 0)');
    
    ctx.fillStyle = gradient;
    ctx.beginPath();
    ctx.arc(x, y, radius, 0, Math.PI * 2);
    ctx.fill();
}

function drawMeteorTarget(target) {
    const pulse = Math.abs(Math.sin(target.timer / 100));
    const radius = target.radius * (1 - (target.timer / target.maxTime));
    
    ctx.strokeStyle = `rgba(255, 0, 0, ${0.5 + pulse * 0.5})`;
    ctx.lineWidth = 3;
    ctx.beginPath();
    ctx.arc(target.x, target.y, radius, 0, Math.PI * 2);
    ctx.stroke();
}

function drawMeteor(x, y, size) {
    // Rastro de fuego (ahora va hacia arriba)
    const trailGradient = ctx.createLinearGradient(x, y, x, y - size * 4);
    trailGradient.addColorStop(0, 'rgba(255, 100, 0, 0.8)');
    trailGradient.addColorStop(1, 'rgba(255, 100, 0, 0)');
    ctx.fillStyle = trailGradient;
    ctx.beginPath();
    ctx.ellipse(x, y - size * 2, size / 2, size * 2, 0, 0, Math.PI * 2);
    ctx.fill();

    // Cuerpo del meteorito
    const gradient = ctx.createRadialGradient(x, y, 0, x, y, size);
    gradient.addColorStop(0, '#ffcc00');
    gradient.addColorStop(0.5, '#ff6600');
    gradient.addColorStop(1, '#331100');
    ctx.fillStyle = gradient;
    ctx.beginPath();
    ctx.arc(x, y, size, 0, Math.PI * 2);
    ctx.fill();
}

function drawNovaCrystal(x, y, size, time) {
    ctx.save();
    ctx.translate(x, y);
    ctx.rotate(time / 500); // Slow rotation

    // Sombra eliminada para mejorar el rendimiento
    // Crystal shape (e.g., a diamond)
    const crystalGradient = ctx.createRadialGradient(0, 0, 0, 0, 0, size);
    crystalGradient.addColorStop(0, '#FFFFFF');
    crystalGradient.addColorStop(0.5, '#D0C0FF');
    crystalGradient.addColorStop(1, '#A080FF');
    ctx.fillStyle = crystalGradient;

    ctx.beginPath();
    ctx.moveTo(0, -size); // Top point
    ctx.lineTo(size * 0.8, 0); // Right point
    ctx.lineTo(0, size); // Bottom point
    ctx.lineTo(-size * 0.8, 0); // Left point
    ctx.closePath();
    ctx.fill();

    // Inner facets
    ctx.strokeStyle = 'rgba(255, 255, 255, 0.7)';
    ctx.lineWidth = 1;
    ctx.beginPath();
    ctx.moveTo(0, -size);
    ctx.lineTo(0, size);
    ctx.moveTo(-size * 0.8, 0);
    ctx.lineTo(size * 0.8, 0);
    ctx.stroke();

    ctx.restore();
}

function drawSlowPowerUp(x, y, size, time) {
    ctx.save();
    ctx.translate(x, y);
    ctx.rotate(time / 1000);

    // Cuerpo del reloj de arena
    const gradient = ctx.createLinearGradient(-size, -size, size, size);
    gradient.addColorStop(0, '#e8c44f');
    gradient.addColorStop(1, '#c19b27');
    ctx.fillStyle = gradient;
    ctx.fillRect(-size/2, -size, size, size*2);

    // Cristal
    ctx.fillStyle = 'rgba(200, 220, 255, 0.7)';
    ctx.beginPath();
    ctx.moveTo(0, -size * 0.8);
    ctx.lineTo(size * 0.4, -size * 0.1);
    ctx.lineTo(-size * 0.4, -size * 0.1);
    ctx.closePath();
    ctx.fill();

    ctx.beginPath();
    ctx.moveTo(0, size * 0.8);
    ctx.lineTo(size * 0.4, size * 0.1);
    ctx.lineTo(-size * 0.4, size * 0.1);
    ctx.closePath();
    ctx.fill();

    ctx.font = '24px Arial';
    ctx.fillText('⏳', 0, 6);
    ctx.restore();
}

function drawSlowPowerUp(x, y, size, time) {
    ctx.save();
    ctx.translate(x, y);
    ctx.rotate(time / 1000);

    // Cuerpo del reloj de arena
    const gradient = ctx.createLinearGradient(-size, -size, size, size);
    gradient.addColorStop(0, '#e8c44f');
    gradient.addColorStop(1, '#c19b27');
    ctx.fillStyle = gradient;
    ctx.fillRect(-size/2, -size, size, size*2);

    // Icono de reloj de arena
    ctx.font = '24px Arial';
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    ctx.fillText('⏳', 0, 0);
    ctx.restore();
}

function drawBeamWarning(warning) {
    if (!gameState.boss) return;

    // El efecto se intensifica a medida que se acerca el ataque
    const fadeInAlpha = 1 - (warning.timer / warning.duration);
    const pulse = Math.sin(Date.now() / 50);

    const p1 = { x: gameState.boss.x, y: gameState.boss.y + 20 };
    const p2 = { x: p1.x + 1000 * Math.cos(warning.angle), y: p1.y + 1000 * Math.sin(warning.angle) };

    ctx.save();
    ctx.strokeStyle = `rgba(255, 100, 0, ${fadeInAlpha * 0.7})`;
    ctx.lineWidth = 2 + pulse * 2;
    ctx.setLineDash([15, 10]); // Línea discontinua
    ctx.beginPath();
    ctx.moveTo(p1.x, p1.y);
    ctx.lineTo(p2.x, p2.y);
    ctx.stroke();
    ctx.restore();
}

function drawSingularityWarning(warning, timestamp) {
    const progress = 1 - (warning.timer / warning.duration); // 0 a 1
    const pulse = Math.abs(Math.sin(timestamp / 80));
    const radius = 50 * progress; // El área de advertencia crece
    const alpha = 0.5 + pulse * 0.3;

    ctx.save();
    ctx.strokeStyle = `rgba(148, 0, 211, ${alpha})`; // Púrpura
    ctx.lineWidth = 3 + pulse * 2;
    ctx.shadowColor = '#FF00FF';
    ctx.shadowBlur = 15;

    ctx.beginPath();
    ctx.arc(warning.x, warning.y, radius, 0, Math.PI * 2);
    ctx.stroke();

    // Líneas giratorias para indicar un vórtice
    ctx.lineWidth = 2;
    for (let i = 0; i < 4; i++) {
        ctx.beginPath();
        const angle = (i / 4) * Math.PI * 2 + (timestamp / 500);
        ctx.arc(warning.x, warning.y, radius * 0.7, angle, angle + Math.PI / 4);
        ctx.stroke();
    }
    ctx.restore();
}

function drawVoidLashWarning(warning, timestamp) {
    // El efecto se intensifica a medida que se acerca el ataque
    const intensity = 1 - (warning.timer / warning.duration);
    const pulse = Math.abs(Math.sin(timestamp / 100));

    // Nuevo indicador lateral
    ctx.save();
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    ctx.font = `bold ${40 + pulse * 10}px Arial`;
    ctx.fillStyle = `rgba(255, 0, 255, ${0.6 + pulse * 0.4})`;
    ctx.shadowColor = '#FF00FF';
    ctx.shadowBlur = 20;
    ctx.fillText('!', warning.x, warning.y);
    ctx.restore();
}

function drawVoidFragment(x, y, size, timestamp) {
    ctx.save();
    const pulse = 1 + Math.sin(timestamp / 100) * 0.2;
    const rotation = timestamp / 300;

    ctx.translate(x, y);
    ctx.rotate(rotation);

    const gradient = ctx.createRadialGradient(0, 0, 0, 0, 0, size * pulse);
    gradient.addColorStop(0, '#FF00FF'); // Magenta
    gradient.addColorStop(0.7, '#4B0082'); // Indigo
    gradient.addColorStop(1, 'rgba(0,0,0,0)');

    ctx.fillStyle = gradient;
    ctx.shadowColor = '#FF00FF';
    ctx.shadowBlur = 15;

    // Forma de fragmento irregular
    ctx.beginPath();
    ctx.moveTo(0, -size * pulse);
    for (let i = 1; i <= 6; i++) {
        const angle = (i / 6) * Math.PI * 2;
        const radius = size * pulse * (i % 2 === 0 ? 0.6 : 1.0);
        ctx.lineTo(Math.cos(angle) * radius, Math.sin(angle) * radius);
    }
    ctx.closePath();
    ctx.fill();

    ctx.restore();
}

function drawVoidSpitter(x, y, size, timestamp, hits) {
    ctx.save();
    const pulse = Math.sin(timestamp / 250) * 0.05;
    const bodySize = size * (1 + pulse);

    // Cuerpo principal con gradiente
    const gradient = ctx.createRadialGradient(x, y, 0, x, y, bodySize);
    gradient.addColorStop(0, '#6a0dad'); // Púrpura brillante
    gradient.addColorStop(1, '#2a002a'); // Púrpura muy oscuro
    ctx.fillStyle = gradient;

    ctx.shadowColor = '#8A2BE2'; // Azul-Violeta
    ctx.shadowBlur = 15;

    // Si ha sido golpeado, se vuelve algo transparente
    if (hits > 0) {
        ctx.globalAlpha = 1 - (hits * 0.25);
    }

    // Dibuja un cuerpo con forma de ojo
    ctx.beginPath();
    ctx.ellipse(x, y, bodySize, bodySize * 0.7, 0, 0, Math.PI * 2);
    ctx.fill();

    // "Boca" o apertura inferior desde donde dispara
    ctx.fillStyle = '#1a001a';
    ctx.beginPath();
    ctx.arc(x, y + bodySize * 0.4, bodySize * 0.3, 0, Math.PI, false);
    ctx.fill();

    ctx.restore();
}

function drawVoidSpit(x, y, size, timestamp) {
    ctx.save();
    const pulse = 1 + Math.sin(timestamp / 120) * 0.2;
    const gradient = ctx.createRadialGradient(x, y, 0, x, y, size * pulse);
    gradient.addColorStop(0, '#DDA0DD'); // Ciruela
    gradient.addColorStop(1, '#8A2BE2'); // Azul-Violeta
    ctx.fillStyle = gradient;
    ctx.beginPath();
    ctx.arc(x, y, size * pulse, 0, Math.PI * 2);
    ctx.fill();
    ctx.restore();
}

function drawCoin(x, y, size, timestamp) {
    ctx.save();
    const pulse = 1 + Math.sin(timestamp / 150) * 0.1;
    const rotation = (timestamp / 500) % (Math.PI * 2);

    ctx.translate(x, y);
    ctx.rotate(rotation);

    // Gradiente dorado
    const gradient = ctx.createRadialGradient(0, 0, 0, 0, 0, size * pulse);
    gradient.addColorStop(0, '#FFF700'); // Amarillo brillante
    gradient.addColorStop(0.6, '#FFD700'); // Dorado
    gradient.addColorStop(1, '#B8860B'); // Dorado oscuro
    ctx.fillStyle = gradient;

    ctx.shadowColor = '#FFD700';
    ctx.shadowBlur = 10;

    ctx.beginPath();
    ctx.arc(0, 0, size * pulse, 0, Math.PI * 2);
    ctx.fill();

    // Símbolo de la moneda (opcional, un simple brillo)
    ctx.fillStyle = 'rgba(255, 255, 255, 0.7)';
    ctx.font = `bold ${size}px "Cinzel"`;
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    ctx.fillText('C', 0, 1);

    ctx.restore();
}

function drawVoidLashProjectile(x, y, width, height, alpha = 1) {
    // Rediseñado para parecer una grieta en el vacío
    ctx.save();
    const gradient = ctx.createLinearGradient(x, y - height / 2, x, y + height / 2);
    gradient.addColorStop(0, 'rgba(218, 112, 214, 0)'); // Orchid transparente
    gradient.addColorStop(0.2, '#9400D3'); // DarkViolet
    gradient.addColorStop(0.8, '#9400D3');
    gradient.addColorStop(1, 'rgba(218, 112, 214, 0)');
    
    ctx.globalAlpha = alpha;
    ctx.strokeStyle = gradient;
    ctx.lineWidth = width;
    ctx.shadowColor = '#DA70D6';
    ctx.shadowBlur = 20;
    
    ctx.beginPath();
    ctx.moveTo(x, y - height / 2);
    // Añade irregularidades para que parezca una grieta
    for (let i = 0; i <= height; i += 10) {
        ctx.lineTo(x + (Math.random() - 0.5) * 15, y - height / 2 + i);
    }
    ctx.lineTo(x, y + height / 2);
    ctx.stroke();
    
    ctx.restore();
}

const DragonColorPalettes = {
    INFERNAL: {
        body: ['#ff755c', '#e0452a', '#b32712'],
        chest: ['#ff8c66', '#dd4422'],
        muscle: '#aa1100',
        wings: ['#ff6644', '#cc3322', '#881100'],
        wingBones: '#7a150a',
        horns: '#2a1a1a',
        eyes: '#ffaa00',
    },
    SHADOW: {
        body: ['#2a2a2a', '#111', '#2a2a2a'],
        chest: ['#444', '#1a1a1a', '#000'],
        wings: ['rgba(50, 50, 50, 0.8)', 'rgba(20, 0, 30, 0.9)', 'rgba(0, 0, 0, 0.7)'],
        wingBones: '#9400D3', // Purple
        eyes: '#9400D3',
    }
};

function _drawDragonBackground(time) {
    // Nubes de tormenta alrededor del gameState.boss
    ctx.fillStyle = 'rgba(30, 20, 20, 0.4)';
    for (let i = 0; i < 8; i++) {
        const angle = (i / 8) * Math.PI * 2 + time * 0.1;
        const distance = 200 + 50 * Math.sin(time * 0.3 + i);
        const x = gameState.boss.x + Math.cos(angle) * distance;
        const y = gameState.boss.y - 80 + Math.sin(angle) * distance;
        const radius = 40 + 20 * Math.sin(time * 0.5 + i);
        
        ctx.beginPath();
        ctx.arc(x, y, radius, 0, Math.PI * 2);
        ctx.fill();
    }
}

function _drawDragonAura(time) {
    ctx.save();
    ctx.globalAlpha = 0.1;
    for (let i = 0; i < 3; i++) {
        const auraSize = gameState.boss.size * (1.5 + i * 0.2) + Math.sin(time * 2 + i) * 5;
        const auraGradient = ctx.createRadialGradient(gameState.boss.x, gameState.boss.y, 0, gameState.boss.x, gameState.boss.y, auraSize);
        auraGradient.addColorStop(0, 'rgba(255, 150, 0, 0)');
        auraGradient.addColorStop(0.8, 'rgba(255, 100, 0, 0.3)');
        auraGradient.addColorStop(1, 'rgba(255, 50, 0, 0)');
        ctx.fillStyle = auraGradient;
        ctx.beginPath();
        ctx.ellipse(gameState.boss.x, gameState.boss.y, auraSize + Math.cos(time*3 + i) * 10, auraSize - Math.cos(time*3 + i) * 10, 0, 0, Math.PI * 2);
        ctx.fill();
    }
    ctx.restore();
}

function _drawDragonBodyAndTail(time, palette) {
    const breathingEffect = Math.sin(time * 0.8) * 2; // Efecto de respiración
    // Torso principal - forma ovalada más alargada
    const bodyGradient = ctx.createLinearGradient(
        gameState.boss.x - 40, gameState.boss.y + 20,
        gameState.boss.x + 40, gameState.boss.y - 20
    );
    bodyGradient.addColorStop(0, palette.body[0]);
    bodyGradient.addColorStop(0.5, palette.body[1]);
    bodyGradient.addColorStop(1, palette.body[2]);
    ctx.fillStyle = bodyGradient;
    
    ctx.beginPath();
    ctx.ellipse(gameState.boss.x, gameState.boss.y, gameState.boss.size * 1.2 + breathingEffect, gameState.boss.size * 0.8, 0, 0, Math.PI * 2);
    ctx.fill();
    
    // Glow pulsante del pecho (sombra eliminada para rendimiento)

    // Pecho y abdomen - forma más robusta
    const chestGradient = ctx.createRadialGradient(
        gameState.boss.x, gameState.boss.y + 15, 0,
        gameState.boss.x, gameState.boss.y + 15, gameState.boss.size * 0.7
    );
    chestGradient.addColorStop(0, palette.chest[0]);
    chestGradient.addColorStop(1, palette.chest[1]);
    ctx.fillStyle = chestGradient;
    
    ctx.beginPath();
    ctx.ellipse(gameState.boss.x, gameState.boss.y + 20, gameState.boss.size * 0.9 + breathingEffect, gameState.boss.size * 0.6, 0, 0, Math.PI * 2);
    ctx.fill();
    
    // Musculatura del torso
    ctx.strokeStyle = palette.muscle || '#aa1100';
    ctx.lineWidth = 2;
    ctx.beginPath();
    ctx.ellipse(gameState.boss.x, gameState.boss.y, gameState.boss.size * 1.1, gameState.boss.size * 0.7, 0, 0, Math.PI * 2);
    ctx.stroke();
    
    // Cola larga y poderosa
    ctx.shadowBlur = 15;
    for (let i = 0; i <= 12; i++) {
        const t = i / 12;
        const tailWidth = gameState.boss.size * 0.6 * (1 - t * 0.7);
        const tailX = gameState.boss.x - 60 - Math.cos(time * 0.3) * 15 * t;
        const tailY = gameState.boss.y + 30 + i * 8 + Math.sin(time + t * Math.PI) * 10;

        // Añadida comprobación de seguridad para evitar radios no finitos.
        if (!isFinite(tailWidth) || tailWidth <= 0) continue;
        
        const tailSegmentGradient = ctx.createRadialGradient(tailX, tailY, 0, tailX, tailY, tailWidth);
        tailSegmentGradient.addColorStop(0, palette.wings[0]);
        tailSegmentGradient.addColorStop(0.7, palette.wings[1]);
        tailSegmentGradient.addColorStop(1, palette.wings[2]);
        ctx.fillStyle = tailSegmentGradient;
        
        ctx.beginPath();
        ctx.ellipse(tailX, tailY, tailWidth, tailWidth * 0.8, 0, 0, Math.PI * 2);
        ctx.fill(); // Mucho más rápido que crear cada vez una sombra difuminada
    }
    
    // Púas de la cola
    ctx.fillStyle = '#331100';
    for (let i = 0; i <= 8; i++) {
        const t = i / 8;
        const tailWidth = gameState.boss.size * 0.6 * (1 - t * 0.7);
        const tailX = gameState.boss.x - 65 - Math.cos(time * 0.3) * 15 * t;
        const tailY = gameState.boss.y + 35 + i * 9 + Math.sin(time + t * Math.PI) * 10;
        
        ctx.beginPath();
        ctx.moveTo(tailX, tailY - tailWidth * 0.8);
        ctx.lineTo(tailX - 8, tailY - tailWidth * 1.5);
        ctx.lineTo(tailX + 8, tailY - tailWidth * 1.5);
        ctx.closePath();
        ctx.fill();
    }
}

function _drawDragonLegs(time) {
    // Patas traseras musculosas
    // Muslo izquierdo
    ctx.fillStyle = '#cc2211';
    ctx.beginPath();
    ctx.ellipse(gameState.boss.x - 35, gameState.boss.y + 30, 18, 25, -0.3, 0, Math.PI * 2);
    ctx.fill();
    
    // Pantorrilla izquierda
    ctx.beginPath();
    ctx.ellipse(gameState.boss.x - 45, gameState.boss.y + 60, 12, 20, -0.4, 0, Math.PI * 2);
    ctx.fill();
    
    // Muslo derecho
    ctx.beginPath();
    ctx.ellipse(gameState.boss.x + 35, gameState.boss.y + 30, 18, 25, 0.3, 0, Math.PI * 2);
    ctx.fill();
    
    // Pantorrilla derecha
    ctx.beginPath();
    ctx.ellipse(gameState.boss.x + 45, gameState.boss.y + 60, 12, 20, 0.4, 0, Math.PI * 2);
    ctx.fill();
    
    // Garras traseras
    ctx.fillStyle = '#333333';
    // Garra izquierda
    for (let i = -1; i <= 1; i++) {
        ctx.beginPath();
        ctx.moveTo(gameState.boss.x - 45 + i * 6, gameState.boss.y + 80);
        ctx.lineTo(gameState.boss.x - 50 + i * 8, gameState.boss.y + 95 + Math.sin(time * 2) * 2);
        ctx.lineTo(gameState.boss.x - 40 + i * 4, gameState.boss.y + 90);
        ctx.closePath();
        ctx.fill();
    }
    
    // Garra derecha
    for (let i = -1; i <= 1; i++) {
        ctx.beginPath();
        ctx.moveTo(gameState.boss.x + 45 + i * 6, gameState.boss.y + 80);
        ctx.lineTo(gameState.boss.x + 50 + i * 8, gameState.boss.y + 95 + Math.sin(time * 2 + Math.PI) * 2);
        ctx.lineTo(gameState.boss.x + 40 + i * 4, gameState.boss.y + 90);
        ctx.closePath();
        ctx.fill();
    }
    
    // Patas delanteras
    // Muslo delantero izquierdo
    ctx.fillStyle = '#dd3322';
    ctx.beginPath();
    ctx.ellipse(gameState.boss.x - 25, gameState.boss.y + 10, 15, 22, -0.5, 0, Math.PI * 2);
    ctx.fill();
    
    // Pantorrilla delantera izquierda
    ctx.beginPath();
    ctx.ellipse(gameState.boss.x - 35, gameState.boss.y + 40, 10, 18, -0.6, 0, Math.PI * 2);
    ctx.fill();
    
    // Muslo delantero derecho
    ctx.beginPath();
    ctx.ellipse(gameState.boss.x + 25, gameState.boss.y + 10, 15, 22, 0.5, 0, Math.PI * 2);
    ctx.fill();
    
    // Pantorrilla delantera derecha
    ctx.beginPath();
    ctx.ellipse(gameState.boss.x + 35, gameState.boss.y + 40, 10, 18, 0.6, 0, Math.PI * 2);
    ctx.fill();
    
    // Garras delanteras
    ctx.fillStyle = '#333333';
    // Garra delantera izquierda
    for (let i = -1; i <= 1; i++) {
        ctx.beginPath();
        ctx.moveTo(gameState.boss.x - 35 + i * 5, gameState.boss.y + 58);
        ctx.lineTo(gameState.boss.x - 40 + i * 7, gameState.boss.y + 72 + Math.sin(time * 2) * 2);
        ctx.lineTo(gameState.boss.x - 30 + i * 3, gameState.boss.y + 68);
        ctx.closePath();
        ctx.fill();
    }
    
    // Garra delantera derecha
    for (let i = -1; i <= 1; i++) {
        ctx.beginPath();
        ctx.moveTo(gameState.boss.x + 35 + i * 5, gameState.boss.y + 58);
        ctx.lineTo(gameState.boss.x + 40 + i * 7, gameState.boss.y + 72 + Math.sin(time * 2 + Math.PI) * 2);
        ctx.lineTo(gameState.boss.x + 30 + i * 3, gameState.boss.y + 68);
        ctx.closePath();
        ctx.fill();
    }
}

function _drawDragonDetails(time) {
    // Escamas detalladas en el cuerpo
    ctx.shadowBlur = 0;
    // Escamas del torso (reducido para mejorar rendimiento)
    for (let row = 0; row < 3; row++) {
        const rowY = gameState.boss.y - 20 + row * 15;
        const rowWidth = gameState.boss.size * 1.2 * (1 - Math.abs(row - 2) * 0.2);
        const scaleCount = 6 + Math.floor(Math.abs(row - 2) * 2);
        
        for (let i = 0; i < scaleCount; i++) {
            const x = gameState.boss.x + (i - (scaleCount-1)/2) * (rowWidth / (scaleCount-1 || 1));
            const y = rowY;
            
            // Gradiente para cada escama
            const scaleGradient = ctx.createRadialGradient(x, y, 0, x, y, 8);
            scaleGradient.addColorStop(0, 'rgba(255, 150, 100, 0.8)');
            scaleGradient.addColorStop(1, 'rgba(180, 30, 10, 0.4)');
            ctx.fillStyle = scaleGradient;
            
            ctx.beginPath();
            ctx.ellipse(x, y, 8, 5, 0, 0, Math.PI * 2);
            ctx.fill();
            
            // Borde de la escama
            ctx.strokeStyle = 'rgba(150, 20, 5, 0.6)';
            ctx.lineWidth = 1;
            ctx.stroke();
        }
    }
}

function _drawDragonWings(time, palette) {
    // Alas membranosas con estructura ósea
    ctx.shadowColor = 'rgba(0, 0, 0, 0.4)';
    ctx.shadowBlur = 15;

     // Estructura del ala izquierda
    const leftWingX = gameState.boss.x - 40 + Math.sin(time * 0.5) * 5;
    const leftWingY = gameState.boss.y - 30 + Math.cos(time * 0.3) * 3;
    
    // Membrana del ala izquierda
    const leftWingGradient = ctx.createRadialGradient(
        leftWingX, leftWingY, 0,
        leftWingX - 40, leftWingY - 30, 60
    );
    leftWingGradient.addColorStop(0, palette.wings[0]);
    leftWingGradient.addColorStop(0.5, palette.wings[1]);
    leftWingGradient.addColorStop(1, palette.wings[2]);
    ctx.fillStyle = leftWingGradient;
    
    ctx.beginPath();
    ctx.moveTo(gameState.boss.x - 15, gameState.boss.y + 5);
    ctx.quadraticCurveTo(
        leftWingX - 50, leftWingY - 60 + Math.sin(time) * 5,
        leftWingX - 80, leftWingY - 20
    );
    ctx.quadraticCurveTo(
        leftWingX - 35, leftWingY + 40,
        gameState.boss.x - 15, gameState.boss.y + 5
    );
    ctx.fill();
    
    // Estructura ósea del ala izquierda
    ctx.strokeStyle = palette.wingBones;
    ctx.lineWidth = 3;
    ctx.beginPath();
    ctx.moveTo(gameState.boss.x - 15, gameState.boss.y + 5);
    ctx.lineTo(leftWingX - 30, leftWingY - 5);
    ctx.lineTo(leftWingX - 70, leftWingY - 40);
    ctx.stroke();
    
    ctx.lineWidth = 2;
    for (let i = 1; i <= 5; i++) {
        ctx.beginPath();
        ctx.moveTo(leftWingX - 30 + (i-1)*8, leftWingY - 5 - (i-1)*6);
        ctx.lineTo(leftWingX - 70 + (i-1)*12, leftWingY - 40 - (i-1)*8);
        ctx.stroke();
    }
    
    // Estructura del ala derecha
    const rightWingX = gameState.boss.x + 40 + Math.sin(time * 0.5 + Math.PI) * 5;
    const rightWingY = gameState.boss.y - 30 + Math.cos(time * 0.3 + Math.PI) * 3;
    
    // Membrana del ala derecha
    const rightWingGradient = ctx.createRadialGradient(
        rightWingX, rightWingY, 0,
        rightWingX + 40, rightWingY - 30, 60
    );
    rightWingGradient.addColorStop(0, palette.wings[0]);
    rightWingGradient.addColorStop(0.5, palette.wings[1]);
    rightWingGradient.addColorStop(1, palette.wings[2]);
    ctx.fillStyle = rightWingGradient;
    
    ctx.beginPath();
    ctx.moveTo(gameState.boss.x + 15, gameState.boss.y + 5);
    ctx.quadraticCurveTo(
        rightWingX + 50, rightWingY - 60 + Math.sin(time + Math.PI) * 5,
        rightWingX + 80, rightWingY - 20
    );
    ctx.quadraticCurveTo(
        rightWingX + 35, rightWingY + 40,
        gameState.boss.x + 15, gameState.boss.y + 5
    );
    ctx.fill();
    
    // Estructura ósea del ala derecha
    ctx.strokeStyle = palette.wingBones;
    ctx.lineWidth = 3;
    ctx.beginPath();
    ctx.moveTo(gameState.boss.x + 15, gameState.boss.y + 5);
    ctx.lineTo(rightWingX + 30, rightWingY - 5);
    ctx.lineTo(rightWingX + 70, rightWingY - 40);
    ctx.stroke();
    
    ctx.lineWidth = 2;
    for (let i = 1; i <= 5; i++) {
        ctx.beginPath();
        ctx.moveTo(rightWingX + 30 - (i-1)*8, rightWingY - 5 - (i-1)*6);
        ctx.lineTo(rightWingX + 70 - (i-1)*12, rightWingY - 40 - (i-1)*8);
        ctx.stroke();
    }
}

function _drawDragonHeadAndNeck(time, palette) {
    const headBob = Math.sin(time * 0.8) * 2; // Movimiento sutil de la cabeza
    // Cuello musculoso conectando cuerpo y cabeza
    ctx.shadowBlur = 10;
    const neckGradient = ctx.createLinearGradient(
        gameState.boss.x, gameState.boss.y - 40,
        gameState.boss.x, gameState.boss.y - 10
    );
    neckGradient.addColorStop(0, palette.body[0]);
    neckGradient.addColorStop(1, palette.body[1]);
    ctx.fillStyle = neckGradient;
    
    // Base del cuello
    ctx.beginPath();
    ctx.ellipse(gameState.boss.x, gameState.boss.y - 25 + headBob, 20, 30, 0, 0, Math.PI * 2);
    ctx.fill();

    // Músculos del cuello
    ctx.fillStyle = palette.chest[1];
    ctx.beginPath();
    ctx.ellipse(gameState.boss.x - 8, gameState.boss.y - 35, 8, 15, 0.5, 0, Math.PI * 2);
    ctx.ellipse(gameState.boss.x + 8, gameState.boss.y - 35, 8, 15, -0.5, 0, Math.PI * 2);
    ctx.fill();

    // Pliegues del cuello
    ctx.strokeStyle = palette.muscle || '#aa1100';
    ctx.lineWidth = 2;
    for (let i = 1; i <= 3; i++) {
        ctx.beginPath();
        ctx.ellipse(
            gameState.boss.x, 
            gameState.boss.y - 40 + i * 8 + headBob, 
            16 - i * 2, 
            5, 
            0, 0, Math.PI * 2
        );
        ctx.stroke(); // stroke es relativamente barato en comparación con fill con sombras
    }
    
    // Cabeza detallada
    ctx.shadowBlur = 15;
    const headGradient = ctx.createRadialGradient(
        gameState.boss.x - 5, gameState.boss.y - 65 + headBob, 0,
        gameState.boss.x, gameState.boss.y - 60 + headBob, 28
    );
    headGradient.addColorStop(0, palette.wings[0]);
    headGradient.addColorStop(0.7, palette.chest[1]);
    headGradient.addColorStop(1, palette.muscle || '#aa1100');
    ctx.fillStyle = headGradient;
    
    // Forma de la cabeza
    ctx.beginPath();
    ctx.ellipse(gameState.boss.x, gameState.boss.y - 60 + headBob, 28, 25, 0, 0, Math.PI * 2);
    ctx.fill();
    
    // Mandíbula inferior
    ctx.fillStyle = palette.body[1];
    ctx.beginPath();
    ctx.ellipse(gameState.boss.x, gameState.boss.y - 50 + headBob, 22, 15, 0, 0, Math.PI * 2);
    ctx.fill();
    
    // Mejillas
    ctx.fillStyle = palette.chest[1];
    ctx.beginPath();
    ctx.ellipse(gameState.boss.x - 20, gameState.boss.y - 58 + headBob, 10, 8, 0, 0, Math.PI * 2);
    ctx.ellipse(gameState.boss.x + 20, gameState.boss.y - 58 + headBob, 10, 8, 0, 0, Math.PI * 2);
    ctx.fill();
    
    // Cuernos con textura
    ctx.fillStyle = palette.horns || '#2a1a1a';
    // Cuerno izquierdo
    ctx.beginPath();
    ctx.moveTo(gameState.boss.x - 20, gameState.boss.y - 65 + headBob);
    ctx.quadraticCurveTo(
        gameState.boss.x - 45, gameState.boss.y - 105 + Math.sin(time * 0.5) * 2,
        gameState.boss.x - 35, gameState.boss.y - 85
    );
    ctx.quadraticCurveTo(
        gameState.boss.x - 15, gameState.boss.y - 75,
        gameState.boss.x - 20, gameState.boss.y - 65 + headBob
    );
    ctx.fill();
    
    // Cuerno derecho
    ctx.beginPath();
    ctx.moveTo(gameState.boss.x + 20, gameState.boss.y - 65 + headBob);
    ctx.quadraticCurveTo(
        gameState.boss.x + 45, gameState.boss.y - 105 + Math.sin(time * 0.5 + Math.PI) * 2,
        gameState.boss.x + 35, gameState.boss.y - 85
    );
    ctx.quadraticCurveTo(
        gameState.boss.x + 15, gameState.boss.y - 75,
        gameState.boss.x + 20, gameState.boss.y - 65 + headBob
    );
    ctx.fill();
    
    // Textura de los cuernos
    ctx.strokeStyle = '#1a0a0a';
    ctx.lineWidth = 1;
    for (let i = 0; i < 6; i++) {
        ctx.beginPath();
        ctx.moveTo(gameState.boss.x - 20 + i * 2, gameState.boss.y - 65 - i * 3 + headBob);
        ctx.lineTo(gameState.boss.x - 35 + i * 2, gameState.boss.y - 85 - i * 2);
        ctx.stroke();
        
        ctx.beginPath();
        ctx.moveTo(gameState.boss.x + 20 - i * 2, gameState.boss.y - 65 - i * 3 + headBob);
        ctx.lineTo(gameState.boss.x + 35 - i * 2, gameState.boss.y - 85 - i * 2);
        ctx.stroke();
    }
    
    // Cresta en la cabeza
    ctx.fillStyle = '#331100';
    for (let i = -3; i <= 3; i++) {
        const x = gameState.boss.x + i * 8;
        ctx.beginPath();
        ctx.moveTo(x, gameState.boss.y - 75 + headBob);
        ctx.lineTo(x - 4, gameState.boss.y - 95 - Math.abs(i) * 2);
        ctx.lineTo(x + 4, gameState.boss.y - 95 - Math.abs(i) * 2);
        ctx.closePath();
        ctx.fill();
    }
    
    // Ojos realistas
    const blink = time % 150 < 4; // Parpadea cada ~15 segundos
    if (blink) {
        ctx.fillStyle = '#aa1100';
        ctx.beginPath();
        ctx.fillRect(gameState.boss.x - 18, gameState.boss.y - 66 + headBob, 12, 4);
        ctx.fillRect(gameState.boss.x + 6, gameState.boss.y - 66 + headBob, 12, 4);
        ctx.fill();
    } else {
        // Esclerótica
        ctx.fillStyle = '#ffe0a0';
        ctx.beginPath();
        ctx.arc(gameState.boss.x - 12, gameState.boss.y - 63 + headBob, 6, 0, Math.PI * 2);
        ctx.arc(gameState.boss.x + 12, gameState.boss.y - 63 + headBob, 6, 0, Math.PI * 2);
        ctx.fill();
        
        // Iris
        ctx.fillStyle = palette.eyes;
        ctx.beginPath();
        ctx.arc(gameState.boss.x - 12, gameState.boss.y - 63 + headBob, 4, 0, Math.PI * 2);
        ctx.arc(gameState.boss.x + 12, gameState.boss.y - 63 + headBob, 4, 0, Math.PI * 2);
        ctx.fill();
        
        // Pupilas
        ctx.fillStyle = '#000000';
        ctx.beginPath();
        ctx.arc(gameState.boss.x - 12, gameState.boss.y - 63 + headBob, 2, 0, Math.PI * 2);
        ctx.arc(gameState.boss.x + 12, gameState.boss.y - 63 + headBob, 2, 0, Math.PI * 2);
        ctx.fill();
        
        // Reflejo en los ojos
        ctx.fillStyle = '#ffffff';
        ctx.beginPath();
        ctx.arc(gameState.boss.x - 10, gameState.boss.y - 65 + headBob, 1, 0, Math.PI * 2);
        ctx.arc(gameState.boss.x + 14, gameState.boss.y - 65 + headBob, 1, 0, Math.PI * 2);
        ctx.fill();
    }
    
    // Arrugas alrededor de los ojos
    ctx.strokeStyle = palette.muscle || '#aa1100';
    ctx.lineWidth = 1;
    ctx.beginPath();
    ctx.arc(gameState.boss.x - 12, gameState.boss.y - 63 + headBob, 8, 0.2 * Math.PI, 0.8 * Math.PI);
    ctx.stroke();
    ctx.beginPath();
    ctx.arc(gameState.boss.x + 12, gameState.boss.y - 63 + headBob, 8, 0.2 * Math.PI, 0.8 * Math.PI, true);
    ctx.stroke();
    
    // Dientes afilados
    ctx.fillStyle = '#f8f8f8';
    
    // Dientes superiores
    for (let i = -4; i <= 4; i++) {
        if (i === 0) continue; // Saltar el centro
        const x = gameState.boss.x + i * 6;
        ctx.beginPath();
        ctx.moveTo(x, gameState.boss.y - 52 + headBob);
        ctx.lineTo(x - 2, gameState.boss.y - 40);
        ctx.lineTo(x + 2, gameState.boss.y - 40); // Dibujar los dientes es barato
        ctx.closePath();
        ctx.fill();
    }
    
    // Dientes inferiores
    for (let i = -3; i <= 3; i++) {
        const x = gameState.boss.x + i * 7;
        ctx.beginPath();
        ctx.moveTo(x, gameState.boss.y - 42 + headBob);
        ctx.lineTo(x - 2, gameState.boss.y - 32);
        ctx.lineTo(x + 2, gameState.boss.y - 32);
        ctx.closePath();
        ctx.fill();
    }
    
    // Lengua
    ctx.fillStyle = '#cc3355';
    ctx.beginPath();
    ctx.ellipse(gameState.boss.x, gameState.boss.y - 37 + headBob, 8, 15, 0, 0, Math.PI * 2);
    ctx.fill();
}

function _drawDragonFire(time) {
    // Fuego de la boca con animación mejorada
    ctx.shadowBlur = 0;
    
    // Base del fuego
    const fireGradient = ctx.createRadialGradient(
        gameState.boss.x, gameState.boss.y - 47, 0,
        gameState.boss.x, gameState.boss.y - 47, 40
    );
    fireGradient.addColorStop(0, `rgba(255, 255, 100, 0.9)`);
    fireGradient.addColorStop(0.3, `rgba(255, 150, 30, 0.8)`);
    fireGradient.addColorStop(0.7, `rgba(255, 60, 10, 0.6)`);
    fireGradient.addColorStop(1, `rgba(200, 20, 0, 0)`);
    
    ctx.fillStyle = fireGradient;
    ctx.beginPath();
    ctx.moveTo(gameState.boss.x, gameState.boss.y - 47);
    ctx.quadraticCurveTo(
        gameState.boss.x - 35 + Math.sin(time * 2) * 5, 
        gameState.boss.y - 95 + Math.sin(time * 3) * 10,
        gameState.boss.x - 20, 
        gameState.boss.y - 70
    );
    ctx.quadraticCurveTo(
        gameState.boss.x + Math.sin(time * 1.5) * 10, 
        gameState.boss.y - 115 + Math.sin(time * 2.5) * 15,
        gameState.boss.x + 20, 
        gameState.boss.y - 70
    );
    ctx.quadraticCurveTo(
        gameState.boss.x + 35 + Math.sin(time * 2 + 1) * 5, 
        gameState.boss.y - 95 + Math.sin(time * 3 + 1) * 10,
        gameState.boss.x, 
        gameState.boss.y - 47
    );
    ctx.fill();
    
    // Llamas individuales
    for (let i = 0; i < 6; i++) {
        const phase = time + i * 0.5;
        const height = 18 + 12 * Math.sin(phase * 2);
        const width = 10 + 6 * Math.sin(phase * 1.5);
        const x = gameState.boss.x + (i - 2.5) * 7;
        const y = gameState.boss.y - 85 - 5 * Math.sin(phase);
        
        const flameGradient = ctx.createLinearGradient(x, y + height, x, y);
        flameGradient.addColorStop(0, `rgba(255, 100, 10, 0.3)`);
        flameGradient.addColorStop(0.5, `rgba(255, 200, 50, 0.6)`);
        flameGradient.addColorStop(1, `rgba(255, 255, 150, 0.8)`);
        
        ctx.fillStyle = flameGradient;
        ctx.beginPath();
        ctx.ellipse(x, y, width, height, 0, 0, Math.PI * 2);
        ctx.fill();
    }
    
    // Chispas del fuego
    ctx.fillStyle = '#ffffff';
    for (let i = 0; i < 12; i++) {
        const phase = time + i;
        const x = gameState.boss.x + Math.sin(phase * 3) * 30;
        const y = gameState.boss.y - 95 - i * 6 - Math.sin(phase * 2) * 12;
        const size = 1 + Math.sin(phase) * 0.5;
        
        ctx.globalAlpha = 0.7 - i * 0.06;
        ctx.beginPath();
        ctx.arc(x, y, size, 0, Math.PI * 2);
        ctx.fill();
    }
    ctx.globalAlpha = 1;
    
    // Humo del fuego
    ctx.fillStyle = 'rgba(50, 30, 30, 0.2)';
    for (let i = 0; i < 10; i++) {
        const phase = time + i * 0.3;
        const x = gameState.boss.x + Math.sin(phase * 1.5) * 20;
        const y = gameState.boss.y - 105 - i * 9;
        const size = 10 + i * 2 + Math.sin(phase) * 4;
        
        ctx.beginPath();
        ctx.arc(x, y, size, 0, Math.PI * 2);
        ctx.fill();
    }
}

function _drawDragonFireBeam(time) {
   if (!gameState.boss || !gameState.boss.isBeaming) return;

    ctx.save();
    const beamAngle = gameState.boss.beamAngle;
    const p1 = { x: gameState.boss.x, y: gameState.boss.y + 20 }; // Start of beam
    
    const gradient = ctx.createLinearGradient(p1.x, p1.y, p1.x + 10 * Math.cos(beamAngle), p1.y + 10 * Math.sin(beamAngle));
    gradient.addColorStop(0, 'rgba(255, 255, 255, 0.2)');
    gradient.addColorStop(0.2, 'rgba(255, 200, 100, 0.8)');
    gradient.addColorStop(0.8, 'rgba(255, 100, 0, 0.8)');
    gradient.addColorStop(1, 'rgba(255, 255, 255, 0.2)');

    ctx.strokeStyle = gradient;
    ctx.lineWidth = 30 + Math.sin(time * 10) * 5; // Pulsating width
    ctx.lineCap = 'round';
    ctx.globalAlpha = 0.8 + Math.sin(time * 10) * 0.2;
    
    ctx.beginPath();
    ctx.moveTo(p1.x, p1.y);
    ctx.lineTo(p1.x + 800 * Math.cos(beamAngle), p1.y + 800 * Math.sin(beamAngle));
    ctx.stroke();

    ctx.restore();
}

function drawDragon() {
    if (!gameState.boss) return;
    const time = Date.now() / 100;

    _drawDragonAura(time, DragonColorPalettes.INFERNAL);
    _drawDragonBodyAndTail(time, DragonColorPalettes.INFERNAL);
    _drawDragonLegs(time, DragonColorPalettes.INFERNAL);
    _drawDragonWings(time, DragonColorPalettes.INFERNAL);
    _drawDragonHeadAndNeck(time, DragonColorPalettes.INFERNAL);
    _drawDragonDetails(time);
    _drawDragonFire(time, DragonColorPalettes.INFERNAL);
    _drawDragonFireBeam(time);

    // Resetear sombra para otros elementos
    ctx.shadowColor = 'transparent';
    ctx.shadowBlur = 0;
}

function drawBlackDragon() {
    if (!gameState.boss) return;
    
    const time = Date.now() / 100;

    ctx.shadowBlur = 0; // Desactivar sombras antes de dibujar el dragón

    // Aura sombría
    ctx.save();
    ctx.globalAlpha = 0.15;
    for (let i = 0; i < 3; i++) {
        const auraSize = gameState.boss.size * (1.5 + i * 0.2) + Math.sin(time * 2 + i) * 5;
        const auraGradient = ctx.createRadialGradient(gameState.boss.x, gameState.boss.y, 0, gameState.boss.x, gameState.boss.y, auraSize);
        auraGradient.addColorStop(0, 'rgba(150, 50, 255, 0)');
        auraGradient.addColorStop(0.8, 'rgba(120, 0, 255, 0.4)');
        auraGradient.addColorStop(1, 'rgba(50, 0, 150, 0)');
        ctx.fillStyle = auraGradient;
        ctx.beginPath();
        ctx.ellipse(gameState.boss.x, gameState.boss.y, auraSize + Math.cos(time*3 + i) * 10, auraSize - Math.cos(time*3 + i) * 10, 0, 0, Math.PI * 2);
        ctx.fill();
    }
    ctx.restore();

    // Cuerpo principal - forma ovalada más alargada
    const bodyGradient = ctx.createLinearGradient(gameState.boss.x - gameState.boss.size, gameState.boss.y, gameState.boss.x + gameState.boss.size, gameState.boss.y, DragonColorPalettes.SHADOW);
    bodyGradient.addColorStop(0, DragonColorPalettes.SHADOW.body[0]);
    bodyGradient.addColorStop(0.5, DragonColorPalettes.SHADOW.body[1]);
    bodyGradient.addColorStop(1, DragonColorPalettes.SHADOW.body[2]);
    ctx.fillStyle = bodyGradient;
    
    ctx.beginPath();
    ctx.ellipse(gameState.boss.x, gameState.boss.y, gameState.boss.size * 1.2, gameState.boss.size * 0.8, 0, 0, Math.PI * 2);
    ctx.fill();

    // Runas o grietas brillantes en el cuerpo
    ctx.strokeStyle = 'rgba(148, 0, 211, 0.7)';
    ctx.lineWidth = 2;
    ctx.beginPath();
    ctx.moveTo(gameState.boss.x - 40, gameState.boss.y - 10);
    ctx.quadraticCurveTo(gameState.boss.x, gameState.boss.y + 20, gameState.boss.x + 40, gameState.boss.y - 15);
    ctx.stroke();

    _drawDragonWings(time, DragonColorPalettes.SHADOW);
    _drawDragonHeadAndNeck(time, DragonColorPalettes.SHADOW);
    _drawDragonFireBeam(time); // Asegurarse de que el rayo se dibuje para este jefe también
}

function drawCrystalGolem() {
    if (!gameState.boss) return;
    const time = Date.now() / 100;

    ctx.save();
    ctx.shadowColor = 'cyan';
    ctx.shadowBlur = 25;

    const crystalGradient = (size) => {
        const grad = ctx.createLinearGradient(-size, -size, size, size);
        grad.addColorStop(0, 'rgba(255, 255, 255, 0.9)');
        grad.addColorStop(0.5, 'rgba(173, 216, 230, 0.8)');
        grad.addColorStop(1, 'rgba(70, 130, 180, 0.9)');
        return grad;
    };

    const drawCrystal = (x, y, size, rotation) => {
        ctx.save();
        ctx.translate(x, y);
        ctx.rotate(rotation);
        ctx.fillStyle = crystalGradient(size);
        ctx.beginPath();
        ctx.moveTo(0, -size);
        ctx.lineTo(size * 0.8, size * 0.5);
        ctx.lineTo(-size * 0.8, size * 0.5);
        ctx.closePath();
        ctx.fill();
        ctx.restore();
    };

    // Torso (cristal grande central)
    drawCrystal(gameState.boss.x, gameState.boss.y, gameState.boss.size * 0.8, 0);

    // Hombros
    const shoulderBob = Math.sin(time * 1.2) * 5;
    drawCrystal(gameState.boss.x - gameState.boss.size * 0.7, gameState.boss.y - gameState.boss.size * 0.2 + shoulderBob, gameState.boss.size * 0.5, -0.5);
    drawCrystal(gameState.boss.x + gameState.boss.size * 0.7, gameState.boss.y - gameState.boss.size * 0.2 - shoulderBob, gameState.boss.size * 0.5, 0.5);

    // Brazos (manos flotantes)
    const armBob = Math.sin(time * 1.5) * 15;
    drawCrystal(gameState.boss.x - gameState.boss.size * 1.2, gameState.boss.y + armBob, gameState.boss.size * 0.6, time / 10);
    drawCrystal(gameState.boss.x + gameState.boss.size * 1.2, gameState.boss.y - armBob, gameState.boss.size * 0.6, -time / 10);

    // Cabeza (cristal superior)
    drawCrystal(gameState.boss.x, gameState.boss.y - gameState.boss.size * 0.8, gameState.boss.size * 0.4, 0);

    // Núcleo de energía
    const corePulse = 1 + Math.sin(time * 2) * 0.2;
    const coreGradient = ctx.createRadialGradient(gameState.boss.x, gameState.boss.y, 0, gameState.boss.x, gameState.boss.y, 25 * corePulse);
    coreGradient.addColorStop(0, 'white');
    coreGradient.addColorStop(0.5, 'cyan');
    coreGradient.addColorStop(1, 'rgba(0, 255, 255, 0)');
    ctx.fillStyle = coreGradient;
    ctx.beginPath();
    ctx.arc(gameState.boss.x, gameState.boss.y, 25 * corePulse, 0, Math.PI * 2);
    ctx.fill();

    ctx.restore();
}

function drawVoidWyrm() { // REDISEÑADO
    if (!gameState.boss) return;
    const time = Date.now() / 100;
    const targetPlayer = getTargetPlayer(); // Obtener un objetivo de jugador válido

    ctx.save();
    ctx.shadowColor = '#9400D3';
    ctx.shadowBlur = 20;

    // Cuerpo serpentino segmentado
    const segments = 10; // No hay cambios aquí, solo contexto
    for (let i = 0; i < segments; i++) {
        const progress = i / (segments - 1);
        const segmentSize = gameState.boss.size * (1 - progress * 0.7);
        const wave = Math.sin(time * 1.5 + progress * 5) * 30 * (1 - progress);
        const segmentX = gameState.boss.x + wave;
        const segmentY = gameState.boss.y + progress * 150; // El cuerpo se extiende hacia abajo

        const segmentGradient = ctx.createRadialGradient(segmentX, segmentY, 0, segmentX, segmentY, segmentSize);
        segmentGradient.addColorStop(0, '#4B0082'); // Indigo
        segmentGradient.addColorStop(0.7, '#1A001A'); // Púrpura oscuro
        segmentGradient.addColorStop(1, 'rgba(0,0,0,0)');
        ctx.fillStyle = segmentGradient;

        ctx.beginPath();
        ctx.arc(segmentX, segmentY, segmentSize, 0, Math.PI * 2);
        ctx.fill();
    }

    // Cabeza (el "boss" original)
    const headPulse = 1 + Math.sin(time * 2.5) * 0.1;
    const headGradient = ctx.createRadialGradient(gameState.boss.x, gameState.boss.y, 0, gameState.boss.x, gameState.boss.y, gameState.boss.size * headPulse);
    headGradient.addColorStop(0, '#2a2a2a');
    headGradient.addColorStop(0.8, '#1A001A');
    headGradient.addColorStop(1, 'rgba(0,0,0,0)');
    ctx.fillStyle = headGradient;
    ctx.beginPath();
    ctx.arc(gameState.boss.x, gameState.boss.y, gameState.boss.size * headPulse, 0, Math.PI * 2);
    ctx.fill();

    // Ojo central que sigue al jugador (CORREGIDO)
    if (targetPlayer) { // Solo dibujar si hay un jugador
        const angleToPlayer = Math.atan2(targetPlayer.y - gameState.boss.y, targetPlayer.x - gameState.boss.x);
        const eyeX = gameState.boss.x + Math.cos(angleToPlayer) * 20;
        const eyeY = gameState.boss.y + Math.sin(angleToPlayer) * 20;
        const eyeGradient = ctx.createRadialGradient(eyeX, eyeY, 0, eyeX, eyeY, 15);
        eyeGradient.addColorStop(0, '#FF00FF');
        eyeGradient.addColorStop(1, '#9400D3');
        ctx.fillStyle = eyeGradient;
        ctx.beginPath();
        ctx.arc(eyeX, eyeY, 15, 0, Math.PI * 2);
        ctx.fill();
    }

    ctx.restore();
}

function drawVoidAberration() {
    if (!gameState.boss) return;
    const time = Date.now() / 100;
    const boss = gameState.boss;

    ctx.save();

    // 1. Tentáculos del Vacío
    ctx.strokeStyle = '#4B0082'; // Indigo
    ctx.lineWidth = 12;
    ctx.shadowColor = '#FF00FF';
    ctx.shadowBlur = 25;
    for (let i = 0; i < 6; i++) {
        const angle = (i / 6) * Math.PI * 2;
        const startX = boss.x + Math.cos(angle) * boss.size * 0.7;
        const startY = boss.y + Math.sin(angle) * boss.size * 0.7;
        
        const controlX = boss.x + Math.cos(angle + 1) * (boss.size * 1.5 + Math.sin(time + i) * 40);
        const controlY = boss.y + Math.sin(angle + 1) * (boss.size * 1.5 + Math.sin(time + i) * 40);
        
        const endX = boss.x + Math.cos(angle) * (boss.size * 2.2 + Math.sin(time * 1.5 + i) * 60);
        const endY = boss.y + Math.sin(angle) * (boss.size * 2.2 + Math.sin(time * 1.5 + i) * 60);

        ctx.beginPath();
        ctx.moveTo(startX, startY);
        ctx.quadraticCurveTo(controlX, controlY, endX, endY);
        ctx.stroke();
    }

    // 2. Núcleo Caótico
    const pulse = 1 + Math.sin(time * 4) * 0.1;
    const coreGradient = ctx.createRadialGradient(boss.x, boss.y, 0, boss.x, boss.y, boss.size * pulse);
    coreGradient.addColorStop(0, '#FF0000'); // Centro rojo sangre
    coreGradient.addColorStop(0.6, '#4B0082'); // Indigo
    coreGradient.addColorStop(1, 'rgba(0,0,0,0.9)');
    ctx.fillStyle = coreGradient;
    ctx.beginPath();
    ctx.arc(boss.x, boss.y, boss.size * pulse, 0, Math.PI * 2);
    ctx.fill();

    ctx.restore();
}

function drawDevouringSingularity(singularity, timestamp) {
    ctx.save();
    const pulse = 1 + Math.sin(timestamp / 100) * 0.15;
    const radius = singularity.size * pulse;

    // Aura exterior
    const auraGradient = ctx.createRadialGradient(singularity.x, singularity.y, radius, singularity.x, singularity.y, radius + 30);
    auraGradient.addColorStop(0, 'rgba(148, 0, 211, 0.6)');
    auraGradient.addColorStop(1, 'rgba(148, 0, 211, 0)');
    ctx.fillStyle = auraGradient;
    ctx.beginPath();
    ctx.arc(singularity.x, singularity.y, radius + 30, 0, Math.PI * 2);
    ctx.fill();

    // Núcleo oscuro
    const coreGradient = ctx.createRadialGradient(singularity.x, singularity.y, 0, singularity.x, singularity.y, radius);
    coreGradient.addColorStop(0, '#111');
    coreGradient.addColorStop(0.8, '#000');
    coreGradient.addColorStop(1, 'rgba(0,0,0,0.5)');
    ctx.fillStyle = coreGradient;
    ctx.beginPath();
    ctx.arc(singularity.x, singularity.y, radius, 0, Math.PI * 2);
    ctx.fill();

    ctx.restore();
}

function drawBossWarning() {
    const bossName = BOSS_CONFIG[gameState.bossToSpawn]?.name || "Jefe Desconocido";

    ctx.save();
    // Pulsating red overlay
    const alpha = 0.3 + Math.sin(Date.now() / 200) * 0.15;
    ctx.fillStyle = `rgba(100, 0, 0, ${alpha})`;
    ctx.fillRect(0, 0, canvas.width, canvas.height);

    // Text
    ctx.textAlign = 'center';
    ctx.fillStyle = 'white';
    ctx.shadowColor = '#ff4757'; // Sombra roja
    ctx.shadowBlur = 20;

    // Efecto de "glitch" o temblor en el texto para más dramatismo
    const shakeX = (Math.random() - 0.5) * 4;
    const shakeY = (Math.random() - 0.5) * 4;

    ctx.font = 'bold 48px "Cinzel", serif';
    ctx.fillStyle = '#ff4757'; // Rojo para la palabra principal
    ctx.fillText("¡ADVERTENCIA!", canvas.width / 2 + shakeX, canvas.height / 2 - 40 + shakeY);

    ctx.font = '32px "Cinzel", serif';
    ctx.fillStyle = 'white';
    ctx.fillText(`Se acerca... ${bossName}`, canvas.width / 2, canvas.height / 2 + 30);
    
    ctx.restore();
}

function drawFireball(x, y, size) {
    const gradient = ctx.createRadialGradient(x, y, 0, x, y, size);
    gradient.addColorStop(0, '#ffff00');
    gradient.addColorStop(0.5, '#ff6600');
    gradient.addColorStop(1, '#ff0000');
    
    ctx.fillStyle = gradient;
    ctx.beginPath();
    ctx.arc(x, y, size, 0, Math.PI * 2);
    ctx.fill();
    
    ctx.strokeStyle = '#ff9900';
    ctx.lineWidth = 2;
    for (let i = 0; i < 8; i++) {
        const angle = (i * Math.PI / 4);
        const flameX = x + Math.cos(angle) * (size + 3);
        const flameY = y + Math.sin(angle) * (size + 3);
        ctx.beginPath();
        ctx.moveTo(x, y);
        ctx.lineTo(flameX, flameY);
        ctx.stroke();
    }
}

function setupBackground() {
    stars = [];
    backgroundParticles = [];
    for (let i = 0; i < 100; i++) { // Reducido de 150 a 100 para mejorar el rendimiento
       stars.push({
            x: Math.random() * canvas.width,
            y: Math.random() * canvas.height,
            radius: Math.random() * 2,
            speed: Math.random() * 0.5 + 0.2,
            opacity: Math.random() * 0.5 + 0.3
        });
    }

    // Pre-generar partículas para otros niveles
    for (let i = 0; i < 50; i++) {
        backgroundParticles.push({
            x: Math.random() * canvas.width,
            y: Math.random() * canvas.height,
            size: Math.random() * 3 + 1,
            speed: Math.random() * 0.8 + 0.2,
            opacity: Math.random() * 0.5
        });
    }
}

function drawLevel1Background() { // Volcánico
    const grad = ctx.createLinearGradient(0, 0, 0, canvas.height);
    grad.addColorStop(0, '#2c1515');
    grad.addColorStop(0.7, '#8b0000');
    grad.addColorStop(1, '#ff4500');
    ctx.fillStyle = grad;
    ctx.fillRect(0, 0, canvas.width, canvas.height);

    // Brasas ascendentes
    backgroundParticles.forEach(p => {
        p.y -= p.speed;
        if (p.y < 0) {
            p.y = canvas.height;
            p.x = Math.random() * canvas.width;
        }
        ctx.fillStyle = `rgba(255, 200, 0, ${p.opacity})`;
        ctx.beginPath();
        ctx.arc(p.x, p.y, p.size, 0, Math.PI * 2);
        ctx.fill();
    });
}

function drawLevel2Background() { // Crepúsculo
    const grad = ctx.createLinearGradient(0, 0, 0, canvas.height);
    grad.addColorStop(0, '#1a001a');
    grad.addColorStop(0.5, '#4B0082');
    grad.addColorStop(1, '#2a2a2a');
    ctx.fillStyle = grad;
    ctx.fillRect(0, 0, canvas.width, canvas.height);

    // Luna
    ctx.fillStyle = 'rgba(240, 240, 255, 0.8)';
    ctx.beginPath();
    ctx.arc(canvas.width * 0.8, canvas.height * 0.2, 50, 0, Math.PI * 2);
    ctx.fill();

    // Niebla
    backgroundParticles.forEach(p => {
        p.x += p.speed * 0.5;
        if (p.x > canvas.width + 50) {
            p.x = -50;
        }
        ctx.fillStyle = `rgba(150, 150, 180, ${p.opacity * 0.2})`;
        ctx.beginPath();
        ctx.ellipse(p.x, p.y, p.size * 30, p.size * 5, 0, 0, Math.PI * 2);
        ctx.fill();
    });
}

function drawLevel3Background() { // Cueva de Cristal
    const grad = ctx.createLinearGradient(0, 0, 0, canvas.height);
    grad.addColorStop(0, '#000033');
    grad.addColorStop(1, '#003366');
    ctx.fillStyle = grad;
    ctx.fillRect(0, 0, canvas.width, canvas.height);

    // Cristales de fondo
    backgroundParticles.forEach(p => {
        const pulse = Math.abs(Math.sin(Date.now() / 1000 + p.x));
        ctx.fillStyle = `rgba(173, 216, 230, ${p.opacity * pulse})`;
        ctx.beginPath();
        ctx.moveTo(p.x, p.y);
        ctx.lineTo(p.x + p.size * 5, p.y + p.size * 10);
        ctx.lineTo(p.x - p.size * 5, p.y + p.size * 10);
        ctx.closePath();
        ctx.fill();
    });
}

function drawLevel4Background() { // Vacío
    ctx.fillStyle = '#000000';
    ctx.fillRect(0, 0, canvas.width, canvas.height);

    // Estrellas
    stars.forEach(star => {
        star.y += star.speed * 0.5;
        if (star.y > canvas.height) {
            star.y = 0;
            star.x = Math.random() * canvas.width;
        }
        ctx.fillStyle = `rgba(255, 255, 255, ${star.opacity})`;
        ctx.beginPath();
        ctx.arc(star.x, star.y, star.radius, 0, Math.PI * 2);
        ctx.fill();
    });
}

function drawLevel5Background() { // Aberración del Vacío - Fondo dinámico
    ctx.fillStyle = '#000000';
    ctx.fillRect(0, 0, canvas.width, canvas.height);
    const time = Date.now() / 500;

    // Portal pulsante en el fondo
    const pulse = 1 + Math.sin(time) * 0.1;
    const portalGradient = ctx.createRadialGradient(canvas.width / 2, canvas.height / 2, 0, canvas.width / 2, canvas.height / 2, 150 * pulse);
    portalGradient.addColorStop(0, '#4B0082');
    portalGradient.addColorStop(0.8, 'rgba(0,0,0,0)');
    ctx.fillStyle = portalGradient;
    ctx.fillRect(0, 0, canvas.width, canvas.height);

    // Partículas de energía del vacío arremolinándose
    backgroundParticles.forEach(p => {
        p.x += Math.cos(p.y / 50) * p.speed;
        p.y = (p.y + p.speed) % canvas.height;
        ctx.fillStyle = `rgba(220, 180, 255, ${p.opacity})`;
        ctx.fillRect(p.x, p.y, p.size, p.size);
    });
}

function updateAndDrawBackground() {
    switch (gameState.currentLevel) {
        case 1: drawLevel1Background(); break;
        case 2: drawLevel2Background(); break;
        case 3: drawLevel3Background(); break;
        case 4: drawLevel4Background(); break;
        case 5: drawLevel5Background(); break; // Nuevo fondo para el nivel 5
        default: drawLevel1Background(); break; // Fondo por defecto
    }
}

/**
 * Devuelve uno de tres tamaños posibles (pequeño, mediano, grande) basado en un tamaño base.
 * @param {number} baseSize El tamaño normal del objeto.
 * @returns {number} Un tamaño aleatorio (75%, 100%, o 125% del base).
 */
function getRandomSize(baseSize) {
    const sizeMultipliers = [0.75, 1.0, 1.25]; // Pequeño, Mediano, Grande
    const randomIndex = Math.floor(Math.random() * sizeMultipliers.length);
    // Redondeamos para evitar tamaños con decimales.
    return Math.round(baseSize * sizeMultipliers[randomIndex]);
}

function createMine() {
    // Ahora crea un grupo de 1 a 3 minas para más acción.
    const groupSize = Math.floor(Math.random() * 3) + 1;
    const groupCenterX = Math.random() * (canvas.width - 200) + 100;

    for (let i = 0; i < groupSize; i++) {
        const size = getRandomSize(20); // Tamaño base de 20, con 3 variaciones.
        const x = groupCenterX + (Math.random() - 0.5) * 120;
        const y = -size - (Math.random() * 50);
        
        const direction = Math.random() < 0.5 ? -1 : 1;
        const angle = (Math.PI / 2) + (Math.random() * Math.PI / 8 * direction);
        const speed = gameState.rockSpeed + Math.random() * 1.5;
        const dirX = Math.cos(angle);
        const dirY = Math.sin(angle);

        // Asegurarse de que no se salgan de la pantalla al inicio
        const finalX = Math.max(size, Math.min(x, canvas.width - size));

        const newMine = new Mine(finalX, y, size, speed, dirX, dirY);
        gameObjects.push(newMine);
    }
}

function createShadowSpike() {
    const size = getRandomSize(15);
    const x = Math.random() * canvas.width;
    const y = -size;
    const speed = gameState.rockSpeed + 2 + Math.random();
    
    // Elige un jugador al azar como objetivo si hay más de uno
    const targetPlayer = (gameState.isMultiplayer && Math.random() < 0.5 && gameState.players[1]) 
        ? gameState.players[1].instance 
        : gameState.players[0].instance;
    const targetX = targetPlayer.x + (Math.random() - 0.5) * 200;
    const angle = Math.atan2(canvas.height - y, targetX - x);

    const dirX = Math.cos(angle);
    const dirY = Math.sin(angle);

    gameObjects.push(new ShadowSpike(x, y, size, speed, dirX, dirY));
}

function createFloatingCrystal() {
    const size = getRandomSize(20);
    const x = Math.random() * (canvas.width - size * 2) + size;
    const y = -size;
    const speed = gameState.rockSpeed + 0.5;
    const dirX = (Math.random() - 0.5) * 0.4; // Moves slightly side to side
    const dirY = 1;
    gameObjects.push(new FloatingCrystal(x, y, size, speed, dirX, dirY));
}

function createVoidLeech() {
    const size = getRandomSize(10);
    const x = Math.random() * (canvas.width - size * 2) + size;
    const y = -size;
    const speed = gameState.rockSpeed + 1;
    const dirX = 0;
    const dirY = 1;
    gameObjects.push(new VoidLeech(x, y, size, speed, dirX, dirY));
}

function createVoidFragment() {
    const size = getRandomSize(12);
    const x = Math.random() * (canvas.width - size * 2) + size;
    const y = -size;
    const speed = gameState.rockSpeed + 2; // Son rápidos
    const dirX = (Math.random() - 0.5); // Dirección inicial aleatoria
    const dirY = 1;
    gameObjects.push(new VoidFragment(x, y, size, speed, dirX, dirY));
}

function createVoidSpitter() {
    const size = getRandomSize(28); // Son un poco más grandes y resistentes
    const x = Math.random() * (canvas.width - size * 2) + size;
    const y = -size;
    const speed = gameState.rockSpeed * 0.5; // Se mueven más lento
    gameObjects.push(new VoidSpitter(x, y, size, speed));
}
function createSpecialRock() {
    const size = getRandomSize(25);
    const direction = Math.random() < 0.5 ? -1 : 1;
    const angle = (Math.PI / 2) + (Math.random() * Math.PI / 6 * direction);
    const x = Math.random() * (canvas.width - size * 2) + size;
    const y = -size;
    const speed = 1;
    const dirX = Math.cos(angle);
    const dirY = Math.sin(angle);
    gameObjects.push(new SpecialRock(x, y, size, speed, dirX, dirY));
}

function createBlueRock() {
    const size = getRandomSize(20);
    const direction = Math.random() < 0.5 ? -1 : 1;
    const angle = (Math.PI / 2) + (Math.random() * Math.PI / 6 * direction);
    const x = Math.random() * (canvas.width - size * 2) + size;
    const y = -size;
    const speed = 2;
    const dirX = Math.cos(angle);
    const dirY = Math.sin(angle);
    gameObjects.push(new BlueRock(x, y, size, speed, dirX, dirY));
}

function createDangerRock() {
    // Doble seguro: esta función no hará nada si no estamos en el nivel 2 o superior.
    if (gameState.currentLevel < 2) return;

    const size = getRandomSize(22);
    const direction = Math.random() < 0.5 ? -1 : 1;
    const angle = (Math.PI / 2) + (Math.random() * Math.PI / 6 * direction);
    const x = Math.random() * (canvas.width - size * 2) + size;
    const y = -size;
    const speed = gameState.rockSpeed + 1;
    const dirX = Math.cos(angle);
    const dirY = Math.sin(angle);
    gameObjects.push(new DangerRock(x, y, size, speed, dirX, dirY));
}

function createCorruptedRock(damage) {
    const size = getRandomSize(24);
    const x = Math.random() * (canvas.width - size * 2) + size;
    const y = -size;
    const speed = gameState.rockSpeed + (damage / 2);
    const dirX = (Math.random() - 0.5) * 0.5;
    const dirY = 1;
    gameObjects.push(new CorruptedRock(x, y, size, speed, dirX, dirY, damage));
}

function createMeteor(x) {
    const size = Math.random() * 15 + 10;
    const y = -size;
    const speed = gameState.rockSpeed + 3 + Math.random();
    const dirX = 0;
    const dirY = 1;
    gameObjects.push(new Meteor(x, y, size, speed, dirX, dirY));
}

function createMeteorTarget() {
    meteorTargets.push({
        x: Math.random() * canvas.width,
        y: canvas.height - 20,
        radius: 30,
        timer: 1500, // 1.5 segundos de aviso
        maxTime: 1500
    });
}

function createNovaCrystal() {
    const size = 25;
    const x = Math.random() * (canvas.width - size * 2) + size;
    const y = -size;
    const speed = 1.5;
    const dirX = 0;
    const dirY = 1;
    gameObjects.push(new NovaCrystal(x, y, size, speed, dirX, dirY));
}

function createSlowPowerUp() {
    const size = 20;
    const x = Math.random() * (canvas.width - size * 2) + size;
    const y = -size;
    const speed = 1.8;
    const dirX = 0;
    const dirY = 1;
    gameObjects.push(new SlowPowerUp(x, y, size, speed, dirX, dirY));
}

function createExplosion(x, y) {
    // Añadimos una guarda para prevenir errores si las coordenadas no son válidas.
    if (!isFinite(x) || !isFinite(y)) return;

    explosions.push({
        x: x,
        y: y,
        radius: 5,
        maxRadius: 40,
        growthSpeed: 3
    });
}

function spawnCoin(x, y, value) {
    // No crear monedas si hay un jefe, para no distraer.
    if (gameState.bossActive) return;
    const newCoin = new Coin(x, y, value);
    gameObjects.push(newCoin);
}

function createFireball(x, y, pattern) {
    const speed = 4 + Math.random() * 2;
    let angle = 0;
    
    switch(pattern) {
        case 'straight':
            angle = Math.PI / 2;
            break;
        case 'left':
            angle = Math.PI / 2 + (Math.PI / 8);
            break;
        case 'right':
            angle = Math.PI / 2 - (Math.PI / 8);
            break;
        case 'far-left':
            angle = Math.PI / 2 + (Math.PI / 4);
            break;
        case 'far-right':
            angle = Math.PI / 2 - (Math.PI / 4);
            break;
        case 'spiral':
            angle = Math.PI / 2 + (Math.random() * Math.PI / 4 - Math.PI / 8);
            break;
    }
    
    fireballs.push({
        x: x,
        y: y,
        size: 12,
        speed: speed,
        angle: angle,
        damage: 3,
        pattern: pattern
    });
}

function createVoidOrb(x, y) {
    const newOrb = new VoidOrb(x, y);
    gameObjects.push(newOrb);
}

const BOSS_CONFIG = {
    1: {
        name: "Dragón Infernal",
        y: 80, verticalMovementRange: 20, verticalMovementSpeed: 0.5,
        size: 70, speed: 1.5, health: 3000, shield: 5,
        attackCooldown: 1500
    },
    2: {
        name: "Dragón de las Sombras",
        y: 80, verticalMovementRange: 25, verticalMovementSpeed: 0.8,
        size: 80, speed: 2.0, health: 6000, shield: 12, // Vida y escudos aumentados
        attackCooldown: 1200
    },
    3: {
        name: "Gólem de Cristal",
        y: 100, verticalMovementRange: 10, verticalMovementSpeed: 0.2,
        size: 90, speed: 1.0, health: 10000, shield: 18, // Vida y escudos aumentados
        attackCooldown: 1800
    },
    4: {
        name: "La Sierpe del Vacío",
        y: 120, verticalMovementRange: 40, verticalMovementSpeed: 1,
        size: 100, speed: 2.5, health: 15000, shield: 25, // Vida y escudos aumentados
        attackCooldown: 1200,
    },
    5: { // Jefe Final Secreto
        name: "Aberración del Vacío",
        y: 120, verticalMovementRange: 50, verticalMovementSpeed: 1.5, // Más errático
        size: 110, speed: 3.5, health: 30000, shield: 0, // Doble vida, sin escudos, más rápido
        attackCooldown: 800 // Ataques más frecuentes
    }
};

function startBoss(level) {
    const config = BOSS_CONFIG[level];
    if (!config) {
        console.error(`Configuración de jefe no encontrada para el nivel: ${level}`);
        return;
    }

    gameObjects = [];
    gameState.boss = {
        x: canvas.width / 2,
        y: config.y,
        baseY: config.y,
        verticalMovementRange: config.verticalMovementRange,
        verticalMovementSpeed: config.verticalMovementSpeed,
        size: config.size,
        speed: config.speed,
        health: config.health,
        displayHealth: config.health, // Para el efecto visual de la barra de vida
        maxHealth: config.health,
        shield: config.shield,
        maxShield: config.shield,
        isEnraged: false,
        direction: 1,
        attackCooldown: config.attackCooldown,
        currentAttack: null,
        isBeaming: false,
        beamAngle: Math.PI / 2,
        beamSweepDirection: 1,
        beamDuration: 0,
    };

    gameState.bossActive = true;
    bossHealthDisplay.style.display = 'none'; // Ocultamos la barra de texto antigua
    // El mensaje de jefe ahora se muestra en drawBossWarning
    updateUI();
}

function getHighScore() {
    return localStorage.getItem('highScore') || 0;
}

function checkAndSetHighScore(finalScore) {
    const highScore = getHighScore();
    if (finalScore > highScore) {
        gameState.newHighScoreAchieved = true;
        localStorage.setItem('highScore', finalScore);
        highScoreDisplay.textContent = `Puntuación Máxima: ${finalScore}`;
    }
}

// ========== FUNCIONES DE ACTUALIZACIÓN ==========

function triggerBossWarning(level) {
    gameState.bossWarningActive = true;
    soundManager.play('bossWarning');
    gameState.bossWarningTimer = BOSS_WARNING_DURATION;
    gameState.bossToSpawn = level;
    // Limpiar la pantalla de enemigos para la advertencia
    gameObjects = [];

    fireballs = [];
    crystalShards = [];
    groundSpikes = [];
    meteorTargets = [];
}

function updateUI() {
    if (gameState.isMultiplayer && gameState.player2) {
        livesDisplay.innerHTML = `P1: ${'❤️'.repeat(gameState.players[0].lives)} | P2: ${'❤️'.repeat(gameState.players[1].lives)}`;
        const currentTotalScore = gameState.totalScore + gameState.score; // Score is shared
        scoreDisplay.textContent = `Puntuación: ${gameState.score} (Total: ${currentTotalScore})`;
        shieldsDisplay.textContent = `Escudos P1: ${gameState.players[0].shields}/${MAX_SHIELDS} | P2: ${gameState.players[1].shields}/${MAX_SHIELDS}`;
    skillDisplay.textContent = `Triple P1: ${gameState.players[0].skillActive ? '✅' : '❌'} | P2: ${gameState.players[1]?.skillActive ? '✅' : '❌'}`; // Optional chaining for P2
    } else {
        livesDisplay.innerHTML = `Vidas: ${'❤️'.repeat(gameState.players[0].lives)}`;
    }
    
    if (gameState.bossActive && gameState.boss) {
        const healthPercent = (gameState.boss.health / gameState.boss.maxHealth) * 100;
        const healthBars = Math.floor(healthPercent / 10);
        const healthBar = '█'.repeat(Math.max(0, healthBars)) + '░'.repeat(Math.max(0, 10 - healthBars));
        
        let shieldBar = '';
        if (gameState.boss.shield > 0) {
            shieldBar = '🛡️'.repeat(gameState.boss.shield) + ' ';
        }
        bossHealthDisplay.innerHTML = `Jefe: ${shieldBar}${healthBar}`;
    }

    // Actualizaciones de UI que no dependen del modo de juego
    gloryEchoesDisplay.textContent = `Ecos: ${gameState.gloryEchoes} ✨`;
    coinsDisplay.textContent = `Fragmentos: ${gameState.coins} 🪙`;
    scoreDisplay.textContent = `Puntuación: ${gameState.score} (Total: ${gameState.totalScore + gameState.score})`;
    if (!gameState.isMultiplayer && gameState.players[0]) {
        shieldsDisplay.textContent = `Escudos: ${gameState.players[0].shields}/${MAX_SHIELDS}`;
    }
    skillDisplay.textContent = `Triple Disparo: ${gameState.players[0].skillActive ? '✅' : '❌'}`;
    targetDisplay.textContent = `Jefe en: ${BOSS_SCORE_TARGET} pts`;
    
    if (gameState.comboCount > 2) {
        comboDisplay.style.visibility = 'visible';
        comboText.textContent = `Combo x${gameState.comboCount} (+${((gameState.scoreMultiplier - 1) * 100).toFixed(0)}%)`;
        const comboTimePercent = (gameState.comboTimer / COMBO_DURATION) * 100;
        comboTimerBar.style.width = `${comboTimePercent}%`;
        // Cambiar color de la barra para indicar urgencia
        if (comboTimePercent < 25) {
            comboTimerBar.style.backgroundColor = '#ff4757'; // Rojo
        } else {
            comboTimerBar.style.backgroundColor = '#ffae42'; // Naranja
        }
    } else {
        comboDisplay.style.visibility = 'hidden';
        comboTimerBar.style.width = '0%';
    }

    speedDisplay.textContent = `Velocidad: ${gameState.rockSpeed.toFixed(1)}`;

    const spectralPlayer = gameState.players.find(p => p && (p.selectedChar === 'spectral' || localStorage.getItem('ringUnlocked') === 'true'));
    if (spectralPlayer) {
        phaseCooldownDisplay.style.display = 'block';
        const cooldown = spectralPlayer.phaseCooldown;
        phaseCooldownDisplay.textContent = cooldown > 0 ? `Pulso: ${Math.ceil(cooldown / 1000)}s` : 'Pulso: LISTO';
    } else {
        phaseCooldownDisplay.style.display = 'none';
    }
}

function getSpeedMultiplier() {
    updateUI();
    return gameState.slowMotionActive ? 0.4 : 1; // Ralentiza todo un 60%
}

function updateExplosions(deltaTime) {
    for (let i = explosions.length - 1; i >= 0; i--) {
        let explosion = explosions[i];
        explosion.radius += explosion.growthSpeed * (deltaTime / 16.67); // Usar el mismo factor de velocidad
        
        if (explosion.radius >= explosion.maxRadius) {
            explosions.splice(i, 1);
        }
    }
}

function updateMeteorTargetsLogic(deltaTime) {
    for (let i = meteorTargets.length - 1; i >= 0; i--) {
        let target = meteorTargets[i];
        target.timer -= deltaTime;
        if (target.timer <= 0) {
            createMeteor(target.x);
            meteorTargets.splice(i, 1);
        }
    }
}

function updateBossHealthBar(deltaTime) {
    if (gameState.boss.displayHealth > gameState.boss.health) {
        const diff = gameState.boss.displayHealth - gameState.boss.health;
        gameState.boss.displayHealth -= (diff * 0.1) * (deltaTime / 16.67);
    }
}

function updateFireballsLogic() {
    for (let i = fireballs.length - 1; i >= 0; i--) {
        let fireball = fireballs[i];
        const speedMultiplier = getSpeedMultiplier();
        fireball.x += Math.cos(fireball.angle) * fireball.speed * speedMultiplier;
        fireball.y += Math.sin(fireball.angle) * fireball.speed * speedMultiplier;

        gameState.players.forEach((pState, playerIndex) => {
            if (!pState) return;
            const dx = pState.instance.x + pState.instance.width / 2 - fireball.x;
            const dy = pState.instance.y + pState.instance.height / 2 - fireball.y;
            const distance = Math.sqrt(dx * dx + dy * dy);

            if (distance < fireball.size + pState.instance.width / 2) {
                createExplosion(fireball.x, fireball.y);
                dealDamageToPlayer(playerIndex, fireball.damage);
                fireball.toBeRemoved = true;
            }
        });

        if (fireball.y > canvas.height || fireball.x < 0 || fireball.x > canvas.width) {
            fireball.toBeRemoved = true;
        }
    }
}

function updateGolemAttacksLogic(deltaTime) {
    // Actualizar y comprobar colisiones de los pinchos del suelo
    // Esta lógica ahora se maneja en handlePlayerGameObjectCollisions

    // Actualizar y comprobar colisiones de los fragmentos de cristal
    // Esta lógica ahora se maneja en handlePlayerGameObjectCollisions
}

function onEnemyDestroyed() {
    gameState.totalEnemiesDestroyed = (gameState.totalEnemiesDestroyed || 0) + 1;
    gameState.enemiesDestroyedThisRun++;
    savePermanentData({ totalEnemiesDestroyed: gameState.totalEnemiesDestroyed });
    checkCoinAchievement('destroy_10');
    checkCoinAchievement('destroy_100');
    checkAchievement('destroy_total_500');
    checkAchievement('destroy_total_1000');
}
function checkRectCircleCollision(rect, circle) {
    // Encuentra el punto más cercano en el rectángulo al centro del círculo
    const closestX = Math.max(rect.x, Math.min(circle.x, rect.x + rect.width));
    const closestY = Math.max(rect.y, Math.min(circle.y, rect.y + rect.height));

    // Calcula la distancia entre el punto más cercano y el centro del círculo
    const distanceX = circle.x - closestX;
    const distanceY = circle.y - closestY;
    const distanceSquared = (distanceX * distanceX) + (distanceY * distanceY);

    // Si la distancia es menor que el radio del círculo al cuadrado, hay colisión
    return distanceSquared < (circle.radius * circle.radius);
}

function checkArrowCollision(arrow, object) {
    const dx = arrow.x - object.x;
    const dy = arrow.y - object.y;
    const distance = Math.sqrt(dx * dx + dy * dy);
    const collisionRadius = object.size;
    return distance < collisionRadius;
}

function handleProjectileObjectCollision(projectile, obj) {
    createExplosion(projectile.x, projectile.y);
    // Find which player shot this projectile to award benefits.
    // For now, all benefits go to Player 1 as we don't track projectile ownership.
    let playerState = gameState.players[0];

    switch (obj.type) {
        case 'special-rock':
            obj.hits++;
            obj.hitFlashTimer = 100;
            if (obj.hits >= obj.hitsRequired) {
                // Ahora el jugador que dispara obtiene el beneficio
                const shooterPlayerState = gameState.players.find(p => p.instance === projectile.owner);
                if (shooterPlayerState) {
                    shooterPlayerState.shields = Math.min(shooterPlayerState.shields + 2, MAX_SHIELDS);
                    showPlayerNotification('+2 Escudos', shooterPlayerState.instance.playerIndex, '255, 215, 0'); // Notificación dorada
                } else { // Fallback para un solo jugador
                    playerState.shields = Math.min(playerState.shields + 2, MAX_SHIELDS);
                }
                obj.toBeRemoved = true;
                spawnCoin(obj.x, obj.y, 5); // Suelta una moneda de valor 5
                onEnemyDestroyed();
                increaseCombo(obj.x, obj.y);
                addScore(75, obj.x, obj.y);
            }
            break;
        case 'void-orb':
            obj.toBeRemoved = true;
            addScore(15);
            onEnemyDestroyed();
            increaseCombo(obj.x, obj.y);
            break;
        case 'triple-shot':
            // El jugador que dispara obtiene la habilidad
            const shooter = gameState.players.find(p => p.instance === projectile.owner) || playerState;
            if (shooter) {
                shooter.skillActive = true;
                shooter.skillTimer = SKILL_DURATION * getSkillDurationMultiplier();
                // TODO: Actualizar UI para el jugador correcto en multijugador
                if (shooter.instance.playerIndex === 0) {
                    skillTimerContainer.style.display = 'block';
                }
            }
            showPlayerNotification("¡Triple Disparo!", shooter.instance.playerIndex);
            soundManager.play('powerUp');
            obj.toBeRemoved = true;
            addScore(25, obj.x, obj.y);
            break;
        case 'double-damage':
        case 'explosive':
            obj.toBeRemoved = true;
            addScore(obj.type === 'double-damage' ? 30 : 10);
            // Probabilidad base del 10%, aumentada por el combo
            if (Math.random() < 0.1 * gameState.scoreMultiplier) {
                spawnCoin(obj.x, obj.y, 1);
            }
            onEnemyDestroyed();
            increaseCombo(obj.x, obj.y);
            break;
        case 'corrupted':
            obj.hits++;
            obj.hitFlashTimer = 100;
            if (obj.hits >= obj.hitsRequired) {
                obj.toBeRemoved = true;
                addScore(10 * obj.damage);
                onEnemyDestroyed();
                if (Math.random() < 0.2 * gameState.scoreMultiplier) {
                    spawnCoin(obj.x, obj.y, 2);
                }
            } else {
                addScore(5);
            }
            break;
        case 'meteor':
            obj.toBeRemoved = true;
            onEnemyDestroyed();
            addScore(20, obj.x, obj.y);
            break;
        case 'nova-crystal':
            triggerNovaEffect(obj.x, obj.y);
            obj.toBeRemoved = true;
            onEnemyDestroyed();
            soundManager.play('powerUp');
            addScore(25);
            break;
        case 'slow-motion':
            gameState.slowMotionActive = true;
            gameState.slowMotionTimer = SLOW_MOTION_DURATION; // Activa la cámara lenta
            slowMotionTimerContainer.style.display = 'block';
            soundManager.play('powerUp');
            showMessage("¡Cámara Lenta!");
            obj.toBeRemoved = true;
            addScore(25);
            break;
        case 'shadow-spike':
        case 'floating-crystal':
        case 'void-leech':
        case 'void-fragment':
            obj.toBeRemoved = true;
            // Probabilidad base del 15% por enemigo del vacío
            if (Math.random() < 0.15 * gameState.scoreMultiplier) {
                spawnCoin(obj.x, obj.y, 1);
            }
            onEnemyDestroyed();
            increaseCombo(obj.x, obj.y);
            addScore(10, obj.x, obj.y);
            break;
        case 'void-spitter':
            obj.hits++;
            obj.hitFlashTimer = 100;
            if (obj.hits >= obj.hitsRequired) {
                obj.toBeRemoved = true;
                addScore(50, obj.x, obj.y);
                onEnemyDestroyed();
                spawnCoin(obj.x, obj.y, 3); // Siempre suelta una moneda de valor 3
            }
            break;
    }
    // Solo eliminar el proyectil si no es de tipo perforante
    if (projectile.type !== 'trident-bolt' && projectile.type !== 'soul-spear') {
        projectile.toBeRemoved = true;
    }
    updateUI();
}

function handleProjectileBossCollision(projectile) {
    if (gameState.boss.shield > 0) {
        gameState.boss.shield--;
        createExplosion(projectile.x, projectile.y);
        spawnCoin(projectile.x, projectile.y, 5); // Soltar una moneda de valor 5
        floatingTexts.push({ text: `+5 🪙`, x: projectile.x, y: projectile.y, lifeTimer: 1000, vy: -1.5, opacity: 1 });
        addScore(25, projectile.x, projectile.y);
    } else {
        let damage = 50;
        if (projectile.type === 'player-fireball') damage = 75;
        if (projectile.type === 'dagger') damage = 40;
        if (projectile.type === 'soul-spear') damage = 55;
        if (projectile.type === 'trident-bolt') damage = 60;

        gameState.boss.health -= damage;
        createExplosion(projectile.x, projectile.y);
        // Ya no da monedas por golpe, solo al derrotarlo
        addScore(damage, projectile.x, projectile.y);

        if (gameState.boss.health > 0 && !gameState.boss.isEnraged && (gameState.boss.health / gameState.boss.maxHealth) <= 0.25) {
            gameState.boss.isEnraged = true;
            gameState.boss.speed *= 1.5;
            showMessage("¡EL DRAGÓN HA ENFURECIDO!");
        }

        if (gameState.boss.health <= 0) {
            victory();
        }
    }
    projectile.toBeRemoved = true;
    updateUI();
}

function hasCollided(projectile, obj) {
    if (projectile.type === 'trident-bolt' || projectile.type === 'soul-spear') {
        // Rectangular collision for piercing projectiles
        const projLeft = projectile.x - projectile.width / 2;
        const projRight = projectile.x + projectile.width / 2;
        const projTop = projectile.y - projectile.height;
        const projBottom = projectile.y;

        const objLeft = obj.x - obj.size;
        const objRight = obj.x + obj.size;
        const objTop = obj.y - obj.size;
        const objBottom = obj.y + obj.size;

        return projLeft < objRight && projRight > objLeft && projTop < objBottom && projBottom > objTop;
    }
    // Circular collision for others
    return checkArrowCollision(projectile, obj);
}

function handlePlayerProjectilesCollisions() {
    for (let i = playerProjectiles.length - 1; i >= 0; i--) {
        const projectile = playerProjectiles[i];

        // 1. Check collision with game objects
        for (let j = gameObjects.length - 1; j >= 0; j--) {
            const obj = gameObjects[j];
            if (hasCollided(projectile, obj)) {
                handleProjectileObjectCollision(projectile, obj);
                break; // Projectile is used, move to the next one
            }
        }
        if (projectile.toBeRemoved) continue;

        // 2. Check collision with boss
        if (gameState.bossActive && gameState.boss && hasCollided(projectile, gameState.boss)) {
            handleProjectileBossCollision(projectile);
            continue;
        }

        // 3. Check collision with enemy projectiles (fireballs)
        for (let j = fireballs.length - 1; j >= 0; j--) {
            if (checkArrowCollision(projectile, fireballs[j])) {
                createExplosion(projectile.x, projectile.y);
                fireballs[j].toBeRemoved = true;
                projectile.toBeRemoved = true;
                increaseCombo(projectile.x, projectile.y);
                addScore(8, projectile.x, projectile.y);
                updateUI();
                break;
            }
        }
    }
}

function handlePlayerGameObjectCollisions() {
    gameState.players.forEach((pState, playerIndex) => {
        if (!pState) return;

        for (let i = gameObjects.length - 1; i >= 0; i--) {
            const obj = gameObjects[i];
            let collided = false;

            if (obj.type === 'ground-spike') {
                if (!pState.isInvincible && pState.instance.x < obj.x + obj.size && pState.instance.x + pState.instance.width > obj.x - obj.size && pState.instance.y + pState.instance.height > canvas.height - obj.size * 4) {
                    dealDamageToPlayer(playerIndex, obj.damage);
                    obj.toBeRemoved = true;
                }
                continue;
            } else if (obj.type === 'void-lash-projectile') {
                if (pState.instance.x < obj.x + obj.size / 2 && pState.instance.x + pState.instance.width > obj.x - obj.size / 2) {
                    collided = true;
                }
            } else if (obj.type === 'void-leech' || obj.type === 'void-orb') {
                // Colisión precisa solo con la cabeza para los enemigos del nivel 4.
                const playerHeadHitbox = {
                    x: pState.instance.x + 15, // Un poco más centrado
                    y: pState.instance.y,
                    width: pState.instance.width - 30, // Más estrecho
                    height: pState.instance.height / 3 // Aún más pequeño, solo la cabeza
                };

                const enemyHitbox = {
                    x: obj.x - obj.size, y: obj.y - obj.size,
                    width: obj.size * 2, height: obj.size * 2
                };

                if (playerHeadHitbox.x < enemyHitbox.x + enemyHitbox.width &&
                    playerHeadHitbox.x + playerHeadHitbox.width > enemyHitbox.x &&
                    playerHeadHitbox.y < enemyHitbox.y + enemyHitbox.height &&
                    playerHeadHitbox.y + playerHeadHitbox.height > enemyHitbox.y) {
                    collided = true;
                }
            } else {
                const dx = pState.instance.x + pState.instance.width / 2 - obj.x;
                const dy = pState.instance.y + pState.instance.height / 2 - obj.y;
                const distance = Math.sqrt(dx * dx + dy * dy);
                if (distance < obj.size + pState.instance.width / 2) {
                    collided = true;
                }
            }

            if (collided && !pState.isInvincible) {
                // El aviso del pincho no debe hacer daño
                if (obj.type === 'ground-spike-target' || obj.type === 'special-rock') {
                    continue;
                }

                createExplosion(obj.x, obj.y);
                switch (obj.type) {
                    case 'nova-crystal':
                        triggerNovaEffect(obj.x, obj.y);
                        soundManager.play('powerUp');
                        addScore(25, obj.x, obj.y);
                        break;
                    case 'triple-shot':
                        pState.skillActive = true;
                        pState.skillTimer = SKILL_DURATION * getSkillDurationMultiplier();
                        skillTimerContainer.style.display = 'block'; // TODO: UI per player
                        showPlayerNotification("¡Triple Disparo!", playerIndex);
                        soundManager.play('powerUp');
                        // No hay daño, es un power-up
                        break;
                    case 'slow-motion':
                        gameState.slowMotionActive = true;
                        gameState.slowMotionTimer = SLOW_MOTION_DURATION;
                        // Mostrar la barra de tiempo
                        slowMotionTimerContainer.style.display = 'block'; // TODO: UI per player
                        showPlayerNotification("¡Cámara Lenta!", playerIndex, '0, 234, 255'); // Notificación azul
                        soundManager.play('powerUp');
                        break;
                    default:
                        dealDamageToPlayer(playerIndex, obj.damage || 1);
                }
                obj.toBeRemoved = true;
            }
        }
    });
}

function checkCollisions() {
    handlePlayerProjectilesCollisions();
    handlePlayerGameObjectCollisions();
    handleSpectralBladesCollisions();
    handlePlayerCoinCollision();
}

function handlePlayerCoinCollision() {
    const coins = gameObjects.filter(obj => obj.type === 'coin');
    if (coins.length === 0) return;

    gameState.players.forEach(pState => {
        if (!pState) return;
        const p = pState.instance;

        coins.forEach(coin => {
            if (!coin.toBeRemoved && checkRectCircleCollision({ x: p.x, y: p.y, width: p.width, height: p.height }, { x: coin.x, y: coin.y, radius: coin.size + 15 })) { // Hitbox generosa
                gameState.coins += coin.value;
                coin.toBeRemoved = true;
                soundManager.play('coin');
                // Texto flotante para la moneda
                checkCoinAchievement('collect_50');
                checkCoinAchievement('collect_250');
                floatingTexts.push({ text: `+${coin.value} 🪙`, x: coin.x, y: coin.y, lifeTimer: 800, vy: -1.5, opacity: 1 });
            }
        });
    });
}

// ========== FUNCIONES PRINCIPALES ==========

function shootProjectile(playerIndex) {
    const playerState = gameState.players[playerIndex];
    if (!playerState) return;

    const currentTime = performance.now();
    const currentFireRate = playerState.selectedChar === 'rogue' ? ROGUE_FIRE_RATE : PLAYER_FIRE_RATE;
    if (currentTime - playerState.lastShotTime < (currentFireRate / getFireRateMultiplier())) {
        return; // Detiene el disparo si es demasiado rápido
    }
    soundManager.play('shoot');
    playerState.lastShotTime = currentTime;

    const p = playerState.instance;
    const x = p.x + p.width / 2;
    const y = p.y;
    const createProjectile = (type, ...args) => { const proj = new type(...args); proj.owner = p; return proj; };

    // Lógica de Triple Disparo: cada héroe dispara 3 de sus propios proyectiles.
    if (playerState.skillActive) {
        const angle15 = 15 * Math.PI / 180;
        const angles = [-angle15, 0, angle15];

        switch (playerState.selectedChar) {
            case 'elf':
                angles.forEach((angle, i) => playerProjectiles.push(createProjectile(Arrow, x, y, 12, ['left', 'center', 'right'][i], angle)));
                break;
            case 'mage':
                angles.forEach(angle => playerProjectiles.push(createProjectile(PlayerFireball, x, y, 10, angle)));
                break;
            case 'rogue':
                angles.forEach(angle => playerProjectiles.push(createProjectile(Dagger, x, y, 15, angle)));
                break;
            case 'sentinel':
                // ¡Triple Disparo mejorado! Lanza 3 pares de rayos.
                angles.forEach(angle => {
                    playerProjectiles.push(createProjectile(TridentBolt, p.x + 15, y, angle));
                    playerProjectiles.push(createProjectile(TridentBolt, p.x + p.width - 15, y, angle));
                });
                break;
            case 'spectral':
                angles.forEach(angle => playerProjectiles.push(createProjectile(SoulSpear, x, y, angle)));
                break;
        default: // Fallback para elfo
                angles.forEach((angle, i) => playerProjectiles.push(createProjectile(Arrow, x, y, 12, ['left', 'center', 'right'][i], angle)));
        }
        return; // Salir de la función después del triple disparo.
    }

    // Si la habilidad NO está activa, cada héroe usa su disparo principal.
    switch (playerState.selectedChar) { // Se añade createProjectile para asignar el propietario
        case 'elf': playerProjectiles.push(createProjectile(Arrow, x, y, 12, 'center', 0)); break;
        case 'mage': playerProjectiles.push(createProjectile(PlayerFireball, x, y, 10, 0)); break;
        case 'rogue': playerProjectiles.push(createProjectile(Dagger, x, y, 15, 0)); break;
        case 'sentinel':
            playerProjectiles.push(createProjectile(TridentBolt, p.x + 15, y, 0));
            playerProjectiles.push(createProjectile(TridentBolt, p.x + p.width - 15, y, 0));
            break;
        case 'spectral': playerProjectiles.push(createProjectile(SoulSpear, x, y, 0)); break;
        default: // Fallback para elfo
            playerProjectiles.push(createProjectile(Arrow, x, y, 12, 'center', 0)); break;
    }
}

function activateAbility(playerIndex) {
    const playerState = gameState.players[playerIndex];
    if (!playerState) return;

    const ringUnlocked = localStorage.getItem('ringUnlocked') === 'true';

    // Habilidad: Pulso Espectral (Guardián Espectral o con Anillo)
    const canUsePhase = (playerState.selectedChar === 'spectral' || (ringUnlocked && playerState.rogueAbilityChoice !== 'blades'));
    if (canUsePhase && playerState.phaseCooldown <= 0) {
        playerState.isPhasing = true;
        playerState.phaseTimer = PHASE_DURATION;
        playerState.phaseCooldown = PHASE_COOLDOWN;
        soundManager.play('powerUp'); // Reusing a sound for now
        
        // Destruir proyectiles enemigos cercanos
        const pulseRadius = 100;
        const enemyProjectiles = [
            ...fireballs, 
            ...crystalShards, 
            ...gameObjects.filter(o => 
                o.type === 'void-orb' || 
                o.type === 'void-lash-projectile' || 
                o.type === 'shadow-spike' ||
                o.type === 'void-fragment'
                || o.type === 'void-spit'
            )
        ];
        enemyProjectiles.forEach(proj => {
            const dx = playerState.instance.x + playerState.instance.width / 2 - proj.x;
            const dy = playerState.instance.y + playerState.instance.height / 2 - proj.y;
            if (Math.sqrt(dx * dx + dy * dy) < pulseRadius) {
                proj.toBeRemoved = true;
                createExplosion(proj.x, proj.y);
            }
        });
    }

    // Habilidad: Cuchillas Espectrales (Pícaro)
    if (playerState.selectedChar === 'rogue' && playerState.rogueAbilityChoice !== 'pulse' && playerState.rogueBladesCooldown <= 0) {
        playerState.rogueBladesActive = true;
        playerState.rogueBladesTimer = ROGUE_BLADES_DURATION;
        playerState.isInvincible = true; // ¡El jugador es invencible mientras las cuchillas giran!
        playerState.invincibilityTimer = Math.max(playerState.invincibilityTimer, ROGUE_BLADES_DURATION);
        playerState.rogueBladesCooldown = ROGUE_BLADES_COOLDOWN;
        soundManager.play('powerUp'); // Reusing a sound for now

        // Limpiar solo las cuchillas de este jugador si ya existieran (poco probable pero seguro)
        spectralBlades = spectralBlades.filter(b => b.player !== playerState.instance);

        // Crear 5 nuevas cuchillas para este jugador
        for (let i = 0; i < 5; i++) {
            const angleOffset = (i / 5) * Math.PI * 2;
            spectralBlades.push(new SpectralBlade(playerState.instance, angleOffset));
        }
    }
}

function triggerNovaEffect(crystalX, crystalY) {
    // Create a large visual explosion effect
    explosions.push({
        x: crystalX,
        y: crystalY,
        radius: 10,
        maxRadius: canvas.width / 1.5, // Large but not full screen
        growthSpeed: 25, // Very fast,
    });

    // Limpia enemigos en pantalla (gameObjects y fireballs)
    let clearedCount = 0;
    gameObjects.forEach(item => {
        item.toBeRemoved = true;
        createExplosion(item.x, item.y);
        clearedCount++;
    });
    clearedCount += fireballs.length;

    if (clearedCount > 0) increaseCombo(crystalX, crystalY);
    fireballs.forEach(item => createExplosion(item.x, item.y)); // Fireballs are not in gameObjects, so they are just cleared.
    fireballs = []; // This is safe as it's not the array being iterated over.

    // Si hay un jefe activo, la nova lo daña pero no lo mata, solo limpia a los esbirros.
    if (gameState.bossActive && gameState.boss) {
        gameState.boss.health -= 500; // Daño fijo al jefe
        // Reiniciar el ataque actual del jefe para que no quede en un estado inconsistente
        gameState.boss.currentAttack = null;
    }

    addScore(clearedCount * 15, crystalX, crystalY); // Bonus score for clearing
    checkCoinAchievement('chain_reaction_3', { enemiesInExplosion: clearedCount });
    updateUI();
}

function executeSummonMinionsAttack() {
    // La notificación visual es suficiente, el texto puede ser redundante
    const minionsToSummon = gameState.boss.isEnraged ? 4 : 2;
    for (let i = 0; i < minionsToSummon; i++) {
        // Invoca Rocas Corruptas de dificultad variable
        const availableTiers = unlockedEnemyTiers.length > 0 ? unlockedEnemyTiers : [2];
        const damageTier = availableTiers[Math.floor(Math.random() * availableTiers.length)];
        createCorruptedRock(damageTier);
    }
}

function updateBossMovement(deltaTime) {
    const speedFactor = deltaTime / 16.67;
    const speedMultiplier = getSpeedMultiplier();
    if (!gameState.boss) return;

    // Movimiento horizontal
    const currentSpeed = (gameState.boss.isBeaming ? gameState.boss.speed * 0.3 : gameState.boss.speed) * speedMultiplier;
    gameState.boss.x += currentSpeed * gameState.boss.direction * speedFactor;
    
    if (gameState.boss.x - gameState.boss.size < 0 || gameState.boss.x + gameState.boss.size > canvas.width) {
        gameState.boss.direction *= -1;
        gameState.boss.x = Math.max(gameState.boss.size, Math.min(gameState.boss.x, canvas.width - gameState.boss.size));
    }
    
    // Movimiento vertical (leve sube y baja)
    const time = performance.now() / 1000;
    gameState.boss.y = gameState.boss.baseY + Math.sin(time * gameState.boss.verticalMovementSpeed) * gameState.boss.verticalMovementRange;
}

function executeFireballAttack() {
    if (gameState.boss.isEnraged) {
        // Ráfaga de 5 bolas de fuego mucho más amplia
        createFireball(gameState.boss.x, gameState.boss.y + 20, 'far-left');
        createFireball(gameState.boss.x, gameState.boss.y + 20, 'left');
        createFireball(gameState.boss.x, gameState.boss.y + 20, 'straight');
        createFireball(gameState.boss.x, gameState.boss.y + 20, 'right');
        createFireball(gameState.boss.x, gameState.boss.y + 20, 'far-right');
    } else {
        // Lanza una ráfaga de 3 bolas de fuego en un patrón de abanico.
        createFireball(gameState.boss.x, gameState.boss.y + 20, 'left');
        createFireball(gameState.boss.x, gameState.boss.y + 20, 'straight');
        createFireball(gameState.boss.x, gameState.boss.y + 20, 'right');
    }
}

function executeShadowSpikeBurstAttack() {
    // El ataque es visualmente claro, no necesita texto
    const spikeCount = gameState.boss.isEnraged ? 5 : 3;
    for (let i = 0; i < spikeCount; i++) {
        // Usamos un pequeño retardo para que no salgan todas a la vez
        setTimeout(() => {
            if (!gameState.bossActive) return; // No crear si el jefe ya fue derrotado
            createShadowSpike();
        }, i * 100);
    }
}

function executeShadowEruptionAttack() {
    // El aviso visual en el suelo es suficiente
    const targetPlayer = getTargetPlayer();
    if (!targetPlayer) return;

    const spikeCount = gameState.boss.isEnraged ? 5 : 3;
    for (let i = 0; i < spikeCount; i++) {
        // Crea avisos de pinchos en un área alrededor del jugador
        gameObjects.push(new GroundSpikeTarget(targetPlayer.x + (Math.random() - 0.5) * 200));
    }
}

function executeFireBeamAttack() {
    // El aviso del rayo es suficiente
    gameState.boss.currentAttack = 'beam-charging'; // El jefe está "ocupado" cargando
    const warningDuration = 1500; // 1.5 segundos de advertencia
    // Elige un jugador al azar como objetivo si hay más de uno. Asegúrate de que el jugador exista.
    const targetPlayer = (gameState.isMultiplayer && gameState.players[1] && Math.random() < 0.5) 
        ? gameState.players[1].instance 
        : gameState.players[0].instance;
    if (!targetPlayer) return; // Safety check

    const angleToPlayer = Math.atan2(targetPlayer.y - (gameState.boss.y + 20), targetPlayer.x - gameState.boss.x);
    const newWarning = new BeamWarning(gameState.boss.x, gameState.boss.y, angleToPlayer, warningDuration); // TODO: Check player
    gameObjects.push(newWarning);
}

function executeMeteorShowerAttack() {
    gameState.boss.currentAttack = 'meteorShower';
    gameState.boss.meteorsToSpawn = gameState.boss.isEnraged ? 20 : 12; // Más meteoritos en modo furia
    gameState.boss.meteorShowerTimer = 0; // Timer for delay between each meteor
}

function checkPlayerBeamCollision() {
    if (!gameState.boss.isBeaming) return;

    gameState.players.forEach((pState, playerIndex) => {
        if (!pState) return;

        const beamWidth = 30;
        const playerRadius = pState.instance.width / 2;
        const p = { x: pState.instance.x + playerRadius, y: pState.instance.y + pState.instance.height / 2 };

        const beamAngle = gameState.boss.beamAngle;
        const p1 = { x: gameState.boss.x, y: gameState.boss.y + 20 };
        const p2 = { x: p1.x + 800 * Math.cos(beamAngle), y: p1.y + 800 * Math.sin(beamAngle) };

        const dx = p2.x - p1.x;
        const dy = p2.y - p1.y;
        const lengthSq = dx * dx + dy * dy;

        if (lengthSq === 0) return;

        let t = ((p.x - p1.x) * dx + (p.y - p1.y) * dy) / lengthSq;
        t = Math.max(0, Math.min(1, t));

        const closestX = p1.x + t * dx;
        const closestY = p1.y + t * dy;

        const distSq = (p.x - closestX) ** 2 + (p.y - closestY) ** 2;

        if (distSq < (playerRadius + beamWidth / 2) ** 2) {
            dealDamageToPlayer(playerIndex, 1); // Causa 1 de daño y activa la invencibilidad
        }
    });
}

function updateFireBeamLogic(deltaTime) {
    gameState.boss.beamDuration -= deltaTime;
    
    // Barrido del rayo
    const sweepSpeed = gameState.boss.isEnraged ? 0.001 : 0.0005; // Barrido más rápido en modo furia
    gameState.boss.beamAngle += sweepSpeed * gameState.boss.beamSweepDirection * (deltaTime / 16.67);
    if (gameState.boss.beamAngle < Math.PI / 4 || gameState.boss.beamAngle > 3 * Math.PI / 4) {
        gameState.boss.beamSweepDirection *= -1;
    }
    
    checkPlayerBeamCollision();

    if (gameState.boss.beamDuration <= 0) {
       gameState.boss.isBeaming = false;
        gameState.boss.currentAttack = null;
        gameState.boss.attackCooldown = gameState.boss.isEnraged ? 1000 : 2000; // Cooldown más corto en modo furia
    }
}

function executeSingularityAttack() {
    // Elige un jugador al azar como objetivo
    const targetPlayer = (gameState.isMultiplayer && gameState.players[1] && Math.random() < 0.5) 
        ? gameState.players[1].instance 
        : gameState.players[0].instance;
    if (!targetPlayer) return;
    
    const warningDuration = 1500; // 1.5 segundos de advertencia
    const x = Math.random() * (canvas.width - 200) + 100;
    const y = targetPlayer.y + targetPlayer.height / 2;
    gameObjects.push(new SingularityWarning(x, y, warningDuration));
}

function executeVoidOrbAttack() {
    let orbCount = 2; // Por defecto
    if (gameState.currentLevel === 5) {
        // Para el jefe final, la cantidad de orbes escala con la vida restante.
        const healthPercent = gameState.boss.health / gameState.boss.maxHealth;
        if (healthPercent < 0.25) {
            orbCount = 5; // ¡Desesperación!
        } else if (healthPercent < 0.5) {
            orbCount = 4;
        } else if (healthPercent < 0.75) {
            orbCount = 3;
        }
    } else {
        // Lógica para otros jefes
        orbCount = gameState.boss.isEnraged ? 3 : 2;
    }
    // La aparición de los orbes es suficiente notificación

    for (let i = 0; i < orbCount; i++) {
        // Spawn orbs from the sides of the boss
        const spawnX = gameState.boss.x + (i % 2 === 0 ? -gameState.boss.size : gameState.boss.size);
        createVoidOrb(spawnX, gameState.boss.y);
    }
}

function executeVoidLashAttack() {
    // El aviso visual es suficiente
    const targetPlayer = (gameState.isMultiplayer && gameState.players[1] && Math.random() < 0.5) 
        ? gameState.players[1].instance 
        : gameState.players[0].instance;
    // El latigazo aparece en el lado opuesto al jugador para ser más justo
    const side = targetPlayer.x > canvas.width / 2 ? 'left' : 'right';
    const warningY = canvas.height / 2; // El aviso ahora es vertical
    const warningDuration = 1000; // 1 segundo de advertencia (Balanceado)
    const newWarning = new VoidLashWarning(warningY, warningDuration, side);
    gameObjects.push(newWarning);

    // Cuando está enfurecido, lanza un segundo latigazo justo cuando el primero termina.
    if (gameState.boss.isEnraged) {
        setTimeout(() => {
            if (gameState.bossActive && gameState.boss) { // Comprueba si el jefe sigue activo
                const secondWarning = new VoidLashWarning(warningY, warningDuration, side === 'left' ? 'right' : 'left');
                gameObjects.push(secondWarning);
            }
        }, warningDuration + 500); // Se espera a que la advertencia y el ataque terminen antes de lanzar el siguiente.
    }
}

function executeTeleportAttack() {
    createExplosion(gameState.boss.x, gameState.boss.y); // "Vanish" effect
    gameState.boss.x = Math.random() * (canvas.width - gameState.boss.size * 2) + gameState.boss.size;
    createExplosion(gameState.boss.x, gameState.boss.y); // "Reappear" effect
}

function executeCrystalShardAttack() {
    // El ataque es visualmente claro
    // SUGERENCIA DE DIFICULTAD: El Gólem entra en fase "rota" con menos del 50% de vida.
    const isBroken = gameState.boss.health < gameState.boss.maxHealth / 2;
    if (isBroken && !gameState.boss.isEnraged) {
        gameState.boss.isEnraged = true; // Reutilizamos 'isEnraged' para esta fase
        showMessage("¡El Gólem se resquebraja! ¡Sus ataques son erráticos!");
        gameState.boss.attackCooldown /= 1.5; // Aumenta la frecuencia de ataque un 50%
    }

    // En fase rota, lanza más fragmentos y más rápido.
    const shardCount = isBroken ? 12 : 7;
    const angleSpread = Math.PI / 4; // 45 grados de abanico
    const startAngle = (Math.PI / 2) - (angleSpread / 2);

    for (let i = 0; i < shardCount; i++) {
        const angle = startAngle + (i / (shardCount - 1)) * angleSpread;
        gameObjects.push(new CrystalShard(gameState.boss.x, gameState.boss.y, 5, angle));
    }
}

function executeGroundSlamAttack() { // Ataque mejorado para el Gólem
    // El aviso visual en el suelo es suficiente
    const targetPlayer = (gameState.isMultiplayer && gameState.players[1] && Math.random() < 0.5) ? gameState.players[1].instance : gameState.players[0].instance;

    // En fase "rota", el ataque es más peligroso.
    if (gameState.boss.isEnraged) {
        // Crea una línea de 3 pinchos alrededor del jugador.
        for (let i = -1; i <= 1; i++) {
            gameObjects.push(new GroundSpikeTarget(targetPlayer.x + i * 100));
        }
    } else {
        // Ataque normal: un pincho dirigido al jugador.
        gameObjects.push(new GroundSpikeTarget(targetPlayer.x));
    }
}

function updateBossAI(deltaTime) { // Decisiones de ataque y movimiento
    updateBossMovement(deltaTime);
    
   // 0.01% de probabilidad de que caiga un power-up de triple disparo
    if (Math.random() < 0.001) {
        createBlueRock();
    }

    // Si un ataque está en progreso, se actualiza aquí
    if (gameState.boss.currentAttack === 'beam') {
        updateFireBeamLogic(deltaTime);
        return; // Salir para no iniciar otro ataque
    }
    if (gameState.boss.currentAttack === 'beam-charging') {
        // El jefe está esperando a que la advertencia termine, no hace nada más.
        return;
    }
    if (gameState.boss.currentAttack === 'meteorShower') {
       gameState.boss.meteorShowerTimer -= deltaTime;
        if (gameState.boss.meteorShowerTimer <= 0 && gameState.boss.meteorsToSpawn > 0) {
            createMeteorTarget();
           gameState.boss.meteorsToSpawn--;
            gameState.boss.meteorShowerTimer = gameState.boss.isEnraged ? 100 : 200; // Meteoritos más rápidos en modo furia
        }
        // Cuando ya no quedan meteoritos por lanzar, termina el ataque
        if (gameState.boss.meteorsToSpawn <= 0) {
           gameState.boss.currentAttack = null;
            gameState.boss.attackCooldown = gameState.boss.isEnraged ? 1200 : 2500; // Cooldown más corto en modo furia
        }
        return; // Salir para no iniciar otro ataque
    }

    // Si no hay un ataque en curso, se descuenta el cooldown para iniciar uno nuevo
    gameState.boss.attackCooldown -= deltaTime;
    if (gameState.boss.attackCooldown <= 0) {
        let attackOptions;
        if (gameState.currentLevel === 1) {
            attackOptions = ['fireball', 'fireball', 'meteorShower', 'fireBeam'];
        } else if (gameState.currentLevel === 2) { // Nivel 2 - Dragón Negro
            attackOptions = ['shadowSpikeBurst', 'shadowEruption', 'summonMinions', 'shadowSpikeBurst'];
        } else if (gameState.currentLevel === 3) { // Nivel 3 - Gólem de Cristal
            attackOptions = ['crystalShards', 'groundSlam', 'crystalShards'];
        } else if (gameState.currentLevel === 4) { // Nivel 4 - Sierpe del Vacío
            attackOptions = ['voidOrb', 'voidLash', 'teleport', 'voidOrb'];
        } else if (gameState.currentLevel === 5) { // Nivel 5 - Aberración del Vacío
            // Patrón de ataque más agresivo
            attackOptions = ['voidOrb', 'voidLash', 'teleport', 'singularity', 'voidLash', 'voidOrb'];
        }
        
        const chosenAttack = attackOptions[Math.floor(Math.random() * attackOptions.length)];

        if (chosenAttack === 'fireball') {
            executeFireballAttack();
            const baseCooldown = gameState.boss.isEnraged ? 700 : 1500;
            gameState.boss.attackCooldown = baseCooldown + Math.random() * 400;
        } else if (chosenAttack === 'meteorShower') {
            executeMeteorShowerAttack();
        } else if (chosenAttack === 'fireBeam') {
            executeFireBeamAttack();
        } else if (chosenAttack === 'summonMinions') {
            executeSummonMinionsAttack();
            const baseCooldown = gameState.boss.isEnraged ? 3000 : 5000; // Este ataque debería tener un cooldown más largo
            gameState.boss.attackCooldown = baseCooldown;
        } else if (chosenAttack === 'shadowSpikeBurst') {
            executeShadowSpikeBurstAttack();
            const baseCooldown = gameState.boss.isEnraged ? 1000 : 1800;
            gameState.boss.attackCooldown = baseCooldown;
        } else if (chosenAttack === 'shadowEruption') {
            executeShadowEruptionAttack();
            const baseCooldown = gameState.boss.isEnraged ? 2500 : 4000;
            gameState.boss.attackCooldown = baseCooldown;
        } else if (chosenAttack === 'crystalShards') {
            executeCrystalShardAttack();
            const baseCooldown = gameState.boss.isEnraged ? 1000 : 2000;
            gameState.boss.attackCooldown = baseCooldown;
        } else if (chosenAttack === 'groundSlam') {
            executeGroundSlamAttack();
            const baseCooldown = gameState.boss.isEnraged ? 2500 : 4000;
            gameState.boss.attackCooldown = baseCooldown;
        } else if (chosenAttack === 'voidOrb') {
            executeVoidOrbAttack();
            const baseCooldown = gameState.boss.isEnraged ? 1500 : 2500;
            gameState.boss.attackCooldown = baseCooldown;
        } else if (chosenAttack === 'voidLash') {
            executeVoidLashAttack();
            const baseCooldown = gameState.boss.isEnraged ? 2000 : 3500;
            gameState.boss.attackCooldown = baseCooldown;
        } else if (chosenAttack === 'teleport') {
            executeTeleportAttack();
            const baseCooldown = gameState.boss.isEnraged ? 3000 : 5000;
            gameState.boss.attackCooldown = baseCooldown;
        } else if (chosenAttack === 'singularity') {
            executeSingularityAttack();
            const baseCooldown = gameState.boss.isEnraged ? 5000 : 7000; // Cooldown largo para un ataque poderoso
            gameState.boss.attackCooldown = baseCooldown;
        }
    }
}

function checkTarget() {
    // La aparición del jefe es un evento único y prioritario.
    if (gameState.bossActive || gameState.bossWarningActive) return;
    if (gameState.score >= BOSS_SCORE_TARGET) {
        triggerBossWarning(gameState.currentLevel);
    }
}

function checkSpeedIncrease() {
    if (gameState.bossActive || gameState.bossWarningActive) return;

    // Aumenta la velocidad en 0.1 por cada 1000 puntos, hasta 5000.
    const scoreThreshold = Math.floor(gameState.score / 1000) * 1000;

    if (scoreThreshold > gameState.lastSpeedIncreaseScore && scoreThreshold <= BOSS_SCORE_TARGET) {
        const increasesMade = scoreThreshold / 1000;
        const baseSpeed = 1.0 + (gameState.currentLevel - 1) * 0.5;
        gameState.rockSpeed = baseSpeed + (increasesMade * 0.1);
        gameState.lastSpeedIncreaseScore = scoreThreshold;
        showMessage(`¡Velocidad aumentada a ${gameState.rockSpeed.toFixed(1)}!`);
    }
}

function showMessage(text) {
    gameState.message = text;
    gameState.messageTimer = MESSAGE_DURATION;
}

function togglePause() {
    gameState.paused = !gameState.paused;
   pauseBtn.textContent = gameState.paused ? '▶️ Reanudar' : '⏸️ Pausa';
    // El mensaje de pausa ahora se maneja en drawMessage
    if (gameState.paused) {
        showMessage("JUEGO EN PAUSA");
    } else {
        // El bucle de dibujo se encargará de limpiar el mensaje
    }
}

function toggleFullscreen() {
    if (!document.fullscreenElement) {
        gameContainer.requestFullscreen().catch(err => {
            alert(`Error al intentar entrar en pantalla completa: ${err.message} (${err.name})`);
        });
    } else {
        document.exitFullscreen();
    }
}

function gameOver() {
    soundManager.play('gameOver');
    gameState.running = false;
    const finalScore = gameState.totalScore + gameState.score + gameState.totalBossBonus;
    // La conversión a Ecos y el guardado se hacen en saveShopProgress
    gameState.gloryEchoes += Math.floor(finalScore / 10);
    saveShopProgress();
    checkAndSetHighScore(finalScore);
    gameState.score = finalScore; // Actualizamos el score para que drawSummaryBox muestre el total.
    restartBtn.textContent = 'Volver a Jugar';
    restartBtn.style.display = 'block';
}
function victory() {
    gameState.bossDefeated = true;
    gameState.coins += (gameState.currentLevel * 250); // Bonus de monedas por derrotar a un jefe

    // Incrementar contador de muertes del jefe y comprobar logro
    const bossId = `boss_${gameState.currentLevel}`;
    gameState.bossKills[bossId] = (gameState.bossKills[bossId] || 0) + 1;
    if (gameState.bossKills[bossId] >= 10) {
        checkAchievement(`kill_boss${gameState.currentLevel}_10`);
    }
    savePermanentData({ bossKills: gameState.bossKills }); // Guardar el progreso de muertes

    // Comprobar logro de derrotar al jefe
    checkAchievement(`defeat_boss${gameState.currentLevel}`);
    if (!gameState.damageTakenThisLevel) {
        checkAchievement('no_hit_boss');
    }

    const transitionMenu = document.getElementById('level-transition-menu');
    const title = document.getElementById('transition-title');
    const text = document.getElementById('transition-text');    
    const mapBtn = document.getElementById('transition-map-btn');
    const changeCharBtn = document.getElementById('transition-change-char-btn');

    if (gameState.currentLevel === 1) {
        gameState.totalBossBonus += 2500; // Bonus for defeating boss 1
        if (localStorage.getItem('mageUnlocked') !== 'true') {
            localStorage.setItem('mageUnlocked', 'true');
            document.querySelector('#select-mage .locked-char').style.display = 'none';
            document.querySelector('#select-mage .select-char-btn').style.display = 'block';
        }
        gameState.isTransitioning = true;
        gameState.paused = true; // Pausamos el juego en lugar de detenerlo
        pauseBtn.textContent = '▶️ Reanudar';
        checkCoinAchievement('no_hit_level');

        title.textContent = "¡Nivel 1 Superado!";
        text.innerHTML = "Has rescatado al <strong>Mago de Fuego</strong>. Ahora luchará a tu lado. ¿Continuar o cambiar de héroe?";
        mapBtn.textContent = "Volver al Mapa";

        transitionMenu.style.display = 'flex';

    } else if (gameState.currentLevel === 2) {
        gameState.totalBossBonus += 5000; // Bonus for defeating boss 2
        if (localStorage.getItem('rogueUnlocked') !== 'true') {
            localStorage.setItem('rogueUnlocked', 'true');
            document.querySelector('#select-rogue .locked-char').style.display = 'none';
            document.querySelector('#select-rogue .select-char-btn').style.display = 'block';
        }
        gameState.isTransitioning = true;
        gameState.paused = true; // Pausamos el juego
        checkCoinAchievement('no_hit_level');
        pauseBtn.textContent = '▶️ Reanudar';

        title.textContent = "¡Nivel 2 Superado!";
        text.innerHTML = "Has rescatado al <strong>Pícaro Veloz</strong>. Ahora luchará a tu lado. ¿Continuar o cambiar de héroe?";
        mapBtn.textContent = "Volver al Mapa";

        transitionMenu.style.display = 'flex';

    } else if (gameState.currentLevel === 3) {
        gameState.totalBossBonus += 7500; // Bonus for defeating boss 3
        gameState.isTransitioning = true;
        gameState.paused = true; // Pausamos el juego
        checkCoinAchievement('no_hit_level');
        pauseBtn.textContent = '▶️ Reanudar';

        // Desbloquear al Señor de la Tormenta
        localStorage.setItem('sentinelUnlocked', 'true');
        document.querySelector('#select-sentinel .locked-char').style.display = 'none';
        document.querySelector('#select-sentinel .select-char-btn').style.display = 'block';

        title.textContent = "¡Nivel 3 Superado!";
        text.innerHTML = "Has derrotado al Gólem de Cristal y rescatado al <strong>Señor de la Tormenta</strong>. ¿Te atreves a enfrentar el vacío?";
        mapBtn.textContent = "Volver al Mapa";

        transitionMenu.style.display = 'flex';

    } else if (gameState.currentLevel === 4) {
        // En lugar de terminar, se presenta el desafío final
        gameState.totalBossBonus += 10000;
        gameState.isTransitioning = true;
        gameState.paused = true;
        checkCoinAchievement('no_hit_level');
        pauseBtn.textContent = '▶️ Reanudar';

        // Desbloquear al Guardián Espectral
        localStorage.setItem('spectralUnlocked', 'true');
        document.querySelector('#select-spectral .locked-char').style.display = 'none';
        document.querySelector('#select-spectral .select-char-btn').style.display = 'block';

        const mpBtn = document.getElementById('multiplayer-btn');
        mpBtn.disabled = false;
        mpBtn.textContent = 'Jugar Multijugador';
        localStorage.setItem('multiplayerUnlocked', 'true');

        title.textContent = "¡La Sierpe ha caído!";
        text.innerHTML = "Has liberado al <strong>Guardián Espectral</strong>, pero la esencia de la Sierpe se aferra a un último tesoro: <strong>El Anillo del Vacío</strong>. ¡Prepárate para el enfrentamiento definitivo!";
        mapBtn.textContent = "Volver al Mapa";

        transitionMenu.style.display = 'flex';

    } else if (gameState.currentLevel === 5) { // Victoria definitiva
        gameState.running = false;
        const finalScore = gameState.totalScore + gameState.score + gameState.totalBossBonus + 25000; // Bonus Épico
        gameState.totalBossBonus += 25000;
        gameState.victory = true;
        checkAndSetHighScore(finalScore);
        saveShopProgress();
        checkCoinAchievement('no_hit_level');
        gameState.score = finalScore;
        soundManager.play('victory');

        // Desbloquear el Anillo del Vacío
        localStorage.setItem('ringUnlocked', 'true');

        // Comprobar si se desbloquearon todos los personajes
        const allCharsUnlocked = ['mage', 'rogue', 'sentinel', 'spectral'].every(char => 
            localStorage.getItem(`${char}Unlocked`) === 'true'
        );
        if (allCharsUnlocked) {
            checkAchievement('unlock_all_chars');
        }

        restartBtn.textContent = '🎉 ¡Juego Completado! 🎉';
        restartBtn.style.display = 'block';
    }
    // Actualizar el progreso de niveles completados
    const currentCompleted = parseInt(getPermanentSaveData().levelsCompleted || '0', 10);
    if (gameState.currentLevel > currentCompleted) {
        savePermanentData({ levelsCompleted: gameState.currentLevel });
    }
}

function drawTransitionScreen(title, subtitle) {
    ctx.fillStyle = 'rgba(0, 0, 0, 0.7)';
    ctx.fillRect(0, 0, canvas.width, canvas.height);
    ctx.fillStyle = '#00ff00';
    ctx.font = '36px Arial';
    ctx.textAlign = 'center';
    ctx.fillText(title, canvas.width/2, canvas.height/2 - 30);
    ctx.font = '24px Arial';
    ctx.fillText(subtitle, canvas.width/2, canvas.height/2 + 20);
}

function drawSummaryBox(isVictory) {
    const boxX = canvas.width / 2 - 200;
    const boxY = canvas.height / 2 - 150;
    const boxWidth = 400;
    const boxHeight = 300;

    // Draw semi-transparent background
    ctx.fillStyle = 'rgba(0, 0, 0, 0.8)';
    ctx.fillRect(boxX, boxY, boxWidth, boxHeight);
    ctx.strokeStyle = isVictory ? '#ffd700' : '#888';
    ctx.lineWidth = 3;
    ctx.strokeRect(boxX, boxY, boxWidth, boxHeight);

    // Title
    ctx.textAlign = 'center';
    ctx.font = 'bold 36px Arial';
    ctx.fillStyle = isVictory ? '#00ff00' : 'white';
    const title = isVictory ? '¡VICTORIA TOTAL!' : 'DERROTA';
    ctx.fillText(title, canvas.width / 2, boxY + 50);

    // Score Details
    ctx.font = '20px Arial';
    ctx.fillStyle = 'white';
    ctx.textAlign = 'left';
    const baseScore = gameState.totalScore + gameState.score - gameState.totalBossBonus; // Puntuación de niveles + puntuación del nivel actual - bonus
    ctx.fillText(`Puntuación Base:`, boxX + 40, boxY + 110);
    ctx.fillText(`Bonificación de Jefes:`, boxX + 40, boxY + 140);
    ctx.textAlign = 'right';
    ctx.fillText(`${baseScore}`, boxX + boxWidth - 40, boxY + 110);
    ctx.fillText(`+ ${gameState.totalBossBonus}`, boxX + boxWidth - 40, boxY + 140);

    // Separator
    ctx.strokeStyle = '#555';
    ctx.lineWidth = 1;
    ctx.beginPath();
    ctx.moveTo(boxX + 30, boxY + 165);
    ctx.lineTo(boxX + boxWidth - 30, boxY + 165);
    ctx.stroke();

    // Total Score
    ctx.textAlign = 'center';
    ctx.font = 'bold 24px Arial';
    ctx.fillStyle = 'white';
    ctx.fillText(`Puntuación Final: ${baseScore + gameState.totalBossBonus}`, canvas.width / 2, boxY + 200);

    // High Score Message
    if (gameState.newHighScoreAchieved) {
        ctx.fillStyle = '#ffd700';
        ctx.font = '22px Arial';
        ctx.fillText('¡Nueva Puntuación Máxima!', canvas.width / 2, boxY + 240);
    }
}

function startLevel(level) {
    gameState.totalScore += gameState.score; // Acumulamos la puntuación del nivel completado
    gameState.score = 0; // Reiniciamos la puntuación para el nuevo nivel
    gameState.currentLevel = level;
    // La velocidad ahora sigue una progresión lineal: 1.0, 1.5, 2.0, etc.
    gameState.rockSpeed = 1.0 + (level - 1) * 0.5;
    
    // Reiniciar estado para el nuevo nivel
    gameState.bossDefeated = false;
    gameState.lastSpeedIncreaseScore = 0; // Reiniciar para el nuevo nivel
    gameState.damageTakenThisLevel = false; // Reiniciar para el logro
    gameState.paused = false;
    pauseBtn.textContent = '⏸️ Pausa';

    resetGame(false); // Hacemos un reinicio "suave" que no toca el nivel ni el score total
}

function startFinalBattle() {
    gameState.totalScore += gameState.score;
    gameState.score = 0;
    gameState.currentLevel = 5;
    // La velocidad del jefe final también se ajusta a la nueva curva.
    gameState.rockSpeed = 1.5 * Math.pow(1.2, 5 - 1);
    startBoss(5); // Inicia el jefe secreto
    gameState.paused = false;
}

function resetGame(fullReset = true) {
    // Preserve the choices made in the menu before resetting everything else
    const wasMultiplayer = gameState.isMultiplayer; // This will be set by the menu
    const p1Char = gameState.players[0]?.selectedChar || 'elf';
    const p2Char = gameState.players[1]?.selectedChar || 'elf';
    const totalScore = fullReset ? 0 : gameState.totalScore;
    const currentLevel = fullReset ? 1 : gameState.currentLevel;
    const equippedPet = gameState.equippedPet; // Preserve equipped pet

    gameState = getInitialGameState();

    // Limpiar temporizadores de aparición para evitar que un enemigo de nivel alto
    // aparezca inmediatamente en el nuevo juego.
    dangerRockSpawnTimer = 0;
    unlockedPowerUps = [];
    gameObjects = [];    playerProjectiles = [];
    playerProjectiles = [];
    crystalShards = [];
    groundSpikes = [];
    explosions = [];
    fireballs = [];
    meteorTargets = [];
    bossHealthDisplay.style.display = 'none';

    // Re-apply state to the fresh state after reset
    gameState.totalScore = totalScore;
    gameState.currentLevel = currentLevel;
    gameState.enemiesDestroyedThisRun = 0;
    // Añadimos los power-ups desbloqueados según el nivel
    if (currentLevel >= 2) unlockedPowerUps.push(POWER_UP_TYPES.SLOW_MOTION);
    if (currentLevel >= 1) unlockedPowerUps.push(POWER_UP_TYPES.NOVA_CRYSTAL);


    gameState.isMultiplayer = wasMultiplayer;
    gameState.equippedPet = equippedPet;
    slowMotionTimerContainer.style.display = 'none';
    skillTimerContainer.style.display = 'none';

    if (gameState.isMultiplayer) {
        gameState.players = [createPlayerState(0, true), createPlayerState(1, true)];
        gameState.players[0].selectedChar = p1Char;
        gameState.players[1].selectedChar = p2Char;
    } else {
        gameState.players = [createPlayerState(0, false)]; // Ensure it's an array with one player
        gameState.players[0].selectedChar = p1Char;
    }

    restartBtn.textContent = 'Volver a Jugar';
    restartBtn.style.display = 'none';
    // Reiniciar temporizadores de aparición
    mineSpawnTimer = 0;
    specialRockSpawnTimer = 0;
    activePet = null;
    activePet2 = null;
    blueRockSpawnTimer = 0;
    dangerRockSpawnTimer = 0;
    corruptedRockSpawnTimer = 0;
    powerUpSpawnTimer = 0;
    
    loadPermanentData(); // Cargar monedas y mejoras permanentes
    pauseBtn.textContent = '⏸️ Pausa';
    applyPermanentUpgrades(gameState); // Aplicar mejoras al nuevo estado
    gameState.countdown = 3500; // Iniciar contador de 3 segundos (con un margen)
    setupActivePet(); // Configurar la mascota si está comprada
    applyConsumables(gameState); // Aplicar consumibles comprados
    updateUI();
    lastTime = 0; // Resetea el delta time para evitar saltos
    requestAnimationFrame(gameLoop);
}


function setupMenuListeners() {
    // --- Contenedores de Menús ---
    const homeBtn = document.getElementById('home-btn');
    const levelMapBtn = document.getElementById('level-map-btn');
    const continueBtn = document.getElementById('continue-btn');
    const transitionMenu = document.getElementById('level-transition-menu');
    const clearSaveBtn = document.getElementById('clear-save-btn');
    const ingameMainMenuBtn = document.getElementById('ingame-main-menu-btn');
    const shopBtn = document.getElementById('shop-btn');
    const arsenalBtn = document.getElementById('arsenal-btn');
    const closeArsenalBtn = document.getElementById('close-arsenal-btn');
    const warriorsBtn = document.getElementById('warriors-btn');
    const closeShopBtn = document.getElementById('close-shop-btn');
    const transitionShopBtn = document.getElementById('transition-shop-btn');
    const missionsBtn = document.getElementById('missions-btn');
    const achievementsBtn = document.getElementById('achievements-btn');
    const charSelectBackBtn = document.getElementById('back-to-menu-btn');
    const mapBackBtn = document.getElementById('map-back-to-menu-btn');
    const levelNodes = document.querySelectorAll('.level-node');
    const closeMissionsBtn = document.getElementById('close-missions-btn');
    const multiplayerBtn = document.getElementById('multiplayer-btn');

    const rogueAbilityMenu = document.getElementById('rogue-ability-select');

    homeBtn.addEventListener('click', () => {
        window.location.reload();
    });

    continueBtn.addEventListener('click', () => {
        loadGame(true); // Cargar la partida en curso
    });

    clearSaveBtn.addEventListener('click', () => {
        if (confirm("¿Estás seguro de que quieres borrar TODO tu progreso? Esto incluye la partida guardada, la puntuación máxima y todos los personajes desbloqueados. Esta acción no se puede deshacer.")) {
            clearSavedGame();
        }
    });

    ingameMainMenuBtn.addEventListener('click', () => {
        if (confirm("¿Seguro que quieres volver al menú principal? Perderás el progreso no guardado.")) {
            gameState.running = false;
            gameContainer.style.display = 'none';
            mainMenu.style.display = 'flex';
        }
    });

    // --- Listeners de los botones del Menú Principal ---
    shopBtn.addEventListener('click', () => openShop(false));
    arsenalBtn.addEventListener('click', openArsenal);
    missionsBtn.addEventListener('click', openMissions);
    warriorsBtn.addEventListener('click', openWarriorsMenu);
    document.getElementById('close-warriors-btn').addEventListener('click', closeWarriorsMenu);
    achievementsBtn.addEventListener('click', openAchievements);
    const charCards = document.querySelectorAll('.character-card');

    charCards.forEach(card => {
        card.addEventListener('click', (e) => {
            // Lógica para asignar aura
        });
    });

    // --- Listeners de los botones de Cierre de Menús ---
    closeShopBtn.addEventListener('click', closeShop);
    closeArsenalBtn.addEventListener('click', closeArsenal);
    closeMissionsBtn.addEventListener('click', closeMissions);
    document.getElementById('close-achievements-btn').addEventListener('click', closeAchievements);
    charSelectBackBtn.addEventListener('click', showMainMenu); // Reutilizamos una función

    mapBackBtn.addEventListener('click', (e) => {
        document.getElementById('map-section').style.display = 'none';
        mainMenu.style.display = 'flex';
    });

    transitionShopBtn.addEventListener('click', () => {
        document.getElementById('level-transition-menu').style.display = 'none';
        openShop(true); // Abrir tienda en modo transición
    });

    // Temporary variables for character selection process
    let isMultiplayer = false;
    let selectedCharacterP1 = null, selectedCharacterP2 = null;
    
    levelMapBtn.addEventListener('click', () => {
        mainMenu.style.display = 'none';
        document.getElementById('map-section').style.display = 'flex';
        updateLevelMap();
    });

    levelNodes.forEach(node => {
        node.addEventListener('click', () => {
            if (node.classList.contains('locked')) return;
            gameState.currentLevel = parseInt(node.dataset.level, 10);
            // Ocultar menús para mostrar la selección de personaje
            mainMenu.style.display = 'none';
            document.getElementById('map-section').style.display = 'none';
            characterSelectMenu.style.display = 'flex';
            document.querySelector('#character-select h2').textContent = 'Elige tu Héroe';
        });
    });

    // --- Listeners para el nuevo menú de habilidad del Pícaro ---
    rogueAbilityMenu.addEventListener('click', (e) => {
        const ability = e.target.closest('button')?.dataset.ability;
        if (!ability) return;

        // Guardar la elección permanentemente
        savePermanentData({ rogueAbilityChoice: ability });
        gameState.players[0].rogueAbilityChoice = ability;

        // Ocultar el menú de habilidad y proceder a iniciar el juego
        rogueAbilityMenu.style.display = 'none';
        characterSelectMenu.style.display = 'none';
        gameContainer.style.display = 'flex';

        if (gameState.isMultiplayer) {
            // Si estamos en multijugador, el Pícaro ya fue elegido, ahora le toca al J2.
            document.querySelector('#character-select h2').textContent = 'Jugador 2: Elige tu Héroe';
        } else {
            startLevel(gameState.currentLevel);
        }
    });

    multiplayerBtn.addEventListener('click', () => {
        gameState.isMultiplayer = true;
        mainMenu.style.display = 'none'; // TODO: Check player
        document.getElementById('map-section').style.display = 'none';
        characterSelectMenu.style.display = 'flex';
        document.querySelector('#character-select h2').textContent = 'Jugador 1: Elige tu Héroe';
    });

    // Listeners para los botones de selección de personaje
    const selectCharBtns = document.querySelectorAll('.select-char-btn');
    selectCharBtns.forEach(btn => {
        btn.addEventListener('click', (e) => { // 'e' es el evento de clic
            const char = e.target.dataset.char;

            // Lógica de asignación de aura
            if (selectedAuraToEquip) {
                // Desequipar el aura de cualquier otro personaje que la tuviera
                for (const charId in gameState.equippedAuras) {
                    if (gameState.equippedAuras[charId] === selectedAuraToEquip) {
                        delete gameState.equippedAuras[charId];
                    }
                }
                // Asignar al nuevo personaje
                gameState.equippedAuras[char] = selectedAuraToEquip;
                savePermanentData({ equippedAuras: gameState.equippedAuras });
                selectedAuraToEquip = null; // Limpiar la selección
                characterSelectMenu.style.display = 'none';
                openArsenal(); // Volver al arsenal para ver el cambio
            } else if (selectedPetToEquip) {
                // Desequipar la mascota de cualquier otro personaje que la tuviera
                for (const charId in gameState.equippedPets) {
                    if (gameState.equippedPets[charId] === selectedPetToEquip) {
                        delete gameState.equippedPets[charId];
                    }
                }
                // Asignar al nuevo personaje
                gameState.equippedPets[char] = selectedPetToEquip;
                savePermanentData({ equippedPets: gameState.equippedPets });
                setupActivePets(); // Actualizar las mascotas activas en el juego
                selectedPetToEquip = null; // Limpiar la selección
                characterSelectMenu.style.display = 'none';
                openArsenal(); // Volver al arsenal para ver el cambio
            } else if (gameState.isMultiplayer) { // Lógica de selección de personaje para multijugador
                if (!gameState.players[0]?.selectedChar) { // Si el Jugador 1 no ha elegido todavía
                    gameState.players[0].selectedChar = char;
                    // Si el J1 elige al Pícaro y el Pulso está desbloqueado, mostrar menú de habilidad
                    if (char === 'rogue' && localStorage.getItem('ringUnlocked') === 'true') {
                        rogueAbilityMenu.style.display = 'flex';
                    } else {
                        document.querySelector('#character-select h2').textContent = 'Jugador 2: Elige tu Héroe';
                    }
                } else {
                    // El Jugador 2 elige y comienza el juego
                    if (!gameState.players[1]) gameState.players[1] = createPlayerState(1, true);
                    gameState.players[1].selectedChar = char;
                    characterSelectMenu.style.display = 'none';
                    gameContainer.style.display = 'flex';
                    startLevel(gameState.currentLevel);
                }
            } else { // Lógica para un solo jugador
                gameState.players[0].selectedChar = char;
                // Si se elige al Pícaro y el Pulso está desbloqueado, mostrar el menú de selección de habilidad
                if (char === 'rogue' && localStorage.getItem('ringUnlocked') === 'true') {
                    rogueAbilityMenu.style.display = 'flex';
                } else {
                    // Si no, iniciar el juego directamente
                    characterSelectMenu.style.display = 'none';
                    gameContainer.style.display = 'flex';
                    startLevel(gameState.currentLevel);
                }
            }
        });
    });

    charSelectBackBtn.addEventListener('click', () => {
        selectedAuraToEquip = null; // Asegurarse de limpiar la selección si se vuelve atrás
        showMainMenu();
    });

    // Listeners para el menú de fin de nivel
    const transitionMapBtn = document.getElementById('transition-map-btn');
    const changeCharBtn = document.getElementById('transition-change-char-btn');

    transitionMapBtn.addEventListener('click', () => {
        transitionMenu.style.display = 'none';
        gameState.isTransitioning = false;
        showMainMenu();
    });

    changeCharBtn.addEventListener('click', () => {
        transitionMenu.style.display = 'none';
        gameContainer.style.display = 'none';
        // Ocultar todo para mostrar la selección de personaje
        mainMenu.style.display = 'none';
        document.getElementById('map-section').style.display = 'none';
        characterSelectMenu.style.display = 'flex';
        gameState.isTransitioning = true; // Flag para que la selección de personaje sepa que venimos de una transición
    });

    // --- Listeners de la Tienda (Refactorizados) ---
    const shopTabsContainer = document.querySelector('.shop-tabs');
    shopTabsContainer.addEventListener('click', (e) => {
        if (e.target.classList.contains('shop-tab-btn')) {
            document.querySelectorAll('.shop-tab-btn').forEach(b => b.classList.remove('active'));
            e.target.classList.add('active');
            populateShop(e.target.dataset.tab);
        }
    });
}

function initializeGame() {
    // Configuración inicial
    loadPermanentData();
	highScoreDisplay.textContent = `Puntuación Máxima: ${getHighScore()}`;

    // Comprobar si hay una partida en curso guardada para mostrar el botón "Continuar"
    if (localStorage.getItem('inProgressSave')) {
        document.getElementById('continue-btn').style.display = 'block';
    }

    updateUI();
    setupBackground();

    // Cargar todos los efectos de sonido
    soundManager.load('explosion', 'sfx/explosion.wav');
    soundManager.load('playerHit', 'sfx/player_hit.wav');
    soundManager.load('powerUp', 'sfx/powerup.wav');
    soundManager.load('bossWarning', 'sfx/boss_warning.mp3');
    soundManager.load('victory', 'sfx/victory.mp3');
    soundManager.load('gameOver', 'sfx/game_over.mp3');
    soundManager.load('coin', 'sfx/coin.wav'); // ¡Nuevo sonido!

    console.log("Juego listo para iniciar. Presiona el botón para comenzar.");

    // Comprobar si el modo multijugador está desbloqueado
    if (localStorage.getItem('multiplayerUnlocked') === 'true') {
        const mpBtn = document.getElementById('multiplayer-btn');
        mpBtn.disabled = false;
        mpBtn.textContent = 'Jugar Multijugador';
    }

    // Comprobar si hay CUALQUIER dato guardado para habilitar "Borrar Partida"
    const hasAnySaveData = localStorage.length > 0;
    if (hasAnySaveData) {
        document.getElementById('clear-save-btn').disabled = false;
    }

    // Comprobar si el mago está desbloqueado y actualizar la UI si es necesario
    if (localStorage.getItem('mageUnlocked') === 'true') {


        document.querySelector('#select-mage .locked-char').style.display = 'none';
        document.querySelector('#select-mage .select-char-btn').style.display = 'block';
    }
    // Comprobar si el pícaro está desbloqueado
    if (localStorage.getItem('rogueUnlocked') === 'true') {
        document.querySelector('#select-rogue .locked-char').style.display = 'none';
        document.querySelector('#select-rogue .select-char-btn').style.display = 'block';
    }
    // Actualizar descripción del Pícaro si tiene el Pulso equipado
    const rogueCard = document.getElementById('select-rogue');
    const rogueDesc = rogueCard.querySelector('p');
    const savedRogueAbility = getPermanentSaveData().rogueAbilityChoice || 'blades';
    if (localStorage.getItem('ringUnlocked') === 'true') {
        if (savedRogueAbility === 'pulse') {
            rogueDesc.innerHTML = 'Ataca con dagas a gran velocidad.<br><small><strong>Habilidad (Shift):</strong> Pulso Espectral.</small>';
        } else {
            rogueDesc.innerHTML = 'Lanza dagas a gran velocidad.<br><small><strong>Habilidad (Shift):</strong> Cuchillas Espectrales.</small>';
        }
    }
    // Comprobar si el Señor de la Tormenta está desbloqueado
    if (localStorage.getItem('sentinelUnlocked') === 'true') {
        document.querySelector('#select-sentinel .locked-char').style.display = 'none';
        document.querySelector('#select-sentinel .select-char-btn').style.display = 'block';
    }
    // Comprobar si el Guardián Espectral está desbloqueado
    if (localStorage.getItem('spectralUnlocked') === 'true') {
        document.querySelector('#select-spectral .locked-char').style.display = 'none';
        document.querySelector('#select-spectral .select-char-btn').style.display = 'block';
    }

    // Comprobar si el Anillo está desbloqueado
    if (localStorage.getItem('ringUnlocked') === 'true') {
        document.getElementById('ring-indicator').style.display = 'block';
    }

    setupMenuListeners();
}


function getPermanentSaveData() {
    return JSON.parse(localStorage.getItem(PERMANENT_SAVE_KEY) || '{}');
}

function savePermanentData(dataToMerge) {
    const currentData = getPermanentSaveData();
    const newData = { ...currentData, ...dataToMerge };
    if (dataToMerge.rogueAbilityChoice) newData.rogueAbilityChoice = dataToMerge.rogueAbilityChoice;
    localStorage.setItem(PERMANENT_SAVE_KEY, JSON.stringify(newData));
}

function loadPermanentData() {
    const data = getPermanentSaveData();
    gameState.coins = data.coins || 0;
    gameState.spectralDiamonds = data.spectralDiamonds || 0;
    gameState.gloryEchoes = data.gloryEchoes || 0;
    purchasedUpgrades = data.purchasedUpgrades || {};
    purchasedConsumables = data.purchasedConsumables || [];
    purchasedSpecial = data.purchasedSpecial || [];
    gameState.equippedAuras = data.equippedAuras || {};
    gameState.achievements = data.achievements || {};
    gameState.unlockedCoinAchievements = data.unlockedCoinAchievements || {};
    gameState.equippedPet = data.equippedPet || null;
    gameState.totalEnemiesDestroyed = data.totalEnemiesDestroyed || 0;
    gameState.totalCoinsSpent = data.totalCoinsSpent || 0;
    gameState.bossKills = data.bossKills || {};
    gameState.rogueAbilityChoice = data.rogueAbilityChoice || 'blades';
    
    // Aplicar mejoras y mascota al estado actual
    applyPermanentUpgrades(gameState);
    setupActivePet();
}

function saveGame(isQuickSave = false) {
    // Guardar progreso permanente (monedas, mejoras, etc.)
    savePermanentData({
        coins: gameState.coins,
        spectralDiamonds: gameState.spectralDiamonds,
        gloryEchoes: gameState.gloryEchoes,
        purchasedUpgrades: purchasedUpgrades,
        purchasedConsumables: purchasedConsumables,
        purchasedSpecial: purchasedSpecial,
        equippedAuras: gameState.equippedAuras,
        equippedPet: gameState.equippedPet,
        unlockedCoinAchievements: gameState.unlockedCoinAchievements,
        bossKills: gameState.bossKills,
        totalEnemiesDestroyed: gameState.totalEnemiesDestroyed,
        totalCoinsSpent: gameState.totalCoinsSpent,
        achievements: gameState.achievements,
        highScore: getHighScore(),
        mageUnlocked: localStorage.getItem('mageUnlocked') === 'true',
        rogueUnlocked: localStorage.getItem('rogueUnlocked') === 'true',
        sentinelUnlocked: localStorage.getItem('sentinelUnlocked') === 'true',
        spectralUnlocked: localStorage.getItem('spectralUnlocked') === 'true',
        ringUnlocked: localStorage.getItem('ringUnlocked') === 'true',
        multiplayerUnlocked: localStorage.getItem('multiplayerUnlocked') === 'true',
        rogueAbilityChoice: getPermanentSaveData().rogueAbilityChoice || 'blades',
        levelsCompleted: getPermanentSaveData().levelsCompleted || 0,
    });

    // Si es un guardado rápido, guardar el estado de la partida en curso
    if (isQuickSave && gameState.running) {
        localStorage.setItem(IN_PROGRESS_SAVE_KEY, JSON.stringify(gameState));
        showPlayerNotification("¡Juego Guardado!", 0, '255, 255, 255'); // Notificación blanca
    }
}

function loadGame(loadInProgress = false) {
    if (!loadInProgress) {
        loadPermanentData();
        return;
    }

    const savedStateJSON = localStorage.getItem(IN_PROGRESS_SAVE_KEY);
    if (!savedStateJSON) {
        console.error("No hay partida en curso para cargar.");
        return;
    }

    const savedState = JSON.parse(savedStateJSON);
    gameState = savedState;

    // --- REHIDRATACIÓN DE OBJETOS ---
    // Reconstruir instancias de clases a partir de los datos JSON
    const classMap = {
        'explosive': Mine, 'shadow-spike': ShadowSpike, 'floating-crystal': FloatingCrystal, 'void-fragment': VoidFragment,
        'void-leech': VoidLeech, 'void-spitter': VoidSpitter, 'void-spit': VoidSpit, 'coin': Coin,
        'special-rock': SpecialRock, 'triple-shot': BlueRock, 'shadow-spike-target': ShadowSpikeTarget,
        'shadow-ground-spike': ShadowGroundSpike,
        'double-damage': DangerRock, 'corrupted': CorruptedRock, 'nova-crystal': NovaCrystal,
        'slow-motion': SlowPowerUp, 'meteor': Meteor, 'void-orb': VoidOrb,
        'void-lash-projectile': VoidLashProjectile, 'ground-spike-target': GroundSpikeTarget, 'ground-spike': GroundSpike
    };

    // Reconstruir gameObjects
    gameObjects = gameState.gameObjects.map(obj => Object.assign(new (classMap[obj.type] || GameObject)(), obj));

    // Reconstruir instancias de Player
    gameState.players.forEach((pState, index) => {
        if (pState) {
            const pData = pState.instance; // TODO: Check player
            pState.instance = new Player(pData.x, pData.y, pData.width, pData.height, pData.speed, index);
        }
    });

    // Si había un jefe activo, reconstruirlo correctamente para evitar errores.
    if (gameState.bossActive && gameState.boss) {
        const bossConfig = BOSS_CONFIG[gameState.currentLevel];
        // Combina la configuración base con el estado guardado (vida, posición, etc.)
        gameState.boss = { ...bossConfig, ...gameState.boss };
    }

    // Cargar el resto del progreso permanente
    loadPermanentData();

    // Iniciar el juego
    updateUI();
    gameContainer.style.display = 'flex';
    mainMenu.style.display = 'none';
    document.getElementById('map-section').style.display = 'none';

    if (gameState.bossActive) {
        bossHealthDisplay.style.display = 'block';
    }
    
    console.log("Partida en curso cargada.");
    showPlayerNotification("Partida Cargada", 0, '255, 255, 255'); // Notificación blanca
    lastTime = 0; // Resetea el delta time para evitar saltos
    requestAnimationFrame(gameLoop);
}

function clearSavedGame() {
    // 1. Leer los datos permanentes para rescatar las monedas.
    const permanentData = getPermanentSaveData();
    const savedCoins = permanentData.coins || 0;
    const savedGlory = permanentData.gloryEchoes || 0;
    const savedDiamonds = permanentData.spectralDiamonds || 0;

    // 2. Limpiar todo el localStorage.
    localStorage.clear();

    // 3. Crear un nuevo objeto de guardado solo con las monedas.
    const newPermanentData = {
        coins: savedCoins,
        gloryEchoes: savedGlory,
        spectralDiamonds: savedDiamonds
        // Todos los demás campos (mejoras, personajes, etc.) se omiten,
        // por lo que volverán a su estado inicial por defecto en la próxima carga.
    };

    // 4. Guardar el nuevo objeto con solo las monedas.
    localStorage.setItem(PERMANENT_SAVE_KEY, JSON.stringify(newPermanentData));

    // 5. Recargar la página para que todos los cambios se apliquen limpiamente.
    alert("¡Progreso reiniciado! Conservarás tus monedas para una nueva aventura.");
    window.location.reload();
}

function updateLevelMap() {
    const levelsCompleted = parseInt(getPermanentSaveData().levelsCompleted || '0', 10);
    const levelNodes = document.querySelectorAll('.level-node');

    levelNodes.forEach(node => {
        const level = parseInt(node.dataset.level, 10);
        // Limpiar clases de estado anteriores
        node.classList.remove('unlocked', 'completed', 'locked');
        const statusSpan = node.querySelector('.level-status');

        if (level <= levelsCompleted) {
            node.classList.add('completed');
            if(statusSpan) statusSpan.textContent = '✅';
        } else if (level === levelsCompleted + 1) {
            node.classList.add('unlocked');
            if(statusSpan) statusSpan.textContent = '🎯';
        } else {
            node.classList.add('locked');
            if(statusSpan) statusSpan.textContent = '🔒';
        }
    });

    // Actualizar los caminos del mapa
    const paths = document.querySelectorAll('.level-path path');
    paths.forEach(path => {
        // El ID es "path-1-2", extraemos el primer número.
        const pathLevel = parseInt(path.id.split('-')[1], 10);
        path.classList.toggle('path-unlocked', pathLevel <= levelsCompleted);
    });
}

function showMainMenu() {
    gameContainer.style.display = 'none';
    characterSelectMenu.style.display = 'none';
    mainMenu.style.display = 'flex';
    document.getElementById('map-section').style.display = 'none'; // Correcto: el mapa debe estar oculto por defecto
    updateLevelMap();
}

function openShop(isTransition = false) {
    mainMenu.style.display = 'none'; // Ocultar menú principal
    const shopMenu = document.getElementById('shop-menu');
    const shopCoins = document.getElementById('shop-coins');
    const shopGlory = document.getElementById('shop-glory');
    const shopDiamonds = document.getElementById('shop-diamonds');
    const closeBtn = document.getElementById('close-shop-btn');
    document.querySelectorAll('.shop-tab-btn').forEach(btn => btn.classList.remove('active'));

    // Activar la pestaña correcta
    const defaultTab = document.querySelector('.shop-tab-btn[data-tab="consumables"]');
    if (defaultTab) defaultTab.classList.add('active');

    shopCoins.textContent = gameState.coins;
    shopGlory.textContent = gameState.gloryEchoes;
    shopDiamonds.textContent = gameState.spectralDiamonds;
    populateShop('consumables'); // Mostrar consumibles por defecto
    
    // Guardamos el estado de transición para saber a dónde volver
    shopMenu.dataset.isTransition = isTransition;
    shopMenu.style.display = 'flex';
}

function closeShop() {
    const shopMenu = document.getElementById('shop-menu');
    const wasInTransition = shopMenu.dataset.isTransition === 'true';
    shopMenu.style.display = 'none';

    if (wasInTransition) {
        // Si veníamos de la pantalla de "Nivel Superado", volvemos a ella.
        document.getElementById('level-transition-menu').style.display = 'flex';
    } else {
        // Si no, volvemos al menú principal.
        mainMenu.style.display = 'flex';
    }
}

function openArsenal() {
    mainMenu.style.display = 'none';
    const arsenalMenu = document.getElementById('arsenal-menu');
    
    // --- LÓGICA PARA FONDO DINÁMICO ---
    const levelsCompleted = parseInt(getPermanentSaveData().levelsCompleted || '0', 10);
    
    // Limpiar clases de fondo anteriores para evitar conflictos
    arsenalMenu.classList.remove('arsenal-bg-default', 'arsenal-bg-level-1', 'arsenal-bg-level-2', 'arsenal-bg-level-3', 'arsenal-bg-level-4', 'arsenal-bg-level-5');

    // Añadir la clase de fondo correspondiente al último nivel completado
    if (levelsCompleted > 0) {
        // Usamos Math.min para no pasarnos del nivel 5, que es el último con fondo definido
        arsenalMenu.classList.add(`arsenal-bg-level-${Math.min(levelsCompleted, 5)}`);
    } else {
        arsenalMenu.classList.add('arsenal-bg-default');
    }
    arsenalMenu.style.display = 'flex';
    populateArsenal();
}

function closeArsenal() {
    document.getElementById('arsenal-menu').style.display = 'none';
    mainMenu.style.display = 'flex';
}

function openWarriorsMenu() {
    mainMenu.style.display = 'none';
    document.getElementById('warriors-menu').style.display = 'flex';
    populateWarriorsMenu();
}

function closeWarriorsMenu() {
    document.getElementById('warriors-menu').style.display = 'none';
    mainMenu.style.display = 'flex';
}

function populateWarriorsMenu() {
    const container = document.getElementById('warriors-container');
    container.innerHTML = '';

    const heroes = [
        { id: 'elf', name: 'Elfo Arquero', icon: '🧝‍♂️', unlocked: true },
        { id: 'mage', name: 'Mago de Fuego', icon: '🧙‍♂️', unlocked: localStorage.getItem('mageUnlocked') === 'true' },
        { id: 'rogue', name: 'Pícaro Veloz', icon: '🥷', unlocked: localStorage.getItem('rogueUnlocked') === 'true' },
        { id: 'sentinel', name: 'Señor Tormenta', icon: '🔱', unlocked: localStorage.getItem('sentinelUnlocked') === 'true' },
        { id: 'spectral', name: 'Guardián Espectral', icon: '🛡️', unlocked: localStorage.getItem('spectralUnlocked') === 'true' },
    ];

    heroes.forEach(hero => {
        if (hero.unlocked) {
            const card = document.createElement('div');
            card.className = 'warrior-card';

            let equipmentHtml = '<p><strong>Equipamiento:</strong></p>';
            let hasEquipment = false;

            // Buscar Aura equipada
            const equippedAuraId = gameState.equippedAuras[hero.id];
            if (equippedAuraId) {
                const aura = shopItems.prestige.find(item => item.id === equippedAuraId);
                if (aura) {
                    equipmentHtml += `<p>${aura.icon} ${aura.name}</p>`;
                    hasEquipment = true;
                }
            }

            // Buscar Mascota equipada (es global para todos los héroes)
            if (gameState.equippedPet) {
                const pet = shopItems.special.find(item => item.id === gameState.equippedPet);
                if (pet) {
                    equipmentHtml += `<p>${pet.icon} ${pet.name}</p>`;
                    hasEquipment = true;
                }
            }

            if (!hasEquipment) {
                equipmentHtml += '<p>Ningún objeto equipado.</p>';
            }

            card.innerHTML = `
                <h3>${hero.name}</h3>
                <div class="warrior-icon">${hero.icon}</div>
                <div class="warrior-equipment">
                    ${equipmentHtml}
                </div>
            `;
            container.appendChild(card);
        }
    });
}

function populateArsenal() {
    const container = document.getElementById('arsenal-items-container');
    container.innerHTML = '';
    let contentAdded = false;
    const listenerAttached = container.dataset.listenerAttached === 'true';

    // Auras de Prestigio
    let aurasHtml = '';
    const prestigeItems = [...shopItems.prestige];
    prestigeItems.forEach(item => {
        if (purchasedSpecial.includes(item.id)) {
            aurasHtml += `<div class="arsenal-item">
                            <h3>${item.icon} ${item.name}</h3>
                            <p>${item.desc}</p>
                            <div class="equip-heroes-list" data-aura-id="${item.id}"></div>
                          </div>`;
            contentAdded = true;
        }
    });
    if (aurasHtml) {
        container.innerHTML += '<h3 class="arsenal-category-header">Auras de Prestigio</h3>' + aurasHtml;
    }

    // Mejoras Permanentes
    let upgradesHtml = '';
    for (const upgradeId in purchasedUpgrades) {
        const level = purchasedUpgrades[upgradeId];
        const upgrade = shopItems.upgrades.find(item => item.id === upgradeId);
        if (upgrade && level > 0 && !upgrade.id.startsWith('buy_diamond')) { // No mostrar los diamantes comprados
            upgradesHtml += `<div class="arsenal-item"><h3>${upgrade.name} - Nivel ${level}</h3><p>${upgrade.desc}</p></div>`;
            contentAdded = true;
        }
    }
    if (upgradesHtml) {
        container.innerHTML += '<h3 class="arsenal-category-header">Mejoras Permanentes</h3>' + upgradesHtml;
    }

    // Artículos Especiales (Mascotas)
    let specialHtml = '';
    purchasedSpecial.forEach(specialId => {
        const specialItem = shopItems.special.find(item => item.id === specialId);
        if (specialItem) {
            let equipButton = '';
            // Si el artículo es una mascota, añadir botón de equipar
            if (specialItem.id.startsWith('pet_')) { // Lógica para mascotas
                const isEquipped = gameState.equippedPet === specialItem.id;
                const buttonClass = isEquipped ? 'equip-btn unequip' : 'equip-btn';
                const buttonText = isEquipped ? 'Desequipar' : 'Equipar';
                equipButton = `<button class="${buttonClass}" data-id="${specialItem.id}" data-type="pet">
                                   ${buttonText}</button>`;
            }
            specialHtml += `<div class="arsenal-item"><h3>${specialItem.name} (Especial)</h3><p>${specialItem.desc}</p>${equipButton}</div>`;
            contentAdded = true;
        }
    });
    if (specialHtml) {
        container.innerHTML += '<h3 class="arsenal-category-header">Tesoros y Mascotas</h3>' + specialHtml;
    }

    // Consumibles
    const consumableCounts = {};
    let consumablesHtml = '';
    purchasedConsumables.forEach(consumableId => {
        consumableCounts[consumableId] = (consumableCounts[consumableId] || 0) + 1;
    });

    for (const consumableId in consumableCounts) {
        const count = consumableCounts[consumableId];
        const consumable = shopItems.consumables.find(item => item.id === consumableId);
        if (consumable) {
            consumablesHtml += `<div class="arsenal-item"><h3>${consumable.name} (x${count})</h3><p>${consumable.desc} (Se usará en la próxima partida)</p></div>`;
            contentAdded = true;
        }
    }
    if (consumablesHtml) {
        container.innerHTML += '<h3 class="arsenal-category-header">Consumibles (Próxima Partida)</h3>' + consumablesHtml;
    }

    if (!contentAdded) {
        container.innerHTML = '<p style="text-align: center; color: #ccc; width: 100%;">Aún no has comprado ninguna mejora permanente.</p>';
    }

    // --- NUEVA LÓGICA DE EQUIPAMIENTO ---
    // Listener para los ítems del arsenal (se añade una sola vez para evitar duplicados)
    if (!listenerAttached) {
        container.addEventListener('click', (e) => {
            const equipBtn = e.target.closest('.equip-btn');
            if (!equipBtn) return;

            const { id: itemId, charId, type } = equipBtn.dataset;

            if (type === 'pet') {
                // Lógica para equipar/desequipar mascotas
                // Si la mascota clicada ya está equipada, la desequipamos (poniendo null).
                // Si no, la equipamos.
                gameState.equippedPet = (gameState.equippedPet === itemId) ? null : itemId;
                savePermanentData({ equippedPet: gameState.equippedPet });
                setupActivePet();
            } else { // Lógica para equipar/desequipar Auras (sin cambios)
                // Si el aura ya está equipada en este personaje, la desequipamos.
                if (gameState.equippedAuras[charId] === itemId) {
                    delete gameState.equippedAuras[charId];
                } else {
                    // Si no, la equipamos en este personaje.
                    gameState.equippedAuras[charId] = itemId;
                }
                savePermanentData({ equippedAuras: gameState.equippedAuras });
            }
            populateArsenal(); // Refrescar la vista del arsenal para mostrar los cambios
        });
        container.dataset.listenerAttached = 'true';
    }

    // Poblar las listas de héroes para cada aura
    document.querySelectorAll('.equip-heroes-list').forEach(list => {
        list.innerHTML = ''; // Limpiar la lista antes de poblarla
        const auraId = list.dataset.auraId;
        const heroes = [
            { id: 'elf', name: 'Elfo', unlocked: true },
            { id: 'mage', name: 'Mago', unlocked: localStorage.getItem('mageUnlocked') === 'true' },
            { id: 'rogue', name: 'Pícaro', unlocked: localStorage.getItem('rogueUnlocked') === 'true' },
            { id: 'sentinel', name: 'Señor de la Tormenta', unlocked: localStorage.getItem('sentinelUnlocked') === 'true' },
            { id: 'spectral', name: 'Guardián', unlocked: localStorage.getItem('spectralUnlocked') === 'true' },
        ];

        heroes.forEach(hero => {
            if (hero.unlocked) {
                const auraEquippedOnHero = gameState.equippedAuras[hero.id];
                const isThisAuraEquipped = auraEquippedOnHero === auraId;

                list.innerHTML += `
                    <button class="equip-btn hero-equip-btn ${isThisAuraEquipped ? 'unequip' : ''}" data-id="${auraId}" data-char-id="${hero.id}">
                        ${isThisAuraEquipped ? `Desequipar de ${hero.name}` : `Equipar en ${hero.name}`}
                    </button>`;
            }
        });
    });
}

function populateShop(category) {
    const shopItemsContainer = document.getElementById('shop-items-container');
    const container = document.getElementById('shop-items-container');
    container.innerHTML = '';

    shopItems[category].forEach(item => {
        const itemEl = document.createElement('div');
        itemEl.className = 'shop-item';
        const isUpgrade = category === 'upgrades';
        const isPrestige = category === 'prestige';
        const isSpecial = category === 'special';

        let currency, currencySymbol;
        if (item.currency === 'gloryEchoes') {
            currency = gameState.gloryEchoes;
            currencySymbol = '✨';
        } else if (item.currency === 'spectralDiamonds') {
            currency = gameState.spectralDiamonds;
            currencySymbol = '💎';
        } else {
            currency = gameState.coins;
            currencySymbol = '🪙';
        }

        const currentLevel = purchasedUpgrades[item.id] || 0;
        const isMaxLevel = isUpgrade && currentLevel >= item.maxLevel;
        const price = (isUpgrade && item.basePrice) ? Math.floor(item.basePrice * Math.pow(1.5, currentLevel)) : item.price;
        const isPurchased = (isSpecial && purchasedSpecial.includes(item.id)) || (isPrestige && purchasedSpecial.includes(item.id)) || isMaxLevel;
        const canAfford = currency >= price;

        itemEl.innerHTML = `
            <div class="shop-item-icon">${item.icon || '❓'}</div>
            <h3>${item.name} ${isUpgrade && currentLevel > 0 && !isMaxLevel ? ` - Nv. ${currentLevel}` : ''}</h3>
            <p>${item.desc}</p>
            <div class="price">${isPurchased ? '---' : `${price} ${currencySymbol}`}</div>
            <button class="buy-btn" data-id="${item.id}" data-price="${price}" data-category="${category}" ${isPurchased || !canAfford ? 'disabled' : ''}>
                ${isMaxLevel ? 'MAX' : (isPurchased ? 'Adquirido' : (item.id === 'buy_diamond' ? 'Intercambiar' : 'Comprar'))}
            </button>
        `;
        container.appendChild(itemEl);
    });

    // Event Delegation para los botones de compra
    // Se añade un solo listener al contenedor en lugar de uno por botón
    if (!shopItemsContainer.listenerAttached) {
        shopItemsContainer.addEventListener('click', (e) => {
            if (e.target.classList.contains('buy-btn')) {
                const { id, price, category } = e.target.dataset;
                const itemPrice = parseInt(price, 10);
                const item = shopItems[category].find(i => i.id === id);
                let currencyType = 'coins';
                if (item.currency === 'gloryEchoes') currencyType = 'gloryEchoes';
                else if (item.currency === 'spectralDiamonds') currencyType = 'spectralDiamonds';

                if (gameState[currencyType] >= itemPrice) {
                    gameState[currencyType] -= itemPrice;
                    // --- ACTUALIZACIÓN AUTOMÁTICA DE LA UI DE LA TIENDA ---
                    document.getElementById('shop-coins').textContent = gameState.coins;
                    document.getElementById('shop-glory').textContent = gameState.gloryEchoes;
                    document.getElementById('shop-diamonds').textContent = gameState.spectralDiamonds;
                    // ----------------------------------------------------
                    if (currencyType === 'coins') {
                        gameState.totalCoinsSpent = (gameState.totalCoinsSpent || 0) + itemPrice;
                        savePermanentData({ totalCoinsSpent: gameState.totalCoinsSpent });
                        // Comprobar logro de gasto de monedas
                        if (gameState.totalCoinsSpent >= 50000) {
                            checkAchievement('spend_coins_50k');
                        }
                        checkAchievement('spend_coins_50k');
                    }

                    if (item.id === 'buy_diamond') {
                        if (item.effect) item.effect(gameState);
                    } else if (category === 'upgrades') {
                        purchasedUpgrades[id] = (purchasedUpgrades[id] || 0) + 1;
                        checkAchievement('shop_first_upgrade');
                        // Comprobar si se ha alcanzado el nivel máximo
                        if (purchasedUpgrades[id] >= item.maxLevel) {
                            checkAchievement('max_upgrade');
                        }
                    } else if (category === 'consumables') {
                        purchasedConsumables.push(id);
                    } else if (category === 'special' || category === 'prestige') {
                        purchasedSpecial.push(id);
                        if (item.id.startsWith('pet_')) checkAchievement('buy_pet');
                        // La activación ahora se basa en la selección del arsenal
                    }
                    saveShopProgress();
                    populateShop(category); // Refrescar la vista actual de la tienda
                }
            }
        });
        shopItemsContainer.listenerAttached = true;
    }
}

function openMissions() {
    mainMenu.style.display = 'none'; // Ocultar menú principal
    const container = document.getElementById('missions-container');
    const menu = document.getElementById('missions-menu');
    container.innerHTML = '';

    for (const id in ACHIEVEMENTS) {
        const achievement = ACHIEVEMENTS[id];
        const isUnlocked = gameState.achievements[id]?.unlocked;

        const itemEl = document.createElement('div');
        itemEl.className = `mission-item ${isUnlocked ? 'unlocked' : 'locked'}`;

        itemEl.innerHTML = `
            <h3>${achievement.name}</h3>
            <p>${achievement.desc}</p>
            ${isUnlocked 
                ? `<p class="reward">Recompensa: ${achievement.reward.glory} ✨ (Reclamada)</p>`
                : `<p class="reward">Recompensa: ${achievement.reward.glory} ✨</p>`
            }
        `;
        container.appendChild(itemEl);
    }

    menu.style.display = 'flex';
}

function closeMissions() {
    document.getElementById('missions-menu').style.display = 'none';
    mainMenu.style.display = 'flex'; // Volver a mostrar el menú principal
}

function openAchievements() {
    mainMenu.style.display = 'none';
    const container = document.getElementById('achievements-container');
    const menu = document.getElementById('achievements-menu');
    container.innerHTML = '';

    for (const id in COIN_ACHIEVEMENTS) {
        const achievement = COIN_ACHIEVEMENTS[id];
        const isUnlocked = gameState.unlockedCoinAchievements[id]?.unlocked;

        const itemEl = document.createElement('div');
        // Usamos clases diferentes para el estilo dorado
        itemEl.className = `achievement-item ${isUnlocked ? 'unlocked' : 'locked'}`;

        itemEl.innerHTML = `
            <h3>${isUnlocked ? '🏆' : '🔒'} ${achievement.name}</h3>
            <p>${achievement.desc}</p>
            ${isUnlocked 
                ? `<p class="reward">Recompensa: ${achievement.reward} 🪙 (Reclamada)</p>`
                : `<p class="reward">Recompensa: ${achievement.reward} 🪙</p>`
            }
        `;
        container.appendChild(itemEl);
    }
    menu.style.display = 'flex';
}

function closeAchievements() {
    document.getElementById('achievements-menu').style.display = 'none';
    mainMenu.style.display = 'flex';
}

let lastTime = 0;
const keysPressed = {};
let selectedAuraToEquip = null; // Variable global para el aura seleccionada

let selectedPetToEquip = null;
function handleInput(deltaTime) {
    // Esta función ahora solo establece la dirección basada en la entrada.
    // El movimiento real se maneja en Player.prototype.update.
    gameState.players.forEach((pState, index) => {
        if (!pState) return;

        pState.instance.direction = 0;
        const leftKey = index === 0 ? 'ArrowLeft' : 'a';
        const rightKey = index === 0 ? 'ArrowRight' : 'd';

        if (keysPressed[leftKey.toLowerCase()]) {
            pState.instance.direction = -1;
        }
        if (keysPressed[rightKey.toLowerCase()]) {
            pState.instance.direction = 1;
        }
    });
}

function update(deltaTime, timestamp) {
    handleInput(deltaTime);
    
    if (gameState.countdown > 0) {
        gameState.countdown -= deltaTime;
        if (gameState.countdown < 0) gameState.countdown = 0;
        return; // No actualizar nada más durante la cuenta atrás
    }

    // Actualizar temporizadores
    if (gameState.slowMotionActive) {
        gameState.slowMotionTimer -= deltaTime;
        slowMotionTimerBar.style.width = `${(gameState.slowMotionTimer / SLOW_MOTION_DURATION) * 100}%`;
        if (gameState.slowMotionTimer <= 0) {
            gameState.slowMotionActive = false;
            slowMotionTimerContainer.style.display = 'none';
        }
    }

    // Update timers for all players
    gameState.players.forEach(pState => {
        if (!pState) return;
        if (pState.skillActive) {
            pState.skillTimer -= deltaTime;
            if (pState.skillTimer <= 0) pState.skillActive = false;
            // TODO: Update UI per player
        }
        if (pState.isInvincible) {
            pState.invincibilityTimer -= deltaTime;
            if (pState.invincibilityTimer <= 0) pState.isInvincible = false;
        }
        if (pState.isPhasing) {
            pState.phaseTimer -= deltaTime;
            if (pState.phaseTimer <= 0) pState.isPhasing = false;
        }
        if (pState.phaseCooldown > 0) {
            pState.phaseCooldown -= deltaTime;
        }
        if (pState.rogueBladesActive) {
            pState.rogueBladesTimer -= deltaTime;
            if (pState.rogueBladesTimer <= 0) {
                pState.rogueBladesActive = false;
                // Limpiar solo las cuchillas de este jugador
                spectralBlades = spectralBlades.filter(b => b.player !== pState.instance);
            }
        }
        if (pState.rogueBladesCooldown > 0) {
            pState.rogueBladesCooldown -= deltaTime;
        }
        if (pState.isDashing) {
            pState.dashTimer -= deltaTime;
            if (pState.dashTimer <= 0) {
                pState.isDashing = false;
            }
            // Create particles during dash
            if (Math.random() > 0.5) {
                createDashParticle(pState.instance);
            }
        }
        if (pState.dashCooldown > 0) pState.dashCooldown -= deltaTime;
    });

    if (gameState.bossWarningActive) {
        gameState.bossWarningTimer -= deltaTime;
        if (gameState.bossWarningTimer <= 0) {
            gameState.bossWarningActive = false;
            if (gameState.bossToSpawn > 0) {
                startBoss(gameState.bossToSpawn);
            }
            gameState.bossToSpawn = 0;
        }
    }

    // Actualizar temporizador de mensajes
    if (gameState.messageTimer > 0) {
        gameState.messageTimer -= deltaTime;
        if (gameState.messageTimer <= 0) {
            gameState.message = '';
        }
    }

    // Actualizar temporizador de combo
    if (gameState.comboTimer > 0) {
        gameState.comboTimer -= deltaTime;
        if (gameState.comboTimer <= 0) {
            gameState.comboCount = 0;
            gameState.scoreMultiplier = 1;
        }
        checkCoinAchievement('combo_30');
        checkCoinAchievement('combo_100');
    }

    // Actualizar objetos del juego
    gameState.players.forEach(p => p?.instance.update(deltaTime));
    if (activePet2) activePet2.update(deltaTime, timestamp);
    if (activePet) activePet.update(deltaTime, timestamp);
    [...gameObjects, ...spectralBlades].forEach(obj => obj.update(deltaTime, timestamp)); // Ahora 'timestamp' está definido
    playerProjectiles.forEach(p => p.update(deltaTime));
    updateFloatingTexts(deltaTime);
    updateExplosions(deltaTime);
    updateMeteorTargetsLogic(deltaTime);
    updateFireballsLogic();
    if (gameState.bossActive && gameState.boss) updateBossHealthBar(deltaTime);
    // Limpiar objetos marcados para ser eliminados
    crystalShards = crystalShards.filter(cs => !cs.toBeRemoved);
    fireballs = fireballs.filter(f => !f.toBeRemoved);
    playerProjectiles = playerProjectiles.filter(p => !p.toBeRemoved);
    gameObjects = gameObjects.filter(obj => !obj.toBeRemoved);

    // Lógica de aparición de enemigos y power-ups
    if (!gameState.bossActive && !gameState.bossWarningActive) {
        // Este multiplicador aumenta la frecuencia de aparición de enemigos en un 30% por cada nivel.
        const levelSpawnMultiplier = 1 + (gameState.currentLevel - 1) * 0.3;

        powerUpSpawnTimer += deltaTime; // Aparición de power-ups (Nova, Slow-Mo)
        if (powerUpSpawnTimer > POWERUP_SPAWN_INTERVAL) {
            powerUpSpawnTimer = 0; // Reiniciar temporizador
            const available = unlockedPowerUps.length > 0 ? unlockedPowerUps : [POWER_UP_TYPES.NOVA_CRYSTAL];
            const type = available[Math.floor(Math.random() * available.length)];
            if (type === POWER_UP_TYPES.NOVA_CRYSTAL) createNovaCrystal();
            if (type === POWER_UP_TYPES.SLOW_MOTION) createSlowPowerUp();
        }

        // Aparición de enemigos básicos de nivel
        mineSpawnTimer += deltaTime;
        if (mineSpawnTimer > (MINE_SPAWN_INTERVAL / gameState.rockSpeed) / levelSpawnMultiplier) {
            switch (gameState.currentLevel) {
                case 1: createMine(); break;
                case 2: createShadowSpike(); break;
                case 3: createFloatingCrystal(); break;
                case 4: createVoidLeech(); break;
                case 5: 
                    // En el nivel 5, alterna entre los dos tipos de enemigos del vacío
                    if (Math.random() < 0.5) {
                        createVoidFragment();
                    } else {
                        createVoidSpitter();
                    }
                    break;
            }
            mineSpawnTimer = 0;
        }

        // Aparición de Rocas Especiales (escudo)
        specialRockSpawnTimer += deltaTime;
        if (specialRockSpawnTimer > (SPECIAL_ROCK_SPAWN_INTERVAL / gameState.rockSpeed) / levelSpawnMultiplier) {
            createSpecialRock();
            specialRockSpawnTimer = 0;
        }

        // Aparición de Rocas Azules (habilidad)
        blueRockSpawnTimer += deltaTime;
        if (blueRockSpawnTimer > (BLUE_ROCK_SPAWN_INTERVAL / gameState.rockSpeed) / levelSpawnMultiplier) {
            createBlueRock();
            blueRockSpawnTimer = 0;
        }

        // Aparición de Rocas Peligrosas (daño x2) - Aumenta con la velocidad
        // SUGERENCIA DE DIFICULTAD: Aparecen a mitad del nivel 2 para suavizar la curva.
        if (gameState.currentLevel >= 2) { // Ahora aparecen desde el inicio del nivel 2
            dangerRockSpawnTimer += deltaTime;
            if (dangerRockSpawnTimer > (DANGER_ROCK_SPAWN_INTERVAL / gameState.rockSpeed) / levelSpawnMultiplier) {
                createDangerRock();
                dangerRockSpawnTimer = 0;
            }
        }

        // Aparición de Rocas Corruptas - Aumenta con la velocidad y el nivel
        corruptedRockSpawnTimer += deltaTime;
        if (corruptedRockSpawnTimer > (CORRUPTED_ROCK_SPAWN_INTERVAL / gameState.rockSpeed) / levelSpawnMultiplier) {
            createCorruptedRock(Math.min(2 + gameState.currentLevel -1, 5)); // Daño aumenta con el nivel
            corruptedRockSpawnTimer = 0;
        }
    }

    checkCollisions();
    checkTarget();

    if (gameState.bossActive) {
        updateBossAI(deltaTime);
    }
}

function drawBossHealthBar(ctx) {
    if (!gameState.bossActive || !gameState.boss) return;

    const barWidth = 400;
    const barHeight = 25;
    const x = canvas.width / 2 - barWidth / 2;
    const y = 15;

    // Nombre del jefe
    ctx.fillStyle = 'white';
    ctx.font = 'bold 16px "Cinzel", serif';
    ctx.textAlign = 'center';
    ctx.shadowColor = 'black';
    ctx.shadowBlur = 5;
    const bossName = BOSS_CONFIG[gameState.currentLevel]?.name || "Jefe Desconocido";
    ctx.fillText(bossName, canvas.width / 2, y - 5);
    ctx.shadowBlur = 0;

    // Fondo de la barra
    ctx.fillStyle = '#333';
    ctx.fillRect(x, y, barWidth, barHeight);

    // Barra de "daño reciente" (amarilla)
    const displayHealthPercent = gameState.boss.displayHealth / gameState.boss.maxHealth;
    ctx.fillStyle = '#ffd700'; // Dorado
    ctx.fillRect(x, y, barWidth * displayHealthPercent, barHeight);

    // Barra de vida actual
    const healthPercent = gameState.boss.health / gameState.boss.maxHealth;
    let healthColor;
    if (gameState.boss.isEnraged) {
        const pulse = Math.abs(Math.sin(Date.now() / 150));
        healthColor = `rgb(255, ${pulse * 80}, ${pulse * 80})`; // Rojo pulsante
    } else if (healthPercent > 0.5) {
        healthColor = '#2ecc71'; // Verde
    } else if (healthPercent > 0.25) {
        healthColor = '#f1c40f'; // Amarillo
    } else {
        healthColor = '#e74c3c'; // Rojo
    }
    ctx.fillStyle = healthColor;
    ctx.fillRect(x, y, barWidth * healthPercent, barHeight);

    // Borde de la barra
    ctx.strokeStyle = '#fff';
    ctx.lineWidth = 2;
    ctx.strokeRect(x, y, barWidth, barHeight);

    // Texto de vida (HP)
    ctx.fillStyle = 'white';
    ctx.font = 'bold 14px "Lato", sans-serif';
    ctx.fillText(`${Math.ceil(gameState.boss.health)} / ${gameState.boss.maxHealth}`, canvas.width / 2, y + 18);

    // Barra de escudo (NUEVO)
    if (gameState.boss.shield > 0 && gameState.boss.maxShield > 0) {
        const shieldPercent = gameState.boss.shield / gameState.boss.maxShield;
        ctx.fillStyle = 'rgba(0, 150, 255, 0.7)'; // Azul translúcido
        ctx.fillRect(x, y, barWidth * shieldPercent, barHeight);
        // Borde para la barra de escudo para que se distinga
        ctx.strokeStyle = 'rgba(173, 216, 230, 0.8)';
        ctx.strokeRect(x, y, barWidth * shieldPercent, barHeight);
    }
}

function drawFrame(timestamp, deltaTime) {
    ctx.clearRect(0, 0, canvas.width, canvas.height);
    updateAndDrawBackground();

    if (gameState.bossActive) {
        // Se dibuja el jefe correspondiente al nivel
        const bossDrawFunctions = {
            1: drawDragon,
            2: drawBlackDragon,
            3: drawCrystalGolem,
            4: drawVoidWyrm,
            5: drawVoidAberration
        };
        bossDrawFunctions[gameState.currentLevel]?.();
    }

    // Dibujar la barra de vida del jefe encima del fondo pero debajo de los proyectiles
    drawBossHealthBar(ctx);

    gameObjects.forEach(obj => obj.draw(ctx, timestamp));
    [...playerProjectiles, ...spectralBlades].forEach(p => p.draw(ctx, timestamp));
    fireballs.forEach(f => drawFireball(f.x, f.y, f.size));
    explosions.forEach(e => drawExplosion(e.x, e.y, e.radius));
    drawFloatingTexts(ctx);
    updateAndDrawDashParticles(deltaTime, ctx); // Ahora deltaTime está definido
    meteorTargets.forEach(t => drawMeteorTarget(t));
    groundSpikes.forEach(s => drawGroundSpike(s.x, s.y, s.size));

    gameState.players.forEach(pState => pState?.instance.draw(ctx, timestamp, pState.selectedChar));

    if (activePet2) activePet2.draw(ctx, timestamp);
    if (activePet) activePet.draw(ctx, timestamp);

    if (gameState.bossWarningActive) {
        drawBossWarning();
    }

    if (!gameState.running) {
        drawSummaryBox(gameState.victory);
    }

    // Dibujar contador si está activo
    if (gameState.countdown > 0) {
        const count = Math.ceil(gameState.countdown / 1000) -1;
        if (count > 0) {
            const pulse = Math.abs(Math.sin(timestamp / 200));
            ctx.save();
            ctx.textAlign = 'center';
            ctx.fillStyle = `rgba(255, 0, 0, ${0.8 + pulse * 0.2})`;
            ctx.shadowColor = 'red';
            ctx.shadowBlur = 30;
            ctx.font = `bold ${100 + (1-pulse) * 20}px Arial`;
            ctx.fillText(count, canvas.width / 2, canvas.height / 2 + 50);
            ctx.restore();
        } else if (gameState.countdown > 500 && gameState.countdown <= 1000) {
            // No dibujar nada en el último segundo para que el "GO" se sienta más impactante
        } else {
            // No se dibuja "GO", simplemente el juego comienza.
        }
    }
}
function drawMessage() {
    if (gameState.messageTimer <= 0 && !gameState.paused) return;
    
    const text = gameState.paused && gameState.messageTimer <= 0 ? "JUEGO EN PAUSA" : gameState.message;
    if (!text) return;

    // Solo mostramos el cuadro de pausa, el resto de mensajes son flotantes.
    if (gameState.paused) {
        ctx.save();
        ctx.textAlign = 'center';
        ctx.fillStyle = 'rgba(0, 0, 0, 0.7)';
        ctx.fillRect(0, canvas.height / 2 - 40, canvas.width, 80);
        ctx.fillStyle = '#ffd700';
        ctx.font = 'bold 32px "Cinzel", serif';
        ctx.fillText("JUEGO EN PAUSA", canvas.width / 2, canvas.height / 2 + 10);
        ctx.restore();
    }
}

function gameLoop(timestamp) {
    if (!gameState.running) return;
    if (gameState.paused) {
        requestAnimationFrame(gameLoop);
        return;
    }

    const deltaTime = timestamp - (lastTime || timestamp);
    lastTime = timestamp;

    update(deltaTime, timestamp);
    drawFrame(timestamp, deltaTime);

    // Dibujar el mensaje encima de todo lo demás
    drawMessage();

    updateUI(); // Actualizar la UI en cada frame
    requestAnimationFrame(gameLoop);
}

// ========== EVENT LISTENERS ==========

window.addEventListener('keydown', (e) => {
    if (e.target !== document.body) return; // Ignore inputs if not on the game body
    const key = e.key.toLowerCase();
    if (keysPressed[key]) return; // Prevent repeated triggers for held keys
    keysPressed[key] = true;

    // --- DASH LOGIC ---
    const p1Pet = activePet;
    const p2Pet = activePet2;

    // Player 1 Dash
    if (p1Pet && p1Pet.type === 'pet_fox' && (key === 'arrowleft' || key === 'arrowright')) {
        const now = performance.now();
        const direction = key === 'arrowleft' ? 'left' : 'right';
        const pState = gameState.players[0];
        if (pState && pState.lastMoveKey === direction && now - pState.lastMoveKeyTime < DOUBLE_TAP_TIMEFRAME) {
            activateDash(0);
        }
        pState.lastMoveKey = direction;
        pState.lastMoveKeyTime = now;
    }

    // Player 2 Dash
    if (p2Pet && p2Pet.type === 'pet_fox' && (key === 'a' || key === 'd')) {
        const now = performance.now();
        const direction = key === 'a' ? 'left' : 'right';
        const pState = gameState.players[1];
        if (pState && pState.lastMoveKey === direction && now - pState.lastMoveKeyTime < DOUBLE_TAP_TIMEFRAME) {
            activateDash(1);
        }
        pState.lastMoveKey = direction;
        pState.lastMoveKeyTime = now;
    }

    if (e.key === 'a' || e.key === 'd') {
        keysPressed[e.key.toLowerCase()] = true;
    }

    if (e.code === 'Space' || e.key === ' ') {
        e.preventDefault();
        if (gameState.countdown > 0) return;
        shootProjectile(0); // Player 1
    }
    if (gameState.isMultiplayer && (e.key === 'f' || e.key === 'F')) {
        e.preventDefault();
        if (gameState.countdown > 0) return;
        shootProjectile(1); // Player 2
    }

    if (e.key === 'p' || e.key === 'P') {
        togglePause();
    }

    if (e.key === 's' || e.key === 'S') {
        saveGame(true); // Guardado rápido de la partida en curso
    }

    if (e.key === 'Shift') {
        e.preventDefault();
        if (gameState.countdown > 0) return;
        activateAbility(0); // Habilidad del Jugador 1
    }

    // Habilidad para el Jugador 2
    if (e.key === 'q' || e.key === 'Q') {
        e.preventDefault();
        checkCoinAchievement('total_coins_50k');
        if (gameState.countdown > 0 || !gameState.isMultiplayer || !gameState.players[1]) return;
        activateAbility(1); // Habilidad del Jugador 2
    }

    // --- TECLA DE TESTEO PARA AÑADIR MONEDAS ---
    if (e.key === '9') {
        e.preventDefault();
        gameState.coins += 1000;
        gameState.gloryEchoes += 1000;
        gameState.spectralDiamonds += 1000;
        showPlayerNotification("¡+1000 de cada moneda!", 0, '255, 215, 0'); // Notificación dorada
        savePermanentData({ coins: gameState.coins, gloryEchoes: gameState.gloryEchoes, spectralDiamonds: gameState.spectralDiamonds });
        updateUI(); // Actualiza la UI si el jugador está en partida
        console.log("DEBUG: Se añadieron 1000 de cada moneda.");
    }
});

window.addEventListener('keyup', (e) => {
    keysPressed[e.key.toLowerCase()] = false;
});

restartBtn.addEventListener('click', resetGame);
pauseBtn.addEventListener('click', togglePause);
// El listener para fullscreenBtn se añade en setupMenuListeners

// Iniciar la configuración del juego, mostrando el menú principal
initializeGame();

function getTargetPlayer() {
    const activePlayers = gameState.players.filter(p => p && p.instance);
    if (activePlayers.length === 0) return null;
    if (activePlayers.length === 1) return activePlayers[0].instance;
    return activePlayers[Math.floor(Math.random() * activePlayers.length)].instance;
    }
