"use strict";

/**
 * Safehouse Escape — Phase 5: Sprite Collision System
 * Implements efficient broad-phase + narrow-phase (AABB & Circle)
 * collision detection against walls, building bounds, and obstacles
 * with smooth wall sliding and anti-glitch depenetration.
 */

const CANVAS_WIDTH = 960;
const CANVAS_HEIGHT = 600;
const GRID_SIZE = 40;
const GRID_COLS = CANVAS_WIDTH / GRID_SIZE; // 24
const GRID_ROWS = CANVAS_HEIGHT / GRID_SIZE; // 15
const PX = 2; // 2x2 screen pixels per art pixel (20x20 virtual pixels per 40x40 tile)

const PLAYER_SPRITE_SIZE = 32; // 16x16 virtual pixels * PX
const PLAYER_HITBOX_SIZE = 22;
const PLAYER_RADIUS = PLAYER_HITBOX_SIZE / 2;

const DEFAULT_PLAYER_SPEED = 180;
const MIN_PLAYER_SPEED = 80;
const MAX_PLAYER_SPEED = 340;
const PLAYER_SPEED_STEP = 10;
const SNEAK_SPEED_MULTIPLIER = 0.55;
const PLAYER_ACCELERATION = 2400;
const PLAYER_DECELERATION = 2800;
const MAX_COLLISION_STEP = 6;
const COLLISION_SOLVER_ITERATIONS = 3;
const COLLISION_EPSILON = 0.0001;

const BUILDING_BOUNDS = Object.freeze({
  minX: GRID_SIZE,
  minY: GRID_SIZE,
  maxX: CANVAS_WIDTH - GRID_SIZE,
  maxY: CANVAS_HEIGHT - GRID_SIZE
});

const DIRECTION_ROWS = Object.freeze({
  down: 0,
  up: 1,
  left: 2,
  right: 3
});

const TILE_TYPES = Object.freeze({
  WALL: "#",
  CORRIDOR: ".",
  STORAGE: "_",
  LOUNGE: ",",
  SECURITY: "~",
  ENTRY: "+",
  EXTRACTION: "="
});

const PALETTE = Object.freeze({
  outline: "#0a0f18",
  shadow: "rgba(5, 8, 14, 0.42)",
  wallTop: "#253247",
  wallTopAlt: "#2b3a52",
  wallMortar: "#192334",
  wallHighlight: "#3b4f6e",
  wallFace: "#141c29",
  wallFaceTrim: "#1c2738",

  corridorA: "#1b2433",
  corridorB: "#18202e",
  corridorSeam: "#121824",

  entryA: "#1d2a3d",
  entryB: "#192536",
  entryAccent: "#273a54",

  storageA: "#232933",
  storageB: "#1e242d",
  storageSpeck: "#2d3542",

  securityA: "#192638",
  securityB: "#162131",
  securityStud: "#283c57",

  loungeA: "#3b2a22",
  loungeB: "#33241d",
  loungeSeam: "#241914",

  extractionA: "#132924",
  extractionB: "#10231f",
  extractionTrim: "#1a3d34",

  woodDark: "#5b391e",
  woodMid: "#8a582e",
  woodLight: "#b47b45",
  woodGrain: "#704624",

  boxDark: "#7a5329",
  boxMid: "#b58145",
  boxLight: "#d19d5e",
  boxTape: "#e6c999",

  metalDark: "#2d3748",
  metalMid: "#4a5568",
  metalLight: "#718096",

  fabricDark: "#5c222a",
  fabricMid: "#87323d",
  fabricLight: "#ad4855",

  leafDark: "#14532d",
  leafMid: "#16a34a",
  leafLight: "#4ade80",

  playerOutline: "#071124",
  playerBlueDark: "#1e3a8a",
  playerBlueMid: "#2563eb",
  playerBlueLight: "#60a5fa",
  playerTrim: "#3b82f6",
  playerVisor: "#bae6fd",
  playerGlint: "#ffffff",
  playerBoot: "#0f172a",

  cyan: "#38bdf8",
  cyanDark: "#0e7490",
  emerald: "#10b981",
  emeraldBright: "#34d399",
  emeraldDark: "#064e3b",
  amber: "#f59e0b"
});

/**
 * 24x15 tile map for the guarded safehouse floor.
 * Every room connects to the central cross-corridors via 2-tile doorways.
 */
const LEVEL_MAP = [
  "########################", // 00: Outer North Wall
  "#_______#..#~~~~~#=====#", // 01: Storage | V-Corr | Security | Extraction
  "#_______....~~~~~.=====#", // 02: Doorways across North Wing
  "#_______....~~~~~.=====#", // 03: Doorways across North Wing
  "#_______#..#~~~~~#=====#", // 04: North Wing Rooms
  "#_______#..#~~~~~#=====#", // 05: North Wing Rooms
  "###..####..###..####..##", // 06: North Corridor Divider Wall
  "#......................#", // 07: Main East-West Corridor
  "#......................#", // 08: Main East-West Corridor
  "###..####..##..#####..##", // 09: South Corridor Divider Wall
  "#+++++++#..#,,,,,#_____#", // 10: Entry | V-Corr | Lounge | Archive
  "#+++++++....,,,,,._____#", // 11: Doorways across South Wing
  "#+++++++....,,,,,._____#", // 12: Doorways across South Wing
  "#+++++++#..#,,,,,#_____#", // 13: South Wing Rooms
  "########################"  // 14: Outer South Wall
];

const ROOM_LABELS = [
  { text: "STORAGE BAY", col: 1, row: 5 },
  { text: "SECURITY", col: 13, row: 5 },
  { text: "EXIT ZONE", col: 18, row: 4 },
  { text: "ENTRY BAY", col: 2, row: 10 },
  { text: "LOUNGE", col: 13, row: 10 },
  { text: "ARCHIVE", col: 18, row: 12 }
];

