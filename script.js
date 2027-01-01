// Set the initial state before the browser paints any of the SVG letters.
const reducedMotion = window.matchMedia("(prefers-reduced-motion: reduce)");
if (!reducedMotion.matches) {
  document.documentElement.classList.add("typing");
}

document.addEventListener("DOMContentLoaded", () => {
  const drawing = document.querySelector(".drawing");
  const labels = drawing.querySelectorAll("[data-trigger]");
  const poses = drawing.querySelectorAll("[data-pose]");
  let activePose = "idle";
  const greeting = drawing.querySelector(".greeting");
  const introLetters = [...greeting.querySelectorAll("[data-char]")];
  let letters = introLetters;
  let resumeAt = introLetters.length;
  const cursor = document.createElementNS("http://www.w3.org/2000/svg", "path");
  cursor.setAttribute("d", "M4 59L0 103");
  cursor.setAttribute("stroke-width", "3");

  let timer, frame, index;

  function schedule(delay) {
    timer = setTimeout(() => {
      frame = requestAnimationFrame(typeNext);
    }, delay);
  }

  function stop() {
    clearTimeout(timer);
    cancelAnimationFrame(frame);
    cursor.remove();
    document.documentElement.classList.remove("typing");
  }

  function replay() {
    stop();
    letters = introLetters;
    index = 0;
    document.documentElement.classList.add("typing");
    letters.forEach(letter => letter.classList.remove("typed"));
    for (const animation of greeting.getAnimations()) animation.currentTime = 0;
    schedule(reducedMotion.matches ? 0 : 480);
  }

  function typeNext() {
    if (index === letters.length) {
      cursor.remove();
      document.documentElement.classList.remove("typing");
      return;
    }

    const letter = letters[index++];
    letter.classList.add("typed");
    const box = letter.getBBox();
    cursor.setAttribute("transform", `translate(${box.x + box.width + 7} 0)`);
    letter.parentNode.append(cursor);

    // Schedule from the current frame so a busy tab never catches up in batches.
    let delay = 115;
    if (letter.hasAttribute("data-word-end")) delay = 190;
    if (letter.dataset.char === ",") delay = 320;
    if (letter.hasAttribute("data-line-end")) delay = 560;
    schedule(activePose === "idle" ? delay : delay * .6);
  }

  function showPose(name) {
    if (name === activePose) return;
    stop();
    if (activePose === "idle") resumeAt = index ?? introLetters.length;
    activePose = name;
    for (const label of labels) {
      label.setAttribute("aria-pressed", String(label.dataset.trigger === name));
    }
    for (const pose of poses) {
      pose.toggleAttribute("hidden", pose.dataset.pose !== name);
    }

    if (name === "idle") {
      letters = introLetters;
      index = resumeAt;
    } else {
      letters = [...drawing.querySelectorAll(`[data-pose="${name}"] [data-char]`)];
      index = 0;
      letters.forEach(letter => letter.classList.remove("typed"));
    }
    if (!reducedMotion.matches && index < letters.length) {
      document.documentElement.classList.add("typing");
      schedule(65);
    }
  }

  // Reuse a single sound so a quick sweep across the labels can't stack sounds.
  const hoverSound = document.querySelector("#hover-sound");
  const soundToggle = drawing.querySelector(".sound-toggle");
  let soundEnabled = false;

  function setSound(enabled) {
    soundEnabled = enabled;
    soundToggle.setAttribute("aria-pressed", String(enabled));
    soundToggle.title = enabled ? "Mute sound" : "Turn sound on";
    if (!enabled) hoverSound.pause();
  }

  function playHoverSound() {
    if (!soundEnabled) return;
    hoverSound.currentTime = 0;
    hoverSound.play().catch(error => {
      if (error.name !== "AbortError") setSound(false);
    });
  }

  soundToggle.addEventListener("click", () => {
    setSound(!soundEnabled);
    playHoverSound();
  });

  for (const label of labels) {
    const name = label.dataset.trigger;
    // Touch emits pointerleave on release. Only a mouse should preview on hover.
    label.addEventListener("pointerenter", event => {
      if (event.pointerType !== "mouse") return;
      showPose(name);
      playHoverSound();
    });
    label.addEventListener("pointerleave", event => {
      if (event.pointerType === "mouse" && activePose === name) showPose("idle");
    });
    label.addEventListener("click", event => {
      if (activePose === name) {
        if (event.pointerType !== "mouse") showPose("idle");
        return;
      }
      showPose(name);
      playHoverSound();
    });
  }
  document.addEventListener("pointerdown", event => {
    if (!event.target.closest("button")) showPose("idle");
  });
  document.addEventListener("keydown", event => {
    if (event.key === "Escape") showPose("idle");
  });
  drawing.querySelector(".rabbit").addEventListener("click", () => {
    showPose("idle");
    replay();
  });
  if (!reducedMotion.matches) replay();
});

// Make four separate drawings from the absolute M/L/Q/C paths in this illustration.
// Each take has its own endpoints, bends, and pencil pressure.
function redraw(path, amount) {
  const offset = () => (Math.random() * 2 - 1) * amount;
  let x, y;
  return path.replace(/([MLQC])([^MLQCZ]+)/g, (_, command, coords) => {
    const points = coords.trim().split(/\s+/).map(Number);
    const endX = points.at(-2) + offset();
    const endY = points.at(-1) + offset();
    if (command === "L" && Math.hypot(x - endX, y - endY) > 35) {
      // Long pencil lines bow a little differently with each pass.
      command = "Q";
      points.unshift((x + endX) / 2, (y + endY) / 2);
    }
    for (let i = 0; i < points.length - 2; i++) points[i] += offset() * 1.65;
    points[points.length - 2] = x = endX;
    points[points.length - 1] = y = endY;
    return command + points.map(n => n.toFixed(2)).join(" ");
  });
}

document.addEventListener("DOMContentLoaded", () => {
  const desktop = matchMedia("(min-width: 900px) and (prefers-reduced-motion: no-preference)");
  const strokes = [...document.querySelectorAll(".drawing path:not(.ring)")].map(path => {
    const d = path.getAttribute("d");
    const width = parseFloat(getComputedStyle(path).strokeWidth);
    const amount = path.hasAttribute("data-char") ? .5 : 1.35;
    const frames = Array.from({length: 4}, () => ({
      d: redraw(d, amount),
      width: (width * (.94 + Math.random() * .12)).toFixed(2)
    }));
    return { path, d, frames };
  });

  const order = [0, 1, 2, 3, 1, 3, 0, 2];
  let timer;
  let index = 0;
  function nextFrame() {
    const frame = order[index++ % order.length];
    for (const { path, frames } of strokes) {
      path.setAttribute("d", frames[frame].d);
      path.style.strokeWidth = frames[frame].width;
    }
  }

  function syncMotion() {
    clearInterval(timer);
    if (desktop.matches && !document.hidden) {
      nextFrame();
      timer = setInterval(nextFrame, 83);
    } else {
      for (const { path, d } of strokes) {
        path.setAttribute("d", d);
        path.style.removeProperty("stroke-width");
      }
    }
  }

  desktop.addEventListener("change", syncMotion);
  document.addEventListener("visibilitychange", syncMotion);
  syncMotion();
});
