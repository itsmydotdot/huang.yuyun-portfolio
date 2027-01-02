// Only the #illustration-preview link offers a local file picker.
// Object URLs live in the current tab. No files are sent to the site.
export function preview(album) {
  const toolbar = document.createElement("div");
  toolbar.className = "preview-tools";
  toolbar.innerHTML = `
    <span role="status">Sample · Website artwork</span>
    <button type="button">Choose images</button>
    <button type="button" hidden>Save ZIP</button>
    <input type="file" accept="image/png,image/jpeg,image/webp,image/avif,image/gif" multiple hidden>`;
  document.querySelector(".sketchbook").append(toolbar);
  const input = toolbar.querySelector("input");
  const note = toolbar.querySelector("span");
  const [choose, save] = toolbar.querySelectorAll("button");
  choose.title = "Preview on this device only. No files are uploaded.";
  choose.onclick = () => input.click();

  const samples = [
    ["alter-ego", "My Alter Ego"],
    ["rabbit", "At My Desk"],
    ["illustration", "Sketching"],
    ["projects", "Project Complete"]
  ].map(([name, title]) => {
    const pose = document.querySelector('.rabbit [data-pose="' + name + '"]');
    let src = "assets/" + name + ".svg";
    if (pose) {
      const art = pose.cloneNode(true);
      art.removeAttribute("hidden");
      const svg = '<svg xmlns="http://www.w3.org/2000/svg" viewBox="990 190 900 880">' + art.outerHTML + '</svg>';
      src = "data:image/svg+xml," + encodeURIComponent(svg);
    }
    return { src, title, alt: title, source: "Yuyun’s Rabbit", kind: "Website illustration" };
  });
  album.preview(samples);

  let local = [];
  input.onchange = async () => {
    const files = Array.from(input.files);
    if (!files.length) return;
    choose.disabled = save.disabled = true;
    const items = [];
    for (const file of files) {
      const src = URL.createObjectURL(file);
      const image = new Image();
      image.src = src;
      try {
        await image.decode();
        const size = image.naturalWidth + "x" + image.naturalHeight;
        const title = "Drawing " + (items.length + 1);
        items.push({ src, file, size, title, alt: title, kind: "Local preview" });
      } catch {
        URL.revokeObjectURL(src);
      }
    }
    input.value = "";
    choose.disabled = save.disabled = false;
    if (!items.length) {
      note.textContent = "Try JPG or PNG";
      return;
    }
    note.textContent = items.length === files.length ? "Local only" : items.length + " of " + files.length + " loaded";
    // Draft order for this set only. Leave ambiguous square prints unlabelled.
    if (items.length === 16) arrangeDraft(items);
    if (album.preview(items)) {
      local.forEach(item => URL.revokeObjectURL(item.src));
      local = items;
      save.hidden = false;
    } else {
      items.forEach(item => URL.revokeObjectURL(item.src));
      note.textContent = "Choose again";
    }
  };
  save.onclick = async () => {
    choose.disabled = save.disabled = true;
    try {
      const { saveZip } = await import("./zip.js");
      await saveZip(local.map(item => item.file));
    } catch {
      note.textContent = "ZIP failed";
    } finally {
      choose.disabled = save.disabled = false;
    }
  };
}

function arrangeDraft(items) {
  const sizes = ["1344x1885", "792x840", "1080x1374", "750x480", "1080x1290", "900x600",
    "957x1022", "1205x1080", "1000x1000", "1512x1080", "1081x1145", "1323x1080",
    "1000x1000", "753x1000", "800x800", "1080x1080"];
  if (items.map(i => i.size).sort().join() !== [...sizes].sort().join()) return;
  const remaining = [...items];
  artworks.digital.forEach((work, index) => {
    const size = sizes[work.id - 1];
    const [item] = remaining.splice(remaining.findIndex(i => i.size === size), 1);
    if (size !== "1000x1000") {
      Object.assign(item, { title: work.title, alt: work.alt, source: work.source, kind: "Draft" });
    }
    items[index] = item;
  });
}