const LEVEL_OBSTACLES = [
  // Entry Vestibule (Bottom-Left)
  { id: "entry_crate_nw", type: "crate", col: 1, row: 10, cols: 1, rows: 1, label: "Crate" },
  { id: "entry_box_n", type: "box", col: 5, row: 10, cols: 1, rows: 1, label: "Boxes" },
  { id: "entry_desk", type: "desk", col: 6, row: 10, cols: 1, rows: 1, label: "Reception Desk" },
  { id: "entry_plant_sw", type: "plant", col: 1, row: 13, cols: 1, rows: 1, label: "Plant" },
  { id: "entry_sofa", type: "sofa", col: 4, row: 13, cols: 2, rows: 1, label: "Lobby Sofa" },

  // Supply Storage Bay (Top-Left)
  { id: "storage_shelf", type: "shelf", col: 1, row: 1, cols: 2, rows: 1, label: "Storage Shelf" },
  { id: "storage_table", type: "table", col: 4, row: 1, cols: 2, rows: 1, label: "Work Table" },
  { id: "storage_box_ne", type: "box", col: 7, row: 1, cols: 1, rows: 1, label: "Supply Boxes" },
  { id: "storage_crate_w1", type: "crate", col: 1, row: 3, cols: 1, rows: 1, label: "Crate" },
  { id: "storage_crate_w2", type: "crate", col: 1, row: 4, cols: 1, rows: 1, label: "Crate" },
  { id: "storage_crate_mid", type: "crate", col: 3, row: 3, cols: 1, rows: 1, label: "Center Crate" },
  { id: "storage_box_mid", type: "box", col: 4, row: 3, cols: 1, rows: 1, label: "Center Boxes" },
  { id: "storage_crate_se", type: "crate", col: 6, row: 5, cols: 1, rows: 1, label: "Crate" },
  { id: "storage_box_se", type: "box", col: 7, row: 5, cols: 1, rows: 1, label: "Boxes" },

  // Security / Briefing Room (Top-Center)
  { id: "sec_cabinet", type: "cabinet", col: 12, row: 1, cols: 2, rows: 1, label: "Filing Cabinets" },
  { id: "sec_desk", type: "desk", col: 16, row: 1, cols: 1, rows: 1, label: "Security Terminal" },
  { id: "sec_table", type: "table", col: 13, row: 3, cols: 2, rows: 1, label: "Briefing Table" },
  { id: "sec_chair", type: "chair", col: 12, row: 5, cols: 1, rows: 1, label: "Chair" },
  { id: "sec_box", type: "box", col: 16, row: 5, cols: 1, rows: 1, label: "Equipment Box" },

  // Lounge / Dining Room (Bottom-Center)
  { id: "lounge_plant", type: "plant", col: 12, row: 10, cols: 1, rows: 1, label: "Corner Plant" },
  { id: "lounge_cabinet", type: "cabinet", col: 16, row: 10, cols: 1, rows: 1, label: "Locker" },
  { id: "lounge_table", type: "table", col: 14, row: 11, cols: 1, rows: 1, label: "Coffee Table" },
  { id: "lounge_chair", type: "chair", col: 12, row: 13, cols: 1, rows: 1, label: "Armchair" },
  { id: "lounge_sofa", type: "sofa", col: 13, row: 13, cols: 2, rows: 1, label: "Lounge Sofa" },
  { id: "lounge_box", type: "box", col: 16, row: 13, cols: 1, rows: 1, label: "Parcel Stack" },

  // Archive / Control Room (Bottom-Right)
  { id: "arch_cabinet_1", type: "cabinet", col: 19, row: 10, cols: 1, rows: 1, label: "Server Rack" },
  { id: "arch_cabinet_2", type: "cabinet", col: 22, row: 10, cols: 1, rows: 1, label: "Server Rack" },
  { id: "arch_crate_mid", type: "crate", col: 20, row: 12, cols: 1, rows: 1, label: "Storage Crate" },
  { id: "arch_desk", type: "desk", col: 18, row: 13, cols: 1, rows: 1, label: "Control Desk" },
  { id: "arch_chair", type: "chair", col: 19, row: 13, cols: 1, rows: 1, label: "Office Chair" },
  { id: "arch_box_e", type: "box", col: 22, row: 12, cols: 1, rows: 1, label: "Archive Boxes" },
  { id: "arch_crate_se", type: "crate", col: 22, row: 13, cols: 1, rows: 1, label: "Crate" },

  // Extraction Wing (Top-Right)
  { id: "exit_crate_nw", type: "crate", col: 19, row: 1, cols: 1, rows: 1, label: "Cover Crate" },
  { id: "exit_box_e", type: "box", col: 22, row: 4, cols: 1, rows: 1, label: "Supply Boxes" },
  { id: "exit_crate_sw", type: "crate", col: 18, row: 5, cols: 1, rows: 1, label: "Cover Crate" },
  { id: "exit_box_sw", type: "box", col: 19, row: 5, cols: 1, rows: 1, label: "Boxes" },

  // Corridors (Strategic Cover & End-Cap Props)
  { id: "corr_crate_w", type: "crate", col: 1, row: 7, cols: 1, rows: 1, label: "Hallway Crate" },
  { id: "corr_box_w", type: "box", col: 1, row: 8, cols: 1, rows: 1, label: "Hallway Box" },
  { id: "corr_crate_midw", type: "crate", col: 6, row: 7, cols: 1, rows: 1, label: "Cover Crate" },
  { id: "corr_box_mide", type: "box", col: 15, row: 8, cols: 1, rows: 1, label: "Cover Box" },
  { id: "corr_plant_n", type: "plant", col: 9, row: 1, cols: 1, rows: 1, label: "Hall Plant" },
  { id: "corr_crate_n", type: "crate", col: 10, row: 1, cols: 1, rows: 1, label: "North Crate" },
  { id: "corr_crate_s", type: "crate", col: 9, row: 13, cols: 1, rows: 1, label: "South Crate" },
  { id: "corr_box_s", type: "box", col: 10, row: 13, cols: 1, rows: 1, label: "South Box" },
  { id: "corr_plant_e", type: "plant", col: 22, row: 7, cols: 1, rows: 1, label: "Hall Plant" },
  { id: "corr_crate_e", type: "crate", col: 22, row: 8, cols: 1, rows: 1, label: "East Crate" }
];

const PLAYER_START = Object.freeze({
  col: 2,
  row: 11,
  x: 2 * GRID_SIZE,
  y: 11 * GRID_SIZE,
  width: GRID_SIZE,
  height: GRID_SIZE
});

const SAFE_EXIT = Object.freeze({
  col: 21,
  row: 1,
  cols: 2,
  rows: 2,
  x: 21 * GRID_SIZE,
  y: 1 * GRID_SIZE,
  width: 2 * GRID_SIZE,
  height: 2 * GRID_SIZE
});

const levelData = {
  cols: GRID_COLS,
  rows: GRID_ROWS,
  tileSize: GRID_SIZE,
  map: LEVEL_MAP,
  obstacles: [],
  obstacleGrid: [],
  playerStart: PLAYER_START,
  safeExit: SAFE_EXIT
};

const gameState = {
  phase: "Phase 5: Sprite Collision System",
  status: "UNDETECTED",
  objective: "Reach Extraction",
  intelCollected: 0,
  totalIntel: 3,
  elapsedSeconds: 0,
  lastTimestamp: 0,
  pulseTime: 0
};

// Track distinct physical key codes so OS key-repeat or multi-key combos never cause bugs
const pressedKeys = new Set();

const player = {
  x: PLAYER_START.x + (GRID_SIZE - PLAYER_HITBOX_SIZE) / 2,
  y: PLAYER_START.y + (GRID_SIZE - PLAYER_HITBOX_SIZE) / 2,
  vx: 0,
  vy: 0,
  width: PLAYER_HITBOX_SIZE,
  height: PLAYER_HITBOX_SIZE,
  radius: PLAYER_RADIUS,
  baseSpeed: DEFAULT_PLAYER_SPEED,
  sneakMultiplier: SNEAK_SPEED_MULTIPLIER,
  facing: "down",
  isMoving: false,
  isSneaking: false,
  animTimer: 0,
  animFrame: 0
};

let canvas = null;
let ctx = null;
let staticLayerCanvas = null;
let playerSpriteSheet = null;
let collisionQueryId = 0;

const hudElements = {
  buildStatus: null,
  status: null,
  objective: null,
  intel: null,
  timer: null,
  resolutionInfo: null,
  speedSlider: null,
  speedValue: null
};

/**
 * Draw an integer-aligned rectangle on a 2px pixel-art sub-grid relative to (ox, oy).
 * @param {CanvasRenderingContext2D} context
 * @param {number} ox
 * @param {number} oy
 * @param {number} gx
 * @param {number} gy
 * @param {number} gw
 * @param {number} gh
 * @param {string} color
 */
function px(context, ox, oy, gx, gy, gw, gh, color) {
  context.fillStyle = color;
  context.fillRect(
    Math.floor(ox + gx * PX),
    Math.floor(oy + gy * PX),
    Math.floor(gw * PX),
    Math.floor(gh * PX)
  );
}

/**
 * Draw a pixel rectangle onto a 16x16 sprite frame, optionally mirrored horizontally.
 * @param {CanvasRenderingContext2D} context
 * @param {number} ox
 * @param {number} oy
 * @param {number} gx
 * @param {number} gy
 * @param {number} gw
 * @param {number} gh
 * @param {string} color
 * @param {boolean} mirrorX
 */
function spx(context, ox, oy, gx, gy, gw, gh, color, mirrorX = false) {
  const drawX = mirrorX ? 16 - gx - gw : gx;
  px(context, ox, oy, drawX, gy, gw, gh, color);
}

/**
 * Return the tile character at (col, row), treating out-of-bounds as wall.
 * @param {number} col
 * @param {number} row
 * @returns {string}
 */
function getTile(col, row) {
  if (row < 0 || row >= GRID_ROWS || col < 0 || col >= GRID_COLS) {
    return TILE_TYPES.WALL;
  }
  return LEVEL_MAP[row][col];
}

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
 * Render a single floor tile at (col, row) in a consistent pixel-art style.
 * @param {CanvasRenderingContext2D} context
 * @param {number} col
 * @param {number} row
 * @param {string} tile
 */
