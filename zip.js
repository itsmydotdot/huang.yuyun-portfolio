// Store original image bytes directly in a ZIP, without re-encoding the art.
// The preview only needs small, single-volume archives.
export async function saveZip(files) {
  if (files.length > 65535 || files.reduce((n, file) => n + file.size, 0) > 1e9) {
    throw new RangeError("Selection too large for a browser archive");
  }
  const table = Uint32Array.from({ length: 256 }, (_, n) => {
    for (let i = 0; i < 8; i++) n = (n >>> 1) ^ ((n & 1) ? 0xedb88320 : 0);
    return n;
  });
  const content = [], directory = [];
  let offset = 0, directorySize = 0;
  for (const [index, file] of files.entries()) {
    const ext = file.name.match(/\.(png|jpe?g|gif|webp|avif)$/i)?.[0] || "";
    const name = new TextEncoder().encode("drawing-" + String(index + 1).padStart(2, "0") + ext);
    let crc = 0xffffffff;
    for (const byte of new Uint8Array(await file.arrayBuffer())) {
      crc = (crc >>> 8) ^ table[(crc ^ byte) & 255];
    }
    const header = new DataView(new ArrayBuffer(30));
    header.setUint32(0, 0x04034b50, true);
    header.setUint16(4, 20, true);
    header.setUint16(12, 33, true); // 1980-01-01
    header.setUint32(14, ~crc, true);
    header.setUint32(18, file.size, true);
    header.setUint32(22, file.size, true);
    header.setUint16(26, name.length, true);
    content.push(header, name, file);
    const entry = new DataView(new ArrayBuffer(46));
    entry.setUint32(0, 0x02014b50, true);
    entry.setUint16(4, 20, true);
    new Uint8Array(entry.buffer, 6).set(new Uint8Array(header.buffer, 4));
    entry.setUint32(42, offset, true);
    directory.push(entry, name);
    offset += header.byteLength + name.length + file.size;
    directorySize += entry.byteLength + name.length;
  }
  const end = new DataView(new ArrayBuffer(22));
  end.setUint32(0, 0x06054b50, true);
  end.setUint16(8, files.length, true);
  end.setUint16(10, files.length, true);
  end.setUint32(12, directorySize, true);
  end.setUint32(16, offset, true);
  const link = document.createElement("a");
  link.href = URL.createObjectURL(new Blob([...content, ...directory, end], { type: "application/zip" }));
  link.download = "Yuyun-Digital.zip";
  link.click();
  setTimeout(() => URL.revokeObjectURL(link.href), 30000);
}
