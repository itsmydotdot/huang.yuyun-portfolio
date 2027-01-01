// Reveal entire hand-drawn characters, including their dots and crossbars.
const letters = [...document.querySelectorAll(".letters path")];
const reducedMotion = window.matchMedia("(prefers-reduced-motion: reduce)");

if (!reducedMotion.matches) {
  const cursor = document.createElementNS("http://www.w3.org/2000/svg", "path");
  cursor.setAttribute("d", "M4 59L0 103");
  cursor.setAttribute("stroke-width", "3");

  const positions = letters.map(letter => {
    const box = letter.getBBox();
    return box.x + box.width + 5;
  });
  letters.forEach(letter => letter.style.visibility = "hidden");

  let index = 0;
  function typeNext() {
    if (reducedMotion.matches || index === letters.length) {
      cursor.remove();
      letters.forEach(letter => letter.style.removeProperty("visibility"));
      return;
    }

    const letter = letters[index];
    letter.style.visibility = "visible";
    cursor.setAttribute("transform", `translate(${positions[index]} 0)`);
    letter.parentNode.append(cursor);
    index++;

    let delay = 78;
    if (letter.dataset.char === ",") delay = 220;
    if (letter.hasAttribute("data-line-end")) delay = 420;
    setTimeout(typeNext, delay);
  }

  setTimeout(typeNext, 450);
}