function drawFloorTile(context, col, row, tile) {
  const ox = col * GRID_SIZE;
  const oy = row * GRID_SIZE;
  const alt = (col + row) % 2 === 0;
  const hash = (col * 7 + row * 13) % 5;

  if (tile === TILE_TYPES.LOUNGE) {
    // Warm pixel-art wooden floorboards
    px(context, ox, oy, 0, 0, 20, 20, alt ? PALETTE.loungeA : PALETTE.loungeB);
    px(context, ox, oy, 0, 4, 20, 1, PALETTE.loungeSeam);
    px(context, ox, oy, 0, 9, 20, 1, PALETTE.loungeSeam);
    px(context, ox, oy, 0, 14, 20, 1, PALETTE.loungeSeam);
    px(context, ox, oy, 0, 19, 20, 1, PALETTE.loungeSeam);
    px(context, ox, oy, (col % 2) * 10 + 4, 0, 1, 5, PALETTE.loungeSeam);
    px(context, ox, oy, ((col + 1) % 2) * 10 + 2, 9, 1, 6, PALETTE.loungeSeam);
  } else if (tile === TILE_TYPES.STORAGE) {
    // Industrial concrete floor with subtle rivets & speckles
    px(context, ox, oy, 0, 0, 20, 20, alt ? PALETTE.storageA : PALETTE.storageB);
    px(context, ox, oy, 0, 19, 20, 1, PALETTE.corridorSeam);
    px(context, ox, oy, 19, 0, 1, 20, PALETTE.corridorSeam);
    px(context, ox, oy, 2 + hash * 2, 3, 1, 1, PALETTE.storageSpeck);
    px(context, ox, oy, 14 - hash, 13, 1, 1, PALETTE.storageSpeck);
  } else if (tile === TILE_TYPES.SECURITY) {
    // Tactical security tiles with corner studs
    px(context, ox, oy, 0, 0, 20, 20, alt ? PALETTE.securityA : PALETTE.securityB);
    px(context, ox, oy, 0, 19, 20, 1, PALETTE.corridorSeam);
    px(context, ox, oy, 19, 0, 1, 20, PALETTE.corridorSeam);
    px(context, ox, oy, 2, 2, 1, 1, PALETTE.securityStud);
    px(context, ox, oy, 16, 16, 1, 1, PALETTE.securityStud);
  } else if (tile === TILE_TYPES.ENTRY) {
    // Entry vestibule slate tiles
    px(context, ox, oy, 0, 0, 20, 20, alt ? PALETTE.entryA : PALETTE.entryB);
    px(context, ox, oy, 0, 19, 20, 1, PALETTE.corridorSeam);
    px(context, ox, oy, 19, 0, 1, 20, PALETTE.corridorSeam);
    px(context, ox, oy, 8, 8, 4, 4, PALETTE.entryAccent);
  } else if (tile === TILE_TYPES.EXTRACTION) {
    // Extraction steel deck with subtle green trim
    px(context, ox, oy, 0, 0, 20, 20, alt ? PALETTE.extractionA : PALETTE.extractionB);
    px(context, ox, oy, 0, 19, 20, 1, "#0b1a17");
    px(context, ox, oy, 19, 0, 1, 20, "#0b1a17");
    px(context, ox, oy, 1, 1, 2, 1, PALETTE.extractionTrim);
    px(context, ox, oy, 16, 16, 2, 1, PALETTE.extractionTrim);
  } else {
    // Standard stone corridor tile
    px(context, ox, oy, 0, 0, 20, 20, alt ? PALETTE.corridorA : PALETTE.corridorB);
    px(context, ox, oy, 0, 19, 20, 1, PALETTE.corridorSeam);
    px(context, ox, oy, 19, 0, 1, 20, PALETTE.corridorSeam);
    if (hash === 0) {
      px(context, ox, oy, 5, 11, 2, 1, PALETTE.wallFaceTrim);
    }
  }

  // Subtle threshold strip on doorway tiles between rooms/corridors
  const left = getTile(col - 1, row);
  const right = getTile(col + 1, row);
  const up = getTile(col, row - 1);
  const down = getTile(col, row + 1);

  if (tile === TILE_TYPES.CORRIDOR && up === TILE_TYPES.WALL && down === TILE_TYPES.WALL) {
    // Vertical wall doorway jambs
    px(context, ox, oy, 0, 0, 20, 1, "#334155");
    px(context, ox, oy, 0, 19, 20, 1, "#334155");
    px(context, ox, oy, 9, 2, 2, 16, "#243145");
  } else if (tile === TILE_TYPES.CORRIDOR && left === TILE_TYPES.WALL && right === TILE_TYPES.WALL) {
    // Horizontal wall doorway jambs
    px(context, ox, oy, 0, 0, 1, 20, "#334155");
    px(context, ox, oy, 19, 0, 1, 20, "#334155");
    px(context, ox, oy, 2, 9, 16, 2, "#243145");
  }
}

/**
 * Render a structural pixel-art wall tile with 2.5D south bevel and drop shadow.
 * @param {CanvasRenderingContext2D} context
 * @param {number} col
 * @param {number} row
 */
function drawWallTile(context, col, row) {
  const ox = col * GRID_SIZE;
  const oy = row * GRID_SIZE;
  const wallAbove = getTile(col, row - 1) === TILE_TYPES.WALL;
  const wallBelow = getTile(col, row + 1) === TILE_TYPES.WALL;
  const wallLeft = getTile(col - 1, row) === TILE_TYPES.WALL;
  const wallRight = getTile(col + 1, row) === TILE_TYPES.WALL;

  // Top masonry cap
  px(context, ox, oy, 0, 0, 20, 20, (col + row) % 2 === 0 ? PALETTE.wallTop : PALETTE.wallTopAlt);

  // Pixel brick/panel mortar pattern
  px(context, ox, oy, 0, 6, 20, 1, PALETTE.wallMortar);
  px(context, ox, oy, 0, 13, 20, 1, PALETTE.wallMortar);
  px(context, ox, oy, (row % 2 === 0 ? 5 : 10), 0, 1, 6, PALETTE.wallMortar);
  px(context, ox, oy, (row % 2 === 0 ? 15 : 3), 7, 1, 6, PALETTE.wallMortar);

  // Crisp edge highlights & dark borders facing walkable space
  if (!wallAbove) {
    px(context, ox, oy, 0, 0, 20, 1, PALETTE.outline);
    px(context, ox, oy, 0, 1, 20, 1, PALETTE.wallHighlight);
  }
  if (!wallLeft) {
    px(context, ox, oy, 0, 0, 1, 20, PALETTE.outline);
    px(context, ox, oy, 1, 1, 1, 18, PALETTE.wallHighlight);
  }
  if (!wallRight) {
    px(context, ox, oy, 19, 0, 1, 20, PALETTE.outline);
  }

  // South-facing 2.5D wall face + drop shadow onto floor below
  if (!wallBelow) {
    px(context, ox, oy, 0, 13, 20, 1, PALETTE.wallHighlight);
    px(context, ox, oy, 0, 14, 20, 5, PALETTE.wallFace);
    px(context, ox, oy, 2, 16, 6, 1, PALETTE.wallFaceTrim);
    px(context, ox, oy, 12, 16, 6, 1, PALETTE.wallFaceTrim);
    px(context, ox, oy, 0, 19, 20, 1, PALETTE.outline);

    // Cast pixel shadow onto walkable tile immediately below
    if (row + 1 < GRID_ROWS) {
      context.fillStyle = PALETTE.shadow;
      context.fillRect(ox, oy + GRID_SIZE, GRID_SIZE, 6);
    }
  }
}

/**
 * Draw the reinforced green exit bulkhead embedded in the north perimeter wall.
 * @param {CanvasRenderingContext2D} context
 */
function drawExitBulkhead(context) {
  const ox = SAFE_EXIT.col * GRID_SIZE;
  const oy = 0;

  // Steel doorframe spanning 2 tiles (40 virtual pixels wide)
  px(context, ox, oy, 2, 12, 36, 8, PALETTE.outline);
  px(context, ox, oy, 3, 13, 34, 6, PALETTE.emeraldDark);
  px(context, ox, oy, 5, 14, 30, 4, PALETTE.emerald);
  px(context, ox, oy, 7, 15, 26, 2, PALETTE.emeraldBright);

  // Door split seam and side lock bolts
  px(context, ox, oy, 19, 13, 2, 6, PALETTE.outline);
  px(context, ox, oy, 1, 14, 2, 4, PALETTE.metalMid);
  px(context, ox, oy, 37, 14, 2, 4, PALETTE.metalMid);
}

