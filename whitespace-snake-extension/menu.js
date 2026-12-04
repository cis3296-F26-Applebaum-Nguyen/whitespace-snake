(() => {
  // Prevent duplicate injection if script runs twice
  if (document.getElementById('snake-ext-root')) return;
  if (typeof window.SnakeEngine !== 'function') {
    console.warn('SnakeEngine not loaded before Menu.js');
    return;
  }

  if (typeof window.ObstacleDetector !== 'object') {
    console.warn('ObstacleDetector not loaded before Menu.js');
    return;
  }

  const SEGMENT_SIZE = 15;
  const HUD_HEIGHT = 40; // px

  //Independent State
  const state = {
    gameStatus: 'PAUSED', // 'RUNNING' | 'PAUSED' | 'OVER'
    isVisible: false,
    tickCount: 0,
    loopId: null,
    fps: 4
  };

  //Build & Inject DOM
  const root = document.createElement('div');
  root.id = 'snake-ext-root';
  root.innerHTML = `
    <div id="snake-hud">
      <span>Ticks: <span id="snake-tick-val">0</span></span>
      <div class="snake-hud-actions">
        <button id="snake-toggle-pause-btn" class="snake-btn" type="button">Pause</button>
        <button id="snake-close-btn" class="snake-btn snake-btn-close" type="button" aria-label="Close">✕</button>
      </div>
    </div>
    <div id="snake-board-area">
      <canvas id="snake-canvas" width="300" height="300"></canvas>
      <div id="snake-pause-overlay" class="is-hidden">
        <h3 id="snake-pause-title">PAUSED</h3>
      </div>
    </div>
  `;
  document.body.appendChild(root);

  // Cache references
  const tickEl = document.getElementById('snake-tick-val');
  const togglePauseBtn = document.getElementById('snake-toggle-pause-btn');
  const closeBtn = document.getElementById('snake-close-btn');
  const pauseOverlay = document.getElementById('snake-pause-overlay');
  const pauseTitleEl = document.getElementById('snake-pause-title');
  const canvas = document.getElementById('snake-canvas');
  const ctx = canvas.getContext('2d');

  //SnakeEngine Setup
  let apple = null;
  
  // Fill the viewport, snapped to the segment grid
  const boardSize = { width: 0, height: 0 };
  canvas.width = Math.floor(root.clientWidth / SEGMENT_SIZE) * SEGMENT_SIZE;
  canvas.height = Math.floor((root.clientHeight - HUD_HEIGHT) / SEGMENT_SIZE) * SEGMENT_SIZE;
  boardSize.width = canvas.width;
  boardSize.height = canvas.height;

  // Obstacles come from the page elements behind the canvas
  let obstacles = [];
  let playableCells = null; // "x,y" of every square the snake can reach; built when first needed
  let obstaclesStale = false; // page moved since the last scan
  let rescanFrame = null;
  let appleTimer = null;

  // Obstacles keep the elements' real size, so let the snake graze an edge by this much (px)
  const EDGE_FORGIVENESS = 5;

  // Squares around the starting snake that must stay free
  const START_AREA = {
    x: 0,
    y: SEGMENT_SIZE * 5,
    width: SEGMENT_SIZE * 12,
    height: SEGMENT_SIZE * 3
  };

  function scanObstacles(keepClear) {
    obstacles = window.ObstacleDetector.detect({
      canvas,
      segmentSize: SEGMENT_SIZE,
      snap: false,
      keepClear: [keepClear]
    });
    playableCells = null;
    obstaclesStale = false;
  }

  function isPlayableCell(x, y) {
    playableCells ??= window.ObstacleDetector.reachableCells(
      obstacles, boardSize, SEGMENT_SIZE, snake.getHead(), EDGE_FORGIVENESS
    );
    return playableCells.has(`${x},${y}`);
  }

  // Match the obstacles to the page again mid-game, without dropping one on the snake's head
  function rescanObstacles() {
    const head = snake.getHead();
    const margin = SEGMENT_SIZE * 3;
    scanObstacles({
      x: head.x - margin,
      y: head.y - margin,
      width: margin * 2 + SEGMENT_SIZE,
      height: margin * 2 + SEGMENT_SIZE
    });
    render();

    // Move a covered apple only once the page settles, so it doesn't jump around mid-scroll
    clearTimeout(appleTimer);
    appleTimer = setTimeout(() => {
      if (apple && isPlayableCell(apple.x, apple.y)) return;
      apple = snake.spawnApple(boardSize);
      render();
    }, 150);
  }

  // Follow the page every frame while it scrolls or resizes
  function onPageMoved() {
    obstaclesStale = true;
    if (rescanFrame !== null) return;
    rescanFrame = requestAnimationFrame(() => {
      rescanFrame = null;
      // The canvas has no position while hidden; showContainer() rescans instead
      if (state.isVisible && obstaclesStale) rescanObstacles();
    });
  }

  const snake = new window.SnakeEngine({
    x: SEGMENT_SIZE * 4,
    y: SEGMENT_SIZE * 6,
    segmentSize: SEGMENT_SIZE,
    initialLength: 4,
    direction: 'right',
    isPlayable: isPlayableCell,
    getApple: () => apple
  });
  scanObstacles(START_AREA);
  apple = snake.spawnApple(boardSize);

  //Lifecycle & Loop Management
  function startLoop() {
    if (state.loopId !== null) return;

    state.loopId = setInterval(() => {
      if (state.gameStatus !== 'RUNNING') return;
      tick();
      render();
    }, 1000 / state.fps);
  }

  function stopLoop() {
    if (state.loopId !== null) {
      clearInterval(state.loopId);
      state.loopId = null;
    }
  }

  function pauseGame() {
    if (state.gameStatus === 'OVER') return;
    state.gameStatus = 'PAUSED';
    stopLoop();
    syncUI();
  }

  function resumeGame() {
    if (state.gameStatus === 'OVER') return;
    state.gameStatus = 'RUNNING';
    syncUI();
    startLoop();
  }
  
  function respawnGame() {
    snake.reset();
    scanObstacles(START_AREA);
    apple = snake.spawnApple(boardSize);
    state.tickCount = 0;
    state.gameStatus = 'RUNNING';
    stopLoop();
    syncUI();
    render();
    startLoop();
  }

  function hideContainer() {
    // Closing hides the UI and pauses an active game while preserving ticks & snake
    state.isVisible = false;
    pauseGame();
    syncUI();
  }

  function showContainer() {
    // Reopening shows the container in its PAUSED state; requires explicit resume
    state.isVisible = true;
    syncUI();
    if (obstaclesStale) rescanObstacles();
    render();
  }

  function toggleContainer() {
    state.isVisible ? hideContainer() : showContainer();
  }

  //UI & Canvas Rendering
  function syncUI() {
    root.classList.toggle('is-hidden', !state.isVisible);

    const isPaused = state.gameStatus === 'PAUSED';
    const isOver = state.gameStatus === 'OVER';
    const showOverlay = isPaused || isOver;

    pauseOverlay.classList.toggle('is-hidden', !showOverlay);

    if(isOver){
        pauseTitleEl.textContent ='Game Over';
        togglePauseBtn.textContent = 'Respawn';

    }else{
        pauseTitleEl.textContent ='Paused';  
        togglePauseBtn.textContent = isPaused ? 'Resume' : 'Pause';
    }
    tickEl.textContent = state.tickCount;
  }

  function tick() {
    const result = snake.tick();
    if (result.ateApple) apple = snake.spawnApple(boardSize);
    state.tickCount += 1;
    tickEl.textContent = state.tickCount;

    if (!result.alive) {
      state.gameStatus = 'OVER';
      stopLoop();
      syncUI();
    }
  }

  // Black outline on the element's edge with a thin white line around it, so it also shows on dark pages
  function drawObstacles() {
    const tracePath = (ob, inset) => {
      ctx.beginPath();
      if (ob.type === 'circle') {
        ctx.arc(ob.x, ob.y, ob.radius - inset, 0, Math.PI * 2);
      } else {
        ctx.rect(ob.x + inset, ob.y + inset, ob.width - inset * 2, ob.height - inset * 2);
      }
    };

    obstacles.forEach((ob) => {
      tracePath(ob, 0);
      ctx.fillStyle = 'rgba(0, 0, 0, 0.15)';
      ctx.fill();

      tracePath(ob, 0);
      ctx.strokeStyle = '#000000';
      ctx.lineWidth = 3;
      ctx.stroke();

      tracePath(ob, -2);
      ctx.strokeStyle = '#ffffff';
      ctx.lineWidth = 1;
      ctx.stroke();
    });
  }

  function render() {
    ctx.clearRect(0, 0, canvas.width, canvas.height);
    drawObstacles();

    // Draw snake segments (head slightly darker)
    const segments = snake.getSegments();
    segments.forEach((seg, index) => {
      ctx.fillStyle = index === 0 ? '#4ade80' : '#22c55e';
      ctx.fillRect(seg.x, seg.y, SEGMENT_SIZE - 1, SEGMENT_SIZE - 1);
    });
    if (apple) {
      ctx.fillStyle = '#ef4444';
      ctx.fillRect(apple.x, apple.y, SEGMENT_SIZE - 1, SEGMENT_SIZE - 1);
    }

  }

  //Event Listeners
  window.addEventListener('scroll', onPageMoved, true);
  window.addEventListener('resize', onPageMoved);

  togglePauseBtn.addEventListener('click', () => {
    if (state.gameStatus === 'OVER') {
      respawnGame();
    }else if (state.gameStatus === 'RUNNING') {
        pauseGame();
    }else{
        resumeGame();
    }
  });

  closeBtn.addEventListener('click', () => {
    hideContainer();
  });

  if (typeof chrome !== 'undefined' && chrome.runtime && chrome.runtime.onMessage) {
    chrome.runtime.onMessage.addListener((message, sender, sendResponse) => {
      if (message?.type === 'PLAY_GAME') {
        showContainer();
        if (state.gameStatus === 'OVER') {
          respawnGame();
        } else if (state.gameStatus === 'PAUSED') {
          resumeGame();
        } else {
          syncUI();
          render();
          startLoop();
        }
        sendResponse({ ok: true });
      }
    });
  }

  window.addEventListener(
    'keydown',
    (e) => {
      // Shortcut to reopen when closed: Alt + S
      if (e.altKey && e.code === 'KeyS') {
        e.preventDefault();
        e.stopPropagation();
        state.isVisible ? hideContainer() : showContainer();
        return;
      }


      if (!state.isVisible) return;

      const dir = window.SnakeEngine.keyToDirection(e.key);
      const isPauseKey = e.code === 'KeyP' || e.code === 'Escape';

      if (dir || isPauseKey) {
        e.preventDefault();
        e.stopPropagation();
      }

      if (dir && state.gameStatus === 'RUNNING') {
        snake.setDirection(dir);
      } else if (isPauseKey) {
        if (state.gameStatus === 'RUNNING') {
          pauseGame();
        } else if (state.gameStatus === 'PAUSED') {
          resumeGame();
        }
      }
    },
    true
  );

  // Boot
  render();
  syncUI();
})();