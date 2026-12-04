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

test("keeps elements that only partly overlap", () => {
  const obs = OD.select([el(100, 100, 60, 60), el(140, 100, 60, 60)], base);
  assert.strictEqual(obs.length, 2);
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

test("select() requires a board size", () => {
  assert.throws(() => OD.select([], {}), /board/);
});