/**
 * Render a pixel-art obstacle (table, crate, box, desk, sofa, chair, cabinet, shelf, plant).
 * @param {CanvasRenderingContext2D} context
 * @param {Object} obs
 */
function drawObstacle(context, obs) {
  const ox = obs.x;
  const oy = obs.y;
  const wPx = obs.cols * 20;
  const hPx = obs.rows * 20;

  // Crisp pixel drop shadow beneath every obstacle
  context.fillStyle = PALETTE.shadow;
  context.fillRect(ox + 4, oy + 6, obs.width - 4, obs.height - 2);

  switch (obs.type) {
    case "crate": {
      px(context, ox, oy, 2, 2, 16, 16, PALETTE.outline);
      px(context, ox, oy, 3, 3, 14, 14, PALETTE.woodMid);
      px(context, ox, oy, 3, 3, 14, 2, PALETTE.woodLight);
      px(context, ox, oy, 3, 15, 14, 2, PALETTE.woodDark);
      px(context, ox, oy, 5, 5, 10, 10, PALETTE.woodDark);
      px(context, ox, oy, 6, 6, 8, 8, PALETTE.woodGrain);
      for (let i = 0; i < 8; i++) {
        px(context, ox, oy, 6 + i, 6 + i, 2, 2, PALETTE.woodLight);
      }
      px(context, ox, oy, 4, 4, 1, 1, PALETTE.metalLight);
      px(context, ox, oy, 15, 4, 1, 1, PALETTE.metalLight);
      px(context, ox, oy, 4, 15, 1, 1, PALETTE.metalLight);
      px(context, ox, oy, 15, 15, 1, 1, PALETTE.metalLight);
      break;
    }

    case "box": {
      px(context, ox, oy, 2, 4, 15, 14, PALETTE.outline);
      px(context, ox, oy, 3, 5, 13, 12, PALETTE.boxMid);
      px(context, ox, oy, 3, 5, 13, 2, PALETTE.boxLight);
      px(context, ox, oy, 3, 15, 13, 2, PALETTE.boxDark);
      px(context, ox, oy, 8, 5, 3, 12, PALETTE.boxTape);

      px(context, ox, oy, 4, 1, 10, 9, PALETTE.outline);
      px(context, ox, oy, 5, 2, 8, 7, PALETTE.boxLight);
      px(context, ox, oy, 5, 7, 8, 2, PALETTE.boxDark);
      px(context, ox, oy, 8, 2, 2, 7, PALETTE.boxTape);
      break;
    }

    case "table": {
      const margin = 2;
      px(context, ox, oy, margin, 3, wPx - margin * 2, hPx - 6, PALETTE.outline);
      px(context, ox, oy, margin + 1, 4, wPx - margin * 2 - 2, hPx - 8, PALETTE.woodMid);
      px(context, ox, oy, margin + 1, 4, wPx - margin * 2 - 2, 2, PALETTE.woodLight);
      px(context, ox, oy, margin + 1, hPx - 6, wPx - margin * 2 - 2, 2, PALETTE.woodDark);
      px(context, ox, oy, margin + 3, 8, wPx - margin * 2 - 6, 1, PALETTE.woodGrain);
      px(context, ox, oy, margin + 5, 12, wPx - margin * 2 - 10, 1, PALETTE.woodGrain);

      if (obs.cols >= 2) {
        px(context, ox, oy, 10, 6, 10, 7, PALETTE.outline);
        px(context, ox, oy, 11, 7, 8, 5, "#cbd5e1");
        px(context, ox, oy, 12, 8, 5, 1, PALETTE.cyanDark);
        px(context, ox, oy, 12, 10, 6, 1, PALETTE.cyanDark);
        px(context, ox, oy, 26, 8, 4, 4, PALETTE.outline);
        px(context, ox, oy, 27, 9, 2, 2, "#e2e8f0");
      } else {
        px(context, ox, oy, 7, 7, 5, 5, PALETTE.outline);
        px(context, ox, oy, 8, 8, 3, 3, "#e2e8f0");
      }
      break;
    }

    case "desk": {
      px(context, ox, oy, 2, 3, 16, 14, PALETTE.outline);
      px(context, ox, oy, 3, 4, 14, 12, PALETTE.metalMid);
      px(context, ox, oy, 3, 4, 14, 2, PALETTE.metalLight);
      px(context, ox, oy, 3, 14, 14, 2, PALETTE.metalDark);
      px(context, ox, oy, 5, 5, 8, 5, PALETTE.outline);
      px(context, ox, oy, 6, 6, 6, 3, PALETTE.cyan);
      px(context, ox, oy, 6, 11, 6, 2, PALETTE.outline);
      px(context, ox, oy, 7, 11, 4, 1, "#cbd5e1");
      px(context, ox, oy, 14, 7, 2, 5, PALETTE.amber);
      break;
    }

    case "sofa": {
      px(context, ox, oy, 2, 3, wPx - 4, hPx - 5, PALETTE.outline);
      px(context, ox, oy, 3, 4, wPx - 6, 4, PALETTE.fabricDark);
      px(context, ox, oy, 5, 8, wPx - 10, 8, PALETTE.fabricMid);
      px(context, ox, oy, 5, 8, wPx - 10, 2, PALETTE.fabricLight);
      px(context, ox, oy, Math.floor(wPx / 2), 8, 1, 8, PALETTE.fabricDark);
      px(context, ox, oy, 3, 6, 2, 10, PALETTE.fabricLight);
      px(context, ox, oy, wPx - 5, 6, 2, 10, PALETTE.fabricLight);
      break;
    }

    case "chair": {
      px(context, ox, oy, 4, 4, 12, 12, PALETTE.outline);
      px(context, ox, oy, 5, 5, 10, 3, PALETTE.fabricDark);
      px(context, ox, oy, 5, 8, 10, 7, PALETTE.fabricMid);
      px(context, ox, oy, 6, 8, 8, 2, PALETTE.fabricLight);
      break;
    }

    case "cabinet": {
      px(context, ox, oy, 2, 2, wPx - 4, 15, PALETTE.outline);
      px(context, ox, oy, 3, 3, wPx - 6, 13, PALETTE.metalMid);
      px(context, ox, oy, 3, 3, wPx - 6, 2, PALETTE.metalLight);
      px(context, ox, oy, 3, 14, wPx - 6, 2, PALETTE.metalDark);
      for (let x = 5; x < wPx - 6; x += 10) {
        px(context, ox, oy, x, 6, 6, 2, PALETTE.metalDark);
        px(context, ox, oy, x + 2, 9, 2, 1, PALETTE.metalLight);
        px(context, ox, oy, x + 4, 4, 1, 1, obs.label.includes("Server") ? PALETTE.emeraldBright : PALETTE.cyan);
      }
      break;
    }

    case "shelf": {
      px(context, ox, oy, 2, 2, wPx - 4, 15, PALETTE.outline);
      px(context, ox, oy, 3, 3, wPx - 6, 13, PALETTE.metalDark);
      px(context, ox, oy, 3, 3, wPx - 6, 2, PALETTE.metalLight);
      px(context, ox, oy, 3, 9, wPx - 6, 1, PALETTE.metalMid);
      px(context, ox, oy, 3, 14, wPx - 6, 2, PALETTE.metalLight);
      px(context, ox, oy, 5, 5, 7, 4, PALETTE.boxMid);
      px(context, ox, oy, 14, 5, 8, 4, PALETTE.woodMid);
      px(context, ox, oy, 24, 5, 9, 4, PALETTE.boxLight);
      px(context, ox, oy, 7, 10, 9, 4, PALETTE.woodLight);
      px(context, ox, oy, 20, 10, 11, 4, PALETTE.boxMid);
      break;
    }

    case "plant": {
      px(context, ox, oy, 5, 6, 10, 10, PALETTE.outline);
      px(context, ox, oy, 6, 7, 8, 8, "#7c2d12");
      px(context, ox, oy, 4, 4, 12, 8, PALETTE.leafDark);
      px(context, ox, oy, 5, 3, 10, 7, PALETTE.leafMid);
      px(context, ox, oy, 7, 5, 6, 4, PALETTE.leafLight);
      px(context, ox, oy, 9, 2, 3, 2, PALETTE.leafLight);
      break;
    }

    default:
      px(context, ox, oy, 2, 2, wPx - 4, hPx - 4, PALETTE.metalMid);
  }
}

