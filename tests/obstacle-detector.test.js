// Run with: node --test tests\obstacle-detector.test.js
const test = require("node:test");
const assert = require("node:assert");
const OD = require("../whitespace-snake-extension/scripts/obstacle-detector.js");

const board = { width: 600, height: 450 };
const base = { board, segmentSize: 15, snap: false };
const el = (x, y, width, height, source = "div", borderRadius = 0) =>
  ({ x, y, width, height, source, borderRadius });

test("converts viewport positions to canvas positions", () => {
  const [ob] = OD.select([el(100, 140, 60, 30, "img")], { ...base, offset: { left: 0, top: 40 } });
  assert.deepStrictEqual(ob, { type: "rect", x: 100, y: 100, width: 60, height: 30, source: "img" });
});

test("drops things smaller than one segment", () => {
  assert.strictEqual(OD.select([el(10, 10, 10, 40)], base).length, 0);
});

test("drops layout wrappers that cover too much of the board", () => {
  assert.strictEqual(OD.select([el(0, 0, 600, 400, "main")], base).length, 0);
});

test("clips elements that are partly off the board", () => {
  const [ob] = OD.select([el(-20, 100, 60, 30)], base);
  assert.deepStrictEqual([ob.x, ob.width], [0, 40]);
});

test("ignores elements fully off the board", () => {
  assert.strictEqual(OD.select([el(700, 100, 60, 30)], base).length, 0);
});

test("round, square elements become circles", () => {
  const [ob] = OD.select([el(100, 100, 40, 40, "button", 20)], base);
  assert.deepStrictEqual(ob, { type: "circle", x: 120, y: 120, radius: 20, source: "button" });
});

test("rounded rectangles stay rectangles", () => {
  const [ob] = OD.select([el(100, 100, 120, 40, "button", 20)], base);
  assert.strictEqual(ob.type, "rect");
});

test("keeps the outer element when one is nested inside another", () => {
  const obs = OD.select([el(110, 110, 20, 20, "svg"), el(100, 100, 80, 40, "button")], base);
  assert.deepStrictEqual(obs.map((o) => o.source), ["button"]);
});

test("keeps partly overlapping elements when minGap is 0", () => {
  const obs = OD.select([el(100, 100, 60, 60), el(140, 100, 60, 60)], { ...base, minGap: 0 });
  assert.strictEqual(obs.length, 2);
});

test("drops obstacles that overlap or sit too close to a chosen one", () => {
  const h1 = el(100, 100, 200, 30, "h1");
  const p = el(100, 140, 200, 60, "p");    // 10 px below the heading
  const far = el(100, 260, 200, 60, "p");  // 130 px below the heading
  const obs = OD.select([p, h1, far], base);
  assert.deepStrictEqual(obs.map((o) => [o.source, o.y]), [["h1", 100], ["p", 260]]);
});

test("the higher-priority obstacle wins when two are too close", () => {
  const p = el(100, 100, 300, 100, "p");
  const img = el(410, 100, 60, 60, "img"); // 10 px right of the bigger paragraph
  assert.deepStrictEqual(OD.select([p, img], base).map((o) => o.source), ["img"]);
});

test("minGap defaults to two segments and gaps of exactly minGap are kept", () => {
  const pair = (gap) => OD.select([el(100, 100, 60, 60), el(160 + gap, 100, 60, 60)], base).length;
  assert.strictEqual(pair(30), 2);
  assert.strictEqual(pair(29), 1);
  assert.strictEqual(OD.select([el(100, 100, 60, 60), el(170, 100, 60, 60)], { ...base, minGap: 10 }).length, 2);
});

test("gaps are measured diagonally between corners", () => {
  // corners 21 px apart on each axis -> about 29.7 px diagonally: too close
  const near = OD.select([el(100, 100, 60, 60), el(181, 181, 60, 60)], base);
  // 22 px on each axis -> about 31.1 px: far enough
  const ok = OD.select([el(100, 100, 60, 60), el(182, 182, 60, 60)], base);
  assert.deepStrictEqual([near.length, ok.length], [1, 2]);
});

test("circles use their round edge when measuring gaps", () => {
  const button = el(100, 100, 60, 60, "button", 30); // circle centered at (130, 130), r = 30
  // Square near the circle's lower-right: only about 23 px from the circle's bounding box,
  // but about 35 px from its round edge, so it's far enough
  const obs = OD.select([button, el(176, 176, 40, 40, "img")], base);
  assert.deepStrictEqual(obs.map((o) => o.type).sort(), ["circle", "rect"]);
});

test("spends the budget on images and controls before text", () => {
  const cands = [el(0, 300, 300, 100, "p"), el(400, 300, 60, 60, "img"), el(500, 300, 90, 30, "button")];
  // 300x100 paragraph alone is 11% of the board; cap at 3% leaves room only for the img and button
  const obs = OD.select(cands, { ...base, maxCoverage: 0.03 });
  assert.deepStrictEqual(obs.map((o) => o.source), ["img", "button"]);
});

test("leaves keepClear areas free", () => {
  const keepClear = [{ x: 0, y: 90, width: 180, height: 45 }];
  assert.strictEqual(OD.select([el(60, 100, 30, 30)], { ...base, keepClear }).length, 0);
});

