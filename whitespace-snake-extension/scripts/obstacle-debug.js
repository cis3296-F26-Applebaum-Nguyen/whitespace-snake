/**
 * Obstacle debug view: press Alt+O on any page to show what ObstacleDetector picks,
 * press Alt+O again to hide it. Red = rect obstacles, blue = circles, green = snake start area.
 *
 * Load it after obstacle-detector.js in manifest.json:
 *   "js": ["scripts/snake-engine.js", "scripts/obstacle-detector.js", "scripts/obstacle-debug.js", "menu.js"]
 * It's a developer tool; remove it from the manifest before a release if the team prefers.
 */
(() => {
  if (window.__obstacleDebugInstalled) return;
  window.__obstacleDebugInstalled = true;

  function toggleObstacleDebug() {
    // Tweak detector options here to see how the choices change.
    const OPTIONS = {
      // maxCoverage: 0.35,
      // maxElementFraction: 0.35,
      // maxCount: 40,
      // snap: true,
    };
    const SEGMENT_SIZE = 15;
    const HUD_HEIGHT = 40;
    const SHOW_GRID = true;
    // Same start as menu.js: head at (4, 6) segments heading right, 4 long.
    const KEEP_CLEAR = [{ x: 0, y: SEGMENT_SIZE * 5, width: SEGMENT_SIZE * 12, height: SEGMENT_SIZE * 3 }];

    const ID = "obstacle-debug-overlay";
    if (window.__obstacleDebugOff) {
      window.__obstacleDebugOff();
      console.log("[obstacle-debug] off");
      return;
    }
    if (typeof window.ObstacleDetector !== "object") {
      console.warn("[obstacle-debug] ObstacleDetector not loaded; list scripts/obstacle-detector.js before this file in manifest.json");
      return;
    }

    const cv = document.createElement("canvas");
    cv.id = ID;
    Object.assign(cv.style, { position: "fixed", pointerEvents: "none", zIndex: "2147483647" });
    document.documentElement.appendChild(cv);
    const ctx = cv.getContext("2d");

    function draw() {
      const w = Math.floor(innerWidth / SEGMENT_SIZE) * SEGMENT_SIZE;
      const h = Math.floor((innerHeight - HUD_HEIGHT) / SEGMENT_SIZE) * SEGMENT_SIZE;
      cv.width = w;
      cv.height = h;
      cv.style.left = (innerWidth - w) / 2 + "px";
      cv.style.top = HUD_HEIGHT + (innerHeight - HUD_HEIGHT - h) / 2 + "px";

      const obstacles = ObstacleDetector.detect({
        canvas: cv,
        segmentSize: SEGMENT_SIZE,
        keepClear: KEEP_CLEAR,
        ignoreSelector: "#snake-ext-root, #" + ID,
        ...OPTIONS,
      });

      ctx.clearRect(0, 0, w, h);
      if (SHOW_GRID) {
        ctx.strokeStyle = "rgba(0,0,0,0.06)";
        ctx.lineWidth = 1;
        ctx.beginPath();
        for (let x = 0; x <= w; x += SEGMENT_SIZE) { ctx.moveTo(x + 0.5, 0); ctx.lineTo(x + 0.5, h); }
        for (let y = 0; y <= h; y += SEGMENT_SIZE) { ctx.moveTo(0, y + 0.5); ctx.lineTo(w, y + 0.5); }
        ctx.stroke();
      }

      // Board outline and the snake's keep-clear start area.
      ctx.strokeStyle = "#7c3aed";
      ctx.lineWidth = 2;
      ctx.strokeRect(1, 1, w - 2, h - 2);
      for (const k of KEEP_CLEAR) {
        ctx.fillStyle = "rgba(34,197,94,0.18)";
        ctx.fillRect(k.x, k.y, k.width, k.height);
      }

      ctx.font = "bold 11px system-ui, sans-serif";
      ctx.lineWidth = 2;
      let area = 0;
      for (const ob of obstacles) {
        const isCircle = ob.type === "circle";
        ctx.fillStyle = isCircle ? "rgba(37,99,235,0.25)" : "rgba(239,68,68,0.25)";
        ctx.strokeStyle = isCircle ? "#2563eb" : "#ef4444";
        ctx.beginPath();
        if (isCircle) {
          ctx.arc(ob.x, ob.y, ob.radius, 0, Math.PI * 2);
          area += Math.PI * ob.radius ** 2;
        } else {
          ctx.rect(ob.x, ob.y, ob.width, ob.height);
          area += ob.width * ob.height;
        }
        ctx.fill();
        ctx.stroke();
        const lx = isCircle ? ob.x - ob.radius : ob.x;
        const ly = isCircle ? ob.y - ob.radius : ob.y;
        ctx.fillStyle = ctx.strokeStyle;
        ctx.fillText(ob.source, lx + 3, ly + 12);
      }

      // Summary in the top-right corner.
      const label = `${obstacles.length} obstacles · ${Math.round((area / (w * h)) * 100)}% of board`;
      ctx.fillStyle = "rgba(17,17,17,0.8)";
      ctx.fillRect(w - 230, 6, 224, 22);
      ctx.fillStyle = "#fff";
      ctx.fillText(label, w - 222, 21);

      window.__obstacleDebugLast = obstacles; // inspect in the console
    }

    let queued = false;
    const redraw = () => {
      if (queued) return;
      queued = true;
      requestAnimationFrame(() => { queued = false; draw(); });
    };
    addEventListener("scroll", redraw, true);
    addEventListener("resize", redraw);

    window.__obstacleDebugOff = () => {
      removeEventListener("scroll", redraw, true);
      removeEventListener("resize", redraw);
      cv.remove();
      delete window.__obstacleDebugOff;
    };

    draw();
    console.log("[obstacle-debug] on:", window.__obstacleDebugLast);
  }

  window.addEventListener(
    "keydown",
    (e) => {
      if (e.altKey && e.code === "KeyO") {
        e.preventDefault();
        e.stopPropagation();
        toggleObstacleDebug();
      }
    },
    true
  );
})();
