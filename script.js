// Set the initial state before the browser paints any of the SVG letters.
const reducedMotion = window.matchMedia("(prefers-reduced-motion: reduce)");
if (!reducedMotion.matches) {
  document.documentElement.classList.add("typing");
  document.addEventListener("DOMContentLoaded", typeGreeting, { once: true });
}

function typeGreeting() {
  const letters = [...document.querySelectorAll(".letters [data-char]")];
  const cursor = document.createElementNS("http://www.w3.org/2000/svg", "path");
  cursor.setAttribute("d", "M4 59L0 103");
  cursor.setAttribute("stroke-width", "3");

  let index = 0;
  function typeNext() {
    if (reducedMotion.matches || index === letters.length) {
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
    setTimeout(() => requestAnimationFrame(typeNext), delay);
  }

  setTimeout(() => requestAnimationFrame(typeNext), 480);
}