/**
 * Draw subtle floor stencils identifying each room in the building.
 * @param {CanvasRenderingContext2D} context
 */
function drawRoomLabels(context) {
  context.save();
  context.font = "700 10px Consolas, 'Courier New', monospace";
  context.textBaseline = "bottom";
  context.textAlign = "left";
  context.fillStyle = "rgba(148, 163, 184, 0.34)";

  for (const room of ROOM_LABELS) {
    const x = room.col * GRID_SIZE + 8;
    const y = (room.row + 1) * GRID_SIZE - 6;
    context.fillText(room.text, x, y);
  }
  context.restore();
}

/**
 * Pre-render the static building floor, walls, room labels, and obstacles once.
 */
function buildStaticLayer() {
  staticLayerCanvas = document.createElement("canvas");
  staticLayerCanvas.width = CANVAS_WIDTH;
  staticLayerCanvas.height = CANVAS_HEIGHT;

  const sctx = staticLayerCanvas.getContext("2d");
  sctx.imageSmoothingEnabled = false;

  for (let row = 0; row < GRID_ROWS; row++) {
    for (let col = 0; col < GRID_COLS; col++) {
      const tile = getTile(col, row);
      if (tile !== TILE_TYPES.WALL) {
        drawFloorTile(sctx, col, row, tile);
      }
    }
  }

  for (let row = 0; row < GRID_ROWS; row++) {
    for (let col = 0; col < GRID_COLS; col++) {
      if (getTile(col, row) === TILE_TYPES.WALL) {
        drawWallTile(sctx, col, row);
      }
    }
  }

  drawExitBulkhead(sctx);
  drawRoomLabels(sctx);

  for (const obs of levelData.obstacles) {
    drawObstacle(sctx, obs);
  }
}

/**
 * Render one frame of the blue top-down player sprite into the sprite sheet.
 * Columns: 0 = idleA, 1 = idleB (breathing), 2 = walkA, 3 = walkB.
 * @param {CanvasRenderingContext2D} sctx
 * @param {number} ox
 * @param {number} oy
 * @param {"down"|"up"|"left"|"right"} dir
 * @param {number} frameCol
 */
function drawPlayerSpriteFrame(sctx, ox, oy, dir, frameCol) {
  const bob = frameCol === 1 ? 1 : 0; // Subtle idle breathing drop
  const strideA = frameCol === 2;
  const strideB = frameCol === 3;

  if (dir === "down" || dir === "up") {
    const facingDown = dir === "down";

    // Boots (alternating stride in walk frames)
    const leftBootY = strideA ? 13 : strideB ? 11 : 12;
    const rightBootY = strideB ? 13 : strideA ? 11 : 12;
    spx(sctx, ox, oy, 5, leftBootY, 2, 2, PALETTE.playerBoot);
    spx(sctx, ox, oy, 9, rightBootY, 2, 2, PALETTE.playerBoot);

    // Arms (swing opposite to boots)
    const leftArmY = (strideB ? 9 : strideA ? 7 : 8) + bob;
    const rightArmY = (strideA ? 9 : strideB ? 7 : 8) + bob;
    spx(sctx, ox, oy, 2, leftArmY, 2, 4, PALETTE.playerOutline);
    spx(sctx, ox, oy, 3, leftArmY + 1, 1, 2, PALETTE.playerBlueMid);
    spx(sctx, ox, oy, 12, rightArmY, 2, 4, PALETTE.playerOutline);
    spx(sctx, ox, oy, 12, rightArmY + 1, 1, 2, PALETTE.playerBlueMid);

    // Tactical torso & shoulders
    spx(sctx, ox, oy, 3, 7 + bob, 10, 6, PALETTE.playerOutline);
    spx(sctx, ox, oy, 4, 8 + bob, 8, 4, PALETTE.playerBlueMid);
    spx(sctx, ox, oy, 4, 8 + bob, 2, 2, PALETTE.playerTrim);
    spx(sctx, ox, oy, 10, 8 + bob, 2, 2, PALETTE.playerTrim);

    if (facingDown) {
      // Chest rig & belt buckle
      spx(sctx, ox, oy, 6, 9 + bob, 4, 3, PALETTE.playerBlueDark);
      spx(sctx, ox, oy, 7, 10 + bob, 2, 1, PALETTE.playerBlueLight);
    } else {
      // Rear tactical pack with cyan status LED
      spx(sctx, ox, oy, 5, 8 + bob, 6, 4, PALETTE.playerBlueDark);
      spx(sctx, ox, oy, 6, 9 + bob, 4, 2, PALETTE.playerTrim);
      spx(sctx, ox, oy, 9, 9 + bob, 1, 1, PALETTE.cyan);
    }

    // Helmet / Head
    spx(sctx, ox, oy, 4, 1 + bob, 8, 7, PALETTE.playerOutline);
    spx(sctx, ox, oy, 5, 2 + bob, 6, 5, PALETTE.playerBlueMid);
    spx(sctx, ox, oy, 6, 2 + bob, 4, 2, PALETTE.playerBlueLight);

    if (facingDown) {
      // Front-facing tactical visor
      spx(sctx, ox, oy, 5, 5 + bob, 6, 2, PALETTE.playerVisor);
      spx(sctx, ox, oy, 6, 5 + bob, 2, 1, PALETTE.playerGlint);
    } else {
      // Dark rear helmet rim
      spx(sctx, ox, oy, 5, 6 + bob, 6, 1, PALETTE.playerBlueDark);
    }
    return;
  }

  // Side profile ("left" base, mirrored horizontally for "right")
  const mirror = dir === "right";
  const frontBootX = strideA ? 4 : strideB ? 7 : 5;
  const backBootX = strideB ? 5 : strideA ? 8 : 8;
  spx(sctx, ox, oy, backBootX, 12, 3, 2, PALETTE.playerBoot, mirror);
  spx(sctx, ox, oy, frontBootX, 12, 3, 2, PALETTE.playerBoot, mirror);

  // Torso & rear pack
  spx(sctx, ox, oy, 4, 7 + bob, 8, 6, PALETTE.playerOutline, mirror);
  spx(sctx, ox, oy, 5, 8 + bob, 6, 4, PALETTE.playerBlueMid, mirror);
  spx(sctx, ox, oy, 9, 8 + bob, 3, 4, PALETTE.playerBlueDark, mirror);
  spx(sctx, ox, oy, 11, 9 + bob, 1, 1, PALETTE.cyan, mirror);

  // Side arm swing
  const armX = strideA ? 5 : strideB ? 7 : 6;
  spx(sctx, ox, oy, armX, 8 + bob, 3, 4, PALETTE.playerOutline, mirror);
  spx(sctx, ox, oy, armX + 1, 9 + bob, 1, 2, PALETTE.playerBlueLight, mirror);

  // Side-profile helmet & directional visor
  spx(sctx, ox, oy, 4, 1 + bob, 8, 7, PALETTE.playerOutline, mirror);
  spx(sctx, ox, oy, 5, 2 + bob, 6, 5, PALETTE.playerBlueMid, mirror);
  spx(sctx, ox, oy, 6, 2 + bob, 4, 2, PALETTE.playerBlueLight, mirror);
  spx(sctx, ox, oy, 4, 4 + bob, 3, 2, PALETTE.playerVisor, mirror);
  spx(sctx, ox, oy, 4, 4 + bob, 1, 1, PALETTE.playerGlint, mirror);
}

/**
 * Build the 4x4 procedural pixel-art sprite sheet (4 directions x 4 animation frames).
 */
function buildPlayerSpriteSheet() {
  const dirs = ["down", "up", "left", "right"];
  const cols = 4;

  playerSpriteSheet = document.createElement("canvas");
  playerSpriteSheet.width = PLAYER_SPRITE_SIZE * cols;
  playerSpriteSheet.height = PLAYER_SPRITE_SIZE * dirs.length;

  const sctx = playerSpriteSheet.getContext("2d");
  sctx.imageSmoothingEnabled = false;

  for (let row = 0; row < dirs.length; row++) {
    for (let col = 0; col < cols; col++) {
      drawPlayerSpriteFrame(
        sctx,
        col * PLAYER_SPRITE_SIZE,
        row * PLAYER_SPRITE_SIZE,
        dirs[row],
        col
      );
    }
  }
}

