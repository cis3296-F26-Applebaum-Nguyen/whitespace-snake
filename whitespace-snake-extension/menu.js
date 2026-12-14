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
  const BEST_SCORE_STORAGE_KEY = 'snakeBestScore';
  const LEADERBOARD_STORAGE_KEY = 'snakeLeaderboard';
  const LEADERBOARD_SIZE = 5;

  // Difficulty curve: one level every few apples, each level a bit faster, up to a cap
  const BASE_SPEED = 4; // moves per second at level 1
  const SPEED_PER_LEVEL = 1;
  const MAX_SPEED = 12;
  const APPLES_PER_LEVEL = 3;

  const DIRECTIONS = ['up', 'down', 'left', 'right'];
  const KEY_BINDINGS_STORAGE_KEY = 'snakeKeyBindings';
  const ADAPTIVE_COLORS_STORAGE_KEY = 'snakeAdaptiveColors';
  const ADAPTIVE_OUTLINE_STORAGE_KEY = 'snakeAdaptiveOutline';
  const RED_GREEN_COLORBLIND_STORAGE_KEY = 'snakeRedGreenColorblind';
  const CUSTOM_COLORS_STORAGE_KEY = 'snakeCustomColors';
  const DEFAULT_CUSTOM_COLORS = { snake: '#22c55e', apple: '#ef4444' };
  const DEFAULT_KEY_BINDINGS = {
    up: [{ code: 'ArrowUp', label: 'Arrow Up' }, { code: 'KeyW', label: 'W' }],
    down: [{ code: 'ArrowDown', label: 'Arrow Down' }, { code: 'KeyS', label: 'S' }],
    left: [{ code: 'ArrowLeft', label: 'Arrow Left' }, { code: 'KeyA', label: 'A' }],
    right: [{ code: 'ArrowRight', label: 'Arrow Right' }, { code: 'KeyD', label: 'D' }]
  };

  //Independent State
  const state = {
    gameStatus: 'START', // 'START' | 'RUNNING' | 'PAUSED' | 'OVER' 
    isVisible: false,
    score: 0,
    bestScore: 0,
    loopId: null,
    fps: BASE_SPEED,
  };

  //Build & Inject DOM
  const root = document.createElement('div');
  root.id = 'snake-ext-root';
  root.innerHTML = `
    <div id="snake-hud">
      <span>Apples: <span id="snake-score-val">0</span> · Best: <span id="snake-best-val">0</span> · Level: <span id="snake-level-val">1</span></span>
      <div class="snake-hud-actions">
        <button id="snake-toggle-pause-btn" class="snake-btn" type="button">Pause</button>
        <button id="snake-close-btn" class="snake-btn snake-btn-close" type="button" aria-label="Close">✕</button>
      </div>
    </div>
    <div id="snake-board-area">
      <canvas id="snake-canvas" width="300" height="300"></canvas>
      <div id="snake-pause-overlay" class="is-hidden" role="dialog" aria-modal="true" aria-labelledby="snake-pause-title">
        <div id="snake-overlay-menu">
          <h3 id="snake-pause-title">White Space Snake</h3>
          <p id="snake-final-score" class="is-hidden"></p>
          <ol id="snake-leaderboard" class="is-hidden" aria-label="Top scores"></ol>
          <button id="snake-overlay-action-btn" class="snake-btn" type="button">Start Game</button>
          <button id="snake-settings-btn" class="snake-btn snake-btn-secondary" type="button">Settings</button>
        </div>
        <div id="snake-settings-view" class="is-hidden">
          <h2 id="snake-settings-title">Settings</h2>
          <h3 class="snake-settings-section-title">Keybinds</h3>
          <p>Choose a direction, then press any key to assign it.</p>
          <div id="snake-keybinds">
            <div class="snake-keybind-row">
              <span>Move up</span>
              <button id="snake-keybind-up" class="snake-btn snake-btn-secondary" type="button">Arrow Up / W</button>
            </div>
            <div class="snake-keybind-row">
              <span>Move down</span>
              <button id="snake-keybind-down" class="snake-btn snake-btn-secondary" type="button">Arrow Down / S</button>
            </div>
            <div class="snake-keybind-row">
              <span>Move left</span>
              <button id="snake-keybind-left" class="snake-btn snake-btn-secondary" type="button">Arrow Left / A</button>
            </div>
            <div class="snake-keybind-row">
              <span>Move right</span>
              <button id="snake-keybind-right" class="snake-btn snake-btn-secondary" type="button">Arrow Right / D</button>
            </div>
          </div>
          <button id="snake-keybind-reset" class="snake-btn snake-btn-secondary" type="button">Restore default keybinds</button>
          <p id="snake-keybind-status" role="status" aria-live="polite">Loading saved key bindings...</p>
          <h3 class="snake-settings-section-title">Custom colors</h3>
          <p>These colors apply when Adaptive colors and Red-Green Colorblind are off. The snake's head uses a lighter shade.</p>
          <div class="snake-setting-option">
            <label for="snake-custom-snake-color">Snake</label>
            <input id="snake-custom-snake-color" type="color" value="#22c55e" disabled>
          </div>
          <div class="snake-setting-option">
            <label for="snake-custom-apple-color">Apple</label>
            <input id="snake-custom-apple-color" type="color" value="#ef4444" disabled>
          </div>
          <p id="snake-custom-colors-status" role="status" aria-live="polite">Loading custom colors...</p>
          <button id="snake-custom-colors-reset" class="snake-btn snake-btn-secondary" type="button" disabled>Restore default colors</button>
          <div class="snake-setting-option">
            <label for="snake-adaptive-colors">Adaptive colors</label>
            <input id="snake-adaptive-colors" type="checkbox" disabled>
          </div>
          <p>Adapts colors to the page background. With Red-Green Colorblind on, it adjusts brightness while preserving blue and yellow.</p>
          <p id="snake-adaptive-colors-status" role="status" aria-live="polite">Loading color setting...</p>
          <div id="snake-adaptive-outline-option" class="snake-setting-suboption" hidden>
            <div class="snake-setting-option">
              <label for="snake-adaptive-outline">Show snake outline</label>
              <input id="snake-adaptive-outline" type="checkbox" disabled>
            </div>
            <p>Adds a contrasting outline around the snake.</p>
            <p id="snake-adaptive-outline-status" role="status" aria-live="polite">Loading outline setting...</p>
          </div>
          <h3 class="snake-settings-section-title">Accessibility</h3>
          <div class="snake-setting-option">
            <label for="snake-red-green-colorblind">Red-Green Colorblind</label>
            <input id="snake-red-green-colorblind" type="checkbox" disabled>
          </div>
          <p>Uses a blue snake and yellow apple instead of green and red.</p>
          <p id="snake-red-green-colorblind-status" role="status" aria-live="polite">Loading color setting...</p>
          <button id="snake-settings-back-btn" class="snake-btn" type="button">Back to game</button>
        </div>
      </div>
    </div>
  `;
  document.body.appendChild(root);

  // Cache references
  const scoreEl = document.getElementById('snake-score-val');
  const bestEl = document.getElementById('snake-best-val');
  const levelEl = document.getElementById('snake-level-val');
  const finalScoreEl = document.getElementById('snake-final-score');
  const leaderboardEl = document.getElementById('snake-leaderboard');
  const togglePauseBtn = document.getElementById('snake-toggle-pause-btn');
  const closeBtn = document.getElementById('snake-close-btn');
  const pauseOverlay = document.getElementById('snake-pause-overlay');
  const pauseTitleEl = document.getElementById('snake-pause-title');
  const overlayActionBtn = document.getElementById('snake-overlay-action-btn');
  const settingsBtn = document.getElementById('snake-settings-btn');
  const overlayMenu = document.getElementById('snake-overlay-menu');
  const settingsView = document.getElementById('snake-settings-view');
  const settingsBackBtn = document.getElementById('snake-settings-back-btn');
  const keyBindingButtons = Object.fromEntries(
    DIRECTIONS.map((direction) => [direction, document.getElementById(`snake-keybind-${direction}`)])
  );
  const restoreKeyBindingsBtn = document.getElementById('snake-keybind-reset');
  const keyBindingStatus = document.getElementById('snake-keybind-status');
  const adaptiveColorsCheckbox = document.getElementById('snake-adaptive-colors');
  const adaptiveColorsStatus = document.getElementById('snake-adaptive-colors-status');
  const adaptiveOutlineOption = document.getElementById('snake-adaptive-outline-option');
  const adaptiveOutlineCheckbox = document.getElementById('snake-adaptive-outline');
  const adaptiveOutlineStatus = document.getElementById('snake-adaptive-outline-status');
  const redGreenColorblindCheckbox = document.getElementById('snake-red-green-colorblind');
  const redGreenColorblindStatus = document.getElementById('snake-red-green-colorblind-status');
  const customSnakeColorInput = document.getElementById('snake-custom-snake-color');
  const customAppleColorInput = document.getElementById('snake-custom-apple-color');
  const customColorsStatus = document.getElementById('snake-custom-colors-status');
  const restoreCustomColorsBtn = document.getElementById('snake-custom-colors-reset');
  const canvas = document.getElementById('snake-canvas');
  const ctx = canvas.getContext('2d');
  let keyBindings = copyDefaultKeyBindings();
  let keyBindingCaptureDirection = null;
  let keyBindingsLoaded = false;
  let adaptiveColorsEnabled = false;
  let adaptiveOutlineEnabled = false;
  let adaptiveOutlineLoaded = false;
  let redGreenColorblindEnabled = false;
  let leaderboard = []; // top runs, highest first
  let customColors = { ...DEFAULT_CUSTOM_COLORS };
  let customColorsLoaded = false;

  function copyDefaultKeyBindings() {
    return JSON.parse(JSON.stringify(DEFAULT_KEY_BINDINGS));
  }

  function renderKeyBindings() {
    restoreKeyBindingsBtn.disabled = !keyBindingsLoaded;
    DIRECTIONS.forEach((direction) => {
      const button = keyBindingButtons[direction];
      button.disabled = !keyBindingsLoaded;
      button.textContent = keyBindingCaptureDirection === direction
        ? 'Press any key...'
        : keyBindings[direction].map((binding) => binding.label).join(' / ');
      button.setAttribute('aria-label', `Set Move ${direction} key`);
    });
  }

  function keyboardCode(event) {
    if (event.code && event.code !== 'Unidentified') return event.code;
    return `Key:${event.key.toLowerCase()}`;
  }

  function keyboardLabel(event) {
    if (event.key === ' ') return 'Space';
    if (event.key.startsWith('Arrow')) return event.key.replace('Arrow', 'Arrow ');
    return event.key.length === 1 ? event.key.toUpperCase() : event.key;
  }

  function parseBackgroundColor(value) {
    const match = value.match(/^rgba?\((.+)\)$/i);
    if (!match) return null;

    const parts = match[1].split(/[,/\s]+/).filter(Boolean);
    if (parts.length < 3) return null;

    const channels = parts.slice(0, 3).map(Number);
    const alpha = parts.length > 3
      ? Math.min(1, Math.max(0, parseFloat(parts[3]) / (parts[3].endsWith('%') ? 100 : 1)))
      : 1;
    if (channels.some((channel) => !Number.isFinite(channel)) || alpha === 0) return null;

    return { channels, alpha };
  }

  function pageBackgroundColorAt(x, y) {
    // Board point (x, y) is drawn at (x - scrollX, y - scrollY) on the canvas
    const canvasBounds = canvas.getBoundingClientRect();
    const viewportX = canvasBounds.left + (x - window.scrollX) + SEGMENT_SIZE / 2;
    const viewportY = canvasBounds.top + (y - window.scrollY) + SEGMENT_SIZE / 2;
    const pageElement = document.elementsFromPoint(viewportX, viewportY)
      .find((element) => !element.closest('#snake-ext-root')) || document.body;
    const ancestors = [];
    for (let element = pageElement; element; element = element.parentElement) {
      ancestors.push(element);
    }

    let color = [255, 255, 255];
    for (let index = ancestors.length - 1; index >= 0; index -= 1) {
      const background = parseBackgroundColor(
        window.getComputedStyle(ancestors[index]).backgroundColor
      );
      if (!background) continue;
      color = color.map((channel, channelIndex) =>
        Math.round(background.channels[channelIndex] * background.alpha + channel * (1 - background.alpha))
      );
    }
    return color;
  }

  function mixColors(first, second, amount) {
    return first.map((channel, index) =>
      Math.round(channel * (1 - amount) + second[index] * amount)
    );
  }

  function toRgbColor(channels) {
    return `rgb(${channels.join(', ')})`;
  }

  function hexColorToChannels(color) {
    return [1, 3, 5].map((index) => parseInt(color.slice(index, index + 2), 16));
  }

  function adaptiveSnakePalette() {
    const head = snake.getHead();
    const opposite = pageBackgroundColorAt(head.x, head.y).map((channel) => 255 - channel);
    const luminance = opposite[0] * 0.299 + opposite[1] * 0.587 + opposite[2] * 0.114;
    const headTarget = luminance > 127 ? [0, 0, 0] : [255, 255, 255];
    return {
      head: toRgbColor(mixColors(opposite, headTarget, 0.22)),
      body: toRgbColor(opposite)
    };
  }

  function adaptiveApplePalette() {
    const pageColor = pageBackgroundColorAt(apple.x, apple.y);
    return {
      fill: toRgbColor(pageColor.map((channel) => 255 - channel)),
      outline: toRgbColor(pageColor)
    };
  }

  function isLightPageBackgroundAt(x, y) {
    const [red, green, blue] = pageBackgroundColorAt(x, y);
    return red * 0.299 + green * 0.587 + blue * 0.114 > 127;
  }

  function colorblindSnakePaletteAt(x, y) {
    return isLightPageBackgroundAt(x, y)
      ? { head: '#2563eb', body: '#1d4ed8' }
      : { head: '#93c5fd', body: '#60a5fa' };
  }

  function colorblindApplePaletteAt(x, y) {
    const pageColor = pageBackgroundColorAt(x, y);
    const lightBackground = pageColor[0] * 0.299 + pageColor[1] * 0.587 + pageColor[2] * 0.114 > 127;
    return {
      fill: lightBackground ? '#a16207' : '#fde047',
      outline: toRgbColor(pageColor)
    };
  }

  function isValidKeyBindings(bindings) {
    if (!bindings || typeof bindings !== 'object') return false;

    const assignedCodes = new Set();
    return DIRECTIONS.every((direction) =>
      Array.isArray(bindings[direction]) &&
      bindings[direction].length > 0 &&
      bindings[direction].every((binding) => {
        if (
          !binding ||
          typeof binding.code !== 'string' ||
          !binding.code ||
          typeof binding.label !== 'string' ||
          !binding.label ||
          assignedCodes.has(binding.code)
        ) {
          return false;
        }
        assignedCodes.add(binding.code);
        return true;
      })
    );
  }

  function loadKeyBindings() {
    if (typeof chrome === 'undefined' || !chrome.storage?.local) {
      console.error('Chrome storage is unavailable; using default movement keys.');
      keyBindingStatus.textContent = 'Storage unavailable; default keys are active.';
      keyBindingsLoaded = true;
      renderKeyBindings();
      return;
    }

    chrome.storage.local.get(KEY_BINDINGS_STORAGE_KEY, (result) => {
      if (chrome.runtime.lastError) {
        console.error('Could not load movement key bindings:', chrome.runtime.lastError.message);
        keyBindingStatus.textContent = 'Could not load saved keys; using defaults.';
        keyBindingsLoaded = true;
        renderKeyBindings();
        return;
      }

      const savedBindings = result[KEY_BINDINGS_STORAGE_KEY];
      if (savedBindings !== undefined && !isValidKeyBindings(savedBindings)) {
        console.error('Saved movement key bindings are invalid; using defaults.');
        keyBindingStatus.textContent = 'Saved keys were invalid; using defaults.';
      } else if (savedBindings !== undefined) {
        keyBindings = savedBindings;
      }

      if (savedBindings === undefined || isValidKeyBindings(savedBindings)) {
        keyBindingStatus.textContent = 'Changes are saved automatically.';
      }
      keyBindingsLoaded = true;
      renderKeyBindings();
    });
  }

  function loadAdaptiveColors() {
    if (typeof chrome === 'undefined' || !chrome.storage?.local) {
      adaptiveColorsStatus.textContent = 'Storage unavailable; adaptive colors are off.';
      adaptiveColorsCheckbox.disabled = false;
      return;
    }

    chrome.storage.local.get(ADAPTIVE_COLORS_STORAGE_KEY, (result) => {
      if (chrome.runtime.lastError) {
        console.error('Could not load adaptive color setting:', chrome.runtime.lastError.message);
        adaptiveColorsStatus.textContent = 'Could not load saved setting; adaptive colors are off.';
      } else {
        const savedSetting = result[ADAPTIVE_COLORS_STORAGE_KEY];
        if (savedSetting !== undefined && typeof savedSetting !== 'boolean') {
          console.error('Saved adaptive color setting is invalid; adaptive colors are off.');
          adaptiveColorsStatus.textContent = 'Saved setting was invalid; adaptive colors are off.';
        } else {
          adaptiveColorsEnabled = savedSetting ?? false;
          adaptiveColorsStatus.textContent = `Adaptive colors are ${adaptiveColorsEnabled ? 'on' : 'off'}.`;
        }
      }

      adaptiveColorsCheckbox.checked = adaptiveColorsEnabled;
      adaptiveColorsCheckbox.disabled = false;
      updateAdaptiveOutlineSetting();
      render();
    });
  }

  function updateAdaptiveOutlineSetting() {
    adaptiveOutlineOption.hidden = !adaptiveColorsEnabled;
    adaptiveOutlineCheckbox.checked = adaptiveOutlineEnabled;
    adaptiveOutlineCheckbox.disabled = !adaptiveOutlineLoaded;
  }

  function loadAdaptiveOutline() {
    if (typeof chrome === 'undefined' || !chrome.storage?.local) {
      adaptiveOutlineStatus.textContent = 'Storage unavailable; snake outline is off.';
      adaptiveOutlineLoaded = true;
      updateAdaptiveOutlineSetting();
      return;
    }

    chrome.storage.local.get(ADAPTIVE_OUTLINE_STORAGE_KEY, (result) => {
      if (chrome.runtime.lastError) {
        console.error('Could not load snake outline setting:', chrome.runtime.lastError.message);
        adaptiveOutlineStatus.textContent = 'Could not load saved setting; snake outline is off.';
      } else {
        const savedSetting = result[ADAPTIVE_OUTLINE_STORAGE_KEY];
        if (savedSetting !== undefined && typeof savedSetting !== 'boolean') {
          console.error('Saved snake outline setting is invalid; snake outline is off.');
          adaptiveOutlineStatus.textContent = 'Saved setting was invalid; snake outline is off.';
        } else {
          adaptiveOutlineEnabled = savedSetting ?? false;
          adaptiveOutlineStatus.textContent =
            `Snake outline is ${adaptiveOutlineEnabled ? 'on' : 'off'}.`;
        }
      }

      adaptiveOutlineLoaded = true;
      updateAdaptiveOutlineSetting();
      render();
    });
  }

  function saveAdaptiveOutline() {
    if (typeof chrome === 'undefined' || !chrome.storage?.local) {
      adaptiveOutlineStatus.textContent = 'Could not save setting; storage is unavailable.';
      return;
    }

    chrome.storage.local.set({ [ADAPTIVE_OUTLINE_STORAGE_KEY]: adaptiveOutlineEnabled }, () => {
      if (chrome.runtime.lastError) {
        console.error('Could not save snake outline setting:', chrome.runtime.lastError.message);
        adaptiveOutlineStatus.textContent = 'Could not save snake outline setting.';
        return;
      }
      adaptiveOutlineStatus.textContent = `Snake outline is ${adaptiveOutlineEnabled ? 'on' : 'off'}.`;
    });
  }

  function saveAdaptiveColors() {
    if (typeof chrome === 'undefined' || !chrome.storage?.local) {
      adaptiveColorsStatus.textContent = 'Could not save setting; storage is unavailable.';
      return;
    }

    chrome.storage.local.set({ [ADAPTIVE_COLORS_STORAGE_KEY]: adaptiveColorsEnabled }, () => {
      if (chrome.runtime.lastError) {
        console.error('Could not save adaptive color setting:', chrome.runtime.lastError.message);
        adaptiveColorsStatus.textContent = 'Could not save adaptive color setting.';
        return;
      }
      adaptiveColorsStatus.textContent = `Adaptive colors are ${adaptiveColorsEnabled ? 'on' : 'off'}.`;
    });
  }

  function loadRedGreenColorblind() {
    if (typeof chrome === 'undefined' || !chrome.storage?.local) {
      redGreenColorblindStatus.textContent = 'Storage unavailable; Red-Green Colorblind is off.';
      redGreenColorblindCheckbox.disabled = false;
      return;
    }

    chrome.storage.local.get(RED_GREEN_COLORBLIND_STORAGE_KEY, (result) => {
      if (chrome.runtime.lastError) {
        console.error('Could not load Red-Green Colorblind setting:', chrome.runtime.lastError.message);
        redGreenColorblindStatus.textContent = 'Could not load saved setting; Red-Green Colorblind is off.';
      } else {
        const savedSetting = result[RED_GREEN_COLORBLIND_STORAGE_KEY];
        if (savedSetting !== undefined && typeof savedSetting !== 'boolean') {
          console.error('Saved Red-Green Colorblind setting is invalid; setting is off.');
          redGreenColorblindStatus.textContent = 'Saved setting was invalid; Red-Green Colorblind is off.';
        } else {
          redGreenColorblindEnabled = savedSetting ?? false;
          redGreenColorblindStatus.textContent =
            `Red-Green Colorblind is ${redGreenColorblindEnabled ? 'on' : 'off'}.`;
        }
      }

      redGreenColorblindCheckbox.checked = redGreenColorblindEnabled;
      redGreenColorblindCheckbox.disabled = false;
      render();
    });
  }

  function saveRedGreenColorblind() {
    if (typeof chrome === 'undefined' || !chrome.storage?.local) {
      redGreenColorblindStatus.textContent = 'Could not save setting; storage is unavailable.';
      return;
    }

    chrome.storage.local.set(
      { [RED_GREEN_COLORBLIND_STORAGE_KEY]: redGreenColorblindEnabled },
      () => {
        if (chrome.runtime.lastError) {
          console.error('Could not save Red-Green Colorblind setting:', chrome.runtime.lastError.message);
          redGreenColorblindStatus.textContent = 'Could not save Red-Green Colorblind setting.';
          return;
        }
        redGreenColorblindStatus.textContent =
          `Red-Green Colorblind is ${redGreenColorblindEnabled ? 'on' : 'off'}.`;
      }
    );
  }

  function isValidCustomColor(color) {
    return typeof color === 'string' && /^#[0-9a-f]{6}$/i.test(color);
  }

  function isValidCustomColors(colors) {
    return colors && typeof colors === 'object' &&
      isValidCustomColor(colors.snake) &&
      isValidCustomColor(colors.apple);
  }

  function updateCustomColorInputs() {
    customSnakeColorInput.value = customColors.snake;
    customAppleColorInput.value = customColors.apple;
    customSnakeColorInput.disabled = !customColorsLoaded;
    customAppleColorInput.disabled = !customColorsLoaded;
    restoreCustomColorsBtn.disabled = !customColorsLoaded;
  }

  function loadCustomColors() {
    if (typeof chrome === 'undefined' || !chrome.storage?.local) {
      customColorsStatus.textContent = 'Storage unavailable; default colors are active.';
      customColorsLoaded = true;
      updateCustomColorInputs();
      return;
    }

    chrome.storage.local.get(CUSTOM_COLORS_STORAGE_KEY, (result) => {
      if (chrome.runtime.lastError) {
        console.error('Could not load custom colors:', chrome.runtime.lastError.message);
        customColorsStatus.textContent = 'Could not load saved colors; using defaults.';
      } else {
        const savedColors = result[CUSTOM_COLORS_STORAGE_KEY];
        if (savedColors !== undefined && !isValidCustomColors(savedColors)) {
          console.error('Saved custom colors are invalid; using defaults.');
          customColorsStatus.textContent = 'Saved colors were invalid; using defaults.';
        } else {
          customColors = savedColors ?? { ...DEFAULT_CUSTOM_COLORS };
          customColorsStatus.textContent = 'Changes are saved automatically.';
        }
      }

      customColorsLoaded = true;
      updateCustomColorInputs();
      render();
    });
  }

  function saveCustomColors(successMessage = 'Changes are saved automatically.') {
    if (typeof chrome === 'undefined' || !chrome.storage?.local) {
      customColorsStatus.textContent = 'Could not save colors; storage is unavailable.';
      return;
    }

    chrome.storage.local.set({ [CUSTOM_COLORS_STORAGE_KEY]: customColors }, () => {
      if (chrome.runtime.lastError) {
        console.error('Could not save custom colors:', chrome.runtime.lastError.message);
        customColorsStatus.textContent = 'Could not save custom colors.';
        return;
      }
      customColorsStatus.textContent = successMessage;
    });
  }

  function applyCustomColorChanges() {
    const updatedColors = {
      snake: customSnakeColorInput.value,
      apple: customAppleColorInput.value
    };
    if (!isValidCustomColors(updatedColors)) {
      console.error('Custom color input was invalid; keeping the previous colors.');
      customColorsStatus.textContent = 'A selected color was invalid; previous colors are active.';
      updateCustomColorInputs();
      return;
    }

    customColors = updatedColors;
    customColorsStatus.textContent = 'Saving custom colors...';
    render();
    saveCustomColors();
  }

  function saveKeyBindings(statusMessage) {
    if (typeof chrome === 'undefined' || !chrome.storage?.local) {
      console.error('Chrome storage is unavailable; movement key changes will not persist.');
      keyBindingStatus.textContent = 'Could not save keys; storage is unavailable.';
      return;
    }

    chrome.storage.local.set({ [KEY_BINDINGS_STORAGE_KEY]: keyBindings }, () => {
      if (chrome.runtime.lastError) {
        console.error('Could not save movement key bindings:', chrome.runtime.lastError.message);
        keyBindingStatus.textContent = 'Could not save the key binding.';
        return;
      }
      keyBindingStatus.textContent = statusMessage;
    });
  }

  function captureKeyBinding(event) {
    const direction = keyBindingCaptureDirection;
    event.preventDefault();
    event.stopPropagation();
    if (event.repeat) return;

    const binding = {
      code: keyboardCode(event),
      label: keyboardLabel(event)
    };
    const conflict = DIRECTIONS.find((otherDirection) =>
      otherDirection !== direction &&
      keyBindings[otherDirection].some((assigned) => assigned.code === binding.code)
    );
    if (conflict) {
      keyBindingStatus.textContent = `That key is already assigned to Move ${conflict}. Choose another key.`;
      return;
    }

    keyBindings = { ...keyBindings, [direction]: [binding] };
    keyBindingCaptureDirection = null;
    renderKeyBindings();
    saveKeyBindings(`Move ${direction} is now ${binding.label}.`);
  }

  // Scoring and difficulty
  function currentLevel() {
    return Math.floor(state.score / APPLES_PER_LEVEL) + 1;
  }

  function speedForLevel(level) {
    return Math.min(MAX_SPEED, BASE_SPEED + (level - 1) * SPEED_PER_LEVEL);
  }

  function renderScore() {
    scoreEl.textContent = state.score;
    bestEl.textContent = state.bestScore;
    levelEl.textContent = currentLevel();
  }

  function resetScore() {
    state.score = 0;
    state.fps = speedForLevel(1);
    renderScore();
  }

  function addApple() {
    state.score += 1;

    if (state.score > state.bestScore) {
      state.bestScore = state.score;
      saveBestScore();
    }

    // The interval length is fixed once started, so restart the loop to change speed
    const speed = speedForLevel(currentLevel());
    if (speed !== state.fps) {
      state.fps = speed;
      stopLoop();
      startLoop();
    }
    renderScore();
  }

  function applyBestScore(saved) {
    if (!Number.isInteger(saved) || saved <= state.bestScore) return;
    state.bestScore = saved;
    renderScore();
  }

  function loadBestScore() {
    if (typeof chrome === 'undefined' || !chrome.storage?.local) return;

    chrome.storage.local.get(BEST_SCORE_STORAGE_KEY, (result) => {
      if (chrome.runtime.lastError) {
        console.error('Could not load best score:', chrome.runtime.lastError.message);
        return;
      }
      applyBestScore(result[BEST_SCORE_STORAGE_KEY]);
    });

    // Every tab runs its own copy of the game, so pick up records set in other tabs
    chrome.storage.onChanged?.addListener((changes, area) => {
      if (area === 'local') applyBestScore(changes[BEST_SCORE_STORAGE_KEY]?.newValue);
    });
  }

  function saveBestScore() {
    if (typeof chrome === 'undefined' || !chrome.storage?.local) return;

    chrome.storage.local.set({ [BEST_SCORE_STORAGE_KEY]: state.bestScore }, () => {
      if (chrome.runtime.lastError) {
        console.error('Could not save best score:', chrome.runtime.lastError.message);
      }
    });
  }

  // Leaderboard
  function cleanLeaderboard(saved) {
    if (!Array.isArray(saved)) return [];
    return saved
      .filter((entry) => Number.isInteger(entry?.score) && entry.score > 0 && typeof entry.date === 'string')
      .sort((a, b) => b.score - a.score)
      .slice(0, LEADERBOARD_SIZE);
  }

  function renderLeaderboard() {
    leaderboardEl.innerHTML = '';
    leaderboard.forEach((entry) => {
      const item = document.createElement('li');
      item.textContent = `${entry.score} apples · ${new Date(entry.date).toLocaleDateString()}`;
      leaderboardEl.appendChild(item);
    });
    leaderboardEl.classList.toggle('is-hidden', state.gameStatus !== 'OVER' || !leaderboard.length);
  }

  function recordRun(score) {
    if (score <= 0 || typeof chrome === 'undefined' || !chrome.storage?.local) return;

    // Read right before writing so runs saved by other tabs are kept
    chrome.storage.local.get(LEADERBOARD_STORAGE_KEY, (result) => {
      if (chrome.runtime.lastError) {
        console.error('Could not load leaderboard:', chrome.runtime.lastError.message);
        return;
      }
      leaderboard = cleanLeaderboard([
        ...cleanLeaderboard(result[LEADERBOARD_STORAGE_KEY]),
        { score, date: new Date().toISOString() }
      ]);
      renderLeaderboard();
      chrome.storage.local.set({ [LEADERBOARD_STORAGE_KEY]: leaderboard }, () => {
        if (chrome.runtime.lastError) {
          console.error('Could not save leaderboard:', chrome.runtime.lastError.message);
        }
      });
    });
  }

  function loadLeaderboard() {
    if (typeof chrome === 'undefined' || !chrome.storage?.local) return;

    chrome.storage.local.get(LEADERBOARD_STORAGE_KEY, (result) => {
      if (chrome.runtime.lastError) {
        console.error('Could not load leaderboard:', chrome.runtime.lastError.message);
        return;
      }
      leaderboard = cleanLeaderboard(result[LEADERBOARD_STORAGE_KEY]);
      renderLeaderboard();
    });
  }
  
  //SnakeEngine Setup
  let apple = null;

  // The board is the whole page: as wide as the screen and as tall as the page can scroll.
  // Board coordinates are attached to the page, so the snake, apples and obstacles stay put
  // on the page, and scrolling only moves the camera (the canvas) over them.
  // Board point (x, y) is drawn at (x - scrollX, y - scrollY) on the canvas.
  const boardSize = { width: 0, height: 0 };

  function viewportSize() {
    return {
      width: document.documentElement.clientWidth,
      height: document.documentElement.clientHeight
    };
  }

  // Where the canvas sits on screen: centered below the HUD, as in the CSS (also works while hidden)
  function canvasOrigin() {
    const view = viewportSize();
    return {
      left: (view.width - canvas.width) / 2,
      top: HUD_HEIGHT + (view.height - HUD_HEIGHT - canvas.height) / 2
    };
  }

  // Canvas fills the screen below the HUD; the board is as tall as every scroll position can show
  function sizeBoard() {
    const view = viewportSize();
    canvas.width = Math.floor(view.width / SEGMENT_SIZE) * SEGMENT_SIZE;
    canvas.height = Math.floor((view.height - HUD_HEIGHT) / SEGMENT_SIZE) * SEGMENT_SIZE;
    const maxScroll = Math.max(0, document.documentElement.scrollHeight - view.height);
    boardSize.width = canvas.width;
    boardSize.height = Math.floor((maxScroll + canvas.height) / SEGMENT_SIZE) * SEGMENT_SIZE;
  }
  sizeBoard();

  // The part of the board on screen right now
  function cameraView() {
    return { x: window.scrollX, y: window.scrollY, width: canvas.width, height: canvas.height };
  }

  // Obstacles come from the page elements, across the whole page
  let obstacles = [];
  let playableCells = null; // "x,y" of every square the snake can reach; built when first needed
  let obstaclesStale = false; // page layout changed while the game was hidden
  let rescanTimer = null;
  let appleTimer = null;
  let renderFrame = null;

  // Obstacles keep the elements' real size, so let the snake graze an edge by this much (px)
  const EDGE_FORGIVENESS = 5;
  // Most obstacles per screen of page; the total grows with the page's length
  const OBSTACLES_PER_SCREEN = 40;
  // Apples appear on screen, or at most this many screens above or below it
  const APPLE_MARGIN_SCREENS = 0.5;

  // New games start near the top-left of whatever part of the page is on screen
  function startPosition() {
    const top = Math.floor(window.scrollY / SEGMENT_SIZE) * SEGMENT_SIZE;
    const y = Math.min(top + SEGMENT_SIZE * 6, boardSize.height - SEGMENT_SIZE * 2);
    return { x: SEGMENT_SIZE * 4, y: Math.max(SEGMENT_SIZE, y) };
  }

  // Squares around the starting snake that must stay free
  function startArea(start) {
    return { x: 0, y: start.y - SEGMENT_SIZE, width: SEGMENT_SIZE * 12, height: SEGMENT_SIZE * 3 };
  }

  // Where the snake is now, plus room around it, so a rescan never drops an obstacle on it
  function snakeArea() {
    const pad = SEGMENT_SIZE;
    const areas = snake.getSegments().map((seg) => ({
      x: seg.x - pad,
      y: seg.y - pad,
      width: SEGMENT_SIZE + pad * 2,
      height: SEGMENT_SIZE + pad * 2
    }));
    const head = snake.getHead();
    const margin = SEGMENT_SIZE * 3;
    areas.push({
      x: head.x - margin,
      y: head.y - margin,
      width: margin * 2 + SEGMENT_SIZE,
      height: margin * 2 + SEGMENT_SIZE
    });
    return areas;
  }

  function scanObstacles(keepClear) {
    const origin = canvasOrigin();
    const screens = boardSize.height / canvas.height;
    obstacles = window.ObstacleDetector.select(
      window.ObstacleDetector.collect(document, { wholePage: true }),
      {
        board: boardSize,
        // Page element at viewport (vx, vy) is at board (vx + scrollX - left, vy + scrollY - top)
        offset: { left: origin.left - window.scrollX, top: origin.top - window.scrollY },
        viewArea: canvas.width * canvas.height,
        maxCount: Math.ceil(OBSTACLES_PER_SCREEN * screens),
        segmentSize: SEGMENT_SIZE,
        snap: false,
        keepClear
      }
    );
    playableCells = null;
    obstaclesStale = false;
  }

  function isPlayableCell(x, y) {
    playableCells ??= window.ObstacleDetector.reachableCells(
      obstacles, boardSize, SEGMENT_SIZE, snake.getHead(), EDGE_FORGIVENESS
    );
    return playableCells.has(`${x},${y}`);
  }

  // Random free square on screen or just above/below it; anywhere on the board if none is free
  function spawnAppleNearView() {
    const view = cameraView();
    const margin = Math.round(view.height * APPLE_MARGIN_SCREENS);
    const top = Math.max(0, Math.floor((view.y - margin) / SEGMENT_SIZE) * SEGMENT_SIZE);
    const bottom = Math.min(boardSize.height, view.y + view.height + margin);
    const options = [];
    for (let y = top; y + SEGMENT_SIZE <= bottom; y += SEGMENT_SIZE) {
      for (let x = 0; x + SEGMENT_SIZE <= boardSize.width; x += SEGMENT_SIZE) {
        if (isPlayableCell(x, y) && !snake.hitsBody(x, y)) options.push({ x, y, size: SEGMENT_SIZE });
      }
    }
    if (!options.length) return snake.spawnApple(boardSize);
    return options[Math.floor(Math.random() * options.length)];
  }

  // Match the obstacles to the page again after its layout changed, keeping them off the snake
  function rescanObstacles() {
    sizeBoard();
    scanObstacles(state.gameStatus === 'START' ? [startArea(startPosition())] : snakeArea());
    render();

    // Move a covered apple only once the page settles, so it doesn't jump around
    clearTimeout(appleTimer);
    appleTimer = setTimeout(() => {
      if (apple && isPlayableCell(apple.x, apple.y)) return;
      apple = spawnAppleNearView();
      render();
    }, 150);
  }

  // Window resized, images finished loading, a panel scrolled: rescan once things settle
  function onLayoutChanged() {
    if (!state.isVisible) {
      obstaclesStale = true; // showContainer() rescans
      return;
    }
    clearTimeout(rescanTimer);
    rescanTimer = setTimeout(rescanObstacles, 200);
  }

  // Scrolling the page only moves the camera. Scrolling a panel inside the page moves
  // the elements in it, so that counts as a layout change.
  function onScroll(event) {
    const target = event.target;
    if (target instanceof Element && target.closest('#snake-ext-root')) return;
    if (target === document || target === document.documentElement || target === document.body) {
      if (!state.isVisible || renderFrame !== null) return;
      renderFrame = requestAnimationFrame(() => {
        renderFrame = null;
        render();
      });
    } else {
      onLayoutChanged();
    }
  }

  function createSnake(start) {
    return new window.SnakeEngine({
      x: start.x,
      y: start.y,
      segmentSize: SEGMENT_SIZE,
      initialLength: 4,
      direction: 'right',
      isPlayable: isPlayableCell,
      getApple: () => apple
    });
  }

  let snake = createSnake(startPosition());
  scanObstacles([startArea(startPosition())]);
  apple = spawnAppleNearView();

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
    // Start a fresh snake wherever the player has scrolled to
    sizeBoard();
    const start = startPosition();
    snake = createSnake(start);
    scanObstacles([startArea(start)]);
    apple = spawnAppleNearView();
    state.gameStatus = 'RUNNING';
    stopLoop();
    resetScore();
    syncUI();
    render();
    startLoop();
  }

  function hideContainer() {
    // Closing hides the UI and pauses an active game while preserving ticks & snake
    state.isVisible = false;
    keyBindingCaptureDirection = null;
    renderKeyBindings();
    if(state.gameStatus === 'RUNNING'){
    pauseGame();
    } else {
      syncUI();
    }
  }

  function showContainer() {
    // Reopening shows the container in its PAUSED state; requires explicit resume
    state.isVisible = true;
    syncUI();
    if (obstaclesStale) rescanObstacles();
    render();
  }

  function openSettingsMenu() {
    if (state.gameStatus === 'RUNNING') pauseGame();
    showContainer();
    overlayMenu.classList.add('is-hidden');
    settingsView.classList.remove('is-hidden');
    pauseOverlay.setAttribute('aria-labelledby', 'snake-settings-title');
  }

  function toggleContainer() {
    state.isVisible ? hideContainer() : showContainer();
  }

  //UI & Canvas Rendering
  function syncUI() {
    root.classList.toggle('is-hidden', !state.isVisible);

    const isStart = state.gameStatus === 'START';
    const isPaused = state.gameStatus === 'PAUSED';
    const isOver = state.gameStatus === 'OVER';
    const showOverlay = isStart || isPaused || isOver;

    pauseOverlay.classList.toggle('is-hidden', !showOverlay);
    overlayMenu.classList.remove('is-hidden');
    settingsView.classList.add('is-hidden');

    if (isStart) {
      pauseTitleEl.textContent = 'White Space Snake';
      togglePauseBtn.textContent = 'Start Game';
      overlayActionBtn.textContent = 'Start Game';
    }else if (isOver) {
      pauseTitleEl.textContent = 'Game Over';
      togglePauseBtn.textContent = 'Respawn';
      overlayActionBtn.textContent = 'Respawn';
    } else {
      pauseTitleEl.textContent = 'Paused';
      togglePauseBtn.textContent = isPaused ? 'Resume' : 'Pause';
      overlayActionBtn.textContent = 'Resume';
    }
    finalScoreEl.classList.toggle('is-hidden', !isOver);
    finalScoreEl.textContent = `Apples: ${state.score} · Best: ${state.bestScore}`;
    renderScore();
    renderLeaderboard();
  }

  function handlePrimaryAction() {
    if (state.gameStatus === 'START') {
      respawnGame();
    }else if (state.gameStatus === 'OVER') {
      respawnGame();
    } else if (state.gameStatus === 'RUNNING') {
      pauseGame();
    } else {
      resumeGame();
    }
  }

  function tick() {
    const result = snake.tick();
    if (result.ateApple) {
      apple = spawnAppleNearView();
      addApple();
    }

    if (!result.alive) {
      state.gameStatus = 'OVER';
      stopLoop();
      syncUI();
      recordRun(state.score);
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

    // Only the obstacles on screen need drawing
    const view = cameraView();
    obstacles.forEach((ob) => {
      const top = ob.type === 'circle' ? ob.y - ob.radius : ob.y;
      const bottom = ob.type === 'circle' ? ob.y + ob.radius : ob.y + ob.height;
      if (bottom < view.y - 5 || top > view.y + view.height + 5) return;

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
    // Camera: draw the board shifted by how far the page is scrolled
    ctx.save();
    ctx.translate(-window.scrollX, -window.scrollY);
    drawObstacles();

    // Draw snake segments (head slightly darker)
    const segments = snake.getSegments();
    let snakeColors;
    if (adaptiveColorsEnabled && redGreenColorblindEnabled) {
      snakeColors = colorblindSnakePaletteAt(segments[0].x, segments[0].y);
    } else if (adaptiveColorsEnabled) {
      snakeColors = adaptiveSnakePalette();
    } else if (redGreenColorblindEnabled) {
      snakeColors = { head: '#60a5fa', body: '#2563eb' };
    } else {
      snakeColors = {
        head: toRgbColor(mixColors(hexColorToChannels(customColors.snake), [255, 255, 255], 0.18)),
        body: customColors.snake
      };
    }
    segments.forEach((seg, index) => {
      ctx.fillStyle = index === 0 ? snakeColors.head : snakeColors.body;
      ctx.fillRect(seg.x, seg.y, SEGMENT_SIZE - 1, SEGMENT_SIZE - 1);
      if (adaptiveColorsEnabled && adaptiveOutlineEnabled) {
        ctx.strokeStyle = '#ffffff';
        ctx.lineWidth = 2;
        ctx.strokeRect(seg.x - 1, seg.y - 1, SEGMENT_SIZE + 1, SEGMENT_SIZE + 1);
      }
    });
    if (apple) {
      let appleColors;
      if (adaptiveColorsEnabled && redGreenColorblindEnabled) {
        appleColors = colorblindApplePaletteAt(apple.x, apple.y);
      } else if (adaptiveColorsEnabled) {
        appleColors = adaptiveApplePalette();
      } else if (redGreenColorblindEnabled) {
        appleColors = { fill: '#facc15', outline: null };
      } else {
        appleColors = { fill: customColors.apple, outline: null };
      }
      ctx.fillStyle = appleColors.fill;
      ctx.fillRect(apple.x, apple.y, SEGMENT_SIZE - 1, SEGMENT_SIZE - 1);
      if (appleColors.outline) {
        ctx.strokeStyle = appleColors.outline;
        ctx.lineWidth = 2;
        ctx.strokeRect(apple.x + 1, apple.y + 1, SEGMENT_SIZE - 3, SEGMENT_SIZE - 3);
      }
    }
    ctx.restore();
  }

  //Event Listeners
  window.addEventListener('scroll', onScroll, true);
  window.addEventListener('resize', onLayoutChanged);
  // Catches the page growing or shrinking, e.g. images and lazy-loaded sections arriving
  if (typeof ResizeObserver === 'function') {
    new ResizeObserver(onLayoutChanged).observe(document.body);
  }
  

  togglePauseBtn.addEventListener('click', () => {
    if (state.gameStatus === 'OVER') {
      respawnGame();
    }else if (state.gameStatus === 'RUNNING') {
        pauseGame();
    }else{
        resumeGame();
    }
  });

  overlayActionBtn.addEventListener('click', () => {
    if(state.gameStatus === 'START') {
        respawnGame();
    }else if (state.gameStatus === 'OVER') {
      respawnGame();
    } else if (state.gameStatus === 'PAUSED') {
      resumeGame();
    }
  });

  settingsBtn.addEventListener('click', () => {
    openSettingsMenu();
  });

  settingsBackBtn.addEventListener('click', () => {
    settingsView.classList.add('is-hidden');
    overlayMenu.classList.remove('is-hidden');
    pauseOverlay.setAttribute('aria-labelledby', 'snake-pause-title');
  });

  DIRECTIONS.forEach((direction) => {
    keyBindingButtons[direction].addEventListener('click', () => {
      if (keyBindingCaptureDirection === direction) {
        keyBindingCaptureDirection = null;
        renderKeyBindings();
        keyBindingStatus.textContent = 'Key assignment canceled.';
        return;
      }

      keyBindingCaptureDirection = direction;
      renderKeyBindings();
      keyBindingStatus.textContent = `Press any key for Move ${direction}. Click the button again to cancel.`;
    });
  });

  restoreKeyBindingsBtn.addEventListener('click', () => {
    keyBindingCaptureDirection = null;
    keyBindings = copyDefaultKeyBindings();
    renderKeyBindings();
    saveKeyBindings('Default key bindings restored.');
  });

  adaptiveColorsCheckbox.addEventListener('change', () => {
    adaptiveColorsEnabled = adaptiveColorsCheckbox.checked;
    adaptiveColorsStatus.textContent = 'Saving adaptive color setting...';
    updateAdaptiveOutlineSetting();
    render();
    saveAdaptiveColors();
  });

  adaptiveOutlineCheckbox.addEventListener('change', () => {
    adaptiveOutlineEnabled = adaptiveOutlineCheckbox.checked;
    adaptiveOutlineStatus.textContent = 'Saving snake outline setting...';
    render();
    saveAdaptiveOutline();
  });

  redGreenColorblindCheckbox.addEventListener('change', () => {
    redGreenColorblindEnabled = redGreenColorblindCheckbox.checked;
    redGreenColorblindStatus.textContent = 'Saving Red-Green Colorblind setting...';
    render();
    saveRedGreenColorblind();
  });

  customSnakeColorInput.addEventListener('change', applyCustomColorChanges);
  customAppleColorInput.addEventListener('change', applyCustomColorChanges);
  restoreCustomColorsBtn.addEventListener('click', () => {
    customColors = { ...DEFAULT_CUSTOM_COLORS };
    updateCustomColorInputs();
    customColorsStatus.textContent = 'Saving default colors...';
    render();
    saveCustomColors('Default colors restored.');
  });

  closeBtn.addEventListener('click', () => {
    hideContainer();
  });

  if (typeof chrome !== 'undefined' && chrome.runtime && chrome.runtime.onMessage) {
    chrome.runtime.onMessage.addListener((message, sender, sendResponse) => {
      if (message?.type === 'OPEN_SETTINGS') {
        openSettingsMenu();
        sendResponse({ ok: true });
        return;
      }

      if (message?.type === 'PLAY_GAME') {
        showContainer();
        if (state.gameStatus === 'RUNNING') {
          syncUI();
          render();
          startLoop();
        }
        sendResponse({ ok: true });
      }
    });
  }

  // Text fields on the page: keys typed into them belong to the page, not the game.
  // Checkboxes, radio buttons, sliders and plain buttons don't count, so steering still
  // works after clicking one.
  const PAGE_TEXT_FIELD = [
    'textarea',
    'select',
    'input:not([type=checkbox]):not([type=radio]):not([type=range]):not([type=color])' +
      ':not([type=button]):not([type=submit]):not([type=reset]):not([type=image]):not([type=file])'
  ].join(',');

  function isTypingInPage(event) {
    const target = event.composedPath ? event.composedPath()[0] : event.target;
    if (!(target instanceof Element) || root.contains(target)) return false;
    return target.isContentEditable || target.matches(PAGE_TEXT_FIELD);
  }

  window.addEventListener(
    'keydown',
    (e) => {
      if (keyBindingCaptureDirection !== null) {
        captureKeyBinding(e);
        return;
      }

      // Shortcut to reopen when closed: Alt + S
      if (!state.isVisible && e.altKey && e.code === 'KeyS') {
        e.preventDefault();
        e.stopPropagation();
        showContainer();
        return;
      }

      if (!state.isVisible) return;

      // Keep the existing Alt + S shortcut available independently of movement bindings.
      if (e.altKey && e.code === 'KeyS') {
        e.preventDefault();
        e.stopPropagation();
        hideContainer();
        return;
      }

      const code = keyboardCode(e);

      // Typing in the page's own text fields (search boxes, comments) goes to the page.
      // Only the arrow keys still steer there, so players can type and play at the same time.
      if (isTypingInPage(e) && !code.startsWith('Arrow')) return;

      const dir = DIRECTIONS.find((direction) =>
        keyBindings[direction].some((binding) => binding.code === code)
      );
      if (dir) {
        e.preventDefault();
        e.stopPropagation();
        if (state.gameStatus === 'RUNNING') snake.setDirection(dir);
        return;
      }

      const isPauseKey = e.code === 'KeyP' || e.code === 'Escape';
      if (isPauseKey) {
        e.preventDefault();
        e.stopPropagation();
      }

      if (isPauseKey) {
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
  renderKeyBindings();
  loadKeyBindings();
  loadAdaptiveColors();
  loadAdaptiveOutline();
  loadRedGreenColorblind();
  loadCustomColors();
  loadBestScore();
  loadLeaderboard();
  render();
  syncUI();
})();