/* Original block-world artwork, drawn locally without image/CDN dependencies.
   This renderer is deliberately cosmetic: the learning game's grid, paths,
   harvest locations and saved building coordinates remain authoritative. */

export const BIOME_STYLES = Object.freeze([
  { id: "plains", name: "ป่าทุ่งหญ้า", short: "PLAINS", ground: ["#80ad53", "#79a64d", "#86b45a", "#719e49"], light: "#a5c977", fleck: "#628f42", soil: "#87613e", water: "#429fc7", deep: "#3386b3", bank: "#cbbf82", path: "#d8c087", pathDark: "#b79e67", roof: "#a96943" },
  { id: "crystal", name: "ป่าเห็ดคริสตัล", short: "CRYSTAL GROVE", ground: ["#637a88", "#5e7389", "#687d92", "#596f82"], light: "#8ca2b1", fleck: "#4b6476", soil: "#555064", water: "#6bbfc7", deep: "#4797b5", bank: "#918ac2", path: "#b0acc7", pathDark: "#827e9b", roof: "#8271b7" },
  { id: "jungle", name: "ป่าฝนต้นน้ำ", short: "JUNGLE", ground: ["#4b9462", "#458c59", "#509b65", "#408956"], light: "#78b378", fleck: "#347347", soil: "#715b40", water: "#399daa", deep: "#287d93", bank: "#a8b479", path: "#bec28a", pathDark: "#929864", roof: "#3d876b" },
  { id: "badlands", name: "ทะเลทรายเมซา", short: "BADLANDS", ground: ["#dfb572", "#d9aa65", "#e5bc7d", "#d5a064"], light: "#f1d299", fleck: "#c58c51", soil: "#ae6542", water: "#56b9b4", deep: "#34958f", bank: "#eac88f", path: "#f0d69e", pathDark: "#c9a16d", roof: "#aa623d" },
  { id: "taiga", name: "ไทกาหิมะ", short: "SNOWY TAIGA", ground: ["#e2edf0", "#dce9ec", "#e9f2f1", "#d4e4e9"], light: "#f7fbf7", fleck: "#c0d4dc", soil: "#879ba8", water: "#add9e5", deep: "#87bccc", bank: "#f2f6f0", path: "#bdcbd0", pathDark: "#8eaaaf", roof: "#667d92" }
]);

const rect = (c, color, x, y, w, h) => {
  c.fillStyle = color;
  c.fillRect(Math.round(x), Math.round(y), Math.round(w), Math.round(h));
};

function cube(c, x, y, w, d, h, top, front, side) {
  rect(c, front, x, y + d, w, h);
  rect(c, side, x + w - Math.max(3, Math.round(w / 5)), y + d, Math.max(3, Math.round(w / 5)), h);
  rect(c, top, x, y, w, d);
  rect(c, "#ffffff20", x + 1, y, w - 2, 2);
  rect(c, "#172c2720", x, y + d + h - 2, w, 2);
}

function flecks(c, seed, x, y, w, h, color, n = 7, size = 3) {
  c.fillStyle = color;
  for (let i = 0; i < n; i++) {
    const a = (Math.imul(seed + i * 811, 2654435761) >>> 0);
    c.fillRect(x + a % Math.max(1, w - size), y + (a >>> 11) % Math.max(1, h - size), size, size);
  }
}

function leafBlock(c, x, y, w, d, h, colors, seed) {
  cube(c, x, y, w, d, h, ...colors);
  flecks(c, seed, x + 2, y + 1, w - 4, d - 1, "#d4eaa638", 5, 3);
  flecks(c, seed + 8, x + 1, y + d + 1, w - 4, h - 1, "#123d302b", 6, 3);
}

function crystal(c, x, y, size, color = "#a58edf", light = "#d2c5ff") {
  const w = Math.max(4, Math.round(size / 2));
  rect(c, color, x, y + 4, w, size - 4);
  rect(c, light, x, y + 4, Math.ceil(w / 2), size - 5);
  rect(c, "#ecfaff", x + 2, y, Math.max(2, w - 4), 4);
  rect(c, color, x + 1, y + 2, w - 2, 3);
  rect(c, "#3f46785c", x + w - 2, y + 6, 2, size - 6);
}

function mushroom(c, x, y, color, scale = 1) {
  rect(c, "#d9c8bd", x + 4 * scale, y + 6 * scale, 3 * scale, 7 * scale);
  rect(c, "#777082", x + 6 * scale, y + 7 * scale, scale, 6 * scale);
  rect(c, color, x, y + 3 * scale, 11 * scale, 5 * scale);
  rect(c, color, x + 2 * scale, y, 7 * scale, 4 * scale);
  rect(c, "#f8e5de", x + 3 * scale, y + 2 * scale, 2 * scale, 2 * scale);
  rect(c, "#f8e5de", x + 8 * scale, y + 4 * scale, 2 * scale, 2 * scale);
}

export function createBiomeRenderer({ ctx, width, height, tile, hash, path, rawResource, stationTiles }) {
  const sprites = new Map();
  const terrain = document.createElement("canvas");
  terrain.width = width * tile;
  terrain.height = height * tile;
  const g = terrain.getContext("2d", { alpha: false });
  g.imageSmoothingEnabled = false;
  const zoneAt = x => Math.max(0, Math.min(4, Math.floor(x / 26)));
  const key = (x, y) => `${x},${y}`;
  const stationNear = (x, y, distance = 1) => {
    for (let dy = -distance; dy <= distance; dy++)
      for (let dx = -distance; dx <= distance; dx++)
        if (stationTiles.has(key(x + dx, y + dy))) return true;
    return false;
  };

  // Every stream tile is shallow, frozen, or has a stepping slab. Existing
  // walkable tiles stay walkable; the drawn wooden bridges follow real paths.
  function waterAt(x, y) {
    if (x < 0 || y < 0 || x >= width || y >= height || stationNear(x, y)) return false;
    const z = zoneAt(x), lx = x % 26;
    if (z === 0) return Math.abs(lx - 9 - Math.round(Math.sin(y * .27) * 1.4)) <= 1 || ((lx - 9) ** 2 / 13 + (y - 28) ** 2 / 7 < 1);
    if (z === 1) return (lx - 9) ** 2 / 11 + (y - 10) ** 2 / 8 < 1 || (lx - 18) ** 2 / 10 + (y - 27) ** 2 / 9 < 1;
    if (z === 2) return Math.abs(lx - 17 - Math.round(Math.sin(y * .21) * 2)) <= 1 || (lx - 10) ** 2 / 10 + (y - 27) ** 2 / 8 < 1;
    if (z === 3) return (lx - 9) ** 2 / 9 + (y - 11) ** 2 / 7 < 1 || (lx - 17) ** 2 / 8 + (y - 27) ** 2 / 6 < 1;
    return Math.abs(lx - 9 - Math.round(Math.sin(y * .21))) <= 1 || (lx - 18) ** 2 / 9 + (y - 27) ** 2 / 8 < 1;
  }

  function soilDetail(c, x, y, z, seed) {
    const b = BIOME_STYLES[z], lx = x % 26, px = x * tile, py = y * tile;
    const color = b.ground[(seed >>> 6) % b.ground.length];
    rect(c, color, px, py, tile, tile);
    flecks(c, seed, px + 1, py + 1, tile - 2, tile - 2, b.fleck, 3, z === 4 ? 2 : 3);
    flecks(c, seed + 12, px + 2, py + 2, tile - 3, tile - 3, b.light, 2, 3);
    if (z === 3) {
      // Broad terracotta seams and terraced sand, rather than a flat yellow fill.
      const band = (Math.floor((y + lx * .43) / 4)) % 4;
      if (band === 0 && !path(x, y) && !stationNear(x, y)) {
        rect(c, "#c58b59", px, py, tile, 5);
        rect(c, "#b4744f", px, py + 4, tile, 3);
        rect(c, "#edc082", px + 2, py + 1, tile - 4, 2);
      }
      if (seed % 4 === 0) {
        rect(c, "#f3d69d", px + 3, py + 6, 12, 2);
        rect(c, "#c7945d", px + 9, py + 16, 12, 2);
      }
    } else if (z === 4) {
      if (seed % 5 === 0) {
        rect(c, "#f7fbf5", px + 1, py + 3, 12, 6);
        rect(c, "#c2d5dc", px + 4, py + 8, 10, 2);
      }
    } else if (seed % 4 === 0) {
      rect(c, b.fleck, px + 7, py + 11, 2, 5);
      rect(c, b.light, px + 5, py + 10, 2, 3);
      rect(c, b.light, px + 10, py + 8, 2, 5);
    }
  }

  function waterTile(c, x, y, z, seed) {
    const b = BIOME_STYLES[z], px = x * tile, py = y * tile;
    rect(c, seed % 3 ? b.water : b.deep, px, py, tile, tile);
    for (let i = 0; i < 3; i++) {
      const dx = (seed >>> (i * 3)) % 15, dy = 3 + i * 7;
      rect(c, z === 4 ? "#e1f8f6" : "#b1ebe06b", px + dx, py + dy, 6 + i * 2, 2);
    }
    if (z === 4) {
      rect(c, "#87b7cd", px + 7, py + 2, 2, 8);
      rect(c, "#87b7cd", px + 9, py + 9, 7, 2);
      rect(c, "#ffffff55", px + 1, py + 1, 4, 4);
    } else if (!path(x, y)) {
      // Centered stones make the unchanged tile movement visually plausible.
      cube(c, px + 7, py + 8, 11, 7, 3, z === 1 ? "#b8aec9" : "#bdc4a5", "#829c91", "#718d87");
      rect(c, "#e1e5c5", px + 8, py + 9, 4, 2);
    }
  }

  function pathTile(c, x, y, z, seed, water) {
    const b = BIOME_STYLES[z], px = x * tile, py = y * tile;
    if (water && z !== 4) {
      rect(c, "#68583c", px, py + 2, tile, tile - 2);
      for (let i = 0; i < 4; i++) {
        rect(c, i % 2 ? "#c59b63" : "#d7ad71", px + 1, py + i * 6 + 1, tile - 2, 5);
        rect(c, "#eed091", px + 2, py + i * 6 + 1, tile - 4, 1);
      }
      rect(c, "#795b3d", px + 2, py + 3, 2, 2);
      rect(c, "#795b3d", px + 20, py + 15, 2, 2);
      return;
    }
    rect(c, b.path, px, py, tile, tile);
    rect(c, b.pathDark, px, py + 22, tile, 2);
    if (z === 1 || z === 4) {
      rect(c, b.pathDark, px + 11, py + (seed % 2 ? 0 : 10), 2, 12);
      rect(c, "#ffffff35", px + 2, py + 2, 18, 2);
      rect(c, b.pathDark, px + 1, py + 10, 22, 1);
    } else {
      flecks(c, seed, px + 2, py + 2, 20, 19, b.pathDark, 4, 2);
      rect(c, "#fff4c638", px + 2, py + 2, 9, 2);
    }
  }

  function groundDecor(c, x, y, z, seed) {
    if (path(x, y) || waterAt(x, y) || rawResource(x, y) || stationNear(x, y)) return;
    const px = x * tile, py = y * tile;
    if (z === 0 && seed % 17 === 0) {
      for (let k = 0; k < 3; k++) {
        const dx = 3 + k * 6, dy = 4 + (seed >>> k) % 11;
        rect(c, "#4d7b38", px + dx + 1, py + dy + 3, 2, 4);
        rect(c, k === 0 ? "#f6d675" : "#f5e8dc", px + dx - 1, py + dy, 5, 4);
        rect(c, "#dc9c5a", px + dx + 1, py + dy + 1, 2, 2);
      }
    } else if (z === 1 && seed % 12 === 0) {
      mushroom(c, px + 3, py + 5, seed % 2 ? "#c580a8" : "#75b9d1");
      mushroom(c, px + 14, py + 11, "#a890d5", .7);
    } else if (z === 2 && seed % 8 === 0) {
      for (let k = 0; k < 3; k++) {
        rect(c, "#24704e", px + 10 - k * 3, py + 13 - k * 3, 3, 3);
        rect(c, "#84bb6c", px + 12 + k * 3, py + 13 - k * 3, 3, 3);
      }
      rect(c, "#b4c774", px + 11, py + 9, 2, 10);
    } else if (z === 3 && seed % 22 === 0) {
      rect(c, "#526f41", px + 10, py + 6, 6, 16);
      rect(c, "#78994d", px + 10, py + 4, 4, 16);
      rect(c, "#91b363", px + 11, py + 5, 1, 13);
      rect(c, "#597c40", px + 5, py + 13, 6, 4);
      rect(c, "#73984c", px + 5, py + 9, 3, 7);
      rect(c, "#496b3e", px + 15, py + 10, 5, 4);
      rect(c, "#6c9148", px + 18, py + 6, 3, 7);
      rect(c, "#e9af80", px + 11, py + 2, 3, 3);
    } else if (z === 4 && seed % 15 === 0) {
      rect(c, "#afc7d1", px + 5, py + 10, 14, 8);
      rect(c, "#f5faf4", px + 4, py + 9, 14, 6);
      rect(c, "#f5faf4", px + 8, py + 7, 6, 3);
    }
  }

  // Cache the whole static floor once: ~11 MB, one blit per frame. Dynamic
  // resources/buildings remain separate so harvesting and saved builds update.
  for (let y = 0; y < height; y++) for (let x = 0; x < width; x++) {
    const z = zoneAt(x), seed = hash(x, y), water = waterAt(x, y), b = BIOME_STYLES[z];
    soilDetail(g, x, y, z, seed);
    if (!water && [waterAt(x - 1, y), waterAt(x + 1, y), waterAt(x, y - 1), waterAt(x, y + 1)].some(Boolean)) {
      rect(g, b.bank, x * tile, y * tile, tile, tile);
      flecks(g, seed, x * tile + 1, y * tile + 2, tile - 2, tile - 3, b.light, 5, 3);
    }
    if (water) waterTile(g, x, y, z, seed);
    if (water && rawResource(x, y)) {
      cube(g, x * tile + 2, y * tile + 2, tile - 4, 16, 4, b.ground[0], b.soil, b.fleck);
    }
    if (path(x, y) || stationTiles.has(key(x, y))) pathTile(g, x, y, z, seed, water);
    groundDecor(g, x, y, z, seed);
    // Low block ledges at the map's perimeter form a clear, original voxel rim.
    if ((y === 0 || y === height - 1) && !path(x, y)) {
      const cap = z === 4 ? "#f9fcf9" : b.light;
      rect(g, b.soil, x * tile, y * tile + 14, tile, 10);
      rect(g, b.fleck, x * tile + 20, y * tile + 14, 4, 10);
      rect(g, cap, x * tile, y * tile, tile, 4);
      flecks(g, seed, x * tile + 2, y * tile + 16, tile - 3, 7, "#ffffff25", 3, 3);
    }
  }

  function sprite(id, w, h, paint) {
    if (!sprites.has(id)) {
      const c = document.createElement("canvas"); c.width = w; c.height = h;
      const sc = c.getContext("2d"); sc.imageSmoothingEnabled = false; paint(sc);
      sprites.set(id, c);
    }
    return sprites.get(id);
  }

  function treeSprite(z, variant) {
    return sprite(`tree-${z}-${variant}`, 48, 60, c => {
      rect(c, "#203b3430", 11, 51, 34, 7);
      const birch = z === 0 && variant === 1;
      cube(c, 21, 28, 8, 7, 20, birch ? "#eee6c9" : "#bc8b54", birch ? "#e5dfc8" : "#8a613d", birch ? "#a2a69a" : "#614a35");
      rect(c, birch ? "#657568" : "#644c36", 22, 37, 4, 2);
      rect(c, birch ? "#657568" : "#c09155", 25, 45, 3, 3);
      if (z === 4) {
        const p = ["#618d85", "#3b6b64", "#2d5553"];
        leafBlock(c, 7, 28, 35, 7, 10, p, variant);
        leafBlock(c, 11, 18, 27, 7, 10, p, variant + 2);
        leafBlock(c, 16, 8, 17, 6, 9, p, variant + 4);
        rect(c, "#edf6f0", 7, 28, 35, 4); rect(c, "#d9ebe7", 11, 32, 9, 3);
        rect(c, "#f7faf3", 11, 18, 27, 4); rect(c, "#e3efeb", 26, 22, 10, 3);
        rect(c, "#ffffff", 16, 8, 17, 4); rect(c, "#eef7f1", 21, 3, 7, 7);
      } else if (z === 3) {
        rect(c, "#87613d", 26, 26, 8, 5); rect(c, "#b1874f", 30, 22, 5, 8);
        const p = ["#a0b05e", "#73894a", "#526f40"];
        leafBlock(c, 4, 17, 29, 8, 7, p, variant + 3);
        leafBlock(c, 23, 10, 22, 7, 8, p, variant + 6);
        leafBlock(c, 9, 11, 22, 7, 6, p, variant);
      } else if (z === 1) {
        const p = variant % 2 ? ["#9c8ac5", "#7768aa", "#55538d"] : ["#7aa8ae", "#568b9b", "#426b83"];
        leafBlock(c, 6, 19, 35, 9, 10, p, variant);
        leafBlock(c, 12, 9, 26, 10, 10, p, variant + 2);
        rect(c, "#b0efe1", 9, 30, 3, 3); rect(c, "#dbc8fb", 31, 21, 3, 3);
        crystal(c, 33, 39, 13, "#9c90ce", "#d7cdf1");
      } else {
        const p = z === 2 ? ["#65ae69", "#388458", "#28684c"] : birch ? ["#9ab96a", "#73964e", "#527c42"] : ["#78b353", "#529344", "#39703e"];
        leafBlock(c, 5, 19, 37, 9, 11, p, variant);
        leafBlock(c, 11, 8, 27, 11, 12, p, variant + 8);
        if (z === 2) {
          rect(c, "#9cba66", 9, 32, 2, 13); rect(c, "#75a35b", 35, 29, 2, 18);
          rect(c, "#c8c982", 10, 42, 4, 2); rect(c, "#92b36a", 33, 43, 4, 2);
        }
      }
      rect(c, z === 4 ? "#b1cdd0" : "#5b7547", 18, 54, 14, 3);
    });
  }

  function rockSprite(z, variant) {
    return sprite(`rock-${z}-${variant}`, 36, 38, c => {
      rect(c, "#263f3335", 7, 29, 25, 6);
      const palettes = [["#adbba5", "#7e9388", "#5f786f"], ["#9696b7", "#686d91", "#4d5976"], ["#95b09c", "#6a8c7b", "#4b7264"], ["#df9e6b", "#b87652", "#8d593f"], ["#c2d7dd", "#94b2bf", "#6f929f"]];
      cube(c, 6, 16, 23, 9, 7, ...palettes[z]);
      cube(c, 10, 9, 15, 8, 10, ...palettes[z]);
      flecks(c, variant + z * 13, 8, 18, 18, 12, "#d8e7d44d", 4, 3);
      if (z === 1) { crystal(c, 8, 5, 18, "#9374cf", "#c7aaf7"); crystal(c, 20, 10, 14, "#4fabb7", "#b1f3e8"); }
      if (z === 3) { rect(c, "#f2c18b", 6, 19, 23, 3); rect(c, "#925439", 11, 13, 14, 2); }
      if (z === 4) { rect(c, "#f8fbf6", 10, 8, 15, 5); rect(c, "#e8f3ed", 6, 16, 12, 4); }
    });
  }

  function stationSprite(z, complete) {
    return sprite(`station-${z}-${complete}`, 54, 58, c => {
      const b = BIOME_STYLES[z], window = complete ? "#ffeab2" : "#dbd7aa";
      rect(c, "#183a3440", 8, 44, 43, 7);
      cube(c, 7, 37, 38, 7, 5, "#b7bc9e", "#7e907f", "#64766c");
      cube(c, 10, 20, 29, 10, 15, z === 3 ? "#f0c888" : "#e6d7ae", z === 3 ? "#d5a66c" : z === 4 ? "#997454" : "#c9bb8b", z === 3 ? "#b7885b" : "#9d8c65");
      if (z === 1) {
        cube(c, 13, 13, 23, 7, 8, "#c4b6e4", "#8d80b5", "#69658f");
        crystal(c, 20, 0, 20, "#a58cdb", "#e0d0ff");
        rect(c, "#9ce3df", 11, 27, 4, 8); rect(c, "#9ce3df", 33, 27, 4, 8);
      } else if (z === 3) {
        cube(c, 7, 14, 35, 7, 5, "#f1ce92", "#b47d51", "#996342");
        rect(c, "#a66341", 7, 13, 5, 8); rect(c, "#a66341", 36, 13, 6, 8);
        rect(c, "#e1b474", 14, 15, 16, 3);
        rect(c, "#b9d6bd", 27, 28, 8, 6);
      } else {
        cube(c, 5, 15, 39, 8, 5, z === 4 ? "#f8fcf4" : z === 2 ? "#7db480" : "#ce9b62", b.roof, z === 2 ? "#2d6751" : "#79583e");
        cube(c, 11, 8, 27, 7, 6, z === 4 ? "#ffffff" : z === 2 ? "#8fc481" : "#dda76d", b.roof, z === 2 ? "#346d50" : "#8c6242");
        rect(c, z === 4 ? "#eef6f1" : z === 2 ? "#a6cc87" : "#e9b97f", 17, 5, 15, 4);
        if (z !== 2) { rect(c, "#756e5e", 33, 2, 5, 10); rect(c, "#c7ba99", 32, 1, 7, 3); }
      }
      rect(c, "#4a4d3e", 20, 32, 8, 13);
      rect(c, "#8c7753", 21, 33, 5, 11);
      rect(c, "#efca76", 25, 38, 1, 2);
      for (const xx of [12, 31]) { rect(c, "#675e49", xx, 30, 6, 7); rect(c, window, xx + 1, 31, 4, 4); }
      rect(c, "#8b7d56", 45, 16, 2, 28);
      rect(c, complete ? "#efc85a" : b.roof, 47, 14, 7, 7);
      rect(c, complete ? "#fff2ae" : "#cad9bd", 48, 15, 2, 2);
      if (z === 4) { rect(c, "#edf6f0", 7, 42, 9, 3); rect(c, "#edf6f0", 32, 42, 10, 3); }
    });
  }

  function builtSprite(z, type) {
    return sprite(`built-${z}-${type}`, 40, 44, c => {
      rect(c, "#23403235", 5, 34, 31, 6);
      if (type === "wood") {
        cube(c, 8, 15, 23, 9, 14, "#ddb479", "#a77848", "#795b3c");
        rect(c, "#e9c88f", 10, 17, 18, 2);
        rect(c, "#78563b", 9, 28, 21, 2); rect(c, "#d1a56c", 10, 34, 19, 2);
        rect(c, "#c09561", 9, 25, 3, 12);
      } else if (type === "stone") {
        cube(c, 8, 15, 23, 9, 14, "#c6d0bf", "#8e9d91", "#657c77");
        rect(c, "#5e776e", 9, 30, 20, 2); rect(c, "#667e76", 18, 24, 2, 6); rect(c, "#667e76", 24, 32, 2, 5);
      } else if (type === "shelter") {
        cube(c, 7, 17, 25, 7, 14, "#e1c894", "#c0a579", "#907451");
        cube(c, 4, 11, 31, 8, 6, z === 4 ? "#f4f9f0" : "#cca36c", BIOME_STYLES[z].roof, "#6d5a41");
        rect(c, "#4b5140", 17, 28, 8, 10); rect(c, "#f6dc9c", 9, 26, 5, 5);
      } else {
        cube(c, 7, 29, 26, 6, 4, "#b4b4a6", "#798e85", "#586f6a");
        cube(c, 16, 18, 9, 5, 11, "#ded8bd", "#b3b1a0", "#85958e");
        crystal(c, 15, 1, 22, "#8972ce", "#ddcafa");
        rect(c, "#fff4c1", 18, 6, 2, 7);
      }
    });
  }

  function drawAmbient(camX, camY, frameTime, w, h, motion) {
    const t = motion ? frameTime * .001 : 0;
    for (let sy = 0; sy < h / tile; sy++) for (let sx = 0; sx < w / tile; sx++) {
      const x = camX + sx, y = camY + sy, z = zoneAt(x), seed = hash(x, y);
      if (waterAt(x, y) && !path(x, y) && !rawResource(x, y) && seed % 4 === 0) {
        const f = (Math.floor(t * 2) + seed) % 4;
        rect(ctx, z === 4 ? "#f3ffff7a" : "#cff7ef74", sx * tile + 2 + f * 3, sy * tile + 4 + (seed % 13), 6, 1);
      }
    }
    const z = zoneAt(camX + w / tile / 2);
    if (z === 4) {
      for (let i = 0; i < 16; i++) {
        const x = (i * 73 + Math.sin(t * .3 + i) * 11 + w) % w;
        const y = (i * 59 + t * (9 + i % 4)) % h;
        rect(ctx, "#ffffffad", x, y, i % 3 ? 2 : 3, i % 3 ? 2 : 3);
      }
    } else if (z === 1 || z === 2) {
      for (let i = 0; i < 7; i++) {
        const x = ((i * 127 + Math.sin(t * .5 + i) * 8) % w + w) % w;
        const y = ((i * 73 + Math.cos(t * .5 + i) * 8) % h + h) % h;
        const alpha = .35 + Math.sin(t * 1.3 + i) * .12;
        ctx.globalAlpha = alpha; rect(ctx, z === 1 ? "#d9c7ff" : "#ecedaf", x, y, 2, 2);
      }
      ctx.globalAlpha = 1;
    }
  }

  return Object.freeze({
    styles: BIOME_STYLES,
    ground(camX, camY, w, h) {
      ctx.imageSmoothingEnabled = false;
      ctx.drawImage(terrain, camX * tile, camY * tile, w, h, 0, 0, w, h);
    },
    resource(type, px, py, z, seed) {
      if (type === "wood") ctx.drawImage(treeSprite(z, seed % 3), px - 12, py - 33);
      if (type === "stone") ctx.drawImage(rockSprite(z, seed % 3), px - 6, py - 10);
    },
    building(type, px, py, z) { ctx.drawImage(builtSprite(z, type), px - 8, py - 17); },
    station(px, py, z, complete) { ctx.drawImage(stationSprite(z, complete), px - 14, py - 24); },
    stationLabel(id, px, py, complete, explorer) {
      ctx.font = "bold 12px monospace"; ctx.textAlign = "center";
      const w = Math.ceil(ctx.measureText(id).width) + 12;
      const positions = [[px + 12 - w / 2, py + 26], [px + 37, py + 7], [px - w - 13, py + 7], [px + 12 - w / 2, py - 40]];
      // Travelling places the explorer directly below a station. Move its
      // badge aside in that case so neither the hat nor the ID gets obscured.
      const [left, top] = positions.find(([x, y]) => !explorer || (x + w < explorer.x || x > explorer.x + tile || y + 18 < explorer.y || y > explorer.y + tile + 2)) || positions[0];
      rect(ctx, "#183c35b5", left + 2, top + 2, w, 18);
      rect(ctx, complete ? "#365f40" : "#263f42", left, top, w, 18);
      rect(ctx, complete ? "#e5c769" : "#c2d3b7", left, top, w, 2);
      ctx.fillStyle = "#fff9df"; ctx.fillText(id, left + w / 2, top + 13);
    },
    ambient: drawAmbient,
    badge(z, w) {
      const b = BIOME_STYLES[z];
      ctx.font = "bold 11px monospace"; ctx.textAlign = "right";
      const bw = Math.ceil(ctx.measureText(b.short).width) + 29;
      rect(ctx, "#173b3ad9", w - bw - 11, 9, bw, 25);
      cube(ctx, w - bw - 5, 15, 10, 4, 7, b.light, b.ground[0], b.fleck);
      ctx.fillStyle = "#f2f5df"; ctx.fillText(b.short, w - 19, 26);
    }
  });
}
