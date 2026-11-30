# OKYAY.CO — Çok Yakında

Framework veya paket kurulumu gerektirmeyen statik sayfa. Bu klasörün tamamını statik barındırma alanının kök dizinine yükleyin.

## Metni ve hizmetleri düzenleme

- Üstteki `OKYAY.co` yazı logosu ile başlık ve açıklama `index.html` içindedir.
- Hizmet etiketlerini `js/config.js` dosyasındaki `services` listesinde değiştirin. Her öğe ayrı bir etikettir.
- JavaScript kapalı olsa da hizmetler görünsün diye aynı varsayılan liste `index.html` içinde yedek içerik olarak bulunur; hizmet adlarını değiştirirken iki listedeki metinleri eşleyin.
- Sayfanın altındaki yıl tarayıcı tarafından güncel yıl olarak yazılır.
- Türkçe karakterlerde değişiklik yaptıysanız Latin Extended font dosyalarını ve `css/style.css` içindeki `unicode-range` tanımlarını koruyun.

## İletişim alanlarını doldurma

`js/config.js` içindeki boş değerleri gerektiği gibi doldurun:

- `email`: e-posta adresi, örneğin `merhaba@ornek.com`
- `instagram`: tam HTTPS profil adresi, örneğin `https://www.instagram.com/hesap/`
- `whatsapp`: uluslararası ülke kodlu telefon numarası veya `https://wa.me/` bağlantısı
- `linkedin`: tam HTTPS profil veya şirket sayfası adresi

Alan boş bırakılırsa o iletişim butonu hiç oluşturulmaz. Dış bağlantılar yeni sekmede güvenli `noopener noreferrer` niteliğiyle açılır. Değerleri HTML olarak basılmaz.

## Yeni site bildirimi formu

- Geçerli e-posta yazıldığında Kaydet etkinleşir. Gönderim, Cloudflare Turnstile insan doğrulaması tamamlanmadan yapılmaz. Doğrulamadan sonra sayfa `/api/subscribe` adresine istek gönderir. Vercel dağıtımında bu adres kökteki `api/subscribe.js` fonksiyonudur; Cloudflare Pages dağıtımında `functions/api/subscribe.js` kullanılır.
- Bu form girilen e-postayı Telegram botuna bildirir; doğrudan bir e-posta kutusuna e-posta göndermez ve veritabanına kaydetmez.
- **Vercel kurulumu (bu alan adı şu an Vercel’de sunuluyor):** GitHub deposunun kökünde bulunan `api/subscribe.js` fonksiyonu `/api/subscribe` adresini sağlar. Vercel Dashboard > proje > Settings > Environment Variables bölümünde Production ortamı için `TURNSTILE_SECRET_KEY`, `TELEGRAM_BOT_TOKEN` ve `TELEGRAM_CHAT_ID` değerlerini ekleyin. İlk iki değer gizli anahtardır; sohbet veya kaynak koduna koymayın. Değişkenleri ekledikten sonra yeni dağıtım oluşturun.
- Cloudflare Pages projesini Git ile bağlayın ve proje kök dizini olarak `cok-yakinda` klasörünü seçin. Build komutunu boş, çıktı klasörünü `.` bırakın. Pages Functions, proje kökündeki `functions/` dizininden `/api/subscribe` rotasını üretir. Sadece statik dosya yükleyen sunucularda Telegram form endpoint’i çalışmaz.
- Cloudflare hesabında `okyay.co` için oluşturulmuş Turnstile widget’ının genel site key’i `js/config.js` içine bağlanmıştır. Widget ayarlarında `okyay.co` hostname’inin izinli olduğunu doğrulayın; önizleme adresinde deneyecekseniz onu da ekleyin. Widget/site key yenilenirse yeni genel anahtarı bu config alanında güncelleyin. Secret key’i koda koymayın.
- Cloudflare Dashboard > Workers & Pages > Pages projeniz > Settings > Variables and Secrets bölümünde şu değerleri **secret** olarak tanımlayın: `TURNSTILE_SECRET_KEY` (Turnstile gizli anahtarı), `TELEGRAM_BOT_TOKEN` (BotFather’dan alınan token), `TELEGRAM_CHAT_ID` (bildirim alacak özel sohbet/grup kimliği). Secret değerleri yalnızca sunucu fonksiyonunda kullanılır.
- Botu bildirim alacak Telegram sohbetine/grubuna ekleyin. Grup kimliğini botu gruba ekleyip bir güncelleme aldıktan sonra Telegram bot API `getUpdates` çıktısından öğrenebilirsiniz. Bu çıktı özel grup/hesap verisi içeriyorsa paylaşmayın. Bot token’ını tarayıcıya veya sohbete yazmayın.
- Fonksiyon geçerli ve tek kullanımlık Turnstile token’ını Siteverify ile kontrol eder; e-posta biçimini ve istek boyutunu sunucuda yeniden doğrular. Başarılı bildirim `Okyay.co Yeni Kayıt`, e-posta ve `Europe/Istanbul` saat diliminde gönderilme tarihini içerir. Sunucu e-postayı ayrıca bir veritabanına kaydetmez.
- Cloudflare Security > WAF > Rate limiting rules altında `/api/subscribe` yolunu eşleştiren `http.request.uri.path eq "/api/subscribe"` kuralını oluşturup IP başına örneğin 5 istek / 10 dakika sınırı ve `Block` aksiyonu tanımlayın. Ücretsiz planda kullanılabilir eşleştirme alanları daha sınırlı olabilir; bu kural tüm metotlarda yalnızca form endpoint’ini kapsar. Bu koruma Turnstile’a ek katmandır.
- Endpoint aynı origin’i kabul eder; CORS açığı oluşturacak geniş bir wildcard yoktur. CSP, Turnstile’ın resmi script, iframe ve bağlantı origin’leriyle sınırlandırılmıştır. Sayfada gizli anahtar bulunmamalıdır.

