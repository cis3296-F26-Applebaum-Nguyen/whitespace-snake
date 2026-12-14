// Run with: node --test tests\scoring.test.js
const test = require("node:test");
const assert = require("node:assert");
const fs = require("node:fs");
const path = require("node:path");
const vm = require("node:vm");

const source = fs.readFileSync(path.join(__dirname, "../whitespace-snake-extension/menu.js"), "utf8");
const KEY = "snakeBestScore";

function loadGame(saved = {}) {
    const elements = {};
    const storage = { ...saved };
    const next = { ateApple: false, alive: true };
    let loop = null;
    let onChanged = null;
    
    const element = () => ({
        textContent: "",
        clientWidth: 900,
        clientHeight: 600,
        classList: { add() {}, remove() {}, toggle() {} },
        addEventListener(type, fn) { this[type] = fn; },
        setAttribute() {},
        appendChild() {},
        getBoundingClientRect: () => ({ left: 0, top: 0 }),
        getContext: () => new Proxy({}, { get: () => () => {} }),
    });
    
    class FakeSnake {
        reset() {}
        getHead() { return { x: 0, y: 0 }; }
        getSegments() { return [{ x: 0, y: 0 }]; }
        spawnApple() { return null; }
        hitsBody() { return false; }
        tick() { return { ...next }; }
    }
    
    vm.runInNewContext(source, {
        console,
        window: {
            addEventListener() {},
            scrollX: 0,
            scrollY: 0,
            SnakeEngine: FakeSnake,
            ObstacleDetector: {
                collect: () => [],
                select: () => [],
                reachableCells: () => ({ has: () => true, size: 1 }),
            },
        },
        document: {
            documentElement: { clientWidth: 900, clientHeight: 640, scrollHeight: 640 },
            getElementById: (id) => (id === "snake-ext-root" ? null : (elements[id] ??= element())),
            createElement: element,
            body: { appendChild() {} },
        },
        chrome: {
            runtime: {},
            storage: {
                local: {
                    get: (key, done) => done({ [key]: storage[key] }),
                    set: (values, done) => { Object.assign(storage, values); done(); },
                },
                onChanged: { addListener: (fn) => { onChanged = fn; } },
            },
        },
        setInterval: (fn, ms) => (loop = { fn, ms }),
        clearInterval: () => { loop = null; },
    });
    
    const text = (name) => String(elements[`snake-${name}-val`].textContent);
    const step = (result) => { Object.assign(next, { ateApple: false, alive: true }, result); loop.fn(); };
    
    return {
        storage,
        score: () => text("score"),
        best: () => text("best"),
        level: () => text("level"),
        delay: () => loop?.ms,
        start: () => elements["snake-overlay-action-btn"].click(),
        move: () => step({}),
        eat: (n = 1) => { for (let i = 0; i < n; i++) step({ ateApple: true }); },
        die: () => step({ alive: false }),
        finalText: () => elements["snake-final-score"].textContent,
        otherTabSaves: (value) => onChanged({ [KEY]: { newValue: value } }, "local"),
    };
}

test("moving without eating does not score", () => {
    const g = loadGame();
    g.start();
    g.move(); g.move();
    assert.strictEqual(g.score(), "0");
});

test("each apple adds one to the score and saves a new best", () => {
    const g = loadGame();
    g.start();
    g.eat(2);
    assert.deepStrictEqual([g.score(), g.best(), g.storage[KEY]], ["2", "2", 2]);
});

test("level and speed go up every 3 apples", () => {
    const g = loadGame();
    g.start();
    g.eat(2);
    assert.deepStrictEqual([g.level(), g.delay()], ["1", 250]);
    g.eat();
    assert.deepStrictEqual([g.level(), g.delay()], ["2", 200]);
});

test("speed stops increasing at 12 moves per second", () => {
    const g = loadGame();
    g.start();
    g.eat(40);
    assert.strictEqual(g.delay(), 1000 / 12);
});

test("game over stops the loop and shows the result", () => {
    const g = loadGame({ [KEY]: 9 });
    g.start();
    g.eat(2);
    g.die();
    assert.strictEqual(g.delay(), undefined);
    assert.strictEqual(g.finalText(), "Apples: 2 · Best: 9");
});

test("respawn resets score and speed but keeps the best", () => {
    const g = loadGame();
    g.start();
    g.eat(4);
    g.die();
    g.start();
    assert.deepStrictEqual([g.score(), g.level(), g.best(), g.delay()], ["0", "1", "4", 250]);
});

test("a lower score does not overwrite the saved best", () => {
    const g = loadGame({ [KEY]: 10 });
    g.start();
    g.eat(3);
    assert.deepStrictEqual([g.best(), g.storage[KEY]], ["10", 10]);
});

test("ignores an invalid saved best", () => {
    assert.strictEqual(loadGame({ [KEY]: "lots" }).best(), "0");
});

test("picks up a higher best from another tab, not a lower one", () => {
    const g = loadGame({ [KEY]: 5 });
    g.otherTabSaves(20);
    g.otherTabSaves(8);
    assert.strictEqual(g.best(), "20");
});

const board = (g) => Array.from(g.storage.snakeLeaderboard, (e) => e.score);

test("leaderboard keeps the top 5 runs, highest first", () => {
    const g = loadGame();
    for (const apples of [2, 6, 1, 4, 5, 3]) {
        g.start();
        g.eat(apples);
        g.die();
    }
    assert.deepStrictEqual(board(g), [6, 5, 4, 3, 2]);
});

test("a run with no apples is not added", () => {
    const g = loadGame();
    g.start();
    g.die();
    assert.strictEqual(g.storage.snakeLeaderboard, undefined);
});

test("bad leaderboard data is dropped", () => {
    const g = loadGame({ snakeLeaderboard: [null, { score: "9" }] });
    g.start();
    g.eat();
    g.die();
    assert.deepStrictEqual(board(g), [1]);
});