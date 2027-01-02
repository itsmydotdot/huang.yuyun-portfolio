// Each item is a loose print. The spread and the enlarged view share one cursor.
function createAlbum(playSound, reducedMotion) {
  const book = document.querySelector("#album");
  const viewer = document.querySelector("#art-view");
  const spread = book.querySelector(".spread");
  const stage = viewer.querySelector(".art-stage");
  const tabs = book.querySelectorAll("[data-medium]");
  const template = document.querySelector("#artwork");
  const single = matchMedia("(max-aspect-ratio: 1/1), (max-width: 620px)");
  const collections = {
    digital: artworks.digital.filter(item => item.src),
    traditional: artworks.traditional.filter(item => item.src)
  };
  const positions = { digital: 0, traditional: 0 };
  let medium = "digital";
  let busy = false;
  let revision = 0;
  const turn = new Audio("assets/fold-open.wav");
  const close = new Audio("assets/fold-close.wav");
  const peel = new Audio("assets/peel.wav");

  const count = () => single.matches ? 1 : 2;
  const first = () => Math.floor(positions[medium] / count()) * count();
  const number = n => String(n).padStart(2, "0");

  function animate(element, frames, duration) {
    if (reducedMotion.matches) return Promise.resolve();
    return element.animate(frames, { duration, easing: "steps(7)" }).finished.catch(error => {
      if (error.name !== "AbortError") throw error;
    });
  }

  function updateNav(dialog) {
    const total = collections[medium].length;
    const index = dialog === viewer ? positions[medium] : first();
    const end = Math.min(total, index + (dialog === viewer ? 1 : count()));
    const range = end === index + 1 ? number(end) : number(index + 1) + "–" + number(end);
    dialog.querySelector("output").textContent = total ? range + " / " + number(total) : "";
    dialog.querySelector(".previous").disabled = index === 0;
    dialog.querySelector(".next").disabled = end >= total;
  }

  function makePrint(index, large = false, flipped = false) {
    const item = collections[medium][index];
    const work = template.content.firstElementChild.cloneNode(true);
    const print = work.querySelector(".print");
    const image = work.querySelector(".face img");
    const credit = work.querySelector(".credit");
    const flip = work.querySelector(".flip");
    const caption = [item.source, item.title].filter(Boolean).join(" — ");
    image.alt = item.alt;
    image.addEventListener("load", () => {
      print.style.setProperty("--ratio", image.naturalWidth / image.naturalHeight);
    });
    image.src = item.src;
    credit.querySelector(".kind").textContent = item.kind || "Fan art";
    credit.querySelector("strong").textContent = item.source || item.title;
    credit.querySelector(".detail").textContent = item.source ? item.title : "";
    function setSide(back) {
      work.classList.toggle("is-flipped", back);
      flip.setAttribute("aria-pressed", String(back));
      flip.querySelector("span").textContent = back ? "View art" : "Flip for source";
      print.setAttribute("aria-label", (large ? "Back to book. " : "Enlarge. ") + (back ? caption : item.alt));
    }
    setSide(flipped);
    flip.addEventListener("click", () => {
      setSide(!work.classList.contains("is-flipped"));
      playSound(turn);
    });
    print.addEventListener("click", () => large ? returnToBook() : enlarge(index, work));
    return work;
  }

  function page(index) {
    const leaf = document.createElement("div");
    leaf.className = "album-page";
    const items = collections[medium];
    if (items[index]) {
      leaf.append(makePrint(index));
    } else if (!items.length) {
      const note = medium === "digital" ? "Fan art coming soon." : "Traditional drawings coming soon.";
      const art = medium === "digital" ? "rabbit" : "alter-ego";
      const title = '<svg viewBox="458 480 440 164" aria-label="Illustration"><use href="#illustration-ink"/></svg>';
      const picture = '<img src="assets/' + art + '.svg" alt="">';
      const content = single.matches ? title + picture + note : index === 0 ? title + note : picture;
      leaf.innerHTML = '<div class="blank-page">' + content + '</div>';
    } else {
      leaf.innerHTML = '<div class="blank-page"><img src="assets/favicon.svg" alt=""></div>';
    }
    return leaf;
  }

  function renderBook() {
    revision++;
    spread.replaceChildren(...Array.from({length: count()}, (_, i) => page(first() + i)));
    for (const tab of tabs) tab.setAttribute("aria-pressed", String(tab.dataset.medium === medium));
    updateNav(book);
  }

  async function turnTo(nextMedium, index, forward) {
    if (busy || book.dataset.closing) return;
    busy = true;
    const previous = [...spread.children];
    medium = nextMedium;
    positions[medium] = index;
    renderBook();
    const version = revision;
    playSound(turn);
    if (!reducedMotion.matches) {
      const moving = document.createElement("div");
      moving.className = "turning-page";
      moving.inert = true;
      // Keep the old stationary leaf underneath until the rotating leaf lands.
      const incoming = spread.children[single.matches || forward ? 0 : 1];
      const outgoing = previous[single.matches || !forward ? 0 : 1];
      const stationary = previous[forward ? 0 : 1];
      if (!single.matches) incoming.replaceWith(stationary);
      moving.append(...(forward ? [incoming, outgoing] : [outgoing, incoming]));
      spread.append(moving);
      const frames = [{transform: "rotateY(0deg)"}, {transform: "rotateY(-180deg)"}];
      await animate(moving, forward ? frames : frames.reverse(), 385);
      if (version === revision) {
        moving.remove();
        if (single.matches) spread.append(incoming);
        else stationary.replaceWith(incoming);
      }
    }
    busy = false;
  }

  async function enlarge(index, work) {
    if (busy || book.dataset.closing) return;
    busy = true;
    positions[medium] = index;
    if (!work.classList.contains("is-flipped")) {
      playSound(peel);
      work.classList.add("peeling");
      await Promise.allSettled(work.querySelector(".tape").getAnimations().map(a => a.finished));
    }
    if (book.open && !book.dataset.closing && work.isConnected) {
      const start = work.querySelector(".print").getBoundingClientRect();
      const large = makePrint(index, true, work.classList.contains("is-flipped"));
      const print = large.querySelector(".print");
      print.style.setProperty("--ratio", work.querySelector(".print").style.getPropertyValue("--ratio"));
      stage.replaceChildren(large);
      updateNav(viewer);
      viewer.showModal();
      const end = print.getBoundingClientRect();
      const x = start.left + start.width / 2 - end.left - end.width / 2;
      const y = start.top + start.height / 2 - end.top - end.height / 2;
      await animate(print, [{ transform: "translate("+x+"px,"+y+"px) scale("+start.width/end.width+")" },
        { transform: "none" }], 240);
    }
    work.classList.remove("peeling");
    busy = false;
  }

  function returnToBook() {
    if (!viewer.open) return;
    viewer.close();
    renderBook();
    const selected = spread.children[positions[medium] - first()];
    selected.querySelector(".print").focus({preventScroll:true});
  }

  function navigate(direction) {
    if (busy || book.dataset.closing) return;
    const index = viewer.open ? positions[medium] + direction : first() + direction * count();
    if (index < 0 || index >= collections[medium].length) return;
    if (!viewer.open) return turnTo(medium, index, direction > 0);
    playSound(turn);
    positions[medium] = index;
    const next = makePrint(index, true);
    stage.replaceChildren(next);
    updateNav(viewer);
    animate(next, [{opacity: .2, transform: "rotateY("+direction*55+"deg)"}, {opacity: 1, transform:"none"}], 230);
  }

  async function closeBook() {
    if (!book.open || book.dataset.closing) return;
    book.dataset.closing = "true";
    turn.pause();
    peel.pause();
    playSound(close);
    await animate(book.querySelector(".sketchbook"), foldFrames.slice().reverse(), 320);
    if (viewer.open) viewer.close();
    book.close();
    delete book.dataset.closing;
  }

  for (const tab of tabs) {
    tab.addEventListener("click", () => {
      const name = tab.dataset.medium;
      if (medium !== name) turnTo(name, positions[name], name === "traditional");
    });
  }
  for (const dialog of [book,viewer]) {
    const dismiss = dialog === book ? closeBook : returnToBook;
    dialog.querySelector(".album-close").addEventListener("click", dismiss);
    dialog.querySelector(".previous").addEventListener("click", () => navigate(-1));
    dialog.querySelector(".next").addEventListener("click", () => navigate(1));
    dialog.addEventListener("cancel", event => { event.preventDefault(); dismiss(); });
    dialog.addEventListener("click", event => {
      if (event.target === dialog || event.target === stage || event.target.classList.contains("mount")) {
        if (dialog === viewer || event.target === dialog) dismiss();
      }
    });
    dialog.addEventListener("keydown", event => {
      if (event.key === "ArrowLeft" || event.key === "ArrowRight") {
        event.preventDefault();
        navigate(event.key === "ArrowLeft" ? -1 : 1);
      }
    });
    let start;
    dialog.addEventListener("touchstart", event => {
      start = event.touches.length === 1 ? event.touches[0] : null;
    }, {passive:true});
    dialog.addEventListener("touchend", event => {
      if (!start) return;
      const end = event.changedTouches[0];
      const dx = end.clientX - start.clientX;
      if (Math.abs(dx)>50 && Math.abs(dx)>Math.abs(end.clientY-start.clientY)*1.4) navigate(dx<0?1:-1);
      start = null;
    }, {passive:true});
  }
  single.addEventListener("change", () => { if (book.open) renderBook(); });

  const foldFrames = [
    {transform:"perspective(1600px) rotateX(58deg) rotateZ(-6deg) scale(.65)", opacity:.1},
    {transform:"perspective(1600px) rotateX(0deg) rotateZ(0deg) scale(1)", opacity:1}
  ];
  return {
    preview(items) {
      if (busy || book.dataset.closing) return;
      collections.digital = items;
      positions.digital = 0;
      medium = "digital";
      if (book.open) renderBook();
      else this.open();
      return true;
    },
    open() {
      if (book.open) return;
      renderBook();
      book.showModal();
      playSound(turn);
      animate(book.querySelector(".sketchbook"), foldFrames, 390);
    }
  };
}
