/**
 * ObstacleDetector: finds objects on the page and picks which ones become obstacles.
 *
 * Output is a list of shapes in CANVAS pixels (same space as SnakeEngine):
 *   { type: "rect",   x, y, width, height, source }  // x, y = top-left corner
 *   { type: "circle", x, y, radius,        source }  // x, y = center
 * `source` is the tag name it came from (e.g. "img", "button", "h1").
 *
 * Two steps, so the rules can be unit-tested without a browser:
 *   collect(doc)        reads the DOM  -> candidates in VIEWPORT pixels
 *   select(candidates)  pure rules     -> obstacles in CANVAS pixels
 *
 * Usage (in menu.js, after the canvas is sized):
 *   const obstacles = ObstacleDetector.detect({
 *     canvas,
 *     segmentSize: SEGMENT_SIZE,
 *     keepClear: [{ x: 0, y: SEGMENT_SIZE * 4, width: SEGMENT_SIZE * 12, height: SEGMENT_SIZE * 3 }],
 *   });
 *   // isPlayable: inside the canvas AND !ObstacleDetector.hits(obstacles, x, y, size)
 */
(function (root) {
  "use strict";

  // Elements that usually look like "an object" on a page.
  const CANDIDATE_SELECTOR = [
    "img", "svg", "video", "canvas", "iframe", "picture", "figure",
    "button", "input", "select", "textarea", "[role='button']",
    "h1", "h2", "h3", "h4", "h5", "h6", "p", "li", "a", "blockquote", "pre", "table",
  ].join(",");

  // For these, use the box around the actual text, not the full-width block.
  const TEXT_TAGS = new Set(["h1", "h2", "h3", "h4", "h5", "h6", "p", "li", "a", "blockquote", "pre"]);

  const DEFAULTS = {
    segmentSize: 15,
    minSize: null,            // smallest width/height kept (px); defaults to segmentSize
    maxElementFraction: 0.25, // skip any single element larger than this share of the board (layout wrappers)
    viewArea: null,           // area (px²) maxElementFraction is measured against; defaults to the board's.
                              // Pass one screen's area when the board is the whole page.
    maxCoverage: 0.35,        // stop adding once obstacles cover this share of the board
    maxCount: 40,             // most obstacles returned
    containedThreshold: 0.8,  // skip a candidate if this share of it is inside an already-chosen obstacle
    minGap: null,             // smallest space kept between any two obstacles (px); defaults to 2 * segmentSize,
                              // which always leaves a full grid row/column free, even when obstacles aren't snapped
    circleAspectTolerance: 0.15, // width/height may differ by this much and still count as a circle
    snap: true,               // snap rects outward to the segment grid
    keepClear: [],            // rects (canvas px) that must stay free, e.g. the snake's start area
  };

  // ---------- step 1: read the page ----------

  /**
   * Collect visible candidate elements from the page.
   * @param {Document} [doc=document]
   * @param {{ignoreSelector?: string}} [opts]  elements inside this selector are skipped (the game overlay)
   * @returns {Array<{x:number,y:number,width:number,height:number,borderRadius:number,source:string}>}
   *          positions in VIEWPORT pixels
   */
  function collect(doc = document, { ignoreSelector = "#snake-ext-root", wholePage = false } = {}) {
    const win = doc.defaultView;
    const out = [];
    const viewport = { x: 0, y: 0, width: win.innerWidth, height: win.innerHeight };
    // Whole-page mode looks at elements outside the screen too, so it needs to know which
    // containers clip their content and which parts of the page are fixed to the screen.
    const layers = wholePage ? makeLayerInfo(win) : null;

    for (const el of doc.querySelectorAll(CANDIDATE_SELECTOR)) {
      if (ignoreSelector && el.closest(ignoreSelector)) continue;
      if (el.tagName === "INPUT" && el.type === "hidden") continue;

      // Skip off-screen elements before the slower checks, so scanning while scrolling stays fast.
      const r = el.getBoundingClientRect();
      if (r.width <= 0 || r.height <= 0) continue;
      if (!wholePage && !intersect({ x: r.left, y: r.top, width: r.width, height: r.height }, viewport)) continue;

      const style = win.getComputedStyle(el);
      if (style.display === "none" || style.visibility === "hidden" || parseFloat(style.opacity) === 0) continue;

      const tag = el.tagName.toLowerCase();
      let rect = { x: r.left, y: r.top, width: r.width, height: r.height };
      if (TEXT_TAGS.has(tag)) {
        // Tighter box around the text. Some pages have odd hidden pieces that make the
        // text box huge, so never let it grow past the element's own box.
        const range = doc.createRange();
        range.selectNodeContents(el);
        const t = range.getBoundingClientRect();
        const tight = intersect({ x: t.left, y: t.top, width: t.width, height: t.height }, rect);
        if (tight) rect = tight;
      }

      if (layers) {
        // Sticky and fixed parts (headers, chat widgets) move with the screen, not the page.
        if (isFixedPosition(style) || layers(el.parentElement).fixed) continue;
        // Cut away anything hidden by a container that clips its content (closed menus, carousels).
        const clip = layers(el.parentElement).clip;
        if (clip) rect = intersect(rect, clip);
        if (!rect) continue;
      }
      if (rect.width <= 0 || rect.height <= 0) continue;

      // On screen we can also check that nothing covers the element. Off screen (whole-page
      // mode only) the visibility and clipping checks above have to do.
      const onScreen = intersect(rect, viewport);
      if (onScreen ? !isOnTop(doc, el, rect, ignoreSelector, layers) : !wholePage) continue;

      out.push({
        x: rect.x,
        y: rect.y,
        width: rect.width,
        height: rect.height,
        borderRadius: parseRadius(style.borderTopLeftRadius, Math.min(rect.width, rect.height)),
        source: tag,
      });
    }
    return out;
  }

  /**
   * True if the element is actually what the user sees at the middle of its visible part:
   * not off screen, not covered by something else, not clipped away inside a closed menu.
   * Elements of the game overlay (ignoreSelector) are looked through. With `layers`
   * (whole-page mode), fixed and sticky parts of the page are looked through too, since
   * they only cover the element at the current scroll position.
   */
  function isOnTop(doc, el, rect, ignoreSelector, layers = null) {
    const win = doc.defaultView;
    const visible = intersect(rect, { x: 0, y: 0, width: win.innerWidth, height: win.innerHeight });
    if (!visible) return false;
    const cx = visible.x + visible.width / 2;
    const cy = visible.y + visible.height / 2;
    const top = doc.elementsFromPoint(cx, cy).find((e) =>
      !(ignoreSelector && e.closest(ignoreSelector)) &&
      !(layers && (layers(e).fixed || isFixedPosition(win.getComputedStyle(e))))
    );
    return !!top && (top === el || el.contains(top));
  }

  function isFixedPosition(style) {
    return style.position === "fixed" || style.position === "sticky";
  }

  /**
   * For each element (memoized for one scan): whether it sits inside a fixed/sticky part of the
   * page, and the area its clipping containers (overflow other than visible) leave visible.
   */
  function makeLayerInfo(win) {
    const doc = win.document;
    const memo = new Map();
    const NONE = { fixed: false, clip: null };
    const EMPTY = { x: 0, y: 0, width: 0, height: 0 };
    const info = (el) => {
      if (!el || el.nodeType !== 1 || el === doc.documentElement) return NONE;
      let v = memo.get(el);
      if (v) return v;
      const parent = info(el.parentElement);
      const style = win.getComputedStyle(el);
      const fixed = parent.fixed || isFixedPosition(style);
      let clip = parent.clip;
      // <body> usually passes its overflow on to the page itself, so it never clips here.
      if (!fixed && el !== doc.body && (style.overflowX !== "visible" || style.overflowY !== "visible")) {
        const r = el.getBoundingClientRect();
        const own = { x: r.left, y: r.top, width: r.width, height: r.height };
        clip = clip ? intersect(clip, own) || EMPTY : own;
      }
      v = { fixed, clip };
      memo.set(el, v);
      return v;
    };
    return info;
  }

  function parseRadius(value, minSide) {
    const n = parseFloat(value);
    if (!Number.isFinite(n)) return 0;
    return String(value).trim().endsWith("%") ? (n / 100) * minSide : n;
  }

  // ---------- step 2: choose obstacles (pure) ----------

  /**
   * Turn candidates into obstacles.
   * @param {Array} candidates  output of collect() (viewport px)
   * @param {object} opts
   * @param {{width:number,height:number}} opts.board   canvas size
   * @param {{left:number,top:number}} [opts.offset]    canvas position in the viewport
   *        (canvas.getBoundingClientRect()); subtracted from every candidate
   * Other options: see DEFAULTS.
   */
  function select(candidates, opts) {
    const o = { ...DEFAULTS, ...opts };
    if (!o.board) throw new Error("select() needs opts.board = { width, height }");
    const offset = o.offset ?? { left: 0, top: 0 };
    const minSize = o.minSize ?? o.segmentSize;
    const boardArea = o.board.width * o.board.height;
    // "Too big" is judged against one screen, so a page-sized board doesn't let huge wrappers through.
    const sizeLimitArea = o.viewArea ?? boardArea;

    // Convert to canvas coordinates and clip to the board.
    const boxes = [];
    for (const c of candidates) {
      const box = clip(
        { x: c.x - offset.left, y: c.y - offset.top, width: c.width, height: c.height },
        o.board
      );
      if (!box || box.width < minSize || box.height < minSize) continue;
      if (box.width * box.height > o.maxElementFraction * sizeLimitArea) continue;
      boxes.push({ ...box, borderRadius: c.borderRadius ?? 0, source: c.source ?? "unknown" });
    }

    // Pass 1, biggest first: drop things nested inside something already kept
    // (e.g. the icon inside a button), so each object on screen appears once.
    boxes.sort((a, b) => area(b) - area(a));
    const shapes = [];
    const kept = makeIndex(); // only compare with shapes nearby: pages can have thousands
    for (const box of boxes) {
      const shape = toShape(box, o);
      const b = boundsOf(shape);
      if (o.keepClear.some((k) => rectsOverlap(b, k))) continue;
      if (kept.some(b, (s) => overlapArea(b, boundsOf(s)) >= o.containedThreshold * area(b))) continue;
      shapes.push(shape);
      kept.add(shape, b);
    }

    // Pass 2: spend the budget on images and controls before text, then biggest first.
    // Anything closer than minGap to an obstacle already chosen is dropped, so obstacles
    // stay separate and the snake can always fit between them.
    shapes.sort((a, b) => priority(a.source) - priority(b.source) || area(boundsOf(b)) - area(boundsOf(a)));
    const minGap = o.minGap ?? o.segmentSize * 2;
    const chosen = [];
    const picked = makeIndex();
    let covered = 0;
    for (const shape of shapes) {
      if (chosen.length >= o.maxCount) break;
      const b = boundsOf(shape);
      const around = { x: b.x - minGap, y: b.y - minGap, width: b.width + minGap * 2, height: b.height + minGap * 2 };
      if (picked.some(around, (c) => gapBetween(shape, c) < minGap)) continue;
      const a = area(b);
      if (covered + a > o.maxCoverage * boardArea) continue;
      chosen.push(shape);
      picked.add(shape, b);
      covered += a;
    }
    return chosen;
  }

  /**
   * Shapes filed by area, so "is anything near this rect...?" only looks at shapes close by
   * instead of all of them.
   */
  function makeIndex(cellSize = 256) {
    const buckets = new Map();
    const eachKey = (r, fn) => {
      const x1 = Math.floor((r.x + r.width) / cellSize);
      const y1 = Math.floor((r.y + r.height) / cellSize);
      for (let gx = Math.floor(r.x / cellSize); gx <= x1; gx++) {
        for (let gy = Math.floor(r.y / cellSize); gy <= y1; gy++) {
          if (fn(`${gx},${gy}`)) return true;
        }
      }
      return false;
    };
    return {
      add(shape, bounds) {
        eachKey(bounds, (key) => {
          let bucket = buckets.get(key);
          if (!bucket) buckets.set(key, (bucket = []));
          bucket.push(shape);
        });
      },
      /** True if `test` passes for any shape filed in the cells that `rect` touches. */
      some(rect, test) {
        return eachKey(rect, (key) => (buckets.get(key) || []).some(test));
      },
    };
  }

  const PRIORITY = {
    img: 0, svg: 0, video: 0, canvas: 0, iframe: 0, picture: 0, figure: 0,
    button: 1, input: 1, select: 1, textarea: 1,
    h1: 2, h2: 2, h3: 2, h4: 2, h5: 2, h6: 2,
  };
  function priority(source) {
    return PRIORITY[source] ?? 3;
  }

  function area(r) {
    return r.width * r.height;
  }

  function toShape(box, o) {
    const { x, y, width, height, borderRadius, source } = box;
    const minSide = Math.min(width, height);
    const roughlySquare = Math.abs(width - height) <= o.circleAspectTolerance * Math.max(width, height);
    if (roughlySquare && borderRadius >= minSide / 2 - 1) {
      return { type: "circle", x: x + width / 2, y: y + height / 2, radius: minSide / 2, source };
    }
    if (!o.snap) return { type: "rect", x, y, width, height, source };
    const s = o.segmentSize;
    const left = Math.floor(x / s) * s;
    const top = Math.floor(y / s) * s;
    const right = Math.min(Math.ceil((x + width) / s) * s, Math.floor(o.board.width / s) * s);
    const bottom = Math.min(Math.ceil((y + height) / s) * s, Math.floor(o.board.height / s) * s);
    return { type: "rect", x: left, y: top, width: right - left, height: bottom - top, source };
  }

  // ---------- one-call helper for the browser ----------

  /** Collect + select using the game canvas's size and position. */
  function detect({ canvas, doc = document, ignoreSelector, ...opts }) {
    const r = canvas.getBoundingClientRect();
    return select(collect(doc, { ignoreSelector }), {
      ...opts,
      board: { width: canvas.width, height: canvas.height },
      offset: { left: r.left, top: r.top },
    });
  }

  // ---------- geometry helpers ----------

  /** True if the square at (x, y) with side `size` touches any obstacle. Use inside isPlayable. */
  function hits(obstacles, x, y, size) {
    for (const ob of obstacles) {
      if (ob.type === "circle") {
        const nx = clamp(ob.x, x, x + size);
        const ny = clamp(ob.y, y, y + size);
        if ((ob.x - nx) ** 2 + (ob.y - ny) ** 2 < ob.radius ** 2) return true;
      } else if (rectsOverlap({ x, y, width: size, height: size }, ob)) {
        return true;
      }
    }
    return false;
  }

  /**
   * Grid squares the snake can get to from `start` without touching an obstacle.
   * Pockets sealed off by obstacles are left out, so apples never spawn in them.
   * `inset` forgives small overlaps: a square only counts as blocked when an obstacle
   * reaches more than `inset` px into it. Useful when obstacles aren't snapped to the grid.
   * @returns {{has(key: string): boolean, size: number}} iterable set of "x,y" keys (top-left corner, canvas px)
   */
  function reachableCells(obstacles, board, size, start, inset = 0) {
    // The grid lines up with `start`, so cells sit at start.x + k*size (k may be negative).
    const ox = ((start.x % size) + size) % size;
    const oy = ((start.y % size) + size) % size;
    const cols = Math.max(0, Math.floor((board.width - ox) / size));
    const rows = Math.max(0, Math.floor((board.height - oy) / size));
    const seen = new Uint8Array(cols * rows); // 1 = reachable
    const cells = makeCellSet(seen, cols, rows, size, ox, oy);
    const sc = Math.round((start.x - ox) / size);
    const sr = Math.round((start.y - oy) / size);
    if (sc < 0 || sr < 0 || sc >= cols || sr >= rows) return cells;

    // Mark blocked cells once per obstacle, only around that obstacle. Checking every cell
    // against every obstacle is far too slow when the board is a whole page.
    const blocked = new Uint8Array(cols * rows);
    const inner = size - inset * 2;
    for (const ob of obstacles) {
      const b = boundsOf(ob);
      const c0 = Math.max(0, Math.floor((b.x - ox) / size) - 1);
      const c1 = Math.min(cols - 1, Math.floor((b.x + b.width - ox) / size));
      const r0 = Math.max(0, Math.floor((b.y - oy) / size) - 1);
      const r1 = Math.min(rows - 1, Math.floor((b.y + b.height - oy) / size));
      for (let r = r0; r <= r1; r++) {
        for (let c = c0; c <= c1; c++) {
          const i = r * cols + c;
          if (!blocked[i] && hits([ob], ox + c * size + inset, oy + r * size + inset, inner)) blocked[i] = 1;
        }
      }
    }

    // Flood fill from the start cell.
    const queue = new Int32Array(cols * rows);
    let head = 0;
    let tail = 0;
    const first = sr * cols + sc;
    if (blocked[first]) return cells;
    seen[first] = 1;
    queue[tail++] = first;
    while (head < tail) {
      const i = queue[head++];
      const c = i % cols;
      const r = (i - c) / cols;
      cells.size++;
      if (c > 0) visit(i - 1);
      if (c < cols - 1) visit(i + 1);
      if (r > 0) visit(i - cols);
      if (r < rows - 1) visit(i + cols);
    }
    return cells;

    function visit(j) {
      if (seen[j] || blocked[j]) return;
      seen[j] = 1;
      queue[tail++] = j;
    }
  }

  /**
   * Read-only set of "x,y" keys backed by a grid of flags, so a page-sized board doesn't
   * need hundreds of thousands of strings. Supports has(), size and iteration like a Set.
   */
  function makeCellSet(flags, cols, rows, size, ox, oy) {
    return {
      size: 0,
      has(key) {
        const comma = key.indexOf(",");
        const x = Number(key.slice(0, comma));
        const y = Number(key.slice(comma + 1));
        const c = (x - ox) / size;
        const r = (y - oy) / size;
        if (!Number.isInteger(c) || !Number.isInteger(r) || c < 0 || r < 0 || c >= cols || r >= rows) return false;
        return flags[r * cols + c] === 1;
      },
      *[Symbol.iterator]() {
        for (let i = 0; i < flags.length; i++) {
          if (flags[i]) yield `${ox + (i % cols) * size},${oy + Math.floor(i / cols) * size}`;
        }
      },
    };
  }

  /**
   * Shortest distance between the outlines of two obstacles (0 if they touch or overlap).
   * Circles use their round edge, so a circle next to a rectangle's corner isn't counted as close.
   */
  function gapBetween(a, b) {
    if (a.type === "circle" && b.type === "circle") {
      return Math.max(0, Math.hypot(a.x - b.x, a.y - b.y) - a.radius - b.radius);
    }
    if (a.type === "circle" || b.type === "circle") {
      const circle = a.type === "circle" ? a : b;
      const rect = a.type === "circle" ? b : a;
      const nx = clamp(circle.x, rect.x, rect.x + rect.width);
      const ny = clamp(circle.y, rect.y, rect.y + rect.height);
      return Math.max(0, Math.hypot(circle.x - nx, circle.y - ny) - circle.radius);
    }
    const dx = Math.max(0, b.x - (a.x + a.width), a.x - (b.x + b.width));
    const dy = Math.max(0, b.y - (a.y + a.height), a.y - (b.y + b.height));
    return Math.hypot(dx, dy);
  }

  function boundsOf(s) {
    return s.type === "circle"
      ? { x: s.x - s.radius, y: s.y - s.radius, width: s.radius * 2, height: s.radius * 2 }
      : s;
  }

  function clip(b, board) {
    return intersect(b, { x: 0, y: 0, width: board.width, height: board.height });
  }

  function intersect(a, b) {
    const x = Math.max(a.x, b.x);
    const y = Math.max(a.y, b.y);
    const right = Math.min(a.x + a.width, b.x + b.width);
    const bottom = Math.min(a.y + a.height, b.y + b.height);
    if (right <= x || bottom <= y) return null;
    return { x, y, width: right - x, height: bottom - y };
  }

  function rectsOverlap(a, b) {
    return a.x < b.x + b.width && a.x + a.width > b.x && a.y < b.y + b.height && a.y + a.height > b.y;
  }

  function overlapArea(a, b) {
    const w = Math.min(a.x + a.width, b.x + b.width) - Math.max(a.x, b.x);
    const h = Math.min(a.y + a.height, b.y + b.height) - Math.max(a.y, b.y);
    return w > 0 && h > 0 ? w * h : 0;
  }

  function clamp(v, lo, hi) {
    return Math.max(lo, Math.min(hi, v));
  }

  const ObstacleDetector = { collect, select, detect, hits, reachableCells, DEFAULTS: Object.freeze({ ...DEFAULTS }) };

  // Works as a plain content script / DevTools snippet (global) and in Node (module.exports).
  root.ObstacleDetector = ObstacleDetector;
  if (typeof module !== "undefined" && module.exports) module.exports = ObstacleDetector;
})(typeof globalThis !== "undefined" ? globalThis : this);