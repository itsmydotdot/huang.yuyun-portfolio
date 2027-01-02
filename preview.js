// Only the #illustration-preview link offers a local file picker.
// Object URLs live in the current tab. No files are sent to the site.
export function preview(album) {
  const toolbar = document.createElement("div");
  toolbar.className = "preview-tools";
  toolbar.innerHTML = `
    <span role="status">Digital</span>
    <button type="button">Choose images</button>
    <button type="button" hidden>Save ZIP</button>
    <input type="file" accept="image/png,image/jpeg,image/webp,image/avif,image/gif" multiple hidden>`;
  document.querySelector(".sketchbook").append(toolbar);
  const input = toolbar.querySelector("input");
  const note = toolbar.querySelector("span");
  const [choose, save] = toolbar.querySelectorAll("button");
  choose.title = "Preview on this device only. No files are uploaded.";
  choose.onclick = () => input.click();

  album.open();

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
        const { naturalWidth: width, naturalHeight: height } = image;
        const title = "Drawing " + (items.length + 1);
        items.push({ src, file, width, height, title, alt: title, kind: "Local preview" });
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
