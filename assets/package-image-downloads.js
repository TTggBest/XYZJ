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
    return pickDirectory({ id: "zhiju-package-images", mode: "readwrite", startIn: "downloads" });
  }

  function storedDirectory(indexedDB, directory) {
    return storage(indexedDB, "settings", "directory", directory);
  }

  async function storage(indexedDB, table, key, value) {
    const db = await new Promise((resolve, reject) => {
      const request = indexedDB.open("zhiju-package-images", 2);
      request.onupgradeneeded = event => {
        if (event.oldVersion === 0) request.result.createObjectStore("settings");
        request.result.createObjectStore("records");
      };
      request.onsuccess = () => resolve(request.result);
      request.onerror = () => reject(request.error);
    });
    try {
      return await new Promise((resolve, reject) => {
        const transaction = db.transaction(table, value ? "readwrite" : "readonly");
        const store = transaction.objectStore(table);
        const request = value ? store.put(value, key) : store.get(key);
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

  async function packageRecords(indexedDB, directory, key) {
    const groups = await storage(indexedDB, "records", key) || [];
    let current;
    for (const group of groups) {
      if (await directory.isSameEntry(group.directory)) {
        current = group;
        break;
      }
    }
    if (!current) {
      let entries = {};
      try {
        const legacy = await directory.getDirectoryHandle("下载记录");
        const handle = await findFile(legacy, `${key}.json`);
        if (handle) entries = JSON.parse(await (await handle.getFile()).text());
      } catch (error) {
        if (error.name !== "NotFoundError") throw error;
      }
      current = { directory, entries };
      groups.push(current);
    }
    return { entries: current.entries, store: () => storage(indexedDB, "records", key, groups) };
  }

  function matchesFile(file, record) {
    return file.size === record.size && file.lastModified === record.lastModified;
  }

  async function save(indexedDB, directory, key, assetId, name, blob) {
    const { entries, store } = await packageRecords(indexedDB, directory, key);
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

  async function clear(indexedDB, directory, key, confirm) {
    const { entries, store } = await packageRecords(indexedDB, directory, key);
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
