"use strict";

/**
 * Safehouse Escape — Phase 1: Project Setup
 * Initializes the 960x600 HTML5 Canvas, connects the basic HUD,
 * and starts a smooth requestAnimationFrame loop.
 */

const CANVAS_WIDTH = 960;
const CANVAS_HEIGHT = 600;
const GRID_SIZE = 40;

const gameState = {
  phase: "Phase 1: Project Setup",
  status: "UNDETECTED",
  objective: "Reach Extraction",
  intelCollected: 0,
  totalIntel: 3,
  elapsedSeconds: 0,
  lastTimestamp: 0,
  pulseTime: 0
};

let canvas = null;
let ctx = null;

const hudElements = {
  status: null,
  objective: null,
  intel: null,
  timer: null,
  resolutionInfo: null
};

/**
 * Format elapsed seconds into MM:SS for the HUD timer.
 * @param {number} totalSeconds
 * @returns {string}
 */
function formatTime(totalSeconds) {
  const wholeSeconds = Math.max(0, Math.floor(totalSeconds));
  const minutes = Math.floor(wholeSeconds / 60);
  const seconds = wholeSeconds % 60;
  return `${String(minutes).padStart(2, "0")}:${String(seconds).padStart(2, "0")}`;
}

/**
 * Sync the HTML HUD bar with the current gameState values.
 */
function updateHUD() {
  if (hudElements.status) {
    hudElements.status.textContent = gameState.status;
  }
  if (hudElements.objective) {
    hudElements.objective.textContent = gameState.objective;
  }
  if (hudElements.intel) {
    hudElements.intel.textContent = `${gameState.intelCollected} / ${gameState.totalIntel}`;
  }
  if (hudElements.timer) {
    hudElements.timer.textContent = formatTime(gameState.elapsedSeconds);
  }
  if (hudElements.resolutionInfo) {
    hudElements.resolutionInfo.textContent = `${CANVAS_WIDTH} × ${CANVAS_HEIGHT} Canvas`;
  }
}

/**
 * Update frame-by-frame timing and animation state.
 * @param {number} deltaSeconds
 */
function update(deltaSeconds) {
  gameState.elapsedSeconds += deltaSeconds;
  gameState.pulseTime += deltaSeconds;
  updateHUD();
}

/**
 * Draw a tactical blueprint grid across the 960x600 canvas.
 * @param {CanvasRenderingContext2D} context
 */
function drawBlueprintGrid(context) {
  context.strokeStyle = "rgba(56, 189, 248, 0.08)";
  context.lineWidth = 1;

  context.beginPath();
  for (let x = 0; x <= CANVAS_WIDTH; x += GRID_SIZE) {
    context.moveTo(x + 0.5, 0);
    context.lineTo(x + 0.5, CANVAS_HEIGHT);
  }
  for (let y = 0; y <= CANVAS_HEIGHT; y += GRID_SIZE) {
    context.moveTo(0, y + 0.5);
    context.lineTo(CANVAS_WIDTH, y + 0.5);
  }
  context.stroke();
}

/**
 * Draw corner framing brackets for a stealth-ops HUD feel.
 * @param {CanvasRenderingContext2D} context
 */
function drawCornerBrackets(context) {
  const margin = 20;
  const length = 26;

  context.strokeStyle = "rgba(16, 185, 129, 0.55)";
  context.lineWidth = 2;

  context.beginPath();
  // Top-left
  context.moveTo(margin, margin + length);
  context.lineTo(margin, margin);
  context.lineTo(margin + length, margin);

  // Top-right
  context.moveTo(CANVAS_WIDTH - margin - length, margin);
  context.lineTo(CANVAS_WIDTH - margin, margin);
  context.lineTo(CANVAS_WIDTH - margin, margin + length);

  // Bottom-left
  context.moveTo(margin, CANVAS_HEIGHT - margin - length);
  context.lineTo(margin, CANVAS_HEIGHT - margin);
  context.lineTo(margin + length, CANVAS_HEIGHT - margin);

  // Bottom-right
  context.moveTo(CANVAS_WIDTH - margin - length, CANVAS_HEIGHT - margin);
  context.lineTo(CANVAS_WIDTH - margin, CANVAS_HEIGHT - margin);
  context.lineTo(CANVAS_WIDTH - margin, CANVAS_HEIGHT - margin - length);
  context.stroke();
}