### Telegram botuna bildirim aktarma

Pages Function doğrulama başarılı olduktan sonra Telegram Bot API `sendMessage` metodunu çağırır. Bot token’ı ve hedef chat ID yalnızca Cloudflare Pages secret’ları olarak kalır.

## Yerelde görüntüleme

Klasörü bir statik sunucuyla açın; örneğin VS Code Live Server, `python -m http.server` veya barındırma servisinin önizlemesi. Doğrudan dosya adresi bazı tarayıcı özelliklerini kısıtlayabilir.

## Yayınlama

- **Cloudflare Pages:** Form ve Telegram entegrasyonu için yukarıdaki Git/Pages kurulumu gerekir. `_headers` güvenlik başlıklarını tanımlar.
- **Vercel:** Kök `api/subscribe.js` Telegram fonksiyonu çalışır; yukarıdaki Environment Variables değişkenleri eklenmelidir. `vercel.json` güvenlik başlıklarını tanımlar.
- **Netlify / diğer statik barındırma:** Cloudflare Pages veya Vercel fonksiyonları çalışmayacağından Telegram entegrasyonu o platforma ayrıca uyarlanmalıdır.
- **Diğer statik sunucular:** `index.html` dosyasını kök sayfa, `404.html` dosyasını hata sayfası yapın. `_headers` dosyasındaki başlıkları sunucu ayarlarına taşıyın.
- Alan adının HTTPS kullandığını doğrulayın. HSTS başlığını HTTPS etkin değilken göndermeyin.
- Yayından önce `https://okyay.co/` canonical, sitemap ve sosyal görsel adreslerinin yayın alan adıyla eşleştiğini kontrol edin.

## Dosyalar

- `css/style.css`: renkler, yerel font tanımları, responsive düzen ve hareket tercihleri
- `js/main.js`: hizmet/iletişim etiketlerini oluşturur, bildirim formunu yönetir ve canvas halkasını çizer
- `assets/og-image.png`: 1200×630 sosyal paylaşım görseli
- `assets/apple-touch-icon.png`: ana ekran simgesi

Sayfada analitik veya çerez yoktur. Form açıldığında Turnstile’ın resmi Cloudflare script’i yüklenir. Turnstile anahtarları ile Pages secret’ları tanımlı değilse sunucu fail-closed davranır ve Telegram’a kayıt göndermez.
