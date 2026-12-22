(function (root, factory) {
  const api = factory();
  if (typeof module === "object" && module.exports) module.exports = api;
  if (root) root.ZhijuPackageImageDownloads = api;
})(typeof globalThis !== "undefined" ? globalThis : this, function () {
  "use strict";

  function slotName(type, number) {
    if (type === "main") return number > 1 ? `主${number}` : "主";
    if (type === "aux") return `辅${number ?? ""}`;
    return "未定档";
  }

  function downloadFilename(channel, slot, label, originalName) {
    const prefix = (channel || "频道").replace(/[<>:"/\\|?*\u0000-\u001f]/g, "_").trim();
    const extension = originalName.match(/\.(jpe?g|png|webp|gif|avif|bmp|tiff?)$/i)?.[0] || ".png";
    return `${Array.from(prefix).slice(0, 55).join("") || "频道"}_${slot}_${label}${extension}`;
  }

  async function selectDirectory(pickDirectory) {
    const selected = await pickDirectory({ id: "zhiju-package-images", mode: "readwrite", startIn: "downloads" });
    return selected.getDirectoryHandle("智矩运营包", { create: true });
  }

  async function storedDirectory(indexedDB, directory) {
    const db = await new Promise((resolve, reject) => {
      const request = indexedDB.open("zhiju-package-images", 1);
      request.onupgradeneeded = () => request.result.createObjectStore("settings");
      request.onsuccess = () => resolve(request.result);
      request.onerror = () => reject(request.error);
    });
    try {
      return await new Promise((resolve, reject) => {
        const transaction = db.transaction("settings", directory ? "readwrite" : "readonly");
        const store = transaction.objectStore("settings");
        const request = directory ? store.put(directory, "directory") : store.get("directory");
        transaction.oncomplete = () => resolve(request.result);
        transaction.onabort = () => reject(transaction.error);
      });
    } finally {
      db.close();
    }
  }

  async function findFile(directory, name) {
    try {
      return await directory.getFileHandle(name);
    } catch (error) {
      if (error.name === "NotFoundError") return null;
      throw error;
    }
  }

  async function writeFile(handle, data) {
    const stream = await handle.createWritable();
    try {
      await stream.write(data);
      await stream.close();
    } catch (error) {
      await stream.abort().catch(() => {});
      throw error;
    }
  }

  async function packageRecords(directory, key) {
    const records = await directory.getDirectoryHandle("下载记录", { create: true });
    const handle = await findFile(records, `${key}.json`);
    const entries = handle ? JSON.parse(await (await handle.getFile()).text()) : {};
    const store = async () => writeFile(
      handle || await records.getFileHandle(`${key}.json`, { create: true }), JSON.stringify(entries),
    );
    return { entries, store };
  }

  function matchesFile(file, record) {
    return file.size === record.size && file.lastModified === record.lastModified;
  }

  async function save(directory, key, assetId, name, blob) {
    const { entries, store } = await packageRecords(directory, key);
    const previous = entries[assetId];
    let filename = previous?.name || name;
    let handle = await findFile(directory, filename);
    if (handle && !(previous && matchesFile(await handle.getFile(), previous))) {
      const dot = name.lastIndexOf(".");
      let copy = 2;
      do {
        filename = `${name.slice(0, dot)} (${copy++})${name.slice(dot)}`;
        handle = await findFile(directory, filename);
      } while (handle);
    }
    await writeFile(handle || await directory.getFileHandle(filename, { create: true }), blob);
    const file = await (await directory.getFileHandle(filename)).getFile();
    entries[assetId] = { name: filename, size: file.size, lastModified: file.lastModified };
    await store();
    return filename;
  }

  async function clear(directory, key, confirm) {
    const { entries, store } = await packageRecords(directory, key);
    const candidates = [];
    for (const [assetId, record] of Object.entries(entries)) {
      const handle = await findFile(directory, record.name);
      if (handle && matchesFile(await handle.getFile(), record)) candidates.push([assetId, record]);
    }
    if (!candidates.length) return 0;
    if (!confirm(candidates.length)) return null;
    let removed = 0;
    for (const [assetId, record] of candidates) {
      const handle = await findFile(directory, record.name);
      if (handle && matchesFile(await handle.getFile(), record)) {
        await directory.removeEntry(record.name);
        removed++;
      }
      delete entries[assetId];
    }
    await store();
    return removed;
  }

  return { slotName, downloadFilename, selectDirectory, storedDirectory, save, clear };
});