test("respects maxCount and maxCoverage", () => {
  const many = Array.from({ length: 20 }, (_, i) => el((i % 10) * 60, Math.floor(i / 10) * 60, 30, 30));
  assert.strictEqual(OD.select(many, { ...base, maxCount: 5 }).length, 5);
  // board is 270000 px², each element 900 px²; 2% coverage = 5400 px² = 6 elements
  assert.strictEqual(OD.select(many, { ...base, maxCoverage: 0.02 }).length, 6);
});

test("snaps rectangles outward to the segment grid", () => {
  const [ob] = OD.select([el(20, 22, 40, 20)], { ...base, snap: true });
  assert.deepStrictEqual([ob.x, ob.y, ob.width, ob.height], [15, 15, 45, 30]);
});

test("hits() detects squares touching rects and circles", () => {
  const obs = [
    { type: "rect", x: 100, y: 100, width: 30, height: 30 },
    { type: "circle", x: 300, y: 300, radius: 20 },
  ];
  assert.strictEqual(OD.hits(obs, 120, 120, 15), true);
  assert.strictEqual(OD.hits(obs, 130, 100, 15), false); // touching edge only
  assert.strictEqual(OD.hits(obs, 310, 290, 15), true);
  assert.strictEqual(OD.hits(obs, 315, 315, 15), false); // inside the bounding box, outside the circle
});

test("reachableCells() leaves out obstacles and sealed-off pockets", () => {
  // A wall at x = 30 splits a 75x30 board in two.
  const wall = [{ type: "rect", x: 30, y: 0, width: 15, height: 30 }];
  const cells = OD.reachableCells(wall, { width: 75, height: 30 }, 15, { x: 0, y: 0 });
  assert.deepStrictEqual([...cells].sort(), ["0,0", "0,15", "15,0", "15,15"]);
});

test("reachableCells() forgives overlaps up to the inset", () => {
  const board = { width: 45, height: 15 };
  const reach = (x) =>
    OD.reachableCells([{ type: "rect", x, y: 0, width: 45 - x, height: 15 }], board, 15, { x: 0, y: 0 }, 5).size;
  assert.strictEqual(reach(25), 2); // reaches 5px into the second square
  assert.strictEqual(reach(24), 1); // reaches 6px into it
});

test("reachableCells() matches the simple search on random boards", () => {
  // The original, slow version: check every cell against every obstacle.
  const slow = (obstacles, board, size, start, inset) => {
    const cells = new Set();
    const queue = [start];
    while (queue.length) {
      const { x, y } = queue.pop();
      const key = `${x},${y}`;
      if (x < 0 || y < 0 || x + size > board.width || y + size > board.height) continue;
      if (cells.has(key) || OD.hits(obstacles, x + inset, y + inset, size - inset * 2)) continue;
      cells.add(key);
      queue.push({ x: x + size, y }, { x: x - size, y }, { x, y: y + size }, { x, y: y - size });
    }
    return cells;
  };
  let seed = 7;
  const rand = () => ((seed = (seed * 1103515245 + 12345) % 2147483648) / 2147483648);
  for (let run = 0; run < 300; run++) {
    const board = { width: 90 + Math.floor(rand() * 200), height: 90 + Math.floor(rand() * 200) };
    const obstacles = Array.from({ length: Math.floor(rand() * 8) }, () =>
      rand() < 0.3
        ? { type: "circle", x: rand() * board.width, y: rand() * board.height, radius: 5 + rand() * 30 }
        : { type: "rect", x: rand() * board.width, y: rand() * board.height, width: 5 + rand() * 80, height: 5 + rand() * 80 }
    );
    const start = { x: 15 * Math.floor(rand() * 4) + (run % 3) * 4, y: 15 * Math.floor(rand() * 4) };
    const inset = run % 2 ? 5 : 0;
    const fast = OD.reachableCells(obstacles, board, 15, start, inset);
    assert.deepStrictEqual([...fast].sort(), [...slow(obstacles, board, 15, start, inset)].sort(), `run ${run}`);
  }
});

test("reachableCells() is fast on a page-sized board", () => {
  const board = { width: 1500, height: 30000 }; // 100 x 2000 cells
  const obstacles = Array.from({ length: 1500 }, (_, i) =>
    ({ type: "rect", x: (i * 97) % 1400, y: i * 20, width: 60, height: 30 }));
  const t0 = Date.now();
  const cells = OD.reachableCells(obstacles, board, 15, { x: 1485, y: 0 }, 5); // right edge is always free
  assert.ok(cells.size > 150000);
  assert.ok(Date.now() - t0 < 1000, `took ${Date.now() - t0} ms`);
});

test("viewArea makes the size limit per screen instead of per board", () => {
  const tallBoard = { width: 600, height: 6000 };
  const big = el(0, 1000, 500, 300, "figure"); // 150000 px²: 4% of the board, 56% of a 600x450 screen
  assert.strictEqual(OD.select([big], { ...base, board: tallBoard }).length, 1);
  assert.strictEqual(OD.select([big], { ...base, board: tallBoard, viewArea: 600 * 450 }).length, 0);
});

test("select() requires a board size", () => {
  assert.throws(() => OD.select([], {}), /board/);
});