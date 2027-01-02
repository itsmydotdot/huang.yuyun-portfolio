function createAlbum(playSound, reducedMotion) {
  const album = document.querySelector("#album");
  const paper = album.querySelector(".scroll-window");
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
    const frames = Array.from({length: 11}, (_, i) => ({
      "--wound": (opening ? 10 - i : i) * travel / 10 + "px",
      easing: "steps(1, end)"
    }));
    const animation = scroll.animate(frames, {
      duration: opening ? 530 : 360,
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
    // Transfer the paper from the lower roll to the upper roll as it moves.
    top.style.setProperty("--thickness", .84 + .28 * progress);
    bottom.style.setProperty("--thickness", 1.12 - .28 * progress);
    const rotation = 360 * y / (Math.PI * top.offsetHeight);
    for (const end of [top, bottom]) {
      end.style.setProperty("--feed", -y + "px");
      end.style.setProperty("--spin", (end === top ? rotation : -rotation) + "deg");
    }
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

  // Place the next print in the shortest column, in reading order.
  // Dimensions come from the originals, so image downloads never shift the collage.
  function layout() {
    const width = gallery.clientWidth;
    const items = collections[medium];
    if (!width || !items.length) return;
    const columns = width >= 680 ? 3 : 2;
    const slot = width / columns;
    const gap = Math.max(28, slot * .15);
    const ends = Array(columns).fill(0);
    items.forEach((item, index) => {
      // Favour left-to-right reading when two columns end at similar heights.
      const column = ends.findIndex(end => end <= Math.min(...ends) + slot / 3);
      const work = gallery.children[index];
      const scale = columns === 3 ? [.91, .89, .83] : [.91, .87];
      const size = slot * (scale[column] + [-.02, .01, 0, .02, -.01, 0][index % 6]);
      const y = ends[column] + (index === 1 ? gap * .4 : 0);
      work.style.width = size + "px";
      work.style.left = (slot * column + (slot - size) / 2) + "px";
      work.style.top = y + "px";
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

  function scrollByScreen(direction) {
    scroller.scrollBy({top: direction * scroller.clientHeight * .72, behavior: reducedMotion.matches ? "instant" : "smooth"});
  }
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
