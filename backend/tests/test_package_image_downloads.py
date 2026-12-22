from test_auth_frontend_contract import run_node


def test_package_downloads_only_remove_files_saved_for_that_package():
    run_node(r'''
const downloads = require(process.argv[1] + '/assets/package-image-downloads.js');
const tables = new Map();
const indexedDB = {
    open() {
        const request = { result: {
            createObjectStore(table) { tables.set(table, new Map()); },
            transaction(table) {
                const transaction = {
                    objectStore() {
                        return {
                            get(key) {
                                const result = tables.get(table).get(key);
                                queueMicrotask(() => transaction.oncomplete());
                                return { result };
                            },
                            put(value, key) {
                                tables.get(table).set(key, value);
                                queueMicrotask(() => transaction.oncomplete());
                                return { result: key };
                            },
                        };
                    },
                };
                return transaction;
            },
            close() {},
        } };
        queueMicrotask(() => {
            if (!tables.size) request.onupgradeneeded({ oldVersion: 0 });
            request.onsuccess();
        });
        return request;
    },
};
function directory() {
    const files = new Map();
    const folders = new Map();
    let time = 0;
    return {
        async getFileHandle(name, { create } = {}) {
            if (!files.has(name)) {
                if (!create) throw new DOMException(name, 'NotFoundError');
                files.set(name, {});
            }
            return {
                kind: "file",
                async getFile() { return files.get(name); },
                async createWritable() {
                    let data;
                    return {
                        async write(value) { data = new Blob([value]); },
                        async close() {
                            files.set(name, { size: data.size, lastModified: ++time, text: () => data.text() });
                        },
                    };
                },
            };
        },
        async isSameEntry(other) { return other === this; },
        async getDirectoryHandle(name, { create } = {}) {
            if (!folders.has(name)) {
                if (!create) throw new DOMException(name, 'NotFoundError');
                folders.set(name, directory());
            }
            return folders.get(name);
        },
        async *entries() {
            for (const name of files.keys()) yield [name, await this.getFileHandle(name)];
            for (const [name, child] of folders) yield [name, child];
        },
        async removeEntry(name) {
            files.delete(name);
            folders.delete(name);
        },
    };
}
const folder = directory();
const blob = new Blob(['image']);
const name = (type, number, title) =>
    downloads.downloadFilename('Sugar Vows', downloads.slotName(type, number), '标题' + title, '02_标题1_16x9_logo.jpg');
assert.equal(name('main', 1, 1), 'Sugar Vows_主_标题1.jpg');
assert.equal(name('aux', 1, 2), 'Sugar Vows_辅1_标题2.jpg');
assert.equal(name('aux', 2, 3), 'Sugar Vows_辅2_标题3.jpg');

const main = await downloads.save(indexedDB, folder, 'package-a', 'a1', name('main', 1, 1), blob);
const aux = await downloads.save(indexedDB, folder, 'package-b', 'b1', name('aux', 1, 1), blob);
const anotherDay = await downloads.save(indexedDB, folder, 'package-c', 'c1', name('main', 1, 1), blob);
assert.equal(anotherDay, 'Sugar Vows_主_标题1 (2).jpg');
const unrelated = await folder.getFileHandle('02_标题1_16x9_logo.jpg', { create: true });
await (await unrelated.createWritable()).write(blob);

assert.equal(await downloads.clear(indexedDB, folder, 'package-a', () => false), null);
assert.ok(await folder.getFileHandle(main));
assert.equal(await downloads.clear(indexedDB, folder, 'package-a', count => count === 1), 1);
await assert.rejects(folder.getFileHandle(main), { name: 'NotFoundError' });
assert.ok(await folder.getFileHandle(aux));
assert.ok(await folder.getFileHandle(anotherDay));
assert.ok(await folder.getFileHandle('02_标题1_16x9_logo.jpg'));
assert.equal(await downloads.clear(indexedDB, folder, 'package-a', () => true), 0);
await assert.rejects(folder.getDirectoryHandle('下载记录'), { name: 'NotFoundError' });
const oldFolder = await folder.getDirectoryHandle('智矩运营包', { create: true });
const legacy = await oldFolder.getDirectoryHandle('下载记录', { create: true });
const oldKey = '4dc5886d-eabc-4567-abcd-abcde161b326';
const oldName = 'legacy.png';
const oldImage = await oldFolder.getFileHandle(oldName, { create: true });
const oldImageStream = await oldImage.createWritable();
await oldImageStream.write(blob);
await oldImageStream.close();
const oldFile = await oldImage.getFile();
const oldRecord = await legacy.getFileHandle(oldKey + '.json', { create: true });
const legacyStream = await oldRecord.createWritable();
await legacyStream.write(JSON.stringify({
    old: { name: oldName, size: oldFile.size, lastModified: oldFile.lastModified },
}));
await legacyStream.close();
assert.deepEqual(await downloads.migrateLegacyRecords(indexedDB, folder), { migrated: 1, skipped: 0 });
await assert.rejects(oldFolder.getDirectoryHandle('下载记录'), { name: 'NotFoundError' });
assert.ok(await oldFolder.getFileHandle(oldName));
assert.equal(await downloads.clear(indexedDB, folder, oldKey, count => count === 1), 1);
await assert.rejects(oldFolder.getFileHandle(oldName), { name: 'NotFoundError' });
''')
