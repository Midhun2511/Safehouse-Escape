"use strict";

/**
 * Safehouse Escape — Phase 20: Final Game Build and Delivery
 * Preserves existing gameplay and includes directional sprite sheets, cached
 * building textures, camera animation, vision lighting, and escape/detection effects.
 */

const CANVAS_WIDTH = 960;
const CANVAS_HEIGHT = 600;
const GRID_SIZE = 40;
const GRID_COLS = CANVAS_WIDTH / GRID_SIZE; // 24
const GRID_ROWS = CANVAS_HEIGHT / GRID_SIZE; // 15
const PX = 2; // 2x2 screen pixels per art pixel

const CHARACTER_SPRITE_SIZE = 32; // 16x16 virtual pixels * PX
const PLAYER_HITBOX_SIZE = 22;
const PLAYER_RADIUS = PLAYER_HITBOX_SIZE / 2;
const GUARD_RADIUS = 12;
const GUARD_VISION_FOV = 0.62;
const CROUCH_SPEED_MULTIPLIER = 0.45;
const CROUCH_VISION_RANGE_MULTIPLIER = 0.7;
const HIDE_INTERACTION_RANGE = 58;
const HIDEABLE_OBSTACLE_TYPES = new Set([
  "crate",
  "box",
  "cabinet",
  "shelf",
  "desk",
  "table",
  "sofa",
  "chair"
]);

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

const STORAGE_KEY_PROGRESS = "safehouse_escape_phase6_progress_v1";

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

const DIRECTION_ANGLES = Object.freeze({
  right: 0,
  down: Math.PI / 2,
  left: Math.PI,
  up: -Math.PI / 2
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
  floorWear: "rgba(148, 163, 184, 0.12)",
  floorLight: "rgba(203, 213, 225, 0.09)",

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
  amber: "#f59e0b",
  red: "#ef4444",
  redBright: "#f87171",
  redDark: "#7f1d1d"
});

const PLAYER_SPRITE_THEME = Object.freeze({
  outline: "#071124",
  dark: "#123047",
  mid: "#1e6470",
  light: "#65b8c5",
  trim: "#278e9b",
  visor: "#a5f3fc",
  glint: "#ffffff",
  boot: "#0f172a",
  led: "#38bdf8",
  strap: "#0e3c50",
  pack: "#164e63",
  packLight: "#22a0aa",
  badge: "#d1fae5"
});

const GUARD_SPRITE_THEME = Object.freeze({
  outline: "#14080a",
  dark: "#7f1d1d",
  mid: "#dc2626",
  light: "#f87171",
  trim: "#991b1b",
  visor: "#fde047",
  glint: "#fef9c3",
  boot: "#111827",
  led: "#f59e0b",
  strap: "#5b1719",
  pack: "#7f1d1d",
  packLight: "#b91c1c",
  badge: "#fbbf24"
});

/**
 * Five playable level configurations with increasing guards, cameras, and hazards.
 */
const LEVEL_CONFIGS = [
  {
    id: 1,
    name: "Safehouse Training",
    subtitle: "2 Guards • Training Patrols",
    timeLimit: 90,
    map: [
      "########################",
      "#_______#..#~~~~~#=====#",
      "#_______....~~~~~.=====#",
      "#_______....~~~~~.=====#",
      "#_______#..#~~~~~#=====#",
      "#_______#..#~~~~~#=====#",
      "###..####..###..####..##",
      "#......................#",
      "#......................#",
      "###..####..##..#####..##",
      "#+++++++#..#,,,,,#_____#",
      "#+++++++....,,,,,._____#",
      "#+++++++....,,,,,._____#",
      "#+++++++#..#,,,,,#_____#",
      "########################"
    ],
    roomLabels: [
      { text: "STORAGE BAY", col: 1, row: 5 },
      { text: "SECURITY", col: 13, row: 5 },
      { text: "EXIT ZONE", col: 18, row: 4 },
      { text: "ENTRY BAY", col: 2, row: 10 },
      { text: "LOUNGE", col: 13, row: 10 },
      { text: "ARCHIVE", col: 18, row: 12 }
    ],
    obstacles: [
      { id: "l1_entry_crate", type: "crate", col: 1, row: 10, cols: 1, rows: 1, label: "Crate" },
      { id: "l1_entry_box", type: "box", col: 5, row: 10, cols: 1, rows: 1, label: "Boxes" },
      { id: "l1_entry_desk", type: "desk", col: 6, row: 10, cols: 1, rows: 1, label: "Desk" },
      { id: "l1_entry_plant", type: "plant", col: 1, row: 13, cols: 1, rows: 1, label: "Plant" },
      { id: "l1_entry_sofa", type: "sofa", col: 4, row: 13, cols: 2, rows: 1, label: "Sofa" },

      { id: "l1_stor_shelf", type: "shelf", col: 1, row: 1, cols: 2, rows: 1, label: "Shelf" },
      { id: "l1_stor_table", type: "table", col: 4, row: 1, cols: 2, rows: 1, label: "Table" },
      { id: "l1_stor_crate", type: "crate", col: 3, row: 3, cols: 1, rows: 1, label: "Crate" },
      { id: "l1_stor_box", type: "box", col: 4, row: 3, cols: 1, rows: 1, label: "Boxes" },

      { id: "l1_sec_cab", type: "cabinet", col: 12, row: 1, cols: 2, rows: 1, label: "Cabinet" },
      { id: "l1_sec_desk", type: "desk", col: 16, row: 1, cols: 1, rows: 1, label: "Terminal" },
      { id: "l1_sec_table", type: "table", col: 13, row: 3, cols: 2, rows: 1, label: "Table" },

      { id: "l1_lng_plant", type: "plant", col: 12, row: 10, cols: 1, rows: 1, label: "Plant" },
      { id: "l1_lng_table", type: "table", col: 14, row: 11, cols: 1, rows: 1, label: "Table" },
      { id: "l1_lng_sofa", type: "sofa", col: 13, row: 13, cols: 2, rows: 1, label: "Sofa" },

      { id: "l1_arch_cab", type: "cabinet", col: 22, row: 10, cols: 1, rows: 1, label: "Server Rack" },
      { id: "l1_arch_desk", type: "desk", col: 18, row: 13, cols: 1, rows: 1, label: "Desk" },
      { id: "l1_arch_crate", type: "crate", col: 22, row: 13, cols: 1, rows: 1, label: "Crate" },

      { id: "l1_exit_crate", type: "crate", col: 18, row: 5, cols: 1, rows: 1, label: "Crate" },
      { id: "l1_corr_crate", type: "crate", col: 6, row: 7, cols: 1, rows: 1, label: "Cover Crate" },
      { id: "l1_corr_box", type: "box", col: 15, row: 8, cols: 1, rows: 1, label: "Cover Box" }
    ],
    playerStart: { col: 2, row: 11 },
    safeExit: { col: 21, row: 1, cols: 2, rows: 2 },
    guards: [
      {
        id: "g1_corr",
        speed: 68,
        visionRange: 85,
        waitTime: 0.55,
        waypoints: [
          { col: 4, row: 8 },
          { col: 19, row: 8 }
        ]
      },
      {
        id: "g1_sec",
        speed: 70,
        visionRange: 85,
        waitTime: 0.55,
        waypoints: [
          { col: 12, row: 2 },
          { col: 15, row: 2 },
          { col: 15, row: 4 },
          { col: 12, row: 4 }
        ]
      }
    ],
    cameras: [],
    hazards: []
  },
  {
    id: 2,
    name: "High Security Escape",
    subtitle: "3 Guards • 2 Cameras • 2 Moving Hazards",
    timeLimit: 100,
    map: [
      "########################",
      "#____#....#~~~~~~#=====#",
      "#____..##..~~~~~~.=====#",
      "#____#....#~~~~~~#=====#",
      "###..####..##..###..####",
      "#......................#",
      "#..####..####..####..###",
      "#...............#......#",
      "###..####..####..####..#",
      "#......................#",
      "###..####..##..###..####",
      "#++++#....#,,,,,,#_____#",
      "#++++..##..,,,,,,._____#",
      "#++++#....#,,,,,,#_____#",
      "########################"
    ],
    roomLabels: [
      { text: "STORAGE", col: 1, row: 1 },
      { text: "SECURITY", col: 11, row: 1 },
      { text: "EXIT ZONE", col: 18, row: 3 },
      { text: "ENTRY BAY", col: 1, row: 11 },
      { text: "LOUNGE", col: 11, row: 13 },
      { text: "ARCHIVE", col: 18, row: 13 }
    ],
    obstacles: [
      { id: "l2_ent_plant", type: "plant", col: 1, row: 13, cols: 1, rows: 1, label: "Plant" },
      { id: "l2_ent_crate", type: "crate", col: 4, row: 11, cols: 1, rows: 1, label: "Crate" },

      { id: "l2_stor_shelf", type: "shelf", col: 1, row: 3, cols: 2, rows: 1, label: "Shelf" },
      { id: "l2_stor_box", type: "box", col: 4, row: 1, cols: 1, rows: 1, label: "Boxes" },

      { id: "l2_sec_table", type: "table", col: 13, row: 2, cols: 2, rows: 1, label: "Table" },
      { id: "l2_sec_desk", type: "desk", col: 16, row: 1, cols: 1, rows: 1, label: "Terminal" },

      { id: "l2_lng_sofa", type: "sofa", col: 13, row: 11, cols: 2, rows: 1, label: "Sofa" },
      { id: "l2_lng_chair", type: "chair", col: 11, row: 13, cols: 1, rows: 1, label: "Chair" },

      { id: "l2_arch_cab", type: "cabinet", col: 22, row: 11, cols: 1, rows: 1, label: "Server Rack" },
      { id: "l2_arch_crate", type: "crate", col: 19, row: 13, cols: 1, rows: 1, label: "Crate" },

      { id: "l2_c_box1", type: "box", col: 6, row: 5, cols: 1, rows: 1, label: "Cover Box" },
      { id: "l2_c_crate1", type: "crate", col: 15, row: 7, cols: 1, rows: 1, label: "Cover Crate" },
      { id: "l2_c_box2", type: "box", col: 11, row: 9, cols: 1, rows: 1, label: "Cover Box" },
      { id: "l2_west_cover", type: "crate", col: 2, row: 8, cols: 1, rows: 1, label: "West Cover Crate" },
      { id: "l2_east_checkpoint", type: "cabinet", col: 18, row: 9, cols: 1, rows: 1, label: "Checkpoint Cabinet" },
      { id: "l2_exit_box", type: "box", col: 18, row: 1, cols: 1, rows: 1, label: "Boxes" }
    ],
    playerStart: { col: 2, row: 12 },
    safeExit: { col: 21, row: 1, cols: 2, rows: 2 },
    guards: [
      {
        id: "g2_low",
        speed: 104,
        visionRange: 105,
        waitTime: 0.35,
        waypoints: [
          { col: 2, row: 9 },
          { col: 21, row: 9 }
        ]
      },
      {
        id: "g2_mid",
        speed: 112,
        visionRange: 105,
        waitTime: 0.3,
        waypoints: [
          { col: 21, row: 7 },
          { col: 2, row: 7 }
        ]
      },
      {
        id: "g2_high",
        speed: 116,
        visionRange: 110,
        waitTime: 0.35,
        waypoints: [
          { col: 4, row: 5 },
          { col: 20, row: 5 }
        ]
      }
    ],
    cameras: [
      {
        id: "cam2_west",
        col: 8.5,
        row: 5.5,
        baseAngle: Math.PI / 2,
        sweepAngle: 0.85,
        sweepSpeed: 1.1,
        range: 175,
        fov: 0.52
      },
      {
        id: "cam2_east",
        col: 16.5,
        row: 5.5,
        baseAngle: Math.PI / 2,
        sweepAngle: 0.85,
        sweepSpeed: 1.2,
        range: 175,
        fov: 0.52
      }
    ],
    hazards: [
      {
        id: "haz2_horizontal",
        speed: 116,
        radius: 12,
        waypoints: [
          { col: 4, row: 7 },
          { col: 13, row: 7 }
        ]
      },
      {
        id: "haz2_vertical",
        speed: 96,
        radius: 12,
        waypoints: [
          { col: 4, row: 9 },
          { col: 4, row: 7 }
        ]
      }
    ]
  },
  {
    id: 3,
    name: "Security Control Center",
    subtitle: "3 Guards • 3 Cameras • Multiple Rooms",
    timeLimit: 110,
    map: [
      "########################",
      "#____#~~~~#~~~~~~#=====#",
      "#____..~~..~~~~~~.=====#",
      "#____#~~~~#~~~~~~#=====#",
      "###..#....#..##..#..####",
      "#......................#",
      "#..##..~~..~~~~..~~..###",
      "#......~~..~~~~..~~....#",
      "#..##..~~..~~~~..~~..###",
      "#......................#",
      "####..#....##..#..##..##",
      "#+++++#,,,,,,,,#_______#",
      "#+++++..,,,,,,,._______#",
      "#+++++#,,,,,,,,#_______#",
      "########################"
    ],
    roomLabels: [
      { text: "VAULT", col: 1, row: 1 },
      { text: "MONITORING", col: 11, row: 1 },
      { text: "EXIT ZONE", col: 18, row: 3 },
      { text: "ENTRY BAY", col: 1, row: 11 },
      { text: "LOUNGE", col: 10, row: 13 },
      { text: "ARCHIVE", col: 18, row: 13 }
    ],
    obstacles: [
      { id: "l3_ent_crate", type: "crate", col: 1, row: 13, cols: 1, rows: 1, label: "Crate" },
      { id: "l3_ent_desk", type: "desk", col: 5, row: 11, cols: 1, rows: 1, label: "Desk" },
      { id: "l3_lng_sofa", type: "sofa", col: 11, row: 13, cols: 2, rows: 1, label: "Sofa" },
      { id: "l3_lng_plant", type: "plant", col: 7, row: 11, cols: 1, rows: 1, label: "Plant" },

      { id: "l3_hub_cab1", type: "cabinet", col: 7, row: 7, cols: 1, rows: 1, label: "Server Rack" },
      { id: "l3_hub_cab2", type: "cabinet", col: 12, row: 7, cols: 1, rows: 1, label: "Server Rack" },
      { id: "l3_hub_crate", type: "crate", col: 17, row: 7, cols: 1, rows: 1, label: "Cover Crate" },
      { id: "l3_hub_box", type: "box", col: 14, row: 6, cols: 1, rows: 1, label: "Cover Box" },

      { id: "l3_stor_shelf", type: "shelf", col: 1, row: 1, cols: 2, rows: 1, label: "Shelf" },
      { id: "l3_sec_table", type: "table", col: 13, row: 2, cols: 2, rows: 1, label: "Console Table" },
      { id: "l3_arch_cab", type: "cabinet", col: 22, row: 11, cols: 1, rows: 1, label: "Server Rack" },
      { id: "l3_arch_desk", type: "desk", col: 18, row: 13, cols: 1, rows: 1, label: "Desk" },
      { id: "l3_exit_box", type: "box", col: 18, row: 1, cols: 1, rows: 1, label: "Boxes" }
    ],
    playerStart: { col: 2, row: 12 },
    safeExit: { col: 21, row: 1, cols: 2, rows: 2 },
    guards: [
      {
        id: "g3_west",
        speed: 96,
        visionRange: 105,
        waitTime: 0.35,
        waypoints: [
          { col: 1, row: 5 },
          { col: 1, row: 9 },
          { col: 5, row: 9 },
          { col: 5, row: 5 }
        ]
      },
      {
        id: "g3_south",
        speed: 102,
        visionRange: 110,
        waitTime: 0.3,
        waypoints: [
          { col: 6, row: 9 },
          { col: 21, row: 9 }
        ]
      },
      {
        id: "g3_north",
        speed: 108,
        visionRange: 110,
        waitTime: 0.35,
        waypoints: [
          { col: 19, row: 5 },
          { col: 6, row: 5 }
        ]
      }
    ],
    cameras: [
      {
        id: "cam3_hub",
        col: 13.5,
        row: 5.2,
        baseAngle: Math.PI / 2,
        sweepAngle: 0.85,
        sweepSpeed: 1.1,
        range: 175,
        fov: 0.5
      },
      {
        id: "cam3_east",
        col: 22.8,
        row: 5.2,
        baseAngle: Math.PI * 0.78,
        sweepAngle: 0.65,
        sweepSpeed: 1.2,
        range: 170,
        fov: 0.46
      },
      {
        id: "cam3_west",
        col: 1.5,
        row: 5.2,
        baseAngle: Math.PI / 2,
        sweepAngle: 0.7,
        sweepSpeed: 1.15,
        range: 160,
        fov: 0.46
      }
    ],
    hazards: []
  },
  {
    id: 4,
    name: "Dangerous Warehouse",
    subtitle: "4 Guards • 3 Cameras • 3 Hazards",
    timeLimit: 120,
    map: [
      "########################",
      "#________________#=====#",
      "#________________.=====#",
      "#__##__##__##__##.=====#",
      "#________________#=====#",
      "#________________#..####",
      "###..####..####..#.....#",
      "#......................#",
      "#....####..####..#..####",
      "#________________#_____#",
      "#________________._____#",
      "#+++#__##__##__##._____#",
      "#+++.____________._____#",
      "#+++#____________#_____#",
      "########################"
    ],
    roomLabels: [
      { text: "NORTH BAY", col: 1, row: 1 },
      { text: "EXIT ZONE", col: 18, row: 4 },
      { text: "ENTRY", col: 1, row: 11 },
      { text: "SOUTH BAY", col: 6, row: 13 },
      { text: "LOADING", col: 18, row: 13 }
    ],
    obstacles: [
      { id: "l4_ent_crate", type: "crate", col: 1, row: 13, cols: 1, rows: 1, label: "Crate" },
      { id: "l4_bay_shelf", type: "shelf", col: 1, row: 1, cols: 2, rows: 1, label: "Shelf" },
      { id: "l4_bay_table", type: "table", col: 9, row: 1, cols: 2, rows: 1, label: "Work Table" },
      { id: "l4_bay_box1", type: "box", col: 15, row: 1, cols: 1, rows: 1, label: "Boxes" },
      { id: "l4_bay_crate1", type: "crate", col: 6, row: 3, cols: 1, rows: 1, label: "Crate" },
      { id: "l4_bay_box2", type: "box", col: 12, row: 5, cols: 1, rows: 1, label: "Boxes" },

      { id: "l4_s_crate1", type: "crate", col: 6, row: 9, cols: 1, rows: 1, label: "Crate" },
      { id: "l4_s_box1", type: "box", col: 12, row: 12, cols: 1, rows: 1, label: "Boxes" },
      { id: "l4_s_plant", type: "plant", col: 16, row: 13, cols: 1, rows: 1, label: "Plant" },

      { id: "l4_e_desk", type: "desk", col: 22, row: 9, cols: 1, rows: 1, label: "Desk" },
      { id: "l4_e_crate", type: "crate", col: 22, row: 13, cols: 1, rows: 1, label: "Crate" },
      { id: "l4_exit_box", type: "box", col: 18, row: 1, cols: 1, rows: 1, label: "Boxes" }
    ],
    playerStart: { col: 2, row: 12 },
    safeExit: { col: 21, row: 1, cols: 2, rows: 2 },
    guards: [
      {
        id: "g4_south",
        speed: 108,
        visionRange: 110,
        waitTime: 0.25,
        waypoints: [
          { col: 5, row: 10 },
          { col: 15, row: 10 },
          { col: 15, row: 13 },
          { col: 5, row: 13 }
        ]
      },
      {
        id: "g4_corr",
        speed: 120,
        visionRange: 115,
        waitTime: 0.25,
        waypoints: [
          { col: 2, row: 7 },
          { col: 21, row: 7 }
        ]
      },
      {
        id: "g4_nw",
        speed: 114,
        visionRange: 110,
        waitTime: 0.25,
        waypoints: [
          { col: 2, row: 2 },
          { col: 10, row: 2 },
          { col: 10, row: 5 },
          { col: 2, row: 5 }
        ]
      },
      {
        id: "g4_ne",
        speed: 116,
        visionRange: 110,
        waitTime: 0.25,
        waypoints: [
          { col: 15, row: 2 },
          { col: 15, row: 5 },
          { col: 11, row: 5 },
          { col: 11, row: 2 }
        ]
      }
    ],
    cameras: [
      {
        id: "cam4_north",
        col: 10.5,
        row: 5.5,
        baseAngle: Math.PI / 2,
        sweepAngle: 0.8,
        sweepSpeed: 1.2,
        range: 170,
        fov: 0.48
      },
      {
        id: "cam4_center",
        col: 10.5,
        row: 8.5,
        baseAngle: -Math.PI / 2,
        sweepAngle: 0.7,
        sweepSpeed: 1.25,
        range: 160,
        fov: 0.48
      },
      {
        id: "cam4_east",
        col: 20.5,
        row: 7.5,
        baseAngle: Math.PI / 2,
        sweepAngle: 0.75,
        sweepSpeed: 1.15,
        range: 165,
        fov: 0.46
      }
    ],
    hazards: [
      {
        id: "haz4_east",
        speed: 122,
        radius: 12,
        waypoints: [
          { col: 18, row: 6 },
          { col: 18, row: 13 }
        ]
      },
      {
        id: "haz4_north",
        speed: 126,
        radius: 12,
        waypoints: [
          { col: 1, row: 4 },
          { col: 16, row: 4 }
        ]
      },
      {
        id: "haz4_west",
        speed: 112,
        radius: 12,
        waypoints: [
          { col: 3, row: 6 },
          { col: 3, row: 13 }
        ]
      }
    ]
  },
  {
    id: 5,
    name: "Final Escape Mission",
    subtitle: "5 Guards • 4 Cameras • 4 Hazards",
    timeLimit: 150,
    map: [
      "########################",
      "#~~~~~#....#~~~~~#=====#",
      "#~~~~~..##..~~~~~.=====#",
      "#~~~~~#....#~~~~~#=====#",
      "###..##....##..###..####",
      "#......................#",
      "#..##..~~~~..##..#.....#",
      "#......~~~~......#..#..#",
      "#..##..~~~~..##..#.....#",
      "#......................#",
      "###..####..####..###..##",
      "#+++++#,,,,,,#_________#",
      "#+++++..,,,,,._________#",
      "#+++++#,,,,,,#_________#",
      "########################"
    ],
    roomLabels: [
      { text: "NW VAULT", col: 1, row: 1 },
      { text: "CMD VAULT", col: 12, row: 1 },
      { text: "EXIT ZONE", col: 18, row: 3 },
      { text: "ENTRY", col: 1, row: 11 },
      { text: "LOUNGE", col: 7, row: 13 },
      { text: "ARMORY", col: 18, row: 13 }
    ],
    obstacles: [
      { id: "l5_ent_crate", type: "crate", col: 1, row: 13, cols: 1, rows: 1, label: "Crate" },
      { id: "l5_lng_table", type: "table", col: 9, row: 11, cols: 2, rows: 1, label: "Table" },
      { id: "l5_lng_sofa", type: "sofa", col: 10, row: 13, cols: 2, rows: 1, label: "Sofa" },

      { id: "l5_arm_shelf", type: "shelf", col: 20, row: 11, cols: 2, rows: 1, label: "Shelf" },
      { id: "l5_arm_crate", type: "crate", col: 15, row: 13, cols: 1, rows: 1, label: "Crate" },
      { id: "l5_arm_box", type: "box", col: 22, row: 13, cols: 1, rows: 1, label: "Boxes" },

      { id: "l5_nw_cab", type: "cabinet", col: 1, row: 1, cols: 2, rows: 1, label: "Cabinet" },
      { id: "l5_cmd_desk", type: "desk", col: 16, row: 1, cols: 1, rows: 1, label: "Terminal" },
      { id: "l5_cmd_crate", type: "crate", col: 12, row: 3, cols: 1, rows: 1, label: "Crate" },

      { id: "l5_mid_cab1", type: "cabinet", col: 7, row: 7, cols: 1, rows: 1, label: "Server Rack" },
      { id: "l5_mid_cab2", type: "cabinet", col: 10, row: 7, cols: 1, rows: 1, label: "Server Rack" },
      { id: "l5_mid_box", type: "box", col: 13, row: 7, cols: 1, rows: 1, label: "Cover Box" },
      { id: "l5_exit_crate", type: "crate", col: 18, row: 1, cols: 1, rows: 1, label: "Cover Crate" }
    ],
    playerStart: { col: 2, row: 12 },
    safeExit: { col: 21, row: 1, cols: 2, rows: 2 },
    guards: [
      {
        id: "g5_south",
        speed: 118,
        visionRange: 115,
        waitTime: 0.25,
        waypoints: [
          { col: 17, row: 13 },
          { col: 21, row: 13 }
        ]
      },
      {
        id: "g5_corr_low",
        speed: 124,
        visionRange: 115,
        waitTime: 0.25,
        waypoints: [
          { col: 2, row: 9 },
          { col: 21, row: 9 }
        ]
      },
      {
        id: "g5_corr_high",
        speed: 128,
        visionRange: 115,
        waitTime: 0.25,
        waypoints: [
          { col: 21, row: 5 },
          { col: 2, row: 5 }
        ]
      },
      {
        id: "g5_nw",
        speed: 116,
        visionRange: 110,
        waitTime: 0.25,
        waypoints: [
          { col: 1, row: 2 },
          { col: 5, row: 2 },
          { col: 5, row: 3 },
          { col: 1, row: 3 }
        ]
      },
      {
        id: "g5_nc",
        speed: 120,
        visionRange: 110,
        waitTime: 0.25,
        waypoints: [
          { col: 13, row: 1 },
          { col: 16, row: 1 },
          { col: 16, row: 3 },
          { col: 13, row: 3 }
        ]
      }
    ],
    cameras: [
      {
        id: "cam5_west",
        col: 1.2,
        row: 6.2,
        baseAngle: Math.PI * 0.28,
        sweepAngle: 0.5,
        sweepSpeed: 1.15,
        range: 150,
        fov: 0.45
      },
      {
        id: "cam5_center",
        col: 11.5,
        row: 5.2,
        baseAngle: Math.PI * 0.5,
        sweepAngle: 0.75,
        sweepSpeed: 1.25,
        range: 165,
        fov: 0.48
      },
      {
        id: "cam5_east",
        col: 22.8,
        row: 5.2,
        baseAngle: Math.PI * 0.78,
        sweepAngle: 0.58,
        sweepSpeed: 1.2,
        range: 165,
        fov: 0.46
      },
      {
        id: "cam5_north",
        col: 9.5,
        row: 3.5,
        baseAngle: Math.PI / 2,
        sweepAngle: 0.72,
        sweepSpeed: 1.15,
        range: 160,
        fov: 0.48
      }
    ],
    hazards: [
      {
        id: "haz5_w",
        speed: 118,
        radius: 12,
        waypoints: [
          { col: 5, row: 5 },
          { col: 5, row: 9 }
        ]
      },
      {
        id: "haz5_e",
        speed: 124,
        radius: 12,
        waypoints: [
          { col: 16, row: 9 },
          { col: 16, row: 5 }
        ]
      },
      {
        id: "haz5_exit",
        speed: 115,
        radius: 12,
        waypoints: [
          { col: 18, row: 6 },
          { col: 22, row: 6 }
        ]
      },
      {
        id: "haz5_center",
        speed: 110,
        radius: 12,
        waypoints: [
          { col: 6, row: 9 },
          { col: 14, row: 9 }
        ]
      }
    ]
  }
];

