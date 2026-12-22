/* Hafıza: tek kalıcı depo Google Drive'daki jarvis_data.json */
const Memory = (() => {
  const FILE = "jarvis_data.json";
  const SCOPE = "openid email profile https://www.googleapis.com/auth/drive.file";
  const LISTS = ["notes", "tasks", "research", "conversations"];
  const empty = () => ({ notes: [], tasks: [], research: [], settings: {}, conversations: [] });
  let data = empty(), token = null, fileId = null, ready = false, client = null, timer = null, chain = Promise.resolve();
  let onChange = () => {}, onStatus = () => {};

  function auth(prompt) {
    return new Promise((resolve, reject) => {
      if (!window.google?.accounts) return reject(new Error("Google kütüphanesi yüklenmedi"));
      const id = window.JARVIS_CONFIG.CLIENT_ID;
      if (id.startsWith("BURAYA")) return reject(new Error("Önce config.js içine Client ID yaz"));
      client = client || google.accounts.oauth2.initTokenClient({ client_id: id, scope: SCOPE, callback: () => {} });
      client.callback = r => {
        if (r.error) return reject(new Error(r.error));
        if (!google.accounts.oauth2.hasGrantedAllScopes(r, "https://www.googleapis.com/auth/drive.file"))
          return reject(new Error("Drive izni verilmedi"));
        token = r.access_token; resolve();
      };
      client.error_callback = e => reject(new Error(e.type));
      client.requestAccessToken({ prompt });
    });
  }

  async function api(url, options = {}) {
    const res = await fetch(url, { ...options, headers: { ...options.headers, Authorization: "Bearer " + token } });
    if (res.status === 401) { token = null; throw new Error("Oturum süresi doldu, tekrar bağlan"); }
    if (!res.ok) throw new Error("Drive hatası " + res.status);
    return res;
  }

  async function connect() {
    await auth("");
    await loadMemory();
    const me = await (await api("https://www.googleapis.com/oauth2/v3/userinfo")).json();
    return me;
  }

  async function loadMemory() {
    onStatus("yükleniyor…");
    const q = encodeURIComponent(`name='${FILE}' and trashed=false`);
    const found = await (await api(`https://www.googleapis.com/drive/v3/files?q=${q}&orderBy=createdTime&fields=files(id)`)).json();
    let remote = empty();
    if (found.files.length) {
      fileId = found.files[0].id;
      // Dosya bozuksa hata fırlar; üzerine asla yazılmaz.
      remote = { ...empty(), ...(await (await api(`https://www.googleapis.com/drive/v3/files/${fileId}?alt=media`)).json()) };
    } else {
      const created = await api("https://www.googleapis.com/drive/v3/files", {
        method: "POST", headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ name: FILE, mimeType: "application/json" }) });
      fileId = (await created.json()).id;
    }
    // Giriş yapmadan önce eklenenleri kaybetme
    const unsynced = !ready;
    if (unsynced) {
      for (const k of LISTS) remote[k] = remote[k].concat(data[k].filter(x => !remote[k].some(r => r.id === x.id)));
      remote.settings = { ...remote.settings, ...data.settings };
    }
    data = remote; ready = true; onChange();
    await saveMemory();
  }

  function saveMemory() {
    if (!ready || !token) { onStatus("kaydedilmedi — bağlan"); return Promise.resolve(false); }
    onStatus("kaydediliyor…");
    chain = chain.then(async () => {
      await api(`https://www.googleapis.com/upload/drive/v3/files/${fileId}?uploadType=media`, {
        method: "PATCH", headers: { "Content-Type": "application/json" }, body: JSON.stringify(data, null, 2) });
      onStatus("senkron ✓"); return true;
    }).catch(e => { onStatus("HATA: " + e.message); return false; });
    return chain;
  }

  function commit() { onChange(); clearTimeout(timer); timer = setTimeout(() => { timer = null; saveMemory(); }, 600); onStatus(token ? "bekliyor…" : "kaydedilmedi — bağlan"); }

  function addMemory(list, item) {
    const row = { id: Date.now().toString(36) + Math.random().toString(36).slice(2, 6), created: new Date().toISOString(), ...item };
    data[list].push(row);
    if (list === "conversations") data[list] = data[list].slice(-200);
    commit(); return row;
  }
  function editMemory(list, id, patch) {
    const row = data[list].find(x => x.id === id);
    if (row) { Object.assign(row, patch, { updated: new Date().toISOString() }); commit(); }
    return row;
  }
  function deleteMemory(list, id) { data[list] = data[list].filter(x => x.id !== id); commit(); }
  function setSetting(key, value) { data.settings[key] = value; commit(); }

  async function disconnect() {
    clearTimeout(timer); await saveMemory();
    if (token) google.accounts.oauth2.revoke(token, () => {});
    token = null; fileId = null; ready = false; data = empty(); onChange(); onStatus("bağlı değil");
  }

  return { connect, disconnect, loadMemory, saveMemory, addMemory, editMemory, deleteMemory, setSetting,
    get data() { return data; }, get connected() { return !!token; }, get pending() { return !!timer; },
    set onChange(f) { onChange = f; }, set onStatus(f) { onStatus = f; } };
})();
