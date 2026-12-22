/* Sözlü/yazılı komutu niyete çevirir. Saf fonksiyon: test edilebilir. */
const Commands = (() => {
  // Uzunluğu koruyarak küçült ve Türkçe harfleri sadeleştir
  const fold = s => s.normalize("NFC").toLocaleLowerCase("tr").replace(/[ıçğöşü]/g, c => ({ "ı": "i", "ç": "c", "ğ": "g", "ö": "o", "ş": "s", "ü": "u" }[c]));
  const WAKE = /\b(?:mars )?(?:jarvis|carvis|cervis|jarvas|javis)\b[\s,.!:]*/;

  const RULES = [
    ["listNotes", /^(?:notlari(?:mi)? (?:goster|oku|listele)|not(?:u)? goster|show (?:my )?notes?)$/],
    ["searchNotes", /^(?:(?:not(?:larda)? ara|search notes?(?: for)?) (.+))$/],
    ["editNote", /^(?:(?:notu? duzenle|edit note) (.+))$/],
    ["deleteNote", /^(?:(?:notu? sil|delete note) (.+))$/],
    ["addNote", /^(?:not al|notu? kaydet|not ekle|yeni not|save (?:a )?note|add (?:a )?note|at note)[\s:,]+(.+)$/],
    ["addNote", /^(.+?) (?:diye )?(?:not al|notunu kaydet)$/],
    ["listTasks", /^(?:gorevleri(?:mi)? (?:goster|oku|listele)|show (?:my )?tasks?)$/],
    ["completeTask", /^(?:(?:gorev(?:i)? (?:tamamla|bitir)|complete task) (.+))$/],
    ["deleteTask", /^(?:(?:gorev(?:i)? sil|delete task) (.+))$/],
    ["priority", /^(?:oncelik|priority) (yuksek|orta|dusuk|high|medium|low) (.+)$/],
    ["addTask", /^(?:gorev ekle|yeni gorev|add (?:a )?task)[\s:,]+(.+)$/],
    ["addResearch", /^(?:arastirma (?:kaydet|ekle)|save research)[\s:,]+(.+)$/],
    ["time", /^(?:saat kac|what time is it)$/],
    ["date", /^(?:bugun (?:tarih ne|gunlerden ne)|bugunun tarihi ne|what(?: is|'s) the date)$/],
    ["stop", /^(?:sus|dur|sessiz ol|stop)$/],
    ["help", /^(?:yardim|neler yapabilirsin|help)$/],
  ];
  const PRI = { yuksek: "high", high: "high", orta: "medium", medium: "medium", dusuk: "low", low: "low" };

  function wake(text) {
    const t = text.normalize("NFC").trim(), m = fold(t).match(WAKE);
    return m ? t.slice(m.index + m[0].length).trim() : null;
  }

  function parse(text) {
    const t = text.normalize("NFC").trim().replace(/[.!?]+$/, ""), f = fold(t);
    for (const [intent, re] of RULES) {
      const m = new RegExp(re.source, "d").exec(f);
      if (!m) continue;
      const part = i => m[i] === undefined ? "" : t.slice(...m.indices[i]).trim();
      if (intent === "priority") return { intent, priority: PRI[m[1]], arg: part(2) };
      let arg = part(1), priority = "medium";
      if (intent === "addTask") {
        const p = fold(arg).match(/(?:^| )(acil|yuksek oncelikli|onemli|dusuk oncelikli|high priority|low priority)(?= |$)/);
        if (p) {
          priority = /dusuk|low/.test(p[1]) ? "low" : "high";
          arg = (arg.slice(0, p.index) + arg.slice(p.index + p[0].length)).trim();
        }
        if (!arg) return { intent: "unknown", arg: t };
      }
      return { intent, arg, priority };
    }
    return { intent: "unknown", arg: t };
  }
  return { parse, wake, fold };
})();
if (typeof module !== "undefined") module.exports = Commands;
