function createAlbum(playSound, reducedMotion) {
  const album = document.querySelector("#album");
  const scroller = album.querySelector("#collection");
  const gallery = scroller.querySelector(".gallery");
  const tabs = album.querySelectorAll("[data-medium]");
  const top = album.querySelector(".roll-start");
  const bottom = album.querySelector(".roll-end");
  const up = top.querySelector("button.roll-arrow");
  const down = bottom.querySelector("button.roll-arrow");
  const viewer = document.querySelector("#art-view");
  const stage = viewer.querySelector(".art-stage");
  const template = document.querySelector("#artwork");
  const collections = { ...artworks };
  const offsets = { digital: 0, traditional: 0 };
  const turn = new Audio("assets/fold-open.wav");
  const close = new Audio("assets/fold-close.wav");
  const peel = new Audio("assets/peel.wav");
  let medium = "digital";
  let selected = 0;
  let peeling = false;
  let closing = false;
  let rolling;

  // Both ends follow the same moving clip edge. Photographs stay at full size.
  async function roll(opening) {
    rolling?.cancel();
    if (reducedMotion.matches) return;
    // Drive both rollers and the visible paper from a single stepped distance.
    // Independent transform and clip animations can drift on busy frames.
    const scroll = top.parentElement;
    const travel = (scroll.clientHeight - top.offsetHeight) / 2;
    // A few unevenly spaced exposures, with a small recoil as the paper settles.
    const poses = opening ? [1, .87, .54, .23, .06, 0, .018, 0] : [0, .04, .24, .64, .9, 1];
    const frames = poses.map(fraction => ({
      "--wound": fraction * travel + "px",
      easing: "steps(1, end)"
    }));
    const animation = scroll.animate(frames, {
      duration: opening ? 550 : 350,
      fill: "both"
    });
    rolling = animation;
    try {
      await animation.finished;
    } catch (error) {
      if (error.name !== "AbortError") throw error;
    } finally {
      if (opening) animation.cancel();
    }
  }

  function updateRolls() {
    const y = scroller.scrollTop;
    const max = scroller.scrollHeight - scroller.clientHeight;
    const progress = max ? Math.max(0, Math.min(1, y / max)) : .5;
    up.disabled = y < 2;
    down.disabled = y >= max - 2;
    if (reducedMotion.matches) return;
    // Keep wheel and touch scrolling native. The drawn ends change in steps.
    const frame = Math.round(progress * 8);
    const spin = Math.round(y / 20) * 40;
    top.style.setProperty("--spin", spin + "deg");
    bottom.style.setProperty("--spin", -spin + "deg");
    top.style.setProperty("--thickness", .91 + .022 * frame);
    bottom.style.setProperty("--thickness", 1.09 - .022 * frame);
  }

  function makePrint(item, index, large = false) {
    const work = template.content.firstElementChild.cloneNode(true);
    const print = work.querySelector(".print");
    const image = work.querySelector(".face img");
    const flip = work.querySelector(".flip");
    work.style.setProperty("--ratio", item.width / item.height);
    image.alt = item.alt;
    image.width = item.width;
    image.height = item.height;
    image.loading = large || index < 4 ? "eager" : "lazy";
    image.src = item.src;
    print.setAttribute("aria-label", (large ? "Back to scroll. " : "Enlarge. ") + item.alt);
    if (large || !item.source) {
      flip.remove();
      work.querySelector(".credit").remove();
    } else {
      const source = work.querySelector(".credit strong");
      source.textContent = item.source;
      source.classList.toggle("long", item.source.length > 50);
      flip.title = "Flip for source";
      flip.addEventListener("click", () => {
        const back = work.classList.toggle("is-flipped");
        flip.setAttribute("aria-pressed", String(back));
        flip.title = back ? "View art" : "Flip for source";
        flip.querySelector("span").textContent = flip.title;
        print.setAttribute("aria-label", "Enlarge. " + (back ? item.source : item.alt));
        playSound(turn);
      });
    }
    print.addEventListener("click", () => large ? returnToScroll() : enlarge(index, work));
    return work;
  }

  // A fixed arrangement keeps the same neighbours and tilt when a visitor
  // returns. Each placement gives the width, centre, rotation and extra gap.
  const placements = [
    [39, 26, -7, 0], [34, 74, 6, 12],
    [36, 30, 5, 0], [40, 73, -4, 5],
    [31, 23, -5, 3], [35, 69, 8, 1],
    [36, 29, 4, 2], [33, 77, -8, 0],
    [40, 26, -4, 4], [35, 72, 6, 1],
    [35, 30, -8, 2], [38, 74, 3, 4],
    [33, 24, 7, 1], [36, 69, -5, 0],
    [34, 29, -6, 3], [39, 74, 5, 1]
  ];

  function layout() {
    const width = gallery.clientWidth;
    const items = collections[medium];
    if (!width || !items.length) return;
    const unit = width / 100;
    const ends = [0, 0];
    const gap = Math.max(32, 8 * unit);
    items.forEach((item, index) => {
      const [scale, centre, angle, space] = placements[index % placements.length];
      const column = index % 2;
      const work = gallery.children[index];
      const size = scale * unit;
      const y = Math.max(ends[column], ends[1 - column] - width * .57) + space * unit;
      work.style.width = size + "px";
      work.style.left = (centre - scale / 2) * unit + "px";
      work.style.top = y + "px";
      work.style.rotate = angle + "deg";
      ends[column] = y + size * item.height / item.width + gap;
    });
    gallery.style.height = Math.ceil(Math.max(...ends) - gap) + "px";
  }

  function render() {
    const items = collections[medium];
    for (const tab of tabs) tab.setAttribute("aria-pressed", String(tab.dataset.medium === medium));
    gallery.replaceChildren(...items.map((item, index) => makePrint(item, index)));
    gallery.style.height = "";
    if (!items.length) {
      gallery.innerHTML = '<div class="blank-page"><img src="assets/alter-ego.svg" alt="">Traditional drawings coming soon.</div>';
    }
    layout();
    scroller.scrollTop = offsets[medium];
    updateRolls();
  }

  function showImage() {
    const items = collections[medium];
    const item = items[selected];
    stage.replaceChildren(makePrint(item, selected, true));
    viewer.querySelector(".source").textContent = item.source || "";
    viewer.querySelector("output").textContent = (selected + 1) + " / " + items.length;
    viewer.querySelector(".previous").disabled = selected === 0;
    viewer.querySelector(".next").disabled = selected === items.length - 1;
  }

  async function enlarge(index, work) {
    if (peeling || closing) return;
    peeling = true;
    if (!work.classList.contains("is-flipped")) {
      playSound(peel);
      work.classList.add("peeling");
      await Promise.allSettled(work.querySelector(".tape").getAnimations().map(a => a.finished));
    }
    peeling = false;
    work.classList.remove("peeling");
    if (closing || !album.open || !work.isConnected) return;
    selected = index;
    const start = work.querySelector(".print").getBoundingClientRect();
    showImage();
    viewer.showModal();
    if (reducedMotion.matches) return;
    const print = stage.querySelector(".print");
    const end = print.getBoundingClientRect();
    const x = start.left + start.width / 2 - end.left - end.width / 2;
    const y = start.top + start.height / 2 - end.top - end.height / 2;
    print.animate([
      { transform: "translate(" + x + "px," + y + "px) scale(" + start.width/end.width + ")" },
      { transform: "none" }
    ], {duration: 240, easing: "steps(6)"});
  }

  function returnToScroll() {
    if (!viewer.open) return;
    viewer.close();
    const work = gallery.children[selected];
    work.querySelector(".print").focus({preventScroll:true});
    work.scrollIntoView({block:"nearest"});
  }

  function navigate(direction) {
    const index = selected + direction;
    if (index < 0 || index >= collections[medium].length) return;
    playSound(turn);
    selected = index;
    showImage();
    if (!reducedMotion.matches) {
      stage.firstElementChild.animate([
        { opacity: .25, transform: "translateX(" + direction * 4 + "%)" },
        { opacity: 1, transform: "none" }
      ], {duration: 200, easing: "steps(5)"});
    }
  }

  async function closeScroll() {
    if (!album.open || closing) return;
    closing = true;
    turn.pause();
    peel.pause();
    playSound(close);
    offsets[medium] = scroller.scrollTop;
    await roll(false);
    album.close();
    closing = false;
  }

  // Arrow presses advance in a few beats. Wheel, swipe and key input can
  // interrupt immediately and remain under the visitor's direct control.
  let advanceTimer;
  function stopAdvance() {
    clearTimeout(advanceTimer);
  }
  function scrollByScreen(direction) {
    stopAdvance();
    const start = scroller.scrollTop;
    const max = scroller.scrollHeight - scroller.clientHeight;
    const end = Math.max(0, Math.min(max, start + direction * scroller.clientHeight * .72));
    const steps = reducedMotion.matches ? [1] : [.12, .41, .73, .92, 1];
    function advance() {
      scroller.scrollTop = start + (end - start) * steps.shift();
      if (steps.length) advanceTimer = setTimeout(advance, 57);
    }
    advance();
  }
  for (const event of ["pointerdown", "keydown", "cancel", "close"]) {
    album.addEventListener(event, stopAdvance);
  }
  // Keep the narrower scroll usable when the pointer is in the margins.
  album.addEventListener("wheel", event => {
    stopAdvance();
    if (event.ctrlKey || scroller.contains(event.target)) return;
    const unit = [1, 16, scroller.clientHeight][event.deltaMode];
    scroller.scrollTop += event.deltaY * unit;
  }, {passive:true});
  up.onclick = () => scrollByScreen(-1);
  down.onclick = () => scrollByScreen(1);
  scroller.addEventListener("scroll", updateRolls, {passive:true});
  new ResizeObserver(() => {
    if (album.open) {
      layout();
      updateRolls();
    }
  }).observe(scroller);
  album.addEventListener("keydown", event => {
    if (event.key === "PageDown" || event.key === "PageUp") {
      event.preventDefault();
      scrollByScreen(event.key === "PageDown" ? 1 : -1);
    } else if (event.key === "Home" || event.key === "End") {
      event.preventDefault();
      scroller.scrollTop = event.key === "Home" ? 0 : scroller.scrollHeight;
    } else if (event.key === "ArrowUp" || event.key === "ArrowDown") {
      event.preventDefault();
      scroller.scrollBy(0, event.key === "ArrowUp" ? -65 : 65);
    }
  });
  for (const tab of tabs) {
    tab.addEventListener("click", () => {
      if (closing || medium === tab.dataset.medium) return;
      offsets[medium] = scroller.scrollTop;
      medium = tab.dataset.medium;
      playSound(turn);
      render();
      roll(true);
    });
  }

  for (const dialog of [album, viewer]) {
    const dismiss = dialog === album ? closeScroll : returnToScroll;
    dialog.querySelector(".album-close").addEventListener("click", dismiss);
    dialog.addEventListener("cancel", event => { event.preventDefault(); dismiss(); });
    dialog.addEventListener("click", event => {
      if (event.target === dialog || event.target === stage || event.target.classList.contains("mount")) dismiss();
    });
  }
  viewer.querySelector(".previous").onclick = () => navigate(-1);
  viewer.querySelector(".next").onclick = () => navigate(1);
  viewer.addEventListener("keydown", event => {
    if (event.key === "ArrowLeft" || event.key === "ArrowRight") {
      event.preventDefault();
      navigate(event.key === "ArrowLeft" ? -1 : 1);
    }
  });
  let start;
  viewer.addEventListener("touchstart", event => {
    start = event.touches.length === 1 ? event.touches[0] : null;
  }, {passive:true});
  viewer.addEventListener("touchend", event => {
    if (!start) return;
    const end = event.changedTouches[0];
    const dx = end.clientX - start.clientX;
    if (Math.abs(dx)>50 && Math.abs(dx)>Math.abs(end.clientY-start.clientY)*1.4) navigate(dx<0?1:-1);
    start = null;
  }, {passive:true});

  return {
    preview(items) {
      if (peeling || closing || viewer.open) return false;
      collections.digital = items;
      offsets.digital = 0;
      medium = "digital";
      if (album.open) render();
      else this.open();
      return true;
    },
    open() {
      if (album.open) return;
      album.showModal();
      render();
      playSound(turn);
      roll(true);
    }
  };
}
