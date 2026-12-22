# MARS JARVIS — Faz 1

## Kurulum
1. https://console.cloud.google.com → yeni proje aç.
2. APIs & Services → Library → **Google Drive API** → Enable.
3. Google Auth Platform (OAuth consent screen): External seç, kendi e-postanı **Test users** listesine ekle.
4. Clients / Credentials → OAuth client ID → **Web application**.
   Authorized JavaScript origins: `http://localhost:8000`
5. Client ID'yi `config.js` içine yapıştır (client secret GEREKMEZ, koyma).
6. Bu klasörde: `python -m http.server 8000`
7. Chrome veya Edge'de `http://localhost:8000` aç. Dosyayı çift tıklayarak açma (Google girişi çalışmaz).

## Kullanım
- "Google ile bağlan" → Drive'ında `jarvis_data.json` oluşur.
- Ortadaki J'ye bas, mikrofona izin ver: "Jarvis, not al blockchain fikri".
- Bas-konuş: düğmeyi veya Boşluk tuşunu basılı tut.

## Bilmen gerekenler
- Kalıcı veri yalnızca Drive'da; bağlanmadan eklediklerin sekme kapanınca silinir.
- Google oturumu yaklaşık 1 saat sürer; "tekrar bağlan" uyarısında düğmeye bas.
- Chrome'un ses tanıması internet ister; ses Google sunucularında işlenir.
- Aynı anda iki cihazda açma: son kaydeden diğerinin üzerine yazar.
- Uygulama Drive'da yalnızca kendi oluşturduğu dosyaları görür (`drive.file` izni).

## Sonraki fazlar (öneri)
Faz 2: yapay zekâ sohbeti · Faz 3: araştırma modülü · Faz 4: takvim ve hatırlatmalar