/**
 * Render the Phase 1 canvas screen.
 * @param {CanvasRenderingContext2D} context
 */
function render(context) {
  // Clear canvas with dark stealth slate
  context.fillStyle = "#0b111b";
  context.fillRect(0, 0, CANVAS_WIDTH, CANVAS_HEIGHT);

  drawBlueprintGrid(context);
  drawCornerBrackets(context);

  // Subtle vertical radar scan line to confirm smooth 60 FPS animation
  const scanX = (gameState.pulseTime * 140) % CANVAS_WIDTH;
  const scanGradient = context.createLinearGradient(scanX - 60, 0, scanX, 0);
  scanGradient.addColorStop(0, "rgba(56, 189, 248, 0)");
  scanGradient.addColorStop(1, "rgba(56, 189, 248, 0.12)");
  context.fillStyle = scanGradient;
  context.fillRect(scanX - 60, 0, 60, CANVAS_HEIGHT);

  // Center status card
  const boxWidth = 540;
  const boxHeight = 190;
  const boxX = (CANVAS_WIDTH - boxWidth) / 2;
  const boxY = (CANVAS_HEIGHT - boxHeight) / 2;

  context.fillStyle = "rgba(16, 22, 32, 0.9)";
  context.fillRect(boxX, boxY, boxWidth, boxHeight);

  context.strokeStyle = "rgba(56, 189, 248, 0.45)";
  context.lineWidth = 1.5;
  context.strokeRect(boxX, boxY, boxWidth, boxHeight);

  // Title text on canvas
  context.textAlign = "center";
  context.textBaseline = "middle";

  context.fillStyle = "#38bdf8";
  context.font = "600 13px 'Segoe UI', Roboto, Arial, sans-serif";
  context.fillText("STEALTH MISSION BRIEFING // 960 × 600", CANVAS_WIDTH / 2, boxY + 42);

  context.fillStyle = "#e6edf5";
  context.font = "700 36px 'Segoe UI', Roboto, Arial, sans-serif";
  context.fillText("SAFEHOUSE ESCAPE", CANVAS_WIDTH / 2, boxY + 90);

  // Pulsing readiness message
  const pulseAlpha = 0.55 + 0.45 * Math.sin(gameState.pulseTime * 3);
  context.fillStyle = `rgba(16, 185, 129, ${pulseAlpha.toFixed(2)})`;
  context.font = "600 15px Consolas, 'Courier New', monospace";
  context.fillText("PHASE 1 COMPLETE — ENGINE INITIALIZED", CANVAS_WIDTH / 2, boxY + 142);
}

/**
 * Main animation loop powered by requestAnimationFrame.
 * @param {number} timestamp
 */
function gameLoop(timestamp) {
  if (!gameState.lastTimestamp) {
    gameState.lastTimestamp = timestamp;
  }

  // Cap delta time to 0.1s to prevent huge jumps when switching tabs
  const deltaSeconds = Math.min((timestamp - gameState.lastTimestamp) / 1000, 0.1);
  gameState.lastTimestamp = timestamp;

  update(deltaSeconds);
  render(ctx);

  window.requestAnimationFrame(gameLoop);
}

/**
 * Entry point: locate DOM nodes, verify Canvas 2D support, and start loop.
 */
function init() {
  canvas = document.getElementById("gameCanvas");
  if (!canvas) {
    console.error("Initialization failed: #gameCanvas element not found.");
    return;
  }

  // Enforce exact internal resolution
  canvas.width = CANVAS_WIDTH;
  canvas.height = CANVAS_HEIGHT;

  ctx = canvas.getContext("2d");
  if (!ctx) {
    console.error("Initialization failed: 2D Canvas context is unavailable.");
    return;
  }

  hudElements.status = document.getElementById("hudStatus");
  hudElements.objective = document.getElementById("hudObjective");
  hudElements.intel = document.getElementById("hudIntel");
  hudElements.timer = document.getElementById("hudTimer");
  hudElements.resolutionInfo = document.getElementById("resolutionInfo");

  updateHUD();
  console.info(`Safehouse Escape initialized (${CANVAS_WIDTH}x${CANVAS_HEIGHT}).`);

  window.requestAnimationFrame(gameLoop);
}

window.addEventListener("DOMContentLoaded", init);
