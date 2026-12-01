"use strict";

/**
 * Safehouse Escape — Phase 2: Guarded Building Environment
 * Builds a single-screen 960x600 pixel-art 2D top-down building floor
 * with rooms, corridors, walls, obstacles, a player starting point,
 * and a green safe exit while preserving all Phase 1 HUD & loop features.
 */

const CANVAS_WIDTH = 960;
const CANVAS_HEIGHT = 600;
const GRID_SIZE = 40;
const GRID_COLS = CANVAS_WIDTH / GRID_SIZE; // 24
const GRID_ROWS = CANVAS_HEIGHT / GRID_SIZE; // 15
const PX = 2; // 2x2 screen pixels per art pixel (20x20 virtual pixels per 40x40 tile)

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
  playerStart: PLAYER_START,
  safeExit: SAFE_EXIT
};

const gameState = {
  phase: "Phase 2: Building Environment",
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
let staticLayerCanvas = null;

const hudElements = {
  buildStatus: null,
  status: null,
  objective: null,
  intel: null,
  timer: null,
  resolutionInfo: null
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
      // Top bevel & bottom edge
      px(context, ox, oy, 3, 3, 14, 2, PALETTE.woodLight);
      px(context, ox, oy, 3, 15, 14, 2, PALETTE.woodDark);
      // Inner recessed panel
      px(context, ox, oy, 5, 5, 10, 10, PALETTE.woodDark);
      px(context, ox, oy, 6, 6, 8, 8, PALETTE.woodGrain);
      // Diagonal pixel cross-brace
      for (let i = 0; i < 8; i++) {
        px(context, ox, oy, 6 + i, 6 + i, 2, 2, PALETTE.woodLight);
      }
      // Corner nails
      px(context, ox, oy, 4, 4, 1, 1, PALETTE.metalLight);
      px(context, ox, oy, 15, 4, 1, 1, PALETTE.metalLight);
      px(context, ox, oy, 4, 15, 1, 1, PALETTE.metalLight);
      px(context, ox, oy, 15, 15, 1, 1, PALETTE.metalLight);
      break;
    }

    case "box": {
      // Larger lower cardboard box
      px(context, ox, oy, 2, 4, 15, 14, PALETTE.outline);
      px(context, ox, oy, 3, 5, 13, 12, PALETTE.boxMid);
      px(context, ox, oy, 3, 5, 13, 2, PALETTE.boxLight);
      px(context, ox, oy, 3, 15, 13, 2, PALETTE.boxDark);
      px(context, ox, oy, 8, 5, 3, 12, PALETTE.boxTape);

      // Stacked smaller box on top-left corner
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
      // Tabletop wood grain
      px(context, ox, oy, margin + 3, 8, wPx - margin * 2 - 6, 1, PALETTE.woodGrain);
      px(context, ox, oy, margin + 5, 12, wPx - margin * 2 - 10, 1, PALETTE.woodGrain);

      // Tactical blueprint / mug details on multi-tile tables
      if (obs.cols >= 2) {
        px(context, ox, oy, 10, 6, 10, 7, PALETTE.outline);
        px(context, ox, oy, 11, 7, 8, 5, "#cbd5e1");
        px(context, ox, oy, 12, 8, 5, 1, PALETTE.cyanDark);
        px(context, ox, oy, 12, 10, 6, 1, PALETTE.cyanDark);
        // Coffee mug
        px(context, ox, oy, 26, 8, 4, 4, PALETTE.outline);
        px(context, ox, oy, 27, 9, 2, 2, "#e2e8f0");
      } else {
        // Small coffee cup / notepad on 1x1 table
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
      // Monitor & keyboard pixel art
      px(context, ox, oy, 5, 5, 8, 5, PALETTE.outline);
      px(context, ox, oy, 6, 6, 6, 3, PALETTE.cyan);
      px(context, ox, oy, 6, 11, 6, 2, PALETTE.outline);
      px(context, ox, oy, 7, 11, 4, 1, "#cbd5e1");
      // Paper folder
      px(context, ox, oy, 14, 7, 2, 5, PALETTE.amber);
      break;
    }

    case "sofa": {
      px(context, ox, oy, 2, 3, wPx - 4, hPx - 5, PALETTE.outline);
      // Backrest
      px(context, ox, oy, 3, 4, wPx - 6, 4, PALETTE.fabricDark);
      // Seat cushions
      px(context, ox, oy, 5, 8, wPx - 10, 8, PALETTE.fabricMid);
      px(context, ox, oy, 5, 8, wPx - 10, 2, PALETTE.fabricLight);
      // Cushion divider
      px(context, ox, oy, Math.floor(wPx / 2), 8, 1, 8, PALETTE.fabricDark);
      // Armrests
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
      // Drawer slits & status LEDs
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
      // Horizontal steel bars
      px(context, ox, oy, 3, 3, wPx - 6, 2, PALETTE.metalLight);
      px(context, ox, oy, 3, 9, wPx - 6, 1, PALETTE.metalMid);
      px(context, ox, oy, 3, 14, wPx - 6, 2, PALETTE.metalLight);
      // Stored crates/bins on shelf
      px(context, ox, oy, 5, 5, 7, 4, PALETTE.boxMid);
      px(context, ox, oy, 14, 5, 8, 4, PALETTE.woodMid);
      px(context, ox, oy, 24, 5, 9, 4, PALETTE.boxLight);
      px(context, ox, oy, 7, 10, 9, 4, PALETTE.woodLight);
      px(context, ox, oy, 20, 10, 11, 4, PALETTE.boxMid);
      break;
    }

    case "plant": {
      // Terracotta pot
      px(context, ox, oy, 5, 6, 10, 10, PALETTE.outline);
      px(context, ox, oy, 6, 7, 8, 8, "#7c2d12");
      // Stepped pixel foliage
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

  // 1. Draw all floor tiles first
  for (let row = 0; row < GRID_ROWS; row++) {
    for (let col = 0; col < GRID_COLS; col++) {
      const tile = getTile(col, row);
      if (tile !== TILE_TYPES.WALL) {
        drawFloorTile(sctx, col, row, tile);
      }
    }
  }

  // 2. Draw all wall tiles with 2.5D bevels and floor shadows
  for (let row = 0; row < GRID_ROWS; row++) {
    for (let col = 0; col < GRID_COLS; col++) {
      if (getTile(col, row) === TILE_TYPES.WALL) {
        drawWallTile(sctx, col, row);
      }
    }
  }

  // 3. Draw green extraction bulkhead on north wall
  drawExitBulkhead(sctx);

  // 4. Draw subtle floor stencils
  drawRoomLabels(sctx);

  // 5. Draw all static obstacles (tables, crates, boxes, furniture)
  for (const obs of levelData.obstacles) {
    drawObstacle(sctx, obs);
  }
}

/**
 * Draw the designated player starting point pad and pixel-art operative marker.
 * @param {CanvasRenderingContext2D} context
 * @param {number} pulseTime
 */
function drawPlayerStart(context, pulseTime) {
  const ox = PLAYER_START.x;
  const oy = PLAYER_START.y;
  const pulse = 0.55 + 0.45 * Math.sin(pulseTime * 3.5);

  // Tactical cyan insertion pad border (pixel corners)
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

  // Pixel-art top-down Operative marker centered on starting pad
  px(context, ox, oy, 6, 6, 8, 9, PALETTE.outline);
  px(context, ox, oy, 7, 8, 6, 6, "#1e3a5f"); // Tactical vest
  px(context, ox, oy, 7, 5, 6, 4, "#0f172a"); // Hood/helmet
  px(context, ox, oy, 8, 6, 4, 2, PALETTE.cyan); // Night-vision visor pixels

  // Crisp "START" tag just beneath the pad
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

  // Glowing green floor tint
  context.fillStyle = `rgba(16, 185, 129, ${(0.14 + 0.1 * pulse).toFixed(2)})`;
  context.fillRect(ox + 2, oy + 2, SAFE_EXIT.width - 4, SAFE_EXIT.height - 4);

  // Pixel-art green hazard dashed perimeter
  const borderColor = `rgba(52, 211, 153, ${(0.65 + 0.35 * pulse).toFixed(2)})`;
  for (let i = 1; i < wPx - 2; i += 4) {
    px(context, ox, oy, i, 1, 2, 1, borderColor);
    px(context, ox, oy, i, hPx - 2, 2, 1, borderColor);
  }
  for (let j = 1; j < hPx - 2; j += 4) {
    px(context, ox, oy, 1, j, 1, 2, borderColor);
    px(context, ox, oy, wPx - 2, j, 1, 2, borderColor);
  }

  // Animated upward pixel chevrons pointing toward extraction bulkhead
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

  // Crisp "SAFE EXIT" pixel badge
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
 * Update frame-by-frame timing and animation state.
 * @param {number} deltaSeconds
 */
function update(deltaSeconds) {
  gameState.elapsedSeconds += deltaSeconds;
  gameState.pulseTime += deltaSeconds;
  updateHUD();
}

/**
 * Render the complete single-screen 960x600 guarded building environment.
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
 * Populate pixel coordinates for all obstacles so future phases can reuse them.
 */
function buildLevelData() {
  levelData.obstacles = LEVEL_OBSTACLES.map((obs) => ({
    ...obs,
    x: obs.col * GRID_SIZE,
    y: obs.row * GRID_SIZE,
    width: obs.cols * GRID_SIZE,
    height: obs.rows * GRID_SIZE,
    solid: true
  }));
}

/**
 * Entry point: locate DOM nodes, build the Phase 2 level cache, and start the loop.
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

  if (hudElements.buildStatus) {
    hudElements.buildStatus.textContent = "Phase 2 \u2022 Building Environment";
  }

  buildLevelData();
  buildStaticLayer();
  updateHUD();

  console.info(
    `Safehouse Escape Phase 2 initialized (${CANVAS_WIDTH}x${CANVAS_HEIGHT}, ${levelData.obstacles.length} obstacles).`
  );

  window.requestAnimationFrame(gameLoop);
}

window.addEventListener("DOMContentLoaded", init);