/**
 * Draw the designated player starting point pad.
 * @param {CanvasRenderingContext2D} context
 * @param {number} pulseTime
 */
function drawPlayerStart(context, pulseTime) {
  const ox = PLAYER_START.x;
  const oy = PLAYER_START.y;
  const pulse = 0.55 + 0.45 * Math.sin(pulseTime * 3.5);

  const padColor = `rgba(56, 189, 248, ${pulse.toFixed(2)})`;
  px(context, ox, oy, 1, 1, 18, 18, "rgba(14, 116, 144, 0.25)");
  px(context, ox, oy, 1, 1, 5, 1, padColor);
  px(context, ox, oy, 1, 1, 1, 5, padColor);
  px(context, ox, oy, 14, 1, 5, 1, padColor);
  px(context, ox, oy, 18, 1, 1, 5, padColor);
  px(context, ox, oy, 1, 18, 5, 1, padColor);
  px(context, ox, oy, 1, 14, 1, 5, padColor);
  px(context, ox, oy, 14, 18, 5, 1, padColor);
  px(context, ox, oy, 18, 14, 1, 5, padColor);

  context.fillStyle = "rgba(10, 15, 24, 0.85)";
  context.fillRect(ox + 1, oy + GRID_SIZE + 2, GRID_SIZE - 2, 13);
  context.strokeStyle = "rgba(56, 189, 248, 0.65)";
  context.lineWidth = 1;
  context.strokeRect(ox + 1.5, oy + GRID_SIZE + 2.5, GRID_SIZE - 3, 12);

  context.fillStyle = "#38bdf8";
  context.font = "700 9px Consolas, 'Courier New', monospace";
  context.textAlign = "center";
  context.textBaseline = "middle";
  context.fillText("START", ox + GRID_SIZE / 2, oy + GRID_SIZE + 9);
}

/**
 * Draw the animated pixel-art green safe exit zone.
 * @param {CanvasRenderingContext2D} context
 * @param {number} pulseTime
 */
function drawSafeExit(context, pulseTime) {
  const ox = SAFE_EXIT.x;
  const oy = SAFE_EXIT.y;
  const wPx = SAFE_EXIT.cols * 20;
  const hPx = SAFE_EXIT.rows * 20;
  const pulse = 0.55 + 0.45 * Math.sin(pulseTime * 4);

  context.fillStyle = `rgba(16, 185, 129, ${(0.14 + 0.1 * pulse).toFixed(2)})`;
  context.fillRect(ox + 2, oy + 2, SAFE_EXIT.width - 4, SAFE_EXIT.height - 4);

  const borderColor = `rgba(52, 211, 153, ${(0.65 + 0.35 * pulse).toFixed(2)})`;
  for (let i = 1; i < wPx - 2; i += 4) {
    px(context, ox, oy, i, 1, 2, 1, borderColor);
    px(context, ox, oy, i, hPx - 2, 2, 1, borderColor);
  }
  for (let j = 1; j < hPx - 2; j += 4) {
    px(context, ox, oy, 1, j, 1, 2, borderColor);
    px(context, ox, oy, wPx - 2, j, 1, 2, borderColor);
  }

  const activeStep = Math.floor(pulseTime * 4) % 3;
  for (let c = 0; c < 3; c++) {
    const cy = 22 - c * 6;
    const isLit = c === activeStep;
    const chevColor = isLit ? PALETTE.emeraldBright : PALETTE.emeraldDark;
    px(context, ox, oy, 19, cy, 2, 2, chevColor);
    px(context, ox, oy, 17, cy + 2, 2, 2, chevColor);
    px(context, ox, oy, 21, cy + 2, 2, 2, chevColor);
    px(context, ox, oy, 15, cy + 4, 2, 2, chevColor);
    px(context, ox, oy, 23, cy + 4, 2, 2, chevColor);
  }

  context.fillStyle = "rgba(6, 78, 59, 0.92)";
  context.fillRect(ox + 6, oy + SAFE_EXIT.height - 20, SAFE_EXIT.width - 12, 14);
  context.strokeStyle = PALETTE.emeraldBright;
  context.lineWidth = 1;
  context.strokeRect(ox + 6.5, oy + SAFE_EXIT.height - 19.5, SAFE_EXIT.width - 13, 13);

  context.fillStyle = "#ecfdf5";
  context.font = "700 10px Consolas, 'Courier New', monospace";
  context.textAlign = "center";
  context.textBaseline = "middle";
  context.fillText("SAFE EXIT", ox + SAFE_EXIT.width / 2, oy + SAFE_EXIT.height - 12);
}

/**
 * Draw the current animated frame of the blue player sprite from the sprite sheet.
 * @param {CanvasRenderingContext2D} context
 */
function drawPlayer(context) {
  if (!playerSpriteSheet) {
    return;
  }

  const row = DIRECTION_ROWS[player.facing] ?? 0;
  const col = player.animFrame;
  const sx = col * PLAYER_SPRITE_SIZE;
  const sy = row * PLAYER_SPRITE_SIZE;

  const dx = Math.round(player.x - (PLAYER_SPRITE_SIZE - player.width) / 2);
  const dy = Math.round(player.y - (PLAYER_SPRITE_SIZE - player.height) / 2 - 2);

  // Ground shadow directly beneath the operative's boots
  context.fillStyle = "rgba(5, 8, 14, 0.45)";
  context.fillRect(dx + 6, dy + PLAYER_SPRITE_SIZE - 5, PLAYER_SPRITE_SIZE - 12, 4);

  context.drawImage(
    playerSpriteSheet,
    sx,
    sy,
    PLAYER_SPRITE_SIZE,
    PLAYER_SPRITE_SIZE,
    dx,
    dy,
    PLAYER_SPRITE_SIZE,
    PLAYER_SPRITE_SIZE
  );
}

/**
 * Broad-phase AABB overlap test between two axis-aligned rectangles.
 * @param {{x:number, y:number, width:number, height:number}} a
 * @param {{x:number, y:number, width:number, height:number}} b
 * @returns {boolean}
 */
function rectsOverlap(a, b) {
  return (
    a.x < b.x + b.width &&
    a.x + a.width > b.x &&
    a.y < b.y + b.height &&
    a.y + a.height > b.y
  );
}

/**
 * Narrow-phase Circle-vs-Rectangle intersection test.
 * Returns minimum translation vector {pushX, pushY} or null if separated.
 * @param {{x:number, y:number, radius:number}} circle
 * @param {{x:number, y:number, width:number, height:number}} rect
 * @returns {{pushX:number, pushY:number}|null}
 */
function resolveCircleRect(circle, rect) {
  const closestX = Math.max(rect.x, Math.min(circle.x, rect.x + rect.width));
  const closestY = Math.max(rect.y, Math.min(circle.y, rect.y + rect.height));
  const dx = circle.x - closestX;
  const dy = circle.y - closestY;
  const distSq = dx * dx + dy * dy;

  if (distSq >= circle.radius * circle.radius) {
    return null;
  }

  if (distSq > COLLISION_EPSILON) {
    const dist = Math.sqrt(distSq);
    const overlap = circle.radius - dist;
    return {
      pushX: (dx / dist) * overlap,
      pushY: (dy / dist) * overlap
    };
  }

  // Fallback if circle center lies inside the rectangle: eject along shallowest face
  const toLeft = circle.x - rect.x;
  const toRight = rect.x + rect.width - circle.x;
  const toTop = circle.y - rect.y;
  const toBottom = rect.y + rect.height - circle.y;
  const minEdge = Math.min(toLeft, toRight, toTop, toBottom);

  if (minEdge === toLeft) return { pushX: -(toLeft + circle.radius), pushY: 0 };
  if (minEdge === toRight) return { pushX: toRight + circle.radius, pushY: 0 };
  if (minEdge === toTop) return { pushX: 0, pushY: -(toTop + circle.radius) };
  return { pushX: 0, pushY: toBottom + circle.radius };
}

/**
 * Narrow-phase Circle-vs-Circle intersection test.
 * Returns minimum translation vector {pushX, pushY} or null if separated.
 * @param {{x:number, y:number, radius:number}} c1
 * @param {{x:number, y:number, radius:number}} c2
 * @returns {{pushX:number, pushY:number}|null}
 */