const levelData = {
  cols: GRID_COLS,
  rows: GRID_ROWS,
  tileSize: GRID_SIZE,
  config: LEVEL_CONFIGS[0],
  map: LEVEL_CONFIGS[0].map,
  obstacles: [],
  obstacleGrid: [],
  playerStart: { x: 0, y: 0, width: GRID_SIZE, height: GRID_SIZE, col: 2, row: 11 },
  safeExit: { x: 0, y: 0, width: 80, height: 80, col: 21, row: 1, cols: 2, rows: 2 },
  guards: [],
  cameras: [],
  hazards: []
};

const gameState = {
  phase: "Phase 20: Final Game Build and Delivery",
  currentLevelIndex: 0,
  unlockedLevel: 1,
  completedLevels: new Set(),
  levelBestScores: {},
  totalScore: 0,
  timeRemaining: 90,
  playState: "READY", // "READY" | "PLAYING" | "PAUSED" | "LEVEL_COMPLETE" | "GAME_OVER" | "VICTORY"
  missionMessage: "",
  detectionLevel: 0, // 0..1 guard/camera proximity awareness
  detectionStatus: "UNDETECTED",
  cameraStatus: "NO CAMERAS",
  elapsedSeconds: 0,
  lastTimestamp: 0,
  pulseTime: 0,
  detectionFlash: 0,
  escapePulse: 0
};

// Track distinct physical key codes so OS key-repeat or multi-key combos never cause bugs
const pressedKeys = new Set();
const MOVEMENT_KEY_CODES = new Set([
  "KeyW",
  "KeyA",
  "KeyS",
  "KeyD",
  "ArrowUp",
  "ArrowDown",
  "ArrowLeft",
  "ArrowRight"
]);

const player = {
  x: 0,
  y: 0,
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
  isCrouching: false,
  isHidden: false,
  hideObjectId: null,
  animTimer: 0,
  animFrame: 0
};

let canvas = null;
let ctx = null;
let staticLayerCanvas = null;
let playerSpriteSheet = null;
let guardSpriteSheet = null;
let collisionQueryId = 0;

const hudElements = {
  buildStatus: null,
  tutorialHint: null,
  missionBanner: null,
  mission: null,
  level: null,
  status: null,
  detection: null,
  camera: null,
  stealth: null,
  hiding: null,
  score: null,
  timer: null,
  btnPause: null,
  btnMainMenu: null,
  resolutionInfo: null,
  speedSlider: null,
  speedValue: null,
  levelButtons: [],
  btnRestartLevel: null,
  overlay: null,
  overlayCard: null,
  overlayBadge: null,
  overlayTitle: null,
  overlayMessage: null,
  overlayStats: null,
  btnNextLevel: null,
  btnOverlayRestart: null,
  pauseOverlay: null,
  btnResume: null,
  btnPauseRestart: null,
  btnPauseMainMenu: null,
  mainMenuOverlay: null,
  menuHome: null,
  menuLevelSelection: null,
  menuInstructions: null,
  btnPlayGame: null,
  btnOpenLevelSelection: null,
  btnOpenInstructions: null,
  btnLevelsBack: null,
  btnInstructionsBack: null,
  menuLevelButtons: [],
  audioVolumeSlider: null,
  audioVolumeValue: null,
  btnAudioMute: null,
  menuAudioVolumeSlider: null,
  menuAudioVolumeValue: null,
  btnMenuAudioMute: null
};

