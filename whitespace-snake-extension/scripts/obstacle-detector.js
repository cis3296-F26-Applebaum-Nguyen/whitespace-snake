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
    maxCoverage: 0.35,        // stop adding once obstacles cover this share of the board
    maxCount: 40,             // most obstacles returned
    containedThreshold: 0.8,  // skip a candidate if this share of it is inside an already-chosen obstacle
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
  function collect(doc = document, { ignoreSelector = "#snake-ext-root" } = {}) {
    const win = doc.defaultView;
    const out = [];

    for (const el of doc.querySelectorAll(CANDIDATE_SELECTOR)) {
      if (ignoreSelector && el.closest(ignoreSelector)) continue;
      if (el.tagName === "INPUT" && el.type === "hidden") continue;

      // Skip off-screen elements before the slower checks, so scanning while scrolling stays fast.
      const r = el.getBoundingClientRect();
      if (r.bottom <= 0 || r.right <= 0 || r.top >= win.innerHeight || r.left >= win.innerWidth) continue;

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
      if (rect.width <= 0 || rect.height <= 0) continue;
      if (!isOnTop(doc, el, rect, ignoreSelector)) continue;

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
   * Elements of the game overlay (ignoreSelector) are looked through.
   */
  function isOnTop(doc, el, rect, ignoreSelector) {
    const win = doc.defaultView;
    const visible = intersect(rect, { x: 0, y: 0, width: win.innerWidth, height: win.innerHeight });
    if (!visible) return false;
    const cx = visible.x + visible.width / 2;
    const cy = visible.y + visible.height / 2;
    const top = doc.elementsFromPoint(cx, cy).find((e) => !(ignoreSelector && e.closest(ignoreSelector)));
    return !!top && (top === el || el.contains(top));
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

    // Convert to canvas coordinates and clip to the board.
    const boxes = [];
    for (const c of candidates) {
      const box = clip(
        { x: c.x - offset.left, y: c.y - offset.top, width: c.width, height: c.height },
        o.board
      );
      if (!box || box.width < minSize || box.height < minSize) continue;
      if (box.width * box.height > o.maxElementFraction * boardArea) continue;
      boxes.push({ ...box, borderRadius: c.borderRadius ?? 0, source: c.source ?? "unknown" });
    }

    // Pass 1, biggest first: drop things nested inside something already kept
    // (e.g. the icon inside a button), so each object on screen appears once.
    boxes.sort((a, b) => area(b) - area(a));
    const shapes = [];
    for (const box of boxes) {
      const shape = toShape(box, o);
      const b = boundsOf(shape);
      if (o.keepClear.some((k) => rectsOverlap(b, k))) continue;
      if (shapes.some((s) => overlapArea(b, boundsOf(s)) >= o.containedThreshold * area(b))) continue;
      shapes.push(shape);
    }

    // Pass 2: spend the budget on images and controls before text, then biggest first.
    shapes.sort((a, b) => priority(a.source) - priority(b.source) || area(boundsOf(b)) - area(boundsOf(a)));
    const chosen = [];
    let covered = 0;
    for (const shape of shapes) {
      if (chosen.length >= o.maxCount) break;
      const a = area(boundsOf(shape));
      if (covered + a > o.maxCoverage * boardArea) continue;
      chosen.push(shape);
      covered += a;
    }
    return chosen;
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
   * @returns {Set<string>} keys of the form "x,y" (top-left corner, canvas px)
   */
  function reachableCells(obstacles, board, size, start, inset = 0) {
    const cells = new Set();
    const queue = [start];
    while (queue.length) {
      const { x, y } = queue.pop();
      const key = `${x},${y}`;
      if (x < 0 || y < 0 || x + size > board.width || y + size > board.height) continue;
      if (cells.has(key) || hits(obstacles, x + inset, y + inset, size - inset * 2)) continue;
      cells.add(key);
      queue.push({ x: x + size, y }, { x: x - size, y }, { x, y: y + size }, { x, y: y - size });
    }
    return cells;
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
