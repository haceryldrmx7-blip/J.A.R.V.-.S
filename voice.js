/* Web Speech API: uyandırma kelimesi, sürekli dinleme, bas-konuş, sesli yanıt */
const Voice = (() => {
  const SR = window.SpeechRecognition || window.webkitSpeechRecognition;
  let pending = "", timer = null, speakTimer = null, sayTimer = null, closeTimer = null, lastHeard = 0;
  let rec = null, running = false, continuous = false, ptt = false, pttUntil = 0, awakeUntil = 0, speaking = false;
  const opt = { lang: "tr-TR", rate: 1, voice: "", muted: false };
  const hooks = { command() {}, heard() {}, state() {}, error() {} };
  const state = () => hooks.state({ listening: running, continuous, awake: ptt || Date.now() < awakeUntil, speaking });
  const wanted = () => !speaking && (continuous || ptt || Date.now() < pttUntil);

  function kill() {
    if (rec) { rec.onresult = rec.onerror = rec.onend = null; try { rec.abort(); } catch {} }
    rec = null; running = false;
  }

  function start() {
    if (!SR) return hooks.error("Bu tarayıcı ses tanımayı desteklemiyor. Chrome veya Edge kullan.");
    if (running || !wanted()) return;
    rec = new SR(); lastHeard = Date.now();
    rec.lang = opt.lang; rec.continuous = true; rec.interimResults = true;
    rec.onresult = e => {
      lastHeard = Date.now();
      let text = "", final = true;
      for (let i = e.resultIndex; i < e.results.length; i++) {
        text += e.results[i][0].transcript;
        final = final && e.results[i].isFinal;
      }
      text = text.trim();
      if (!text) return;
      hooks.heard(text);
      clearTimeout(timer); pending = text;
      if (final) return flush();
      // iPad "cümle bitti" demeyebilir: kısa sessizlikte kendimiz gönderiyoruz
      timer = setTimeout(() => { flush(); kill(); state(); setTimeout(start, 300); }, 1500);
    };
    rec.onerror = e => {
      if (["not-allowed", "service-not-allowed", "audio-capture", "network"].includes(e.error)) {
        continuous = false; ptt = false; hooks.error("Mikrofon/ses hatası: " + e.error);
      }
    };
    rec.onend = () => { flush(); running = false; state(); setTimeout(() => { if (wanted()) start(); }, 300); };
    try { rec.start(); running = true; } catch { running = false; }
    state();
  }

  function flush() {
    clearTimeout(timer);
    const text = pending; pending = "";
    if (text) handle(text);
  }

  function handle(text) {
    if (speaking) return;
    const after = Commands.wake(text);
    const direct = ptt || Date.now() < pttUntil || Date.now() < awakeUntil;
    if (after === null && !direct) return; // uyandırma kelimesi yoksa yok say
    const command = after === null ? text : after;
    if (!command) {
      awakeUntil = Date.now() + 8000; speak("Dinliyorum.");
      setTimeout(state, 8100); return;
    }
    awakeUntil = 0; pttUntil = 0; hooks.command(command); state();
  }

  function speak(text) {
    if (opt.muted || !window.speechSynthesis) return;
    speechSynthesis.cancel();
    const u = new SpeechSynthesisUtterance(text);
    u.lang = opt.lang; u.rate = opt.rate;
    u.voice = speechSynthesis.getVoices().find(v => v.name === opt.voice) || null;
    // Kendi sesini duymasın diye konuşurken mikrofonu kapat
    speaking = true; kill(); state();
    const done = () => {
      if (!speaking) return;
      speaking = false; if (awakeUntil) awakeUntil = Date.now() + 8000;
      state(); setTimeout(start, 250);
    };
    u.onend = u.onerror = done;
    // iPad bazen "konuşma bitti" demez: süre dolunca devam et
    clearTimeout(speakTimer); speakTimer = setTimeout(done, 1500 + text.length * 110);
    clearTimeout(sayTimer); sayTimer = setTimeout(() => { if (speaking) speechSynthesis.speak(u); }, 400);
  }

  // Sesli yanıtların kilidini ilk dokunuşta aç (iOS)
  addEventListener("click", () => window.speechSynthesis?.speak(new SpeechSynthesisUtterance(" ")), { once: true, capture: true });

  // Bekçi: dinlemesi gerekirken kapalı kaldıysa yeniden aç
  setInterval(() => {
    // Uzun süre ses gelmediyse oturum sessizce ölmüş olabilir: yenile
    if (running && !ptt && !pending && Date.now() - lastHeard > 15000) { kill(); state(); }
    if (wanted() && !running) start();
  }, 2000);

  return { opt, hooks, speak,
    toggle() { continuous = !continuous;
      // iPad: ilk ses bir dokunuşun içinde çalınmalı
      if (continuous && !opt.muted && window.speechSynthesis) { const u = new SpeechSynthesisUtterance("Dinlemeye başladım."); u.lang = opt.lang; speechSynthesis.speak(u); }
      if (continuous) start(); else { awakeUntil = 0; kill(); } state(); },
    pttDown() { if (ptt) return; speechSynthesis?.cancel(); speaking = false; flush(); kill(); ptt = true; start(); state(); },
    pttUp() { if (!ptt) return; ptt = false; pttUntil = Date.now() + 2500; state();
      const current = rec;
      setTimeout(() => { if (rec === current && !continuous && !ptt) try { rec?.stop(); } catch {} }, 700);
      // Arada yeni oturum açılmış olsa da mikrofonu mutlaka kapat
      clearTimeout(closeTimer); closeTimer = setTimeout(() => {
        if (continuous || ptt) return;
        pttUntil = 0; flush(); if (Date.now() >= awakeUntil) kill(); state();
      }, 2600); },
    mute() { opt.muted = !opt.muted; if (opt.muted) { speechSynthesis?.cancel(); speaking = false; start(); } state(); return opt.muted; } };
})();