function resolveCircleCircle(c1, c2) {
  const dx = c1.x - c2.x;
  const dy = c1.y - c2.y;
  const minDist = c1.radius + c2.radius;
  const distSq = dx * dx + dy * dy;

  if (distSq >= minDist * minDist) {
    return null;
  }

  if (distSq <= COLLISION_EPSILON) {
    return { pushX: 0, pushY: minDist };
  }

  const dist = Math.sqrt(distSq);
  const overlap = minDist - dist;
  return {
    pushX: (dx / dist) * overlap,
    pushY: (dy / dist) * overlap
  };
}

/**
 * Clamp a player circle strictly inside the interior building bounds.
 * @param {{x:number, y:number, radius:number}} circle
 */
function clampCircleToBuilding(circle) {
  circle.x = Math.max(
    BUILDING_BOUNDS.minX + circle.radius,
    Math.min(BUILDING_BOUNDS.maxX - circle.radius, circle.x)
  );
  circle.y = Math.max(
    BUILDING_BOUNDS.minY + circle.radius,
    Math.min(BUILDING_BOUNDS.maxY - circle.radius, circle.y)
  );
}

/**
 * Resolve collisions against building bounds, wall tiles, and nearby obstacles
 * using spatial grid lookup and iterative minimum-translation depenetration.
 */
function resolvePlayerCollisions() {
  const r = player.radius;
  const circle = {
    x: player.x + r,
    y: player.y + r,
    radius: r
  };
  const wallTileRect = { x: 0, y: 0, width: GRID_SIZE, height: GRID_SIZE };

  clampCircleToBuilding(circle);

  for (let iter = 0; iter < COLLISION_SOLVER_ITERATIONS; iter++) {
    let resolvedAny = false;

    const leftCol = Math.max(0, Math.floor((circle.x - r) / GRID_SIZE));
    const rightCol = Math.min(GRID_COLS - 1, Math.floor((circle.x + r) / GRID_SIZE));
    const topRow = Math.max(0, Math.floor((circle.y - r) / GRID_SIZE));
    const bottomRow = Math.min(GRID_ROWS - 1, Math.floor((circle.y + r) / GRID_SIZE));

    // 1. Player-to-wall collision (only the 1-4 tiles overlapping player bounds)
    for (let row = topRow; row <= bottomRow; row++) {
      for (let col = leftCol; col <= rightCol; col++) {
        if (getTile(col, row) !== TILE_TYPES.WALL) {
          continue;
        }
        wallTileRect.x = col * GRID_SIZE;
        wallTileRect.y = row * GRID_SIZE;
        const hit = resolveCircleRect(circle, wallTileRect);
        if (hit) {
          circle.x += hit.pushX;
          circle.y += hit.pushY;
          resolvedAny = true;
        }
      }
    }

    // 2. Player-to-obstacle collision (spatial grid broad-phase + shape narrow-phase)
    collisionQueryId += 1;
    const playerBox = {
      x: circle.x - r,
      y: circle.y - r,
      width: player.width,
      height: player.height
    };

    for (let row = topRow; row <= bottomRow; row++) {
      const gridRow = levelData.obstacleGrid[row];
      if (!gridRow) continue;

      for (let col = leftCol; col <= rightCol; col++) {
        const cellObstacles = gridRow[col];
        if (!cellObstacles) continue;

        for (let k = 0; k < cellObstacles.length; k++) {
          const obs = cellObstacles[k];
          if (!obs.solid || obs._lastQueryId === collisionQueryId) {
            continue;
          }
          obs._lastQueryId = collisionQueryId;

          // Broad-phase AABB rejection
          if (!rectsOverlap(playerBox, obs.hitbox)) {
            continue;
          }

          // Narrow-phase circle vs circle (round props) or circle vs rect (furniture/crates)
          const hit =
            obs.shape === "circle"
              ? resolveCircleCircle(circle, obs.circle)
              : resolveCircleRect(circle, obs.hitbox);

          if (hit) {
            circle.x += hit.pushX;
            circle.y += hit.pushY;
            playerBox.x = circle.x - r;
            playerBox.y = circle.y - r;
            resolvedAny = true;
          }
        }
      }
    }

    clampCircleToBuilding(circle);

    if (!resolvedAny) {
      break;
    }
  }

  player.x = circle.x - r;
  player.y = circle.y - r;
}

/**
 * Clamp and apply a new base movement speed for the player, syncing the UI.
 * @param {number} nextSpeed
 */
function setPlayerSpeed(nextSpeed) {
  const clamped = Math.max(
    MIN_PLAYER_SPEED,
    Math.min(MAX_PLAYER_SPEED, Math.round(nextSpeed / PLAYER_SPEED_STEP) * PLAYER_SPEED_STEP)
  );
  player.baseSpeed = clamped;

  if (hudElements.speedSlider) {
    hudElements.speedSlider.value = String(clamped);
  }
  if (hudElements.speedValue) {
    hudElements.speedValue.textContent = `${clamped} px/s`;
  }
}

/**
 * Adjust the player's base movement speed by a signed delta.
 * @param {number} delta
 */
function adjustPlayerSpeed(delta) {
  setPlayerSpeed(player.baseSpeed + delta);
}

/**
 * Linearly move a numeric value toward a target by at most maxDelta.
 * @param {number} current
 * @param {number} target
 * @param {number} maxDelta
 * @returns {number}
 */
function moveToward(current, target, maxDelta) {
  if (Math.abs(target - current) <= maxDelta) {
    return target;
  }
  return current + Math.sign(target - current) * maxDelta;
}

/**
 * Read normalized movement input vector and sneak state from pressedKeys.
 * @returns {{dirX: number, dirY: number, isSneaking: boolean}}
 */
function getMovementInput() {
  const up = pressedKeys.has("KeyW") || pressedKeys.has("ArrowUp");
  const down = pressedKeys.has("KeyS") || pressedKeys.has("ArrowDown");
  const left = pressedKeys.has("KeyA") || pressedKeys.has("ArrowLeft");
  const right = pressedKeys.has("KeyD") || pressedKeys.has("ArrowRight");
  const isSneaking = pressedKeys.has("ShiftLeft") || pressedKeys.has("ShiftRight");

  const rawX = (right ? 1 : 0) - (left ? 1 : 0);
  const rawY = (down ? 1 : 0) - (up ? 1 : 0);

  if (rawX === 0 && rawY === 0) {
    return { dirX: 0, dirY: 0, isSneaking };
  }

  // Normalize vector length so diagonal movement never exceeds cardinal speed
  const length = Math.hypot(rawX, rawY);
  return {
    dirX: rawX / length,
    dirY: rawY / length,
    isSneaking
  };
}

/**
 * Move the player in safe sub-steps while resolving wall/obstacle collisions
 * so the character slides smoothly along surfaces without tunneling or glitches.
 * @param {number} deltaX
 * @param {number} deltaY
 */
function movePlayerWithCollision(deltaX, deltaY) {
  const totalDist = Math.hypot(deltaX, deltaY);
  if (totalDist === 0) {
    resolvePlayerCollisions();
    return;
  }

  const steps = Math.max(1, Math.ceil(totalDist / MAX_COLLISION_STEP));
  const stepX = deltaX / steps;
  const stepY = deltaY / steps;

  for (let i = 0; i < steps; i++) {
    const prevX = player.x;
    const prevY = player.y;

    player.x += stepX;
    player.y += stepY;
    resolvePlayerCollisions();

    const actualX = player.x - prevX;
    const actualY = player.y - prevY;

    // Cancel velocity along an axis only if completely blocked on that axis
    if (Math.abs(stepX) > COLLISION_EPSILON && Math.abs(actualX) < Math.abs(stepX) * 0.1) {
      player.vx = 0;
    }
    if (Math.abs(stepY) > COLLISION_EPSILON && Math.abs(actualY) < Math.abs(stepY) * 0.1) {
      player.vy = 0;
    }
  }
}

/**
 * Update player velocity, delta-time position, facing, collision bounds, and animation.
 * @param {number} deltaSeconds
 */