const audioState = {
  context: null,
  masterGain: null,
  musicGain: null,
  sfxGain: null,
  musicTimerId: null,
  musicNoteIndex: 0,
  masterVolume: 0.4,
  muted: false,
  unavailable: false,
  playerFootstepTimer: 0,
  guardFootstepTimer: 0,
  lastAlarmAt: -Infinity
};

/**
 * Create the shared Web Audio graph after the first user gesture.
 * @returns {AudioContext|null}
 */
function getAudioContext() {
  if (audioState.context || audioState.unavailable) return audioState.context;

  const AudioContextConstructor = window.AudioContext || window.webkitAudioContext;
  if (!AudioContextConstructor) {
    audioState.unavailable = true;
    console.error("Audio initialization failed: this browser does not support the Web Audio API.");
    updateAudioControls();
    return null;
  }

  try {
    const context = new AudioContextConstructor();
    const masterGain = context.createGain();
    const musicGain = context.createGain();
    const sfxGain = context.createGain();

    masterGain.gain.value = audioState.muted ? 0 : audioState.masterVolume;
    musicGain.gain.value = 0.62;
    sfxGain.gain.value = 1;
    musicGain.connect(masterGain);
    sfxGain.connect(masterGain);
    masterGain.connect(context.destination);

    audioState.context = context;
    audioState.masterGain = masterGain;
    audioState.musicGain = musicGain;
    audioState.sfxGain = sfxGain;
    return context;
  } catch (error) {
    audioState.unavailable = true;
    console.error("Audio initialization failed while creating the Web Audio graph.", error);
    updateAudioControls();
    return null;
  }
}

/**
 * Keep the audio controls synchronized with the current master volume and mute state.
 */
function updateAudioControls() {
  const volumeText = `${Math.round(audioState.masterVolume * 100)}%`;
  for (const slider of [hudElements.audioVolumeSlider, hudElements.menuAudioVolumeSlider]) {
    if (!slider) continue;
    slider.value = String(Math.round(audioState.masterVolume * 100));
    slider.disabled = audioState.unavailable;
  }
  for (const value of [hudElements.audioVolumeValue, hudElements.menuAudioVolumeValue]) {
    if (value) value.textContent = volumeText;
  }
  for (const button of [hudElements.btnAudioMute, hudElements.btnMenuAudioMute]) {
    if (!button) continue;
    button.textContent = audioState.muted ? "Unmute" : "Mute";
    button.setAttribute("aria-pressed", String(audioState.muted));
    button.title = audioState.muted ? "Unmute game audio" : "Mute game audio";
    button.disabled = audioState.unavailable;
  }
}

/**
 * Unlock audio playback from a browser-approved user gesture and start the original music loop.
 */
function activateAudio() {
  const context = getAudioContext();
  if (!context) return;

  if (context.state === "suspended") {
    context.resume()
      .then(startBackgroundMusic)
      .catch((error) => console.error("Audio playback could not be resumed.", error));
  } else {
    startBackgroundMusic();
  }
}

function startBackgroundMusic() {
  const context = audioState.context;
  if (!context || !audioState.musicGain || audioState.musicTimerId !== null) return;

  const addDrone = (frequency, amplitude) => {
    const oscillator = context.createOscillator();
    const gain = context.createGain();
    oscillator.type = "sine";
    oscillator.frequency.value = frequency;
    gain.gain.value = amplitude;
    oscillator.connect(gain);
    gain.connect(audioState.musicGain);
    oscillator.start();
  };
  addDrone(55, 0.12);
  addDrone(82.41, 0.045);

  const notes = [110, 0, 164.81, 0, 146.83, 0, 130.81, 0, 196, 0, 164.81, 0, 146.83, 0, 130.81, 0];
  const playNextNote = () => {
    const frequency = notes[audioState.musicNoteIndex % notes.length];
    audioState.musicNoteIndex += 1;
    if (frequency > 0) {
      playTone(frequency, 0.42, "triangle", 0.045, 0, audioState.musicGain);
    }
  };

  playNextNote();
  audioState.musicTimerId = window.setInterval(playNextNote, 650);
}

/**
 * Schedule one enveloped oscillator tone through the requested audio bus.
 * @param {number} frequency
 * @param {number} duration
 * @param {OscillatorType} waveform
 * @param {number} amplitude
 * @param {number} delay
 * @param {GainNode|null} destination
 */
function playTone(
  frequency,
  duration,
  waveform = "sine",
  amplitude = 0.1,
  delay = 0,
  destination = audioState.sfxGain
) {
  const context = audioState.context;
  if (!context || !destination || audioState.muted) return;

  const oscillator = context.createOscillator();
  const envelope = context.createGain();
  const startAt = context.currentTime + delay;
  const endAt = startAt + duration;

  oscillator.type = waveform;
  oscillator.frequency.setValueAtTime(frequency, startAt);
  envelope.gain.setValueAtTime(0.0001, startAt);
  envelope.gain.exponentialRampToValueAtTime(Math.max(0.0002, amplitude), startAt + 0.015);
  envelope.gain.exponentialRampToValueAtTime(0.0001, endAt);
  oscillator.connect(envelope);
  envelope.connect(destination);
  oscillator.start(startAt);
  oscillator.stop(endAt + 0.02);
}

function playButtonSound() {
  playTone(680, 0.065, "sine", 0.07);
}

function playDetectionAlarm() {
  const context = audioState.context;
  if (!context || context.currentTime - audioState.lastAlarmAt < 1.1) return;
  audioState.lastAlarmAt = context.currentTime;
  playTone(880, 0.16, "square", 0.09);
  playTone(660, 0.2, "square", 0.09, 0.18);
  playTone(880, 0.16, "square", 0.09, 0.42);
}

function playEscapeSuccessSound() {
  playTone(523.25, 0.18, "triangle", 0.12);
  playTone(659.25, 0.18, "triangle", 0.12, 0.16);
  playTone(783.99, 0.3, "triangle", 0.13, 0.32);
}

function playFailureSound() {
  playTone(392, 0.22, "sawtooth", 0.11);
  playTone(293.66, 0.34, "sawtooth", 0.1, 0.2);
}

function playFootstepSound(isGuard, quiet = false, loudness = 1) {
  const context = audioState.context;
  if (!context || !audioState.sfxGain || audioState.muted) return;

  const sampleCount = Math.floor(context.sampleRate * 0.075);
  const buffer = context.createBuffer(1, sampleCount, context.sampleRate);
  const samples = buffer.getChannelData(0);
  for (let i = 0; i < sampleCount; i++) {
    samples[i] = (Math.random() * 2 - 1) * (1 - i / sampleCount);
  }

  const source = context.createBufferSource();
  const filter = context.createBiquadFilter();
  const envelope = context.createGain();
  const startAt = context.currentTime;
  const volume = (isGuard ? 0.11 : quiet ? 0.045 : 0.085) * loudness;

  filter.type = "lowpass";
  filter.frequency.value = isGuard ? 360 : 900;
  envelope.gain.setValueAtTime(Math.max(0.0001, volume), startAt);
  envelope.gain.exponentialRampToValueAtTime(0.0001, startAt + 0.075);
  source.buffer = buffer;
  source.connect(filter);
  filter.connect(envelope);
  envelope.connect(audioState.sfxGain);
  source.start(startAt);
  source.stop(startAt + 0.08);
}

function updateFootstepAudio(deltaSeconds) {
  if (player.isMoving && !player.isHidden) {
    audioState.playerFootstepTimer += deltaSeconds;
    const interval = player.isSneaking || player.isCrouching ? 0.52 : 0.36;
    if (audioState.playerFootstepTimer >= interval) {
      audioState.playerFootstepTimer %= interval;
      playFootstepSound(false, player.isSneaking || player.isCrouching);
    }
  } else {
    audioState.playerFootstepTimer = 0;
  }

  const movingGuards = levelData.guards.filter((guard) => guard.isMoving);
  if (movingGuards.length > 0) {
    audioState.guardFootstepTimer += deltaSeconds;
    if (audioState.guardFootstepTimer >= 0.56) {
      audioState.guardFootstepTimer %= 0.56;
      let closestDistance = Infinity;
      for (const guard of movingGuards) {
        const distance = Math.hypot(
          guard.x + guard.width / 2 - (player.x + player.radius),
          guard.y + guard.height / 2 - (player.y + player.radius)
        );
        closestDistance = Math.min(closestDistance, distance);
      }
      playFootstepSound(true, false, Math.max(0.12, 1 - closestDistance / 650));
    }
  } else {
    audioState.guardFootstepTimer = 0;
  }
}

function setAudioVolume(percent) {
  const value = Number(percent);
  if (!Number.isFinite(value)) {
    console.error("Audio volume must be a finite number.");
    return;
  }

  audioState.masterVolume = Math.max(0, Math.min(1, value / 100));
  if (audioState.masterGain && audioState.context) {
    audioState.masterGain.gain.setTargetAtTime(
      audioState.muted ? 0 : audioState.masterVolume,
      audioState.context.currentTime,
      0.025
    );
  }
  updateAudioControls();
}

function toggleAudioMute() {
  audioState.muted = !audioState.muted;
  if (audioState.masterGain && audioState.context) {
    audioState.masterGain.gain.setTargetAtTime(
      audioState.muted ? 0 : audioState.masterVolume,
      audioState.context.currentTime,
      0.025
    );
  }
  updateAudioControls();
}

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
 * Return the tile character at (col, row) for the active level, treating out-of-bounds as wall.
 * @param {number} col
 * @param {number} row
 * @returns {string}
 */
function getTile(col, row) {
  if (row < 0 || row >= GRID_ROWS || col < 0 || col >= GRID_COLS) {
    return TILE_TYPES.WALL;
  }
  return levelData.map[row][col];
}

/**
 * Format seconds into MM:SS for the HUD timer.
 * @param {number} totalSeconds
 * @returns {string}
 */
function formatTime(totalSeconds) {
  const wholeSeconds = Math.max(0, Math.ceil(totalSeconds));
  const minutes = Math.floor(wholeSeconds / 60);
  const seconds = wholeSeconds % 60;
  return `${String(minutes).padStart(2, "0")}:${String(seconds).padStart(2, "0")}`;
}

/**
 * Apply status color class (status-safe, status-caution, status-alert) to a HUD element.
 * @param {HTMLElement|null} el
 * @param {"status-safe"|"status-caution"|"status-alert"} cls
 */
function setHudTone(el, cls) {
  if (!el) return;
  el.classList.remove("status-safe", "status-caution", "status-alert");
  el.classList.add(cls);
}

/**
 * Find the closest usable hiding object within interaction range.
 * @returns {Object|null}
 */
function findNearbyHidingObject() {
  const playerX = player.x + player.width / 2;
  const playerY = player.y + player.height / 2;
  let closest = null;
  let closestDistance = HIDE_INTERACTION_RANGE;

  for (const obstacle of levelData.obstacles) {
    if (!obstacle.solid || !HIDEABLE_OBSTACLE_TYPES.has(obstacle.type)) {
      continue;
    }

    const nearestX = Math.max(
      obstacle.hitbox.x,
      Math.min(obstacle.hitbox.x + obstacle.hitbox.width, playerX)
    );
    const nearestY = Math.max(
      obstacle.hitbox.y,
      Math.min(obstacle.hitbox.y + obstacle.hitbox.height, playerY)
    );
    const distance = Math.hypot(playerX - nearestX, playerY - nearestY);

    if (distance <= closestDistance) {
      closest = obstacle;
      closestDistance = distance;
    }
  }

  return closest;
}

/**
 * Describe the current objective, threat warning, or terminal mission result.
 * @returns {string}
 */
function getMissionMessage() {
  switch (gameState.playState) {
    case "READY":
      return `Ready — press WASD or an arrow key to begin ${levelData.config.name}.`;
    case "PAUSED":
      return "Mission paused. Resume when you are ready.";
    case "LEVEL_COMPLETE":
      return `Level complete. Level ${levelData.config.id + 1} is unlocked.`;
    case "VICTORY":
      return "Final victory! All five levels are complete.";
    case "GAME_OVER":
      return `Mission failed: ${gameState.missionMessage}`;
    case "PLAYING":
      break;
    default:
      return "Mission status unavailable.";
  }

  if (gameState.detectionStatus === "DANGER" || gameState.detectionStatus === "CAUTION") {
    return "Guard alert — break line of sight or hide in cover.";
  }
  if (gameState.cameraStatus === "NEARBY") {
    return "Camera nearby — avoid its vision cone or use cover.";
  }
  if (gameState.cameraStatus === "OCCLUDED") {
    return "Camera sightline is blocked. Move carefully toward the safe zone.";
  }
  if (player.isHidden) {
    return "Hidden in cover. Press E when ready to continue.";
  }
  if (player.isCrouching) {
    return "Crouched — reduced visibility, slower movement.";
  }
  if (player.isSneaking) {
    return "Sneaking — stay clear of guard vision and reach the green safe zone.";
  }
  return "Reach the green safe zone. Avoid guards, cameras, and moving hazards.";
}

/**
 * Sync the HTML HUD bar and level selector buttons with gameState.
 */
