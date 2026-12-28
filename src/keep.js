// Things that take long to make and always come out the same are kept in the
// browser between visits. What is kept is marked with a print of everything it was
// made from: the code, whatever that code imports, and the data. Change any of it
// and the old one is no use and is made again.

const open = () => new Promise((done, fail) => {
  const q = indexedDB.open('freehaven-made', 1);
  q.onupgradeneeded = () => q.result.createObjectStore('made');
  q.onsuccess = () => done(q.result);
  q.onerror = q.onblocked = () => fail(q.error || new Error('blocked'));
});
const ask = (db, mode, work) => new Promise((done, fail) => {
  const t = db.transaction('made', mode), q = work(t.objectStore('made'));
  t.oncomplete = () => done(q.result);
  t.onerror = t.onabort = () => fail(t.error || q.error);
});

// the text of some modules and of every module of ours that they import
async function sources(urls, seen = new Map()) {
  await Promise.all(urls.map(async (url) => {
    if (seen.has(url)) return;
    seen.set(url, '');
    const text = await (await fetch(url)).text();
    seen.set(url, text);
    await sources([...text.matchAll(/(?:from|import)\s*\(?\s*['"`](\.{1,2}\/[^'"`$]+)/g)].map((m) => new URL(m[1], new URL(url, location.href)).pathname), seen);
  }));
  return seen;
}

async function print(urls, data) {
  const all = [...await sources(urls)].sort((a, b) => (a[0] < b[0] ? -1 : 1)), text = new TextEncoder().encode(JSON.stringify([all, data]));
  return [...new Uint8Array(await crypto.subtle.digest('SHA-256', text))].map((b) => b.toString(16).padStart(2, '0')).join('');
}

// `make()` or what it gave last time. If the browser will not keep it, it is made each time
export async function kept(name, urls, data, make) {
  let db = null, mark = null;
  try {
    [db, mark] = await Promise.all([open(), print(urls, data)]);
    const old = await ask(db, 'readonly', (s) => s.get(name));
    if (old?.mark === mark) { db.close(); return old.value; }
  } catch { mark = null; }
  const value = await make();
  // copied before it is handed over: whoever gets it may let go of its arrays
  if (mark) try { await ask(db, 'readwrite', (s) => s.put({ mark, value }, name)); } catch { /* no room: made again next time */ }
  db?.close();
  return value;
}