function updatePlayer(deltaSeconds) {
  const { dirX, dirY, isSneaking } = getMovementInput();
  const hasInput = dirX !== 0 || dirY !== 0;

  player.isSneaking = isSneaking;
  const activeSpeed = isSneaking
    ? player.baseSpeed * player.sneakMultiplier
    : player.baseSpeed;

  const targetVx = dirX * activeSpeed;
  const targetVy = dirY * activeSpeed;
  const rate = (hasInput ? PLAYER_ACCELERATION : PLAYER_DECELERATION) * deltaSeconds;

  player.vx = moveToward(player.vx, targetVx, rate);
  player.vy = moveToward(player.vy, targetVy, rate);

  // Clamp combined velocity magnitude to activeSpeed so direction transitions never overshoot
  const currentSpeed = Math.hypot(player.vx, player.vy);
  if (currentSpeed > activeSpeed && currentSpeed > 0) {
    const scale = activeSpeed / currentSpeed;
    player.vx *= scale;
    player.vy *= scale;
  }

  movePlayerWithCollision(player.vx * deltaSeconds, player.vy * deltaSeconds);

  player.isMoving = hasInput || Math.hypot(player.vx, player.vy) > 5;

  if (hasInput) {
    if (Math.abs(dirX) >= Math.abs(dirY) && dirX !== 0) {
      player.facing = dirX > 0 ? "right" : "left";
    } else if (dirY !== 0) {
      player.facing = dirY > 0 ? "down" : "up";
    }
  }

  if (player.isMoving) {
    // Scale stride cadence proportionally to current movement speed
    const walkSequence = [2, 0, 3, 0];
    const effectiveSpeed = Math.max(60, Math.hypot(player.vx, player.vy));
    const stepDuration = Math.max(0.06, 19 / effectiveSpeed);
    player.animTimer += deltaSeconds;
    const stepIndex = Math.floor(player.animTimer / stepDuration) % walkSequence.length;
    player.animFrame = walkSequence[stepIndex];
  } else {
    player.animTimer += deltaSeconds;
    player.animFrame = Math.floor(player.animTimer / 0.45) % 2;
  }
}

/**
 * Handle keydown and keyup events while ignoring OS key auto-repeat.
 * @param {KeyboardEvent} event
 * @param {boolean} isPressed
 */
function handleKeyEvent(event, isPressed) {
  const { code } = event;

  // Prevent browser scrolling or range slider capture on arrow keys
  if (
    code === "ArrowUp" ||
    code === "ArrowDown" ||
    code === "ArrowLeft" ||
    code === "ArrowRight"
  ) {
    event.preventDefault();
    if (hudElements.speedSlider && document.activeElement === hudElements.speedSlider) {
      hudElements.speedSlider.blur();
    }
  }

  if (isPressed) {
    // Ignore repeated keydown events generated while a key is held down
    if (event.repeat) {
      return;
    }

    if (code === "Minus" || code === "NumpadSubtract" || code === "BracketLeft") {
      adjustPlayerSpeed(-PLAYER_SPEED_STEP);
      return;
    }
    if (code === "Equal" || code === "NumpadAdd" || code === "BracketRight") {
      adjustPlayerSpeed(PLAYER_SPEED_STEP);
      return;
    }

    pressedKeys.add(code);
  } else {
    pressedKeys.delete(code);
  }
}

/**
 * Reset held keys and residual velocity when window loses focus so movement never sticks.
 */
function clearInputState() {
  pressedKeys.clear();
  player.vx = 0;
  player.vy = 0;
}

/**
 * Attach keyboard, focus, and UI speed-slider listeners.
 */
function bindInputListeners() {
  window.addEventListener("keydown", (event) => handleKeyEvent(event, true));
  window.addEventListener("keyup", (event) => handleKeyEvent(event, false));
  window.addEventListener("blur", clearInputState);
  document.addEventListener("visibilitychange", () => {
    if (document.hidden) {
      clearInputState();
    }
  });

  if (hudElements.speedSlider) {
    hudElements.speedSlider.addEventListener("input", (event) => {
      setPlayerSpeed(Number(event.target.value));
    });
    hudElements.speedSlider.addEventListener("change", (event) => {
      event.target.blur();
    });
  }
}

/**
 * Update frame-by-frame timing, player movement, and animation state.
 * @param {number} deltaSeconds
 */
function update(deltaSeconds) {
  gameState.elapsedSeconds += deltaSeconds;
  gameState.pulseTime += deltaSeconds;
  updatePlayer(deltaSeconds);
  updateHUD();
}

/**
 * Render the complete single-screen 960x600 guarded building environment and player.
 * @param {CanvasRenderingContext2D} context
 */
function render(context) {
  context.imageSmoothingEnabled = false;
  context.clearRect(0, 0, CANVAS_WIDTH, CANVAS_HEIGHT);

  if (staticLayerCanvas) {
    context.drawImage(staticLayerCanvas, 0, 0);
  }

  drawPlayerStart(context, gameState.pulseTime);
  drawSafeExit(context, gameState.pulseTime);
  drawPlayer(context);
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
 * Populate obstacle shapes (rect/circle), collision bounds, and the spatial lookup grid.
 */
function buildLevelData() {
  levelData.obstacleGrid = Array.from({ length: GRID_ROWS }, () =>
    Array.from({ length: GRID_COLS }, () => [])
  );

  levelData.obstacles = LEVEL_OBSTACLES.map((obs) => {
    const x = obs.col * GRID_SIZE;
    const y = obs.row * GRID_SIZE;
    const width = obs.cols * GRID_SIZE;
    const height = obs.rows * GRID_SIZE;

    let shape = "rect";
    let hitbox = {
      x: x + 4,
      y: y + 4,
      width: width - 8,
      height: height - 6
    };
    let circle = null;

    if (obs.type === "plant") {
      shape = "circle";
      circle = {
        x: x + width / 2,
        y: y + height / 2,
        radius: 13
      };
      hitbox = {
        x: circle.x - circle.radius,
        y: circle.y - circle.radius,
        width: circle.radius * 2,
        height: circle.radius * 2
      };
    } else if (obs.type === "chair") {
      hitbox = {
        x: x + 8,
        y: y + 8,
        width: width - 16,
        height: height - 16
      };
    }

    const built = {
      ...obs,
      x,
      y,
      width,
      height,
      shape,
      hitbox,
      circle,
      solid: true,
      _lastQueryId: 0
    };

    const minCol = Math.max(0, Math.floor(hitbox.x / GRID_SIZE));
    const maxCol = Math.min(GRID_COLS - 1, Math.floor((hitbox.x + hitbox.width) / GRID_SIZE));
    const minRow = Math.max(0, Math.floor(hitbox.y / GRID_SIZE));
    const maxRow = Math.min(GRID_ROWS - 1, Math.floor((hitbox.y + hitbox.height) / GRID_SIZE));

    for (let r = minRow; r <= maxRow; r++) {
      for (let c = minCol; c <= maxCol; c++) {
        levelData.obstacleGrid[r][c].push(built);
      }
    }

    return built;
  });
}

/**
 * Entry point: locate DOM nodes, build level & sprite assets, bind input, and start loop.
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
  ctx.imageSmoothingEnabled = false;

  hudElements.buildStatus = document.getElementById("buildStatus");
  hudElements.status = document.getElementById("hudStatus");
  hudElements.objective = document.getElementById("hudObjective");
  hudElements.intel = document.getElementById("hudIntel");
  hudElements.timer = document.getElementById("hudTimer");
  hudElements.resolutionInfo = document.getElementById("resolutionInfo");
  hudElements.speedSlider = document.getElementById("speedSlider");
  hudElements.speedValue = document.getElementById("speedValue");

  if (hudElements.buildStatus) {
    hudElements.buildStatus.textContent = "Phase 5 \u2022 Sprite Collision";
  }

  buildLevelData();
  buildStaticLayer();
  buildPlayerSpriteSheet();
  bindInputListeners();
  setPlayerSpeed(DEFAULT_PLAYER_SPEED);
  resolvePlayerCollisions();
  updateHUD();

  console.info(
    `Safehouse Escape Phase 5 initialized (${CANVAS_WIDTH}x${CANVAS_HEIGHT}, ${levelData.obstacles.length} spatial-indexed obstacles).`
  );

  window.requestAnimationFrame(gameLoop);
}

window.addEventListener("DOMContentLoaded", init);
