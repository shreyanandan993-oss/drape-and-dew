(() => {
  const toggle = document.getElementById("gameToggle");
  const panel = document.getElementById("gamePanel");
  const canvas = document.getElementById("gameCanvas");
  if (!toggle || !panel || !canvas) return;

  const context = canvas.getContext("2d");
  const cell = 22;
  const size = 20;
  const boardPixels = cell * size;
  const scoreOutput = document.getElementById("gameScore");
  const bestOutput = document.getElementById("gameBest");
  const statusOutput = document.getElementById("gameStatus");
  const startButton = document.getElementById("gameStart");
  const pauseButton = document.getElementById("gamePause");
  const bestKey = "drape-dew-dewdrop-dash-best";
  let snake;
  let direction;
  let nextDirection;
  let charm;
  let score = 0;
  let best = readBest();
  let timer = null;
  let running = false;
  let hasStarted = false;
  let gameOver = false;
  let pointerStart = null;

  function readBest() {
    try { return Number(localStorage.getItem(bestKey)) || 0; }
    catch { return 0; }
  }

  function updateScores() {
    scoreOutput.textContent = String(score).padStart(2, "0");
    bestOutput.textContent = String(best).padStart(2, "0");
    canvas.setAttribute("aria-label", `Dewdrop Dash. Score ${score}, best ${best}. Use arrow keys, WASD, the on-screen arrows, or swipe to collect the star charms and avoid the walls and your own trail.`);
  }

  function setStatus(message) { statusOutput.textContent = message; }

  function spawnCharm() {
    const freeCells = [];
    for (let y = 0; y < size; y += 1) {
      for (let x = 0; x < size; x += 1) {
        if (!snake.some(segment => segment.x === x && segment.y === y)) freeCells.push({ x, y });
      }
    }
    charm = freeCells.length ? freeCells[Math.floor(Math.random() * freeCells.length)] : null;
  }

  function resetGame(autoStart = false) {
    if (timer) window.clearInterval(timer);
    timer = null;
    running = false;
    hasStarted = false;
    gameOver = false;
    score = 0;
    snake = [{ x: 7, y: 10 }, { x: 6, y: 10 }, { x: 5, y: 10 }];
    direction = { x: 1, y: 0 };
    nextDirection = { x: 1, y: 0 };
    spawnCharm();
    pauseButton.textContent = "Pause";
    setStatus("Collect the little star charms. Mind the edges and your trail.");
    updateScores();
    drawBoard();
    if (autoStart) startGame();
  }

  function startGame() {
    if (gameOver) resetGame(false);
    if (running) return;
    running = true;
    hasStarted = true;
    pauseButton.textContent = "Pause";
    setStatus("You’re on a roll — collect another charm.");
    timer = window.setInterval(step, Math.max(82, 146 - Math.floor(score / 4) * 6));
  }

  function togglePause() {
    if (running) {
      window.clearInterval(timer);
      timer = null;
      running = false;
      pauseButton.textContent = "Resume";
      setStatus("Paused. Your little loop is waiting.");
      return;
    }
    if (hasStarted && !gameOver) {
      startGame();
      setStatus("Back to it — find the next charm.");
      return;
    }
    startGame();
  }

  function finishGame(message) {
    if (timer) window.clearInterval(timer);
    timer = null;
    running = false;
    gameOver = true;
    pauseButton.textContent = "Pause";
    setStatus(message);
    drawBoard(true);
  }

  function step() {
    direction = nextDirection;
    const head = snake[0];
    const next = { x: head.x + direction.x, y: head.y + direction.y };
    const eating = charm && next.x === charm.x && next.y === charm.y;
    const bodyToCheck = eating ? snake : snake.slice(0, -1);
    if (next.x < 0 || next.y < 0 || next.x >= size || next.y >= size || bodyToCheck.some(segment => segment.x === next.x && segment.y === next.y)) {
      finishGame(`Lovely run — you collected ${score} ${score === 1 ? "charm" : "charms"}. Try another?`);
      return;
    }
    snake.unshift(next);
    if (eating) {
      score += 1;
      if (score > best) {
        best = score;
        try { localStorage.setItem(bestKey, String(best)); } catch { /* Local storage is optional. */ }
      }
      if (snake.length === size * size) {
        updateScores();
        finishGame("Perfect loop! You filled the whole board.");
        return;
      }
      spawnCharm();
      setStatus(score % 5 === 0 ? "Five more charms? Your loop is glowing." : "Nice catch. Keep the loop going.");
      if (timer) {
        window.clearInterval(timer);
        timer = window.setInterval(step, Math.max(82, 146 - Math.floor(score / 4) * 6));
      }
    } else {
      snake.pop();
    }
    updateScores();
    drawBoard();
  }

  function drawBoard(showEnd = false) {
    if (!context || !snake) return;
    context.clearRect(0, 0, boardPixels, boardPixels);
    const backdrop = context.createLinearGradient(0, 0, boardPixels, boardPixels);
    backdrop.addColorStop(0, "#fbf7f0");
    backdrop.addColorStop(1, "#eef1e7");
    context.fillStyle = backdrop;
    context.fillRect(0, 0, boardPixels, boardPixels);
    context.strokeStyle = "rgba(111, 123, 103, .10)";
    context.lineWidth = 1;
    for (let grid = 0; grid <= size; grid += 1) {
      context.beginPath(); context.moveTo(grid * cell, 0); context.lineTo(grid * cell, boardPixels); context.stroke();
      context.beginPath(); context.moveTo(0, grid * cell); context.lineTo(boardPixels, grid * cell); context.stroke();
    }
    if (charm) {
      const cx = charm.x * cell + cell / 2;
      const cy = charm.y * cell + cell / 2;
      context.save();
      context.shadowColor = "rgba(119, 74, 82, .22)";
      context.shadowBlur = 8;
      context.fillStyle = "#ad6673";
      context.beginPath(); context.arc(cx, cy, cell * .35, 0, Math.PI * 2); context.fill();
      context.shadowBlur = 0;
      context.fillStyle = "#fff8e7";
      context.font = "14px Georgia, serif";
      context.textAlign = "center";
      context.textBaseline = "middle";
      context.fillText("✦", cx, cy + .5);
      context.restore();
    }
    snake.forEach((segment, index) => {
      const cx = segment.x * cell + cell / 2;
      const cy = segment.y * cell + cell / 2;
      const radius = index === 0 ? 9.7 : Math.max(6.5, 9.2 - index * .045);
      context.beginPath();
      context.fillStyle = index === 0 ? "#657e68" : index % 2 ? "#d7958d" : "#e7b8a9";
      context.shadowColor = "rgba(91, 61, 59, .14)";
      context.shadowBlur = index === 0 ? 5 : 2;
      context.arc(cx, cy, radius, 0, Math.PI * 2);
      context.fill();
      context.shadowBlur = 0;
      if (index === 0) {
        context.fillStyle = "#fff8ef";
        context.font = "italic 13px Georgia, serif";
        context.textAlign = "center";
        context.textBaseline = "middle";
        context.fillText("d", cx, cy + .5);
      }
    });
    if (showEnd) {
      context.fillStyle = "rgba(54, 44, 43, .36)";
      context.fillRect(0, 0, boardPixels, boardPixels);
      context.fillStyle = "#fffaf4";
      context.textAlign = "center";
      context.textBaseline = "middle";
      context.font = "600 18px Georgia, serif";
      context.fillText("Lovely little run", boardPixels / 2, boardPixels / 2 - 9);
      context.font = "12px Arial, sans-serif";
      context.fillText("Choose New round to play again", boardPixels / 2, boardPixels / 2 + 17);
    }
  }

  function chooseDirection(name) {
    const choices = {
      up: { x: 0, y: -1 }, down: { x: 0, y: 1 }, left: { x: -1, y: 0 }, right: { x: 1, y: 0 }
    };
    const choice = choices[name];
    if (!choice || (choice.x + direction.x === 0 && choice.y + direction.y === 0)) return;
    nextDirection = choice;
  }

  toggle.addEventListener("click", () => {
    const opening = panel.hidden;
    panel.hidden = !opening;
    toggle.setAttribute("aria-expanded", String(opening));
    toggle.innerHTML = opening ? 'Close the mini game <span aria-hidden="true">↗</span>' : 'Play the mini game <span aria-hidden="true">↗</span>';
    if (opening) {
      resetGame(true);
      panel.scrollIntoView({ behavior: window.matchMedia("(prefers-reduced-motion: reduce)").matches ? "auto" : "smooth", block: "nearest" });
    } else {
      if (timer) window.clearInterval(timer);
      timer = null;
      running = false;
      hasStarted = false;
    }
  });

  startButton.addEventListener("click", startGame);
  pauseButton.addEventListener("click", togglePause);
  document.getElementById("gameRestart").addEventListener("click", () => resetGame(true));
  document.addEventListener("click", event => {
    const button = event.target.closest("[data-game-direction]");
    if (button && !panel.hidden) chooseDirection(button.dataset.gameDirection);
  });
  document.addEventListener("keydown", event => {
    if (panel.hidden || document.hidden || event.metaKey || event.ctrlKey || event.altKey) return;
    if (event.target.closest("input, textarea, select, [contenteditable='true']")) return;
    const keys = { ArrowUp: "up", w: "up", ArrowDown: "down", s: "down", ArrowLeft: "left", a: "left", ArrowRight: "right", d: "right" };
    const directionName = keys[event.key] || keys[event.key.toLowerCase()];
    if (directionName) { event.preventDefault(); chooseDirection(directionName); }
    else if (event.code === "Space") { event.preventDefault(); togglePause(); }
  });
  canvas.addEventListener("pointerdown", event => { pointerStart = { x: event.clientX, y: event.clientY }; });
  canvas.addEventListener("pointerup", event => {
    if (!pointerStart) return;
    const dx = event.clientX - pointerStart.x;
    const dy = event.clientY - pointerStart.y;
    pointerStart = null;
    if (Math.max(Math.abs(dx), Math.abs(dy)) < 18) return;
    chooseDirection(Math.abs(dx) > Math.abs(dy) ? (dx > 0 ? "right" : "left") : (dy > 0 ? "down" : "up"));
  });
  canvas.addEventListener("pointercancel", () => { pointerStart = null; });
  document.addEventListener("visibilitychange", () => {
    if (document.hidden && running) togglePause();
  });

  resetGame(false);
})();
