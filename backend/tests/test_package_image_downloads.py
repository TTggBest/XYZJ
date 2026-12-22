from test_auth_frontend_contract import run_node


def test_package_downloads_only_remove_files_saved_for_that_package():
    run_node(r'''
const downloads = require(process.argv[1] + '/assets/package-image-downloads.js');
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
        async getDirectoryHandle(name) {
            if (!folders.has(name)) folders.set(name, directory());
            return folders.get(name);
        },
        async removeEntry(name) { files.delete(name); },
    };
}
const folder = directory();
const blob = new Blob(['image']);
const name = (type, number, title) =>
    downloads.downloadFilename('Sugar Vows', downloads.slotName(type, number), '标题' + title, '02_标题1_16x9_logo.jpg');
assert.equal(name('main', 1, 1), 'Sugar Vows_主_标题1.jpg');
assert.equal(name('aux', 1, 2), 'Sugar Vows_辅1_标题2.jpg');
assert.equal(name('aux', 2, 3), 'Sugar Vows_辅2_标题3.jpg');

const main = await downloads.save(folder, 'package-a', 'a1', name('main', 1, 1), blob);
const aux = await downloads.save(folder, 'package-b', 'b1', name('aux', 1, 1), blob);
const anotherDay = await downloads.save(folder, 'package-c', 'c1', name('main', 1, 1), blob);
assert.equal(anotherDay, 'Sugar Vows_主_标题1 (2).jpg');
const unrelated = await folder.getFileHandle('02_标题1_16x9_logo.jpg', { create: true });
await (await unrelated.createWritable()).write(blob);

assert.equal(await downloads.clear(folder, 'package-a', () => false), null);
assert.ok(await folder.getFileHandle(main));
assert.equal(await downloads.clear(folder, 'package-a', count => count === 1), 1);
await assert.rejects(folder.getFileHandle(main), { name: 'NotFoundError' });
assert.ok(await folder.getFileHandle(aux));
assert.ok(await folder.getFileHandle(anotherDay));
assert.ok(await folder.getFileHandle('02_标题1_16x9_logo.jpg'));
assert.equal(await downloads.clear(folder, 'package-a', () => true), 0);
''')