function updateHUD() {
  const cfg = levelData.config;

  if (hudElements.level) {
    hudElements.level.textContent = `${cfg.id}/5 \u2022 ${cfg.name}`;
  }
  if (hudElements.buildStatus) {
    hudElements.buildStatus.textContent = cfg.subtitle;
  }
  if (hudElements.tutorialHint) {
    hudElements.tutorialHint.classList.toggle("hidden", cfg.id !== 1);
  }

  if (hudElements.status) {
    const labelMap = {
      READY: "READY",
      PLAYING: "PLAYING",
      PAUSED: "PAUSED",
      LEVEL_COMPLETE: "WON",
      GAME_OVER: "LOST",
      VICTORY: "WON"
    };
    const toneMap = {
      READY: "status-caution",
      PLAYING: "status-safe",
      PAUSED: "status-caution",
      LEVEL_COMPLETE: "status-safe",
      GAME_OVER: "status-alert",
      VICTORY: "status-caution"
    };
    hudElements.status.textContent = labelMap[gameState.playState] || "UNKNOWN";
    setHudTone(hudElements.status, toneMap[gameState.playState] || "status-alert");
  }

  if (hudElements.missionBanner && hudElements.mission) {
    const stateClassMap = {
      READY: "mission-ready",
      PLAYING: "mission-playing",
      PAUSED: "mission-paused",
      LEVEL_COMPLETE: "mission-won",
      GAME_OVER: "mission-lost",
      VICTORY: "mission-won"
    };
    const stateClass = stateClassMap[gameState.playState];
    hudElements.missionBanner.classList.remove(
      "mission-ready",
      "mission-playing",
      "mission-paused",
      "mission-won",
      "mission-lost"
    );
    hudElements.missionBanner.classList.add(stateClass || "mission-lost");

    const message = getMissionMessage();
    if (hudElements.mission.textContent !== message) {
      hudElements.mission.textContent = message;
    }
  }

  if (hudElements.detection) {
    hudElements.detection.textContent = gameState.detectionStatus;
    if (gameState.detectionStatus === "DETECTED" || gameState.detectionStatus === "CAUGHT") {
      setHudTone(hudElements.detection, "status-alert");
    } else if (gameState.detectionStatus === "CAUTION" || gameState.detectionStatus === "DANGER") {
      setHudTone(hudElements.detection, "status-caution");
    } else {
      setHudTone(hudElements.detection, "status-safe");
    }
  }

  if (hudElements.camera) {
    const cameraStatus = gameState.cameraStatus;
    hudElements.camera.textContent = cameraStatus;
    if (cameraStatus === "DETECTED") {
      setHudTone(hudElements.camera, "status-alert");
    } else if (cameraStatus === "NEARBY" || cameraStatus === "OCCLUDED") {
      setHudTone(hudElements.camera, "status-caution");
    } else {
      setHudTone(hudElements.camera, "status-safe");
    }
  }

  if (hudElements.stealth) {
    if (player.isHidden) {
      hudElements.stealth.textContent = "HIDDEN";
      setHudTone(hudElements.stealth, "status-safe");
    } else if (player.isCrouching) {
      hudElements.stealth.textContent = "CROUCHED";
      setHudTone(hudElements.stealth, "status-safe");
    } else if (player.isSneaking) {
      hudElements.stealth.textContent = "SNEAKING";
      setHudTone(hudElements.stealth, "status-caution");
    } else {
      hudElements.stealth.textContent = "EXPOSED";
      setHudTone(hudElements.stealth, "status-alert");
    }
  }

  if (hudElements.hiding) {
    const nearbyCover = player.isHidden ? null : findNearbyHidingObject();
    if (player.isHidden) {
      hudElements.hiding.textContent = "E: EXIT";
      hudElements.hiding.title = "Press E to leave cover";
      setHudTone(hudElements.hiding, "status-safe");
    } else if (nearbyCover) {
      hudElements.hiding.textContent = "E: HIDE";
      hudElements.hiding.title = `Hide near ${nearbyCover.label || nearbyCover.type}`;
      setHudTone(hudElements.hiding, "status-caution");
    } else {
      hudElements.hiding.textContent = "NO COVER NEARBY";
      hudElements.hiding.title = "Move next to a crate or piece of furniture";
      setHudTone(hudElements.hiding, "status-safe");
    }
  }

  if (hudElements.score) {
    hudElements.score.textContent = String(gameState.totalScore);
  }

  if (hudElements.timer) {
    hudElements.timer.textContent = formatTime(gameState.timeRemaining);
    if (gameState.timeRemaining <= 10) {
      setHudTone(hudElements.timer, "status-alert");
    } else if (gameState.timeRemaining <= 20) {
      setHudTone(hudElements.timer, "status-caution");
    } else {
      setHudTone(hudElements.timer, "status-safe");
    }
  }

  if (hudElements.btnPause) {
    const canPause = gameState.playState === "PLAYING" || gameState.playState === "PAUSED";
    hudElements.btnPause.disabled = !canPause;
    hudElements.btnPause.textContent = gameState.playState === "PAUSED" ? "Resume" : "Pause";
  }

  if (hudElements.resolutionInfo) {
    hudElements.resolutionInfo.textContent = `${CANVAS_WIDTH} \u00d7 ${CANVAS_HEIGHT} Canvas`;
  }

  for (const btn of hudElements.levelButtons) {
    const lvl = Number(btn.dataset.level);
    btn.disabled = lvl > gameState.unlockedLevel;
    btn.classList.toggle("active", lvl === cfg.id);
    btn.classList.toggle("completed", gameState.completedLevels.has(lvl));
  }

  for (const btn of hudElements.menuLevelButtons) {
    const lvl = Number(btn.dataset.menuLevel);
    const unlocked = lvl <= gameState.unlockedLevel;
    const completed = gameState.completedLevels.has(lvl);
    btn.disabled = !unlocked;
    btn.classList.toggle("completed", completed);
    const lockLabel = btn.querySelector(".menu-level-lock");
    if (lockLabel) {
      lockLabel.textContent = completed ? "COMPLETE" : unlocked ? "UNLOCKED" : "LOCKED";
    }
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
    px(context, ox, oy, 0, 0, 20, 20, alt ? PALETTE.loungeA : PALETTE.loungeB);
    px(context, ox, oy, 0, 4, 20, 1, PALETTE.loungeSeam);
    px(context, ox, oy, 0, 9, 20, 1, PALETTE.loungeSeam);
    px(context, ox, oy, 0, 14, 20, 1, PALETTE.loungeSeam);
    px(context, ox, oy, 0, 19, 20, 1, PALETTE.loungeSeam);
    px(context, ox, oy, (col % 2) * 10 + 4, 0, 1, 5, PALETTE.loungeSeam);
    px(context, ox, oy, ((col + 1) % 2) * 10 + 2, 9, 1, 6, PALETTE.loungeSeam);
  } else if (tile === TILE_TYPES.STORAGE) {
    px(context, ox, oy, 0, 0, 20, 20, alt ? PALETTE.storageA : PALETTE.storageB);
    px(context, ox, oy, 0, 19, 20, 1, PALETTE.corridorSeam);
    px(context, ox, oy, 19, 0, 1, 20, PALETTE.corridorSeam);
    px(context, ox, oy, 2 + hash * 2, 3, 1, 1, PALETTE.storageSpeck);
    px(context, ox, oy, 14 - hash, 13, 1, 1, PALETTE.storageSpeck);
  } else if (tile === TILE_TYPES.SECURITY) {
    px(context, ox, oy, 0, 0, 20, 20, alt ? PALETTE.securityA : PALETTE.securityB);
    px(context, ox, oy, 0, 19, 20, 1, PALETTE.corridorSeam);
    px(context, ox, oy, 19, 0, 1, 20, PALETTE.corridorSeam);
    px(context, ox, oy, 2, 2, 1, 1, PALETTE.securityStud);
    px(context, ox, oy, 16, 16, 1, 1, PALETTE.securityStud);
  } else if (tile === TILE_TYPES.ENTRY) {
    px(context, ox, oy, 0, 0, 20, 20, alt ? PALETTE.entryA : PALETTE.entryB);
    px(context, ox, oy, 0, 19, 20, 1, PALETTE.corridorSeam);
    px(context, ox, oy, 19, 0, 1, 20, PALETTE.corridorSeam);
    px(context, ox, oy, 8, 8, 4, 4, PALETTE.entryAccent);
  } else if (tile === TILE_TYPES.EXTRACTION) {
    px(context, ox, oy, 0, 0, 20, 20, alt ? PALETTE.extractionA : PALETTE.extractionB);
    px(context, ox, oy, 0, 19, 20, 1, "#0b1a17");
    px(context, ox, oy, 19, 0, 1, 20, "#0b1a17");
    px(context, ox, oy, 1, 1, 2, 1, PALETTE.extractionTrim);
    px(context, ox, oy, 16, 16, 2, 1, PALETTE.extractionTrim);
  } else {
    px(context, ox, oy, 0, 0, 20, 20, alt ? PALETTE.corridorA : PALETTE.corridorB);
    px(context, ox, oy, 0, 19, 20, 1, PALETTE.corridorSeam);
    px(context, ox, oy, 19, 0, 1, 20, PALETTE.corridorSeam);
    if (hash === 0) {
      px(context, ox, oy, 5, 11, 2, 1, PALETTE.wallFaceTrim);
    }
  }

  if ([TILE_TYPES.CORRIDOR, TILE_TYPES.STORAGE, TILE_TYPES.SECURITY].includes(tile)) {
    const wearX = (col * 11 + row * 7) % 17;
    const wearY = (col * 5 + row * 9) % 17;
    if (hash % 2 === 0) {
      px(context, ox, oy, wearX, wearY, 2, 1, PALETTE.floorWear);
    }
    if (hash === 3) {
      px(context, ox, oy, (wearX + 6) % 18, (wearY + 4) % 18, 1, 1, PALETTE.floorLight);
    }
  }

  const left = getTile(col - 1, row);
  const right = getTile(col + 1, row);
  const up = getTile(col, row - 1);
  const down = getTile(col, row + 1);

  if (tile === TILE_TYPES.CORRIDOR && up === TILE_TYPES.WALL && down === TILE_TYPES.WALL) {
    px(context, ox, oy, 0, 0, 20, 1, "#334155");
    px(context, ox, oy, 0, 19, 20, 1, "#334155");
    px(context, ox, oy, 9, 2, 2, 16, "#243145");
  } else if (tile === TILE_TYPES.CORRIDOR && left === TILE_TYPES.WALL && right === TILE_TYPES.WALL) {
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

  px(context, ox, oy, 0, 0, 20, 20, (col + row) % 2 === 0 ? PALETTE.wallTop : PALETTE.wallTopAlt);
  px(context, ox, oy, 0, 6, 20, 1, PALETTE.wallMortar);
  px(context, ox, oy, 0, 13, 20, 1, PALETTE.wallMortar);
  px(context, ox, oy, (row % 2 === 0 ? 5 : 10), 0, 1, 6, PALETTE.wallMortar);
  px(context, ox, oy, (row % 2 === 0 ? 15 : 3), 7, 1, 6, PALETTE.wallMortar);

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

  if (!wallBelow) {
    px(context, ox, oy, 0, 13, 20, 1, PALETTE.wallHighlight);
    px(context, ox, oy, 0, 14, 20, 5, PALETTE.wallFace);
    px(context, ox, oy, 2, 16, 6, 1, PALETTE.wallFaceTrim);
    px(context, ox, oy, 12, 16, 6, 1, PALETTE.wallFaceTrim);
    if ((col + row) % 2 === 0) {
      px(context, ox, oy, 3, 14, 1, 1, "#94a3b8");
      px(context, ox, oy, 16, 14, 1, 1, "#94a3b8");
    }
    px(context, ox, oy, 0, 19, 20, 1, PALETTE.outline);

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
  const ox = levelData.safeExit.col * GRID_SIZE;
  const oy = 0;

  px(context, ox, oy, 2, 12, 36, 8, PALETTE.outline);
  px(context, ox, oy, 3, 13, 34, 6, PALETTE.emeraldDark);
  px(context, ox, oy, 5, 14, 30, 4, PALETTE.emerald);
  px(context, ox, oy, 7, 15, 26, 2, PALETTE.emeraldBright);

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
 * Draw subtle floor stencils identifying each room in the active level.
 * @param {CanvasRenderingContext2D} context
 */
function drawRoomLabels(context) {
  context.save();
  context.font = "700 10px Consolas, 'Courier New', monospace";
  context.textBaseline = "bottom";
  context.textAlign = "left";
  context.fillStyle = "rgba(148, 163, 184, 0.34)";

  for (const room of levelData.config.roomLabels) {
    const x = room.col * GRID_SIZE + 8;
    const y = (room.row + 1) * GRID_SIZE - 6;
    context.fillText(room.text, x, y);
  }
  context.restore();
}

/**
 * Apply cached ambient shading to the static building layer.
 * @param {CanvasRenderingContext2D} context
 */
function drawStaticLighting(context) {
  const vignette = context.createRadialGradient(
    CANVAS_WIDTH / 2,
    CANVAS_HEIGHT / 2,
    CANVAS_HEIGHT * 0.18,
    CANVAS_WIDTH / 2,
    CANVAS_HEIGHT / 2,
    CANVAS_WIDTH * 0.68
  );
  vignette.addColorStop(0, "rgba(3, 8, 18, 0)");
  vignette.addColorStop(0.7, "rgba(3, 8, 18, 0.08)");
  vignette.addColorStop(1, "rgba(3, 8, 18, 0.38)");
  context.fillStyle = vignette;
  context.fillRect(0, 0, CANVAS_WIDTH, CANVAS_HEIGHT);
}

/**
 * Pre-render the static building floor, walls, room labels, and obstacles for the active level.
 */
function buildStaticLayer() {
  if (!staticLayerCanvas) {
    staticLayerCanvas = document.createElement("canvas");
    staticLayerCanvas.width = CANVAS_WIDTH;
    staticLayerCanvas.height = CANVAS_HEIGHT;
  }

  const sctx = staticLayerCanvas.getContext("2d");
  sctx.imageSmoothingEnabled = false;
  sctx.clearRect(0, 0, CANVAS_WIDTH, CANVAS_HEIGHT);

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

  drawStaticLighting(sctx);
}

/**
 * Render one directional frame of a top-down operative/guard sprite into a sprite sheet.
 * Columns: 0 = idleA, 1 = idleB, 2 = walkA, 3 = walkB.
 * @param {CanvasRenderingContext2D} sctx
 * @param {number} ox
 * @param {number} oy
 * @param {"down"|"up"|"left"|"right"} dir
 * @param {number} frameCol
 * @param {Object} theme
 */
function drawCharacterSpriteFrame(sctx, ox, oy, dir, frameCol, theme) {
  const bob = frameCol === 1 ? 1 : 0;
  const strideA = frameCol === 2;
  const strideB = frameCol === 3;

  if (dir === "down" || dir === "up") {
    const facingDown = dir === "down";

    const leftBootY = strideA ? 13 : strideB ? 11 : 12;
    const rightBootY = strideB ? 13 : strideA ? 11 : 12;
    spx(sctx, ox, oy, 5, leftBootY, 2, 2, theme.boot);
    spx(sctx, ox, oy, 9, rightBootY, 2, 2, theme.boot);

    const leftArmY = (strideB ? 9 : strideA ? 7 : 8) + bob;
    const rightArmY = (strideA ? 9 : strideB ? 7 : 8) + bob;
    spx(sctx, ox, oy, 2, leftArmY, 2, 4, theme.outline);
    spx(sctx, ox, oy, 3, leftArmY + 1, 1, 2, theme.mid);
    spx(sctx, ox, oy, 12, rightArmY, 2, 4, theme.outline);
    spx(sctx, ox, oy, 12, rightArmY + 1, 1, 2, theme.mid);

    spx(sctx, ox, oy, 3, 7 + bob, 10, 6, theme.outline);
    spx(sctx, ox, oy, 4, 8 + bob, 8, 4, theme.mid);
    spx(sctx, ox, oy, 4, 8 + bob, 2, 2, theme.trim);
    spx(sctx, ox, oy, 10, 8 + bob, 2, 2, theme.trim);

    if (facingDown) {
      spx(sctx, ox, oy, 6, 9 + bob, 4, 3, theme.dark);
      spx(sctx, ox, oy, 7, 10 + bob, 2, 1, theme.light);
      spx(sctx, ox, oy, 5, 8 + bob, 1, 2, theme.light);
      spx(sctx, ox, oy, 10, 8 + bob, 1, 2, theme.light);
      spx(sctx, ox, oy, 7, 9 + bob, 2, 1, theme.badge);
    } else {
      spx(sctx, ox, oy, 5, 8 + bob, 6, 4, theme.pack);
      spx(sctx, ox, oy, 6, 9 + bob, 4, 2, theme.packLight);
      spx(sctx, ox, oy, 7, 10 + bob, 2, 1, theme.strap);
      spx(sctx, ox, oy, 9, 9 + bob, 1, 1, theme.led);
    }

    spx(sctx, ox, oy, 4, 1 + bob, 8, 7, theme.outline);
    spx(sctx, ox, oy, 5, 2 + bob, 6, 5, theme.mid);
    spx(sctx, ox, oy, 6, 2 + bob, 4, 2, theme.light);

    if (facingDown) {
      spx(sctx, ox, oy, 5, 5 + bob, 6, 2, theme.visor);
      spx(sctx, ox, oy, 6, 5 + bob, 2, 1, theme.glint);
    } else {
      spx(sctx, ox, oy, 5, 6 + bob, 6, 1, theme.dark);
    }
    return;
  }

  const mirror = dir === "right";
  const frontBootX = strideA ? 4 : strideB ? 7 : 5;
  const backBootX = strideB ? 5 : strideA ? 8 : 8;
  spx(sctx, ox, oy, backBootX, 12, 3, 2, theme.boot, mirror);
  spx(sctx, ox, oy, frontBootX, 12, 3, 2, theme.boot, mirror);

  spx(sctx, ox, oy, 4, 7 + bob, 8, 6, theme.outline, mirror);
  spx(sctx, ox, oy, 5, 8 + bob, 6, 4, theme.mid, mirror);
  spx(sctx, ox, oy, 9, 8 + bob, 3, 4, theme.dark, mirror);
  spx(sctx, ox, oy, 11, 9 + bob, 1, 1, theme.led, mirror);
  spx(sctx, ox, oy, 5, 8 + bob, 1, 3, theme.light, mirror);
  spx(sctx, ox, oy, 8, 10 + bob, 3, 1, theme.strap, mirror);
  spx(sctx, ox, oy, 9, 9 + bob, 1, 1, theme.badge, mirror);

  const armX = strideA ? 5 : strideB ? 7 : 6;
  spx(sctx, ox, oy, armX, 8 + bob, 3, 4, theme.outline, mirror);
  spx(sctx, ox, oy, armX + 1, 9 + bob, 1, 2, theme.light, mirror);

  spx(sctx, ox, oy, 4, 1 + bob, 8, 7, theme.outline, mirror);
  spx(sctx, ox, oy, 5, 2 + bob, 6, 5, theme.mid, mirror);
  spx(sctx, ox, oy, 6, 2 + bob, 4, 2, theme.light, mirror);
  spx(sctx, ox, oy, 4, 4 + bob, 3, 2, theme.visor, mirror);
  spx(sctx, ox, oy, 4, 4 + bob, 1, 1, theme.glint, mirror);
}

/**
 * Create a 4x4 procedural pixel-art sprite sheet for a character theme.
 * @param {Object} theme
 * @returns {HTMLCanvasElement}
 */
function buildCharacterSpriteSheet(theme) {
  const dirs = ["down", "up", "left", "right"];
  const cols = 4;

  const sheet = document.createElement("canvas");
  sheet.width = CHARACTER_SPRITE_SIZE * cols;
  sheet.height = CHARACTER_SPRITE_SIZE * dirs.length;

  const sctx = sheet.getContext("2d");
  sctx.imageSmoothingEnabled = false;

  for (let row = 0; row < dirs.length; row++) {
    for (let col = 0; col < cols; col++) {
      drawCharacterSpriteFrame(
        sctx,
        col * CHARACTER_SPRITE_SIZE,
        row * CHARACTER_SPRITE_SIZE,
        dirs[row],
        col,
        theme
      );
    }
  }

  return sheet;
}

/**
 * Draw the designated player starting point pad.
 * @param {CanvasRenderingContext2D} context
 * @param {number} pulseTime
 */
function drawPlayerStart(context, pulseTime) {
  const ox = levelData.playerStart.x;
  const oy = levelData.playerStart.y;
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
  const exit = levelData.safeExit;
  const ox = exit.x;
  const oy = exit.y;
  const wPx = exit.cols * 20;
  const hPx = exit.rows * 20;
  const pulse = 0.55 + 0.45 * Math.sin(pulseTime * 4);

  context.fillStyle = `rgba(16, 185, 129, ${(0.14 + 0.1 * pulse).toFixed(2)})`;
  context.fillRect(ox + 2, oy + 2, exit.width - 4, exit.height - 4);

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
  context.fillRect(ox + 6, oy + exit.height - 20, exit.width - 12, 14);
  context.strokeStyle = PALETTE.emeraldBright;
  context.lineWidth = 1;
  context.strokeRect(ox + 6.5, oy + exit.height - 19.5, exit.width - 13, 13);

  context.fillStyle = "#ecfdf5";
  context.font = "700 10px Consolas, 'Courier New', monospace";
  context.textAlign = "center";
  context.textBaseline = "middle";
  context.fillText("SAFE EXIT", ox + exit.width / 2, oy + exit.height - 12);
}

/**
 * Add a restrained light pool around the player without changing gameplay visibility checks.
 * @param {CanvasRenderingContext2D} context
 */
function drawDynamicLighting(context) {
  const radius = 150;
  const cx = player.x + player.width / 2;
  const cy = player.y + player.height / 2;
  const glowColor = gameState.detectionLevel > 0.55
    ? "rgba(248, 113, 113, 0.2)"
    : player.isHidden
      ? "rgba(52, 211, 153, 0.1)"
      : "rgba(56, 189, 248, 0.18)";
  const glow = context.createRadialGradient(cx, cy, 0, cx, cy, radius);
  glow.addColorStop(0, glowColor);
  glow.addColorStop(1, "rgba(56, 189, 248, 0)");

  context.save();
  context.globalCompositeOperation = "screen";
  context.fillStyle = glow;
  context.fillRect(cx - radius, cy - radius, radius * 2, radius * 2);
  context.restore();
}

/**
 * Draw a sprite sheet character (player or guard) at its top-left hitbox position.
 * @param {CanvasRenderingContext2D} context
 * @param {HTMLCanvasElement} sheet
 * @param {{x:number, y:number, width:number, height:number, facing:string, animFrame:number}} entity
 */
function drawSpriteEntity(context, sheet, entity) {
  if (!sheet) {
    return;
  }

  const row = DIRECTION_ROWS[entity.facing] ?? 0;
  const col = entity.animFrame;
  const sx = col * CHARACTER_SPRITE_SIZE;
  const sy = row * CHARACTER_SPRITE_SIZE;

  const dx = Math.round(entity.x - (CHARACTER_SPRITE_SIZE - entity.width) / 2);
  const spriteHeight = entity.isCrouching
    ? Math.round(CHARACTER_SPRITE_SIZE * 0.78)
    : CHARACTER_SPRITE_SIZE;
  const dy = entity.isCrouching
    ? Math.round(entity.y + entity.height - spriteHeight - 2)
    : Math.round(entity.y - (CHARACTER_SPRITE_SIZE - entity.height) / 2 - 2);

  context.save();
  if (entity.isHidden) {
    context.globalAlpha = 0.45;
  }
  context.fillStyle = "rgba(5, 8, 14, 0.45)";
  context.beginPath();
  context.ellipse(
    dx + CHARACTER_SPRITE_SIZE / 2,
    dy + spriteHeight - 3,
    CHARACTER_SPRITE_SIZE * 0.29,
    3,
    0,
    0,
    Math.PI * 2
  );
  context.fill();

  context.drawImage(
    sheet,
    sx,
    sy,
    CHARACTER_SPRITE_SIZE,
    CHARACTER_SPRITE_SIZE,
    dx,
    dy,
    CHARACTER_SPRITE_SIZE,
    spriteHeight
  );
  context.restore();

  if (entity.isHidden) {
    const labelX = Math.round(entity.x + entity.width / 2);
    const labelY = Math.round(entity.y - 9);
    context.fillStyle = "rgba(6, 78, 59, 0.94)";
    context.fillRect(labelX - 25, labelY - 10, 50, 13);
    context.strokeStyle = PALETTE.emeraldBright;
    context.lineWidth = 1;
    context.strokeRect(labelX - 24.5, labelY - 9.5, 49, 12);
    context.fillStyle = "#ecfdf5";
    context.font = "700 8px Consolas, 'Courier New', monospace";
    context.textAlign = "center";
    context.textBaseline = "middle";
    context.fillText("HIDDEN", labelX, labelY - 3);
  }
}

/**
 * Check whether a world point is blocked by a wall or solid obstacle.
 * @param {number} wx
 * @param {number} wy
 * @param {boolean} blockByObstacles
 * @returns {boolean}
 */
function isPointOccluding(wx, wy, blockByObstacles = true) {
  const col = Math.floor(wx / GRID_SIZE);
  const row = Math.floor(wy / GRID_SIZE);
  if (getTile(col, row) === TILE_TYPES.WALL) {
    return true;
  }

  if (!blockByObstacles) {
    return false;
  }

  const gridRow = levelData.obstacleGrid[row];
  if (!gridRow || !gridRow[col]) {
    return false;
  }

  for (const obs of gridRow[col]) {
    if (!obs.solid) {
      continue;
    }

    if (obs.shape === "circle" && obs.circle) {
      const dx = wx - obs.circle.x;
      const dy = wy - obs.circle.y;
      if (dx * dx + dy * dy <= obs.circle.radius * obs.circle.radius) {
        return true;
      }
    } else if (
      wx >= obs.hitbox.x &&
      wx <= obs.hitbox.x + obs.hitbox.width &&
      wy >= obs.hitbox.y &&
      wy <= obs.hitbox.y + obs.hitbox.height
    ) {
      return true;
    }
  }

  return false;
}

/**
 * Cast a ray from (ox, oy) along angle up to maxRange, stopping at walls or solid obstacles.
 * @param {number} ox
 * @param {number} oy
 * @param {number} angle
 * @param {number} maxRange
 * @param {boolean} blockByObstacles
 * @returns {{x:number, y:number}}
 */
function castVisionRay(ox, oy, angle, maxRange, blockByObstacles = true) {
  const step = 6;
  const cos = Math.cos(angle);
  const sin = Math.sin(angle);

  for (let dist = step; dist <= maxRange; dist += step) {
    const pxPos = ox + cos * dist;
    const pyPos = oy + sin * dist;
    if (isPointOccluding(pxPos, pyPos, blockByObstacles)) {
      return {
        x: ox + cos * (dist - step * 0.5),
        y: oy + sin * (dist - step * 0.5)
      };
    }
  }

  return {
    x: ox + cos * maxRange,
    y: oy + sin * maxRange
  };
}

/**
 * Return true if target (tx, ty) has an unobstructed line of sight from (ox, oy).
 * @param {number} ox
 * @param {number} oy
 * @param {number} tx
 * @param {number} ty
 * @param {boolean} blockByObstacles
 * @returns {boolean}
 */
function hasLineOfSight(ox, oy, tx, ty, blockByObstacles = true) {
  const dx = tx - ox;
  const dy = ty - oy;
  const dist = Math.hypot(dx, dy);
  if (dist < 1) return true;

  const step = 6;
  const ux = dx / dist;
  const uy = dy / dist;

  for (let d = step; d < dist; d += step) {
    if (isPointOccluding(ox + ux * d, oy + uy * d, blockByObstacles)) {
      return false;
    }
  }

  return true;
}

/**
 * Normalize an angle difference into [-PI, PI].
 * @param {number} a
 * @param {number} b
 * @returns {number}
 */
function angleDiff(a, b) {
  let diff = a - b;
  while (diff > Math.PI) diff -= Math.PI * 2;
  while (diff < -Math.PI) diff += Math.PI * 2;
  return Math.abs(diff);
}

/**
 * Draw a raycast-occluded vision cone polygon onto the canvas.
 * @param {CanvasRenderingContext2D} context
 * @param {number} ox
 * @param {number} oy
 * @param {number} centerAngle
 * @param {number} fov
 * @param {number} range
 * @param {string} fillStyle
 * @param {string} strokeStyle
 */
function drawVisionCone(context, ox, oy, centerAngle, fov, range, fillStyle, strokeStyle) {
  const rayCount = 20;
  const startAngle = centerAngle - fov / 2;
  const rayPoints = [];

  for (let i = 0; i <= rayCount; i++) {
    const a = startAngle + (fov * i) / rayCount;
    const hit = castVisionRay(ox, oy, a, range, true);
    rayPoints.push(hit);
  }

  const traceCone = () => {
    context.beginPath();
    context.moveTo(ox, oy);
    for (const point of rayPoints) {
      context.lineTo(point.x, point.y);
    }
    context.closePath();
  };

  context.save();
  traceCone();
  context.fillStyle = fillStyle;
  context.fill();
  context.save();
  context.clip();
  const beamGlow = context.createRadialGradient(ox, oy, 0, ox, oy, range);
  beamGlow.addColorStop(0, "rgba(255, 255, 255, 0.12)");
  beamGlow.addColorStop(1, "rgba(255, 255, 255, 0)");
  context.globalCompositeOperation = "screen";
  context.fillStyle = beamGlow;
  context.fillRect(ox - range, oy - range, range * 2, range * 2);
  context.restore();

  traceCone();
  context.strokeStyle = strokeStyle;
  context.lineWidth = 1.25;
  context.lineJoin = "round";
  context.stroke();
  context.restore();
}

/**
 * Draw all security cameras and their active detection zones.
 * @param {CanvasRenderingContext2D} context
 */
function drawCameras(context) {
  for (const cam of levelData.cameras) {
    const fill = cam.triggered
      ? "rgba(245, 158, 11, 0.38)"
      : "rgba(250, 204, 21, 0.2)";
    const stroke = cam.triggered
      ? "rgba(251, 191, 36, 0.95)"
      : "rgba(253, 224, 71, 0.72)";

    drawVisionCone(context, cam.x, cam.y, cam.currentAngle, cam.fov, cam.range, fill, stroke);

    // Pixel-art camera housing
    context.save();
    context.translate(cam.x, cam.y);
    context.rotate(cam.currentAngle);
    context.fillStyle = PALETTE.outline;
    context.fillRect(-7, -6, 15, 12);
    context.fillStyle = PALETTE.metalMid;
    context.fillRect(-5, -4, 11, 8);
    const lensPulse = 0.55 + 0.45 * Math.sin(cam.sweepPhase * 3);
    context.strokeStyle = cam.triggered
      ? `rgba(248, 113, 113, ${0.5 + lensPulse * 0.45})`
      : `rgba(253, 224, 71, ${0.35 + lensPulse * 0.5})`;
    context.lineWidth = 1.5;
    context.beginPath();
    context.arc(5, 0, 4 + lensPulse, 0, Math.PI * 2);
    context.stroke();
    context.fillStyle = cam.triggered ? PALETTE.redBright : "#fde047";
    context.fillRect(4, -2, 4, 4);
    context.fillStyle = "#fff7cc";
    context.fillRect(5, -1, 1, 2);
    context.restore();
  }
}

/**
 * Draw all moving security hazards (patrolling shock/laser drones).
 * @param {CanvasRenderingContext2D} context
 * @param {number} pulseTime
 */
function drawHazards(context, pulseTime) {
  const pulse = 0.5 + 0.5 * Math.sin(pulseTime * 9);

  for (const haz of levelData.hazards) {
    const cx = haz.x;
    const cy = haz.y;
    const r = haz.radius;

    // Outer danger aura
    context.fillStyle = `rgba(239, 68, 68, ${(0.18 + 0.14 * pulse).toFixed(2)})`;
    context.beginPath();
    context.arc(cx, cy, r + 5, 0, Math.PI * 2);
    context.fill();

    // Pixel-art drone body
    const ox = Math.round(cx - 12);
    const oy = Math.round(cy - 12);
    context.fillStyle = PALETTE.outline;
    context.fillRect(ox + 2, oy + 2, 20, 20);
    context.fillStyle = PALETTE.metalDark;
    context.fillRect(ox + 4, oy + 4, 16, 16);

    // Corner emitters
    context.fillStyle = PALETTE.amber;
    context.fillRect(ox + 4, oy + 4, 4, 4);
    context.fillRect(ox + 16, oy + 4, 4, 4);
    context.fillRect(ox + 4, oy + 16, 4, 4);
    context.fillRect(ox + 16, oy + 16, 4, 4);

    // Pulsing laser core
    context.fillStyle = pulse > 0.5 ? PALETTE.redBright : PALETTE.red;
    context.fillRect(ox + 8, oy + 8, 8, 8);
    context.fillStyle = "#fef2f2";
    context.fillRect(ox + 10, oy + 10, 4, 4);
  }
}

/**
 * Draw all security guards, their directional flashlight cones, and alert badges.
 * @param {CanvasRenderingContext2D} context
 */
function drawGuards(context) {
  for (const guard of levelData.guards) {
    const angle = DIRECTION_ANGLES[guard.facing] ?? 0;
    const gx = guard.x + guard.width / 2;
    const gy = guard.y + guard.height / 2;
    const alertActive = guard.alertLevel > 0.15;

    drawVisionCone(
      context,
      gx,
      gy,
      angle,
      GUARD_VISION_FOV,
      guard.visionRange,
      alertActive ? "rgba(239, 68, 68, 0.24)" : "rgba(239, 68, 68, 0.11)",
      alertActive ? "rgba(248, 113, 113, 0.65)" : "rgba(248, 113, 113, 0.3)"
    );

    drawSpriteEntity(context, guardSpriteSheet, guard);

    if (guard.alertLevel > 0.25) {
      context.fillStyle = guard.alertLevel > 0.7 ? PALETTE.red : PALETTE.amber;
      context.font = "800 13px Consolas, 'Courier New', monospace";
      context.textAlign = "center";
      context.textBaseline = "bottom";
      context.fillText(guard.alertLevel > 0.7 ? "!" : "?", gx, guard.y - 4);
    }
  }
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
 * Return true if two circles overlap.
 * @param {{x:number, y:number, radius:number}} c1
 * @param {{x:number, y:number, radius:number}} c2
 * @returns {boolean}
 */
function circlesOverlap(c1, c2) {
  const dx = c1.x - c2.x;
  const dy = c1.y - c2.y;
  const rSum = c1.radius + c2.radius;
  return dx * dx + dy * dy < rSum * rSum;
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
 * Resolve player collisions against building bounds, wall tiles, and spatial-indexed obstacles.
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

          if (!rectsOverlap(playerBox, obs.hitbox)) {
            continue;
          }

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

  const length = Math.hypot(rawX, rawY);
  return {
    dirX: rawX / length,
    dirY: rawY / length,
    isSneaking
  };
}

/**
 * Toggle crouching while keeping the player in place if currently hidden.
 */
function toggleCrouch() {
  if (gameState.playState !== "PLAYING" || player.isHidden) {
    return;
  }
  player.isCrouching = !player.isCrouching;
  updateHUD();
}

/**
 * Enter or leave cover using the nearest designated hiding object.
 */
function toggleHiding() {
  if (gameState.playState !== "PLAYING") {
    return;
  }

  if (player.isHidden) {
    player.isHidden = false;
    player.hideObjectId = null;
    updateHUD();
    return;
  }

  const cover = findNearbyHidingObject();
  if (!cover) {
    updateHUD();
    return;
  }

  player.isHidden = true;
  player.isCrouching = true;
  player.hideObjectId = cover.id;
  player.vx = 0;
  player.vy = 0;
  player.isMoving = false;
  player.animFrame = 0;
  updateHUD();
}

/**
 * Move the player in safe sub-steps while resolving wall/obstacle collisions.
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

  if (player.isHidden && hasInput) {
    player.isHidden = false;
    player.hideObjectId = null;
  }

  player.isSneaking = isSneaking;
  if (player.isHidden) {
    player.vx = 0;
    player.vy = 0;
    player.isMoving = false;
    player.animTimer += deltaSeconds;
    player.animFrame = Math.floor(player.animTimer / 0.45) % 2;
    return;
  }

  let activeSpeed = player.baseSpeed;
  if (isSneaking) {
    activeSpeed *= player.sneakMultiplier;
  }
  if (player.isCrouching) {
    activeSpeed *= CROUCH_SPEED_MULTIPLIER;
  }

  const targetVx = dirX * activeSpeed;
  const targetVy = dirY * activeSpeed;
  const rate = (hasInput ? PLAYER_ACCELERATION : PLAYER_DECELERATION) * deltaSeconds;

  player.vx = moveToward(player.vx, targetVx, rate);
  player.vy = moveToward(player.vy, targetVy, rate);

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
 * Advance a waypoint-patrolling entity (guard or moving hazard) along its route.
 * @param {Object} entity
 * @param {number} deltaSeconds
 * @returns {{dx:number, dy:number, moving:boolean}}
 */
function advancePatrolEntity(entity, deltaSeconds) {
  if (entity.waitTimer > 0) {
    entity.waitTimer = Math.max(0, entity.waitTimer - deltaSeconds);
    return { dx: 0, dy: 0, moving: false };
  }

  const target = entity.waypoints[entity.waypointIndex];
  const dx = target.x - entity.x;
  const dy = target.y - entity.y;
  const dist = Math.hypot(dx, dy);
  const step = entity.speed * deltaSeconds;

  if (dist <= step) {
    entity.x = target.x;
    entity.y = target.y;
    entity.waypointIndex = (entity.waypointIndex + 1) % entity.waypoints.length;
    entity.waitTimer = entity.waitTime;
    return { dx, dy, moving: true };
  }

  const ux = dx / dist;
  const uy = dy / dist;
  entity.x += ux * step;
  entity.y += uy * step;
  return { dx: ux, dy: uy, moving: true };
}

/**
 * Check whether a guard-sized rectangle can occupy a position without touching walls or solid props.
 * @param {Object} guard
 * @param {number} x
 * @param {number} y
 * @returns {boolean}
 */
function isGuardPositionClear(guard, x, y) {
  const bounds = {
    x,
    y,
    width: guard.width,
    height: guard.height
  };

  if (
    x < BUILDING_BOUNDS.minX ||
    y < BUILDING_BOUNDS.minY ||
    x + guard.width > BUILDING_BOUNDS.maxX ||
    y + guard.height > BUILDING_BOUNDS.maxY
  ) {
    return false;
  }

  const leftCol = Math.floor(x / GRID_SIZE);
  const rightCol = Math.floor((x + guard.width - COLLISION_EPSILON) / GRID_SIZE);
  const topRow = Math.floor(y / GRID_SIZE);
  const bottomRow = Math.floor((y + guard.height - COLLISION_EPSILON) / GRID_SIZE);

  for (let row = topRow; row <= bottomRow; row++) {
    for (let col = leftCol; col <= rightCol; col++) {
      if (getTile(col, row) === TILE_TYPES.WALL) {
        return false;
      }
    }
  }

  for (const obstacle of levelData.obstacles) {
    if (obstacle.solid && rectsOverlap(bounds, obstacle.hitbox)) {
      return false;
    }
  }

  return true;
}

/**
 * Snap a patrol waypoint to the nearest walkable tile center for this guard.
 * @param {Object} guard
 * @param {{x:number, y:number}} point
 * @returns {{x:number, y:number}|null}
 */
function findNearestGuardWaypoint(guard, point) {
  const targetCol = Math.floor((point.x + guard.width / 2) / GRID_SIZE);
  const targetRow = Math.floor((point.y + guard.height / 2) / GRID_SIZE);
  const offsetX = (GRID_SIZE - guard.width) / 2;
  const offsetY = (GRID_SIZE - guard.height) / 2;

  for (let radius = 0; radius < GRID_COLS + GRID_ROWS; radius++) {
    for (let row = 0; row < GRID_ROWS; row++) {
      for (let col = 0; col < GRID_COLS; col++) {
        if (Math.abs(col - targetCol) + Math.abs(row - targetRow) !== radius) {
          continue;
        }

        const candidate = {
          x: col * GRID_SIZE + offsetX,
          y: row * GRID_SIZE + offsetY
        };
        if (isGuardPositionClear(guard, candidate.x, candidate.y)) {
          return candidate;
        }
      }
    }
  }

  return null;
}

/**
 * Find a shortest four-direction patrol path between two walkable tile centers.
 * @param {Object} guard
 * @param {{x:number, y:number}} start
 * @param {{x:number, y:number}} target
 * @returns {Array<{x:number, y:number}>|null}
 */
function findGuardPatrolPath(guard, start, target) {
  const offsetX = (GRID_SIZE - guard.width) / 2;
  const offsetY = (GRID_SIZE - guard.height) / 2;
  const startCol = Math.round((start.x - offsetX) / GRID_SIZE);
  const startRow = Math.round((start.y - offsetY) / GRID_SIZE);
  const targetCol = Math.round((target.x - offsetX) / GRID_SIZE);
  const targetRow = Math.round((target.y - offsetY) / GRID_SIZE);
  const startIndex = startRow * GRID_COLS + startCol;
  const targetIndex = targetRow * GRID_COLS + targetCol;
  const previous = new Array(GRID_COLS * GRID_ROWS).fill(-1);
  const queue = [startIndex];
  const directions = [
    { col: 1, row: 0 },
    { col: 0, row: 1 },
    { col: -1, row: 0 },
    { col: 0, row: -1 }
  ];

  if (
    startCol < 0 ||
    startCol >= GRID_COLS ||
    startRow < 0 ||
    startRow >= GRID_ROWS ||
    targetCol < 0 ||
    targetCol >= GRID_COLS ||
    targetRow < 0 ||
    targetRow >= GRID_ROWS ||
    !isGuardPositionClear(guard, start.x, start.y) ||
    !isGuardPositionClear(guard, target.x, target.y)
  ) {
    return null;
  }

  previous[startIndex] = startIndex;

  for (let head = 0; head < queue.length && previous[targetIndex] === -1; head++) {
    const currentIndex = queue[head];
    const currentCol = currentIndex % GRID_COLS;
    const currentRow = Math.floor(currentIndex / GRID_COLS);

    for (const direction of directions) {
      const col = currentCol + direction.col;
      const row = currentRow + direction.row;
      if (col < 0 || col >= GRID_COLS || row < 0 || row >= GRID_ROWS) {
        continue;
      }

      const nextIndex = row * GRID_COLS + col;
      if (previous[nextIndex] !== -1) {
        continue;
      }

      const x = col * GRID_SIZE + offsetX;
      const y = row * GRID_SIZE + offsetY;
      if (!isGuardPositionClear(guard, x, y)) {
        continue;
      }

      previous[nextIndex] = currentIndex;
      queue.push(nextIndex);
    }
  }

  if (previous[targetIndex] === -1) {
    return null;
  }

  const path = [];
  for (let index = targetIndex; index !== startIndex; index = previous[index]) {
    const col = index % GRID_COLS;
    const row = Math.floor(index / GRID_COLS);
    path.push({
      x: col * GRID_SIZE + offsetX,
      y: row * GRID_SIZE + offsetY
    });
  }
  path.reverse();
  return path;
}

/**
 * Move a guard along a collision-free waypoint path at a constant, frame-rate-independent speed.
 * @param {Object} guard
 * @param {number} deltaSeconds
 * @returns {{dx:number, dy:number, moving:boolean}}
 */
function advanceGuardPatrol(guard, deltaSeconds) {
  if (guard.waitTimer > 0) {
    guard.waitTimer = Math.max(0, guard.waitTimer - deltaSeconds);
    return { dx: 0, dy: 0, moving: false };
  }

  if (guard.patrolPathWaypointIndex !== guard.waypointIndex) {
    const start = { x: guard.x, y: guard.y };
    const target = guard.waypoints[guard.waypointIndex];
    guard.patrolPath = findGuardPatrolPath(guard, start, target);
    guard.patrolPathIndex = 0;
    guard.patrolPathWaypointIndex = guard.waypointIndex;

    if (!guard.patrolPath) {
      if (!guard.routeErrorReported) {
        console.error(`Guard ${guard.id} has no clear route to waypoint ${guard.waypointIndex}.`);
        guard.routeErrorReported = true;
      }
      guard.waitTimer = Math.max(guard.waitTime, 0.5);
      return { dx: 0, dy: 0, moving: false };
    }
  }

  let remaining = guard.speed * deltaSeconds;
  let movedX = 0;
  let movedY = 0;
  let lastDx = 0;
  let lastDy = 0;

  while (remaining > COLLISION_EPSILON && guard.patrolPathIndex < guard.patrolPath.length) {
    const target = guard.patrolPath[guard.patrolPathIndex];
    const dx = target.x - guard.x;
    const dy = target.y - guard.y;
    const distance = Math.hypot(dx, dy);

    if (distance <= COLLISION_EPSILON) {
      guard.x = target.x;
      guard.y = target.y;
      guard.patrolPathIndex += 1;
      continue;
    }

    const step = Math.min(remaining, distance);
    const steps = Math.max(1, Math.ceil(step / MAX_COLLISION_STEP));
    const stepX = (dx / distance) * (step / steps);
    const stepY = (dy / distance) * (step / steps);
    let blocked = false;

    for (let i = 0; i < steps; i++) {
      const nextX = guard.x + stepX;
      const nextY = guard.y + stepY;
      if (!isGuardPositionClear(guard, nextX, nextY)) {
        blocked = true;
        break;
      }
      guard.x = nextX;
      guard.y = nextY;
      movedX += stepX;
      movedY += stepY;
      lastDx = stepX;
      lastDy = stepY;
    }

    if (blocked) {
      guard.patrolPathWaypointIndex = -1;
      remaining = 0;
      break;
    }

    remaining -= step;
    if (step >= distance) {
      guard.x = target.x;
      guard.y = target.y;
      guard.patrolPathIndex += 1;
    }
  }

  if (guard.patrolPathIndex >= guard.patrolPath.length) {
    guard.waypointIndex = (guard.waypointIndex + 1) % guard.waypoints.length;
    guard.patrolPathWaypointIndex = -1;
    guard.waitTimer = guard.waitTime;
  }

  return {
    dx: lastDx || movedX,
    dy: lastDy || movedY,
    moving: Math.abs(movedX) > COLLISION_EPSILON || Math.abs(movedY) > COLLISION_EPSILON
  };
}

/**
 * Update all security guards' patrol AI, facing, walking animations, and detection.
 * @param {number} deltaSeconds
 */
function updateGuards(deltaSeconds) {
  const playerCircle = {
    x: player.x + player.radius,
    y: player.y + player.radius,
    radius: player.radius
  };

  const previousDetectionStatus = gameState.detectionStatus;
  let maxAlert = 0;
  let nearbyWarning = false;

  for (const guard of levelData.guards) {
    const move = advanceGuardPatrol(guard, deltaSeconds);
    guard.isMoving = move.moving;

    if (move.moving && (move.dx !== 0 || move.dy !== 0)) {
      if (Math.abs(move.dx) >= Math.abs(move.dy)) {
        guard.facing = move.dx > 0 ? "right" : "left";
      } else {
        guard.facing = move.dy > 0 ? "down" : "up";
      }

      const walkSequence = [2, 0, 3, 0];
      const stepDuration = Math.max(0.08, 17 / guard.speed);
      guard.animTimer += deltaSeconds;
      guard.animFrame = walkSequence[Math.floor(guard.animTimer / stepDuration) % walkSequence.length];
    } else {
      guard.animTimer += deltaSeconds;
      guard.animFrame = Math.floor(guard.animTimer / 0.45) % 2;
    }

    const gx = guard.x + guard.width / 2;
    const gy = guard.y + guard.height / 2;
    const guardCircle = { x: gx, y: gy, radius: GUARD_RADIUS };

    // 1. Direct touch collision -> immediate Game Over
    if (circlesOverlap(playerCircle, guardCircle)) {
      gameState.detectionStatus = "CAUGHT";
      triggerGameOver("Caught by a security guard!");
      return;
    }

    if (player.isHidden) {
      guard.alertLevel = Math.max(0, guard.alertLevel - 1.8 * deltaSeconds);
      maxAlert = Math.max(maxAlert, guard.alertLevel);
      continue;
    }

    // 2. Guard awareness & flashlight cone detection
    const distToPlayer = Math.hypot(playerCircle.x - gx, playerCircle.y - gy);
    if (distToPlayer < 145) {
      nearbyWarning = true;
    }

    const facingAngle = DIRECTION_ANGLES[guard.facing] ?? 0;
    const angleToPlayer = Math.atan2(playerCircle.y - gy, playerCircle.x - gx);
    const detectionRange =
      guard.visionRange * (player.isCrouching ? CROUCH_VISION_RANGE_MULTIPLIER : 1);
    const inCone =
      distToPlayer <= detectionRange &&
      angleDiff(angleToPlayer, facingAngle) <= GUARD_VISION_FOV / 2 &&
      hasLineOfSight(gx, gy, playerCircle.x, playerCircle.y, true);

    if (inCone) {
      const fillRate =
        (player.isSneaking ? 0.95 : 1.75) * (player.isCrouching ? 0.7 : 1);
      guard.alertLevel = Math.min(1, guard.alertLevel + fillRate * deltaSeconds);
      if (guard.alertLevel >= 1) {
        gameState.detectionStatus = "DETECTED";
        triggerGameOver("Spotted by a guard's flashlight!");
        return;
      }
    } else {
      guard.alertLevel = Math.max(0, guard.alertLevel - 1.2 * deltaSeconds);
    }

    maxAlert = Math.max(maxAlert, guard.alertLevel);
  }

  gameState.detectionLevel = maxAlert;
  if (maxAlert > 0.35) {
    gameState.detectionStatus = "DANGER";
  } else if (maxAlert > 0.05 || nearbyWarning) {
    gameState.detectionStatus = "CAUTION";
  } else {
    gameState.detectionStatus = "UNDETECTED";
  }

  if (gameState.detectionStatus === "DANGER" && previousDetectionStatus !== "DANGER") {
    playDetectionAlarm();
  }
}

/**
 * Update sweeping security cameras and test player entry into detection cones.
 * @param {number} deltaSeconds
 */
function updateCameras(deltaSeconds) {
  const pxCenter = player.x + player.radius;
  const pyCenter = player.y + player.radius;
  let cameraStatus = levelData.cameras.length > 0 ? "CLEAR" : "NO CAMERAS";

  for (const cam of levelData.cameras) {
    cam.sweepPhase += cam.sweepSpeed * deltaSeconds;
    cam.currentAngle = cam.baseAngle + Math.sin(cam.sweepPhase) * cam.sweepAngle;
    cam.triggered = false;

    const dist = Math.hypot(pxCenter - cam.x, pyCenter - cam.y);
    if (dist > cam.range) {
      continue;
    }

    cameraStatus = "NEARBY";
    const angleToPlayer = Math.atan2(pyCenter - cam.y, pxCenter - cam.x);
    if (angleDiff(angleToPlayer, cam.currentAngle) > cam.fov / 2) {
      continue;
    }

    if (!hasLineOfSight(cam.x, cam.y, pxCenter, pyCenter, true)) {
      cameraStatus = "OCCLUDED";
      continue;
    }

    cam.triggered = true;
    gameState.cameraStatus = "DETECTED";
    gameState.detectionStatus = "DETECTED";
    triggerGameOver("Detected by a security camera!");
    return;
  }

  gameState.cameraStatus = cameraStatus;
}

/**
 * Update moving hazards and check player-to-hazard circle collision.
 * @param {number} deltaSeconds
 */
function updateHazards(deltaSeconds) {
  const playerCircle = {
    x: player.x + player.radius,
    y: player.y + player.radius,
    radius: player.radius
  };

  for (const haz of levelData.hazards) {
    advancePatrolEntity(haz, deltaSeconds);
    if (circlesOverlap(playerCircle, haz)) {
      gameState.detectionStatus = "CAUGHT";
      triggerGameOver("Eliminated by a moving security hazard!");
      return;
    }
  }
}

/**
 * Check if the player has stepped onto the green safe exit zone.
 */
function checkSafeExit() {
  const playerBox = {
    x: player.x,
    y: player.y,
    width: player.width,
    height: player.height
  };

  if (rectsOverlap(playerBox, levelData.safeExit)) {
    completeCurrentLevel();
  }
}

/**
 * Persist unlocked level progress and best scores safely in localStorage.
 */
function saveProgress() {
  try {
    localStorage.setItem(
      STORAGE_KEY_PROGRESS,
      JSON.stringify({
        unlockedLevel: gameState.unlockedLevel,
        completedLevels: Array.from(gameState.completedLevels),
        levelBestScores: gameState.levelBestScores
      })
    );
  } catch (err) {
    // Ignore storage errors in restricted browsing modes
  }
}

/**
 * Restore unlocked level progress and best scores if available.
 */
function loadProgress() {
  try {
    const raw = localStorage.getItem(STORAGE_KEY_PROGRESS);
    if (!raw) return;
    const parsed = JSON.parse(raw);
    if (typeof parsed.unlockedLevel === "number") {
      gameState.unlockedLevel = Math.max(1, Math.min(LEVEL_CONFIGS.length, parsed.unlockedLevel));
    }
    if (Array.isArray(parsed.completedLevels)) {
      gameState.completedLevels = new Set(parsed.completedLevels);
    }
    if (parsed.levelBestScores && typeof parsed.levelBestScores === "object") {
      gameState.levelBestScores = parsed.levelBestScores;
    }
  } catch (err) {
    // Fallback cleanly to fresh progress
  }
}

/**
 * Show the overlay card for Level Complete, Game Over, or Final Victory.
 * @param {"win"|"lose"|"victory"} mode
 * @param {string} badge
 * @param {string} title
 * @param {string} message
 * @param {string} statsHtml
 */
function showOverlay(mode, badge, title, message, statsHtml) {
  if (!hudElements.overlay || !hudElements.overlayCard) return;

  hudElements.overlayCard.classList.remove("state-win", "state-lose", "state-victory");
  hudElements.overlayCard.classList.add(`state-${mode}`);

  if (hudElements.overlayBadge) hudElements.overlayBadge.textContent = badge;
  if (hudElements.overlayTitle) hudElements.overlayTitle.textContent = title;
  if (hudElements.overlayMessage) hudElements.overlayMessage.textContent = message;
  if (hudElements.overlayStats) hudElements.overlayStats.innerHTML = statsHtml;

  const hasNext = mode === "win" && gameState.currentLevelIndex < LEVEL_CONFIGS.length - 1;
  if (hudElements.btnNextLevel) {
    hudElements.btnNextLevel.classList.toggle("hidden", !hasNext);
  }
  if (hudElements.btnOverlayRestart) {
    hudElements.btnOverlayRestart.textContent =
      mode === "victory" ? "Play Again (Level 1)" : "Restart Level";
  }

  hudElements.overlay.classList.remove("hidden");
}

/**
 * Hide the in-canvas overlay during active gameplay.
 */
function hideOverlay() {
  if (hudElements.overlay) {
    hudElements.overlay.classList.add("hidden");
  }
}

/**
 * Handle winning the active level (advances unlock state or triggers Final Victory).
 */
function completeCurrentLevel() {
  if (gameState.playState !== "PLAYING") return;
  gameState.escapePulse = 1;
  playEscapeSuccessSound();

  const cfg = levelData.config;
  const timeBonus = Math.floor(Math.max(0, gameState.timeRemaining) * 15);
  const stealthBonus = gameState.detectionLevel < 0.25 ? 200 : 0;
  const levelScore = 500 + cfg.id * 250 + timeBonus + stealthBonus;

  gameState.completedLevels.add(cfg.id);
  gameState.totalScore += levelScore;
  gameState.levelBestScores[cfg.id] = Math.max(
    gameState.levelBestScores[cfg.id] || 0,
    levelScore
  );
  const runningScoreLabel = cfg.id === LEVEL_CONFIGS.length ? "Final Score" : "Cumulative Score";
  const scoreStatsHtml =
    `<span>Escape Award: <strong>+${levelScore}</strong></span>` +
    `<span>Time Bonus: <strong>+${timeBonus}</strong></span>` +
    `<span>${runningScoreLabel}: <strong>${gameState.totalScore}</strong></span>`;

  if (cfg.id < LEVEL_CONFIGS.length) {
    gameState.unlockedLevel = Math.max(gameState.unlockedLevel, cfg.id + 1);
    gameState.playState = "LEVEL_COMPLETE";
    gameState.missionMessage = "";
    saveProgress();
    updateHUD();

    showOverlay(
      "win",
      `LEVEL ${cfg.id} COMPLETE`,
      cfg.name,
      `Extraction reached! Level ${cfg.id + 1} is now unlocked.`,
      scoreStatsHtml
    );
  } else {
    gameState.playState = "VICTORY";
    gameState.missionMessage = "";
    saveProgress();
    updateHUD();

    showOverlay(
      "victory",
      "MISSION ACCOMPLISHED",
      "Final Victory!",
      "You bypassed every guard, camera, and hazard to escape all 5 safehouse levels!",
      scoreStatsHtml
    );
  }
}

/**
 * Begin a fresh run while retaining unlocked levels and saved per-level records.
 */
function startNewGame(levelIndex = 0) {
  gameState.totalScore = 0;
  closeMainMenu();
  loadLevel(levelIndex);
}

/**
 * Trigger Game Over with a clear reason and enable Restart Level.
 * @param {string} reason
 */
function triggerGameOver(reason) {
  if (gameState.playState !== "PLAYING") return;
  if (/guard|camera/i.test(reason)) {
    playDetectionAlarm();
  }
  playFailureSound();
  gameState.detectionFlash = 1;
  gameState.playState = "GAME_OVER";
  gameState.missionMessage = reason;
  clearInputState();
  updateHUD();

  showOverlay(
    "lose",
    "MISSION FAILED",
    "Game Over",
    reason,
    `<span>Level: <strong>${levelData.config.id}/5</strong></span><span>Score: <strong>${gameState.totalScore}</strong></span>`
  );
}

/**
 * Populate obstacles, guards, cameras, hazards, and player state for levelIndex (0..4).
 * @param {number} levelIndex
 */
function loadLevel(levelIndex) {
  const clampedIdx = Math.max(0, Math.min(LEVEL_CONFIGS.length - 1, levelIndex));
  const cfg = LEVEL_CONFIGS[clampedIdx];

  gameState.currentLevelIndex = clampedIdx;
  gameState.playState = "READY";
  gameState.missionMessage = "";
  gameState.timeRemaining = cfg.timeLimit;
  gameState.detectionLevel = 0;
  gameState.detectionStatus = "UNDETECTED";
  gameState.cameraStatus = cfg.cameras.length > 0 ? "CLEAR" : "NO CAMERAS";
  gameState.detectionFlash = 0;
  gameState.escapePulse = 0;
  audioState.playerFootstepTimer = 0;
  audioState.guardFootstepTimer = 0;

  levelData.config = cfg;
  levelData.map = cfg.map;
  levelData.playerStart = {
    col: cfg.playerStart.col,
    row: cfg.playerStart.row,
    x: cfg.playerStart.col * GRID_SIZE,
    y: cfg.playerStart.row * GRID_SIZE,
    width: GRID_SIZE,
    height: GRID_SIZE
  };
  levelData.safeExit = {
    col: cfg.safeExit.col,
    row: cfg.safeExit.row,
    cols: cfg.safeExit.cols,
    rows: cfg.safeExit.rows,
    x: cfg.safeExit.col * GRID_SIZE,
    y: cfg.safeExit.row * GRID_SIZE,
    width: cfg.safeExit.cols * GRID_SIZE,
    height: cfg.safeExit.rows * GRID_SIZE
  };

  buildLevelObstacles(cfg.obstacles);
  buildStaticLayer();

  // Reset player at start tile
  player.x = levelData.playerStart.x + (GRID_SIZE - player.width) / 2;
  player.y = levelData.playerStart.y + (GRID_SIZE - player.height) / 2;
  player.vx = 0;
  player.vy = 0;
  player.facing = "down";
  player.isMoving = false;
  player.isSneaking = false;
  player.isCrouching = false;
  player.isHidden = false;
  player.hideObjectId = null;
  player.animTimer = 0;
  player.animFrame = 0;
  resolvePlayerCollisions();

  // Initialize guards
  levelData.guards = cfg.guards.map((g) => {
    const startWp = g.waypoints[0];
    const startX = startWp.col * GRID_SIZE + (GRID_SIZE - PLAYER_HITBOX_SIZE) / 2;
    const startY = startWp.row * GRID_SIZE + (GRID_SIZE - PLAYER_HITBOX_SIZE) / 2;
    const guard = {
      id: g.id,
      x: startX,
      y: startY,
      width: PLAYER_HITBOX_SIZE,
      height: PLAYER_HITBOX_SIZE,
      speed: g.speed,
      visionRange: g.visionRange,
      waitTime: g.waitTime,
      waitTimer: 0,
      waypointIndex: g.waypoints.length > 1 ? 1 : 0,
      waypoints: g.waypoints.map((wp) => ({
        x: wp.col * GRID_SIZE + (GRID_SIZE - PLAYER_HITBOX_SIZE) / 2,
        y: wp.row * GRID_SIZE + (GRID_SIZE - PLAYER_HITBOX_SIZE) / 2
      })),
      patrolPath: null,
      patrolPathIndex: 0,
      patrolPathWaypointIndex: -1,
      routeErrorReported: false,
      facing: "right",
      alertLevel: 0,
      animTimer: 0,
      animFrame: 0,
      isMoving: false
    };

    guard.waypoints = guard.waypoints.map((waypoint) => {
      const walkableWaypoint = findNearestGuardWaypoint(guard, waypoint);
      if (!walkableWaypoint) {
        throw new Error(`Guard ${guard.id} has no walkable waypoint near (${waypoint.x}, ${waypoint.y}).`);
      }
      return walkableWaypoint;
    });
    guard.x = guard.waypoints[0].x;
    guard.y = guard.waypoints[0].y;
    return guard;
  });

  // Initialize security cameras
  levelData.cameras = cfg.cameras.map((cam) => ({
    ...cam,
    x: cam.col * GRID_SIZE,
    y: cam.row * GRID_SIZE,
    currentAngle: cam.baseAngle,
    sweepPhase: 0,
    triggered: false
  }));

  // Initialize moving hazards
  levelData.hazards = cfg.hazards.map((h) => {
    const startWp = h.waypoints[0];
    return {
      id: h.id,
      x: startWp.col * GRID_SIZE + GRID_SIZE / 2,
      y: startWp.row * GRID_SIZE + GRID_SIZE / 2,
      radius: h.radius,
      speed: h.speed,
      waitTime: 0.15,
      waitTimer: 0,
      waypointIndex: h.waypoints.length > 1 ? 1 : 0,
      waypoints: h.waypoints.map((wp) => ({
        x: wp.col * GRID_SIZE + GRID_SIZE / 2,
        y: wp.row * GRID_SIZE + GRID_SIZE / 2
      }))
    };
  });

  clearInputState();
  hideOverlay();
  hidePauseOverlay();
  updateHUD();
}

/**
 * Build obstacle hitboxes and populate the spatial lookup grid for the active level.
 * @param {Array} rawObstacles
 */
function buildLevelObstacles(rawObstacles) {
  levelData.obstacleGrid = Array.from({ length: GRID_ROWS }, () =>
    Array.from({ length: GRID_COLS }, () => [])
  );

  levelData.obstacles = rawObstacles.map((obs) => {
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
 * Start the current mission when the player first requests movement.
 */
function beginMission() {
  if (gameState.playState !== "READY") return;
  gameState.playState = "PLAYING";
  gameState.missionMessage = "";
  updateHUD();
}

/**
 * Show one of the main-menu panels and move focus into it.
 * @param {"home"|"levels"|"instructions"} section
 */
function showMainMenuSection(section) {
  const sections = {
    home: hudElements.menuHome,
    levels: hudElements.menuLevelSelection,
    instructions: hudElements.menuInstructions
  };
  for (const [name, element] of Object.entries(sections)) {
    if (element) element.classList.toggle("hidden", name !== section);
  }

  const focusTargets = {
    home: hudElements.btnPlayGame,
    levels: hudElements.menuLevelButtons[0],
    instructions: hudElements.btnInstructionsBack
  };
  const focusTarget = focusTargets[section];
  if (focusTarget && !focusTarget.disabled) focusTarget.focus();
}

/**
 * Return to the main menu without advancing or restarting the current level.
 */
function openMainMenu() {
  if (gameState.playState === "PLAYING") {
    gameState.playState = "PAUSED";
    clearInputState();
  }
  hideOverlay();
  hidePauseOverlay();
  if (hudElements.mainMenuOverlay) hudElements.mainMenuOverlay.classList.remove("hidden");
  showMainMenuSection("home");
  updateHUD();
}

function closeMainMenu() {
  if (hudElements.mainMenuOverlay) hudElements.mainMenuOverlay.classList.add("hidden");
}

function hidePauseOverlay() {
  if (hudElements.pauseOverlay) hudElements.pauseOverlay.classList.add("hidden");
}

function pauseMission() {
  if (gameState.playState !== "PLAYING") return;
  gameState.playState = "PAUSED";
  clearInputState();
  if (hudElements.pauseOverlay) hudElements.pauseOverlay.classList.remove("hidden");
  updateHUD();
  if (hudElements.btnResume) hudElements.btnResume.focus();
}

function resumeMission() {
  if (gameState.playState !== "PAUSED") return;
  hidePauseOverlay();
  gameState.playState = "PLAYING";
  updateHUD();
  if (hudElements.btnPause) hudElements.btnPause.focus();
}

function togglePause() {
  if (gameState.playState === "PLAYING") {
    pauseMission();
  } else if (gameState.playState === "PAUSED") {
    resumeMission();
  }
}

/**
 * Handle keydown and keyup events while ignoring OS key auto-repeat.
 * @param {KeyboardEvent} event
 * @param {boolean} isPressed
 */
function handleKeyEvent(event, isPressed) {
  const { code } = event;

  if (isPressed && code === "Escape") {
    event.preventDefault();
    if (event.repeat) return;
    const menuIsOpen =
      hudElements.mainMenuOverlay && !hudElements.mainMenuOverlay.classList.contains("hidden");
    if (menuIsOpen) {
      if (hudElements.menuHome && hudElements.menuHome.classList.contains("hidden")) {
        showMainMenuSection("home");
      }
    } else if (gameState.playState === "READY" ||
               gameState.playState === "LEVEL_COMPLETE" ||
               gameState.playState === "GAME_OVER" ||
               gameState.playState === "VICTORY") {
      openMainMenu();
    } else {
      togglePause();
    }
    return;
  }

  if (
    isPressed &&
    hudElements.mainMenuOverlay &&
    !hudElements.mainMenuOverlay.classList.contains("hidden")
  ) {
    return;
  }

  if (isPressed && gameState.playState === "PAUSED" && code !== "KeyR") {
    return;
  }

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
    if (event.repeat) {
      return;
    }

    if (code === "KeyR") {
      loadLevel(gameState.currentLevelIndex);
      return;
    }
    if (code === "KeyC") {
      toggleCrouch();
      return;
    }
    if (code === "KeyE") {
      toggleHiding();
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

    if (MOVEMENT_KEY_CODES.has(code)) {
      beginMission();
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
 * Attach keyboard, focus, speed-slider, and level-management button listeners.
 */
function bindInputListeners() {
  document.addEventListener("pointerdown", activateAudio, true);
  document.addEventListener("keydown", activateAudio, true);
  document.addEventListener("click", (event) => {
    const clickedButton =
      event.target instanceof Element ? event.target.closest("button") : null;
    if (clickedButton && !clickedButton.disabled) {
      playButtonSound();
    }
  });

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

  for (const slider of [hudElements.audioVolumeSlider, hudElements.menuAudioVolumeSlider]) {
    if (slider) {
      slider.addEventListener("input", (event) => {
        setAudioVolume(event.currentTarget.value);
      });
    }
  }
  for (const button of [hudElements.btnAudioMute, hudElements.btnMenuAudioMute]) {
    if (button) button.addEventListener("click", toggleAudioMute);
  }

  for (const btn of hudElements.levelButtons) {
    btn.addEventListener("click", () => {
      const targetLevel = Number(btn.dataset.level);
      if (targetLevel <= gameState.unlockedLevel) {
        loadLevel(targetLevel - 1);
      }
      btn.blur();
    });
  }

  if (hudElements.btnRestartLevel) {
    hudElements.btnRestartLevel.addEventListener("click", () => {
      loadLevel(gameState.currentLevelIndex);
      hudElements.btnRestartLevel.blur();
    });
  }

  if (hudElements.btnNextLevel) {
    hudElements.btnNextLevel.addEventListener("click", () => {
      if (
        gameState.playState === "LEVEL_COMPLETE" &&
        gameState.currentLevelIndex < LEVEL_CONFIGS.length - 1
      ) {
        loadLevel(gameState.currentLevelIndex + 1);
      }
      hudElements.btnNextLevel.blur();
    });
  }

  if (hudElements.btnOverlayRestart) {
    hudElements.btnOverlayRestart.addEventListener("click", () => {
      if (gameState.playState === "VICTORY") {
        startNewGame();
      } else {
        loadLevel(gameState.currentLevelIndex);
      }
      hudElements.btnOverlayRestart.blur();
    });
  }

  if (hudElements.btnPause) {
    hudElements.btnPause.addEventListener("click", togglePause);
  }
  if (hudElements.btnResume) {
    hudElements.btnResume.addEventListener("click", resumeMission);
  }
  if (hudElements.btnPauseRestart) {
    hudElements.btnPauseRestart.addEventListener("click", () => {
      loadLevel(gameState.currentLevelIndex);
    });
  }
  if (hudElements.btnMainMenu) {
    hudElements.btnMainMenu.addEventListener("click", openMainMenu);
  }
  if (hudElements.btnPauseMainMenu) {
    hudElements.btnPauseMainMenu.addEventListener("click", openMainMenu);
  }
  if (hudElements.btnPlayGame) {
    hudElements.btnPlayGame.addEventListener("click", () => startNewGame());
  }
  if (hudElements.btnOpenLevelSelection) {
    hudElements.btnOpenLevelSelection.addEventListener("click", () => {
      showMainMenuSection("levels");
    });
  }
  if (hudElements.btnOpenInstructions) {
    hudElements.btnOpenInstructions.addEventListener("click", () => {
      showMainMenuSection("instructions");
    });
  }
  if (hudElements.btnLevelsBack) {
    hudElements.btnLevelsBack.addEventListener("click", () => {
      showMainMenuSection("home");
    });
  }
  if (hudElements.btnInstructionsBack) {
    hudElements.btnInstructionsBack.addEventListener("click", () => {
      showMainMenuSection("home");
    });
  }
  for (const btn of hudElements.menuLevelButtons) {
    btn.addEventListener("click", () => {
      const targetLevel = Number(btn.dataset.menuLevel);
      if (targetLevel <= gameState.unlockedLevel) {
        startNewGame(targetLevel - 1);
      }
    });
  }
}

/**
 * Update frame-by-frame gameplay: countdown timer, player, guards, cameras, hazards, exit.
 * @param {number} deltaSeconds
 */
function update(deltaSeconds) {
  gameState.elapsedSeconds += deltaSeconds;
  gameState.pulseTime += deltaSeconds;
  gameState.detectionFlash = Math.max(0, gameState.detectionFlash - deltaSeconds * 1.8);
  gameState.escapePulse = Math.max(0, gameState.escapePulse - deltaSeconds * 0.8);

  if (gameState.playState !== "PLAYING") {
    updateHUD();
    return;
  }

  gameState.timeRemaining -= deltaSeconds;
  if (gameState.timeRemaining <= 0) {
    gameState.timeRemaining = 0;
    triggerGameOver("Time expired before reaching the Safe Exit!");
    return;
  }

  updatePlayer(deltaSeconds);
  updateGuards(deltaSeconds);
  if (gameState.playState !== "PLAYING") return;
  updateFootstepAudio(deltaSeconds);

  updateCameras(deltaSeconds);
  if (gameState.playState !== "PLAYING") return;

  updateHazards(deltaSeconds);
  if (gameState.playState !== "PLAYING") return;

  checkSafeExit();
  updateHUD();
}

/**
 * Draw short-lived screen feedback for detection and successful extraction.
 * @param {CanvasRenderingContext2D} context
 */
function drawVisualEffects(context) {
  if (gameState.detectionFlash > 0) {
    const alpha = gameState.detectionFlash * 0.13;
    context.fillStyle = `rgba(239, 68, 68, ${alpha.toFixed(3)})`;
    context.fillRect(0, 0, CANVAS_WIDTH, CANVAS_HEIGHT);
    context.strokeStyle = `rgba(248, 113, 113, ${(gameState.detectionFlash * 0.8).toFixed(3)})`;
    context.lineWidth = 5;
    context.strokeRect(3, 3, CANVAS_WIDTH - 6, CANVAS_HEIGHT - 6);
  }

  if (gameState.escapePulse > 0) {
    const exit = levelData.safeExit;
    const progress = 1 - gameState.escapePulse;
    const radius = 24 + progress * 150;
    const cx = exit.x + exit.width / 2;
    const cy = exit.y + exit.height / 2;
    context.strokeStyle = `rgba(52, 211, 153, ${(gameState.escapePulse * 0.9).toFixed(3)})`;
    context.lineWidth = 4 - progress * 2;
    context.beginPath();
    context.arc(cx, cy, radius, 0, Math.PI * 2);
    context.stroke();
  }
}

/**
 * Render the active level floor, start/exit markers, cameras, hazards, guards, and player.
 * @param {CanvasRenderingContext2D} context
 */
function render(context) {
  context.imageSmoothingEnabled = false;
  context.clearRect(0, 0, CANVAS_WIDTH, CANVAS_HEIGHT);

  if (staticLayerCanvas) {
    context.drawImage(staticLayerCanvas, 0, 0);
  }

  drawDynamicLighting(context);
  drawPlayerStart(context, gameState.pulseTime);
  drawSafeExit(context, gameState.pulseTime);
  drawCameras(context);
  drawHazards(context, gameState.pulseTime);
  drawGuards(context);
  drawSpriteEntity(context, playerSpriteSheet, player);
  drawVisualEffects(context);
}

/**
 * Main animation loop powered by requestAnimationFrame.
 * @param {number} timestamp
 */
function gameLoop(timestamp) {
  if (!gameState.lastTimestamp) {
    gameState.lastTimestamp = timestamp;
  }

  const deltaSeconds = Math.min((timestamp - gameState.lastTimestamp) / 1000, 0.1);
  gameState.lastTimestamp = timestamp;

  update(deltaSeconds);
  render(ctx);

  window.requestAnimationFrame(gameLoop);
}

/**
 * Entry point: locate DOM nodes, build sprite sheets, restore progress, and start Level 1.
 */
function init() {
  canvas = document.getElementById("gameCanvas");
  if (!canvas) {
    console.error("Initialization failed: #gameCanvas element not found.");
    return;
  }

  canvas.width = CANVAS_WIDTH;
  canvas.height = CANVAS_HEIGHT;

  ctx = canvas.getContext("2d");
  if (!ctx) {
    console.error("Initialization failed: 2D Canvas context is unavailable.");
    return;
  }
  ctx.imageSmoothingEnabled = false;

  hudElements.buildStatus = document.getElementById("buildStatus");
  hudElements.tutorialHint = document.getElementById("tutorialHint");
  hudElements.missionBanner = document.getElementById("missionBanner");
  hudElements.mission = document.getElementById("hudMission");
  hudElements.level = document.getElementById("hudLevel");
  hudElements.status = document.getElementById("hudStatus");
  hudElements.detection = document.getElementById("hudDetection");
  hudElements.camera = document.getElementById("hudCamera");
  hudElements.stealth = document.getElementById("hudStealth");
  hudElements.hiding = document.getElementById("hudHiding");
  hudElements.score = document.getElementById("hudScore");
  hudElements.timer = document.getElementById("hudTimer");
  hudElements.audioVolumeSlider = document.getElementById("audioVolume");
  hudElements.audioVolumeValue = document.getElementById("audioVolumeValue");
  hudElements.btnAudioMute = document.getElementById("btnAudioMute");
  hudElements.menuAudioVolumeSlider = document.getElementById("menuAudioVolume");
  hudElements.menuAudioVolumeValue = document.getElementById("menuAudioVolumeValue");
  hudElements.btnMenuAudioMute = document.getElementById("btnMenuAudioMute");
  hudElements.btnPause = document.getElementById("btnPause");
  hudElements.btnMainMenu = document.getElementById("btnMainMenu");
  hudElements.resolutionInfo = document.getElementById("resolutionInfo");
  hudElements.speedSlider = document.getElementById("speedSlider");
  hudElements.speedValue = document.getElementById("speedValue");
  hudElements.levelButtons = Array.from(document.querySelectorAll("#levelSelector .lvl-btn"));
  hudElements.btnRestartLevel = document.getElementById("btnRestartLevel");
  hudElements.overlay = document.getElementById("gameOverlay");
  hudElements.overlayCard = document.getElementById("overlayCard");
  hudElements.overlayBadge = document.getElementById("overlayBadge");
  hudElements.overlayTitle = document.getElementById("overlayTitle");
  hudElements.overlayMessage = document.getElementById("overlayMessage");
  hudElements.overlayStats = document.getElementById("overlayStats");
  hudElements.btnNextLevel = document.getElementById("btnNextLevel");
  hudElements.btnOverlayRestart = document.getElementById("btnOverlayRestart");
  hudElements.pauseOverlay = document.getElementById("pauseOverlay");
  hudElements.btnResume = document.getElementById("btnResume");
  hudElements.btnPauseRestart = document.getElementById("btnPauseRestart");
  hudElements.btnPauseMainMenu = document.getElementById("btnPauseMainMenu");
  hudElements.mainMenuOverlay = document.getElementById("mainMenuOverlay");
  hudElements.menuHome = document.getElementById("menuHome");
  hudElements.menuLevelSelection = document.getElementById("menuLevelSelection");
  hudElements.menuInstructions = document.getElementById("menuInstructions");
  hudElements.btnPlayGame = document.getElementById("btnPlayGame");
  hudElements.btnOpenLevelSelection = document.getElementById("btnOpenLevelSelection");
  hudElements.btnOpenInstructions = document.getElementById("btnOpenInstructions");
  hudElements.btnLevelsBack = document.getElementById("btnLevelsBack");
  hudElements.btnInstructionsBack = document.getElementById("btnInstructionsBack");
  hudElements.menuLevelButtons = Array.from(
    document.querySelectorAll("#menuLevelList .menu-level-btn")
  );

  updateAudioControls();
  playerSpriteSheet = buildCharacterSpriteSheet(PLAYER_SPRITE_THEME);
  guardSpriteSheet = buildCharacterSpriteSheet(GUARD_SPRITE_THEME);

  loadProgress();
  bindInputListeners();
  setPlayerSpeed(DEFAULT_PLAYER_SPEED);
  loadLevel(0);

  console.info(
    `Safehouse Escape Phase 20 initialized (${LEVEL_CONFIGS.length} levels, ${CANVAS_WIDTH}x${CANVAS_HEIGHT}).`
  );

  window.requestAnimationFrame(gameLoop);
}

window.addEventListener("DOMContentLoaded", init);