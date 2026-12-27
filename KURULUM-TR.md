# Faith & Time — Kurulum ve yayın rehberi (Türkçe)

Bu rehber sırasıyla: bilgisayarda çalıştırma → Firebase projesi → yayına alma → yönetici paneli → App Store. Komutların hepsi proje klasöründe çalıştırılır.

> Firebase projesini ve Apple hesabını sizin Google/Apple girişiniz olmadan açamıyorum; o yüzden bu adımlar sizde. Kodun tamamı hazır: yapmanız gereken, aşağıdaki ayarları girmek.

## 1. Bilgisayarda çalıştır

```bash
git clone https://github.com/mustafadmrkrn/faith-time
cd faith-time
npm install
npm run check      # çeviri, bayram tarihi, kitap verisi ve HTML bağlantı kontrolleri
npm start          # http://localhost:8080
```

Firebase ayarlanana kadar uygulama **yalnızca yerel modda** çalışır: her şey çalışır, profil cihazda kalır, buluta hiçbir şey gitmez (onay kutusu da pasif görünür).

## 2. Firebase projesi

1. Giriş: `npx firebase-tools login` (tarayıcı açılır, Google hesabınızla girin).
2. Proje oluştur — proje kimliği (id) dünyada benzersiz olmalı; `faith-time` doluysa başka bir ad deneyin (örn. `faith-time-app`):
   ```bash
   npx firebase-tools projects:create faith-time-app --display-name "Faith & Time"
   ```
   Hata verirse ilk kez Google Cloud şartlarını kabul etmeniz gerekiyordur: https://console.firebase.google.com adresinden **Proje ekle** ile oluşturun, sonraki adımlara devam edin.
3. `.firebaserc` dosyasındaki `"default": "faith-time"` değerini kendi proje kimliğinizle değiştirin.
4. Web uygulaması ekle ve yapılandırmayı al:
   ```bash
   npx firebase-tools apps:create WEB "Faith & Time" --project faith-time-app
   npx firebase-tools apps:sdkconfig WEB <ÇIKTIDAKİ_APP_ID> --project faith-time-app
   ```
   Çıktıdaki `apiKey`, `authDomain`, `projectId`, `storageBucket`, `messagingSenderId`, `appId` değerlerini `src/firebase-config.js` içine yapıştırın. (Bu değerler **gizli değildir**; güvenliği `firestore.rules` sağlar.)
5. **Kimlik doğrulama** (konsoldan, CLI ile yapılamaz): Firebase Console → Build → Authentication → Başlayın → *Sign-in method* → **Anonymous**'u ve **Google**'ı etkinleştirin. (Anonim: kullanıcı kaydı için. Google: yalnızca sizin yönetici paneliniz için.)
6. **Firestore veritabanı** — konum sonradan değiştirilemez (`eur3` = Avrupa çoklu bölge, `nam5` = ABD):
   ```bash
   npx firebase-tools firestore:databases:create "(default)" --location=eur3 --project faith-time-app
   ```
7. Yayınla (önce siteyi derler, sonra siteyi + güvenlik kurallarını gönderir):
   ```bash
   npm run deploy
   ```
   Çıktıda `https://faith-time-app.web.app` gibi bir adres görürsünüz.

## 3. Yönetici paneli (kayıt olanlar veritabanında görünsün)

1. `https://<projeniz>.web.app/admin` adresini açın → **Sign in with Google**.
2. Sayfa size bir **UID** gösterir ("this account is not an admin" mesajıyla birlikte). Kopyalayın.
3. Firebase Console → Firestore Database → **Koleksiyon başlat** → koleksiyon kimliği `admins` → belge kimliği = kopyaladığınız UID → herhangi bir alan ekleyin (örn. `since` = `1`) → Kaydet.
4. `/admin` sayfasını yenileyin: kayıtlar canlı akar; din ve dile göre sayılar, arama, **CSV dışa aktarma** ve silme düğmesi vardır. Aynı kayıtları Console → Firestore → `registrations` altında da görebilirsiniz.
5. Deneme: uygulamayı gizli pencerede açın, profili doldurup **onay kutusunu** işaretleyin, kaydedin → kayıt birkaç saniyede paneldedir. (Onay kutusu 16 yaş altında ve Firebase ayarlanmamışsa pasiftir; din hassas veri olduğu için onay işaretsiz gelir.)

## 4. Yayından önce yapılacaklar

* **Gizlilik sayfası:** `public/privacy.html` içindeki sarı `[köşeli parantezli]` alanları doldurun (işletmeci adı, adres, e-posta, Firestore bölgesi). `npm run check` kalanları listeler. Metni bir hukukçuya okutun; Türkiye'de KVKK kapsamında aydınlatma/açık rıza metni ve VERBİS yükümlülüğünü de kontrol edin.
* **Ezan sesi:** kullanma hakkınız olan bir kaydı `public/ezan.mp3` olarak ekleyin (yoksa düğme uyarı gösterir).
* **App Check (önerilir):** sahte kayıtları zorlaştırır. Console → App Check → web uygulamanızı reCAPTCHA v3 ile kaydedin, site anahtarını `src/firebase-config.js` içindeki `appCheckSiteKey` alanına yazın, yeniden `npm run deploy` yapın, birkaç gün *metrikleri* izleyin, sonra Firestore için **Enforce** edin. iOS uygulamasında web reCAPTCHA doğrulanamaz: iOS sürümünde Enforce etmeyin ya da `appCheckSiteKey`'i boş bırakın.
* **Kural testi:** `npm run test:rules` (Firebase emülatörü ve güncel bir JDK gerekir). İlk gerçek kaydı da elle deneyin.
* **Özel alan adı:** Firebase Console → Hosting → *Add custom domain*.
* **Bütçe:** Spark (ücretsiz) planda kalın; faturalama bağlamadıkça ücret çıkmaz, kota dolarsa servis durur.

## 5. App Store

Mac + Xcode ve ücretli Apple Developer hesabı (yıllık 99 USD) gerekir.

1. Paket kimliği: `capacitor.config.json` içindeki `appId` (`com.mustafadmrkrn.faithtime`) istediğiniz gibi değilse **şimdi** değiştirin; App Store'da uygulama kaydı açıldıktan sonra değişmez.
2. ```bash
   npm i @capacitor/core @capacitor/ios && npm i -D @capacitor/cli @capacitor/assets
   npm run build && npx cap add ios && npx cap sync ios
   npx @capacitor/assets generate --ios     # 1024 px simgeden tüm boyutlar (assets/icon-only.png)
   npx cap open ios
   ```
3. Xcode: Team ve Bundle Id'yi seçin. `Info.plist`'e `NSLocationWhenInUseUsageDescription` ("Namaz vakitlerini ve havayı konumunuza göre göstermek için") ekleyin; `ITSAppUsesNonExemptEncryption` = `NO`.
4. App Store Connect: uygulama adı "Faith & Time" (**ad başkasında olabilir; ve marka taraması yapın** — ben doğrulayamadım), kategori Lifestyle ya da Reference, gizlilik politikası adresi = `https://<projeniz>.web.app/privacy`, ekran görüntüleri, yaş sınırı. *App Privacy* bölümünde (Apple'ın güncel soru metnine göre): ad, hassas bilgi (dini inanç) ve kullanıcı kimliği isteğe bağlı olarak toplanır, uygulama işlevi için, takip yok; konum üçüncü taraf hava/vakit servislerine gider.
5. Hesap silme kuralı: uygulamadaki **Verilerimi sil** düğmesi çevrimiçi kaydı ve anonim hesabı siler.
6. Ret riski: Apple (madde 4.2) yalnızca web sitesi sarmalayan uygulamaları reddeder. Çevrimdışı kitaplar, dine göre saat ve gökyüzü bir başlangıçtır; **namaz vakti bildirimleri** (`@capacitor/local-notifications`) eklemek şansı belirgin artırır. Dini metinlerde alıntıları doğru ve kaynaklı tutun (uygulama her metnin altında kaynağı gösterir).

## 6. Lisans ve içerik uyarıları (özet; ayrıntı README.md'de)

* **Kur'an mealleri** çalışma anında açık bir API'den gelir; her mealin kendi lisansı vardır (çoğu tanzil.net / quranenc.com kaynaklı). Ticari/mağaza dağıtımı için `src/books-data.js` içindeki `QURAN_ED` listesindeki mealleri kontrol edin ya da listeyi kısaltın.
* **Bhagavad Gita** İngilizce (Sivananda) ve Hintçe (Tejomayananda) çevirileri telif kapsamında olabilir; izin alın ya da kamu malı bir çeviriye geçin.
* **Open-Meteo** ücretsiz planı ticari olmayan kullanım içindir; **Nominatim** saniyede 1 istek sınırı koyar. Ölçeklenmeden önce şartları okuyun.
* 15 dildeki arayüz metinlerini ana dili konuşanlara okutun.

## 7. Sık karşılaşılan sorunlar

| Belirti | Çözüm |
|---|---|
| Onay kutusu pasif | Firebase ayarlanmamış ya da yaş 16'dan küçük. `src/firebase-config.js` değerlerini girip yeniden derleyin. |
| "Çevrimiçi kaydedilemedi" | Authentication'da *Anonymous* etkin mi? Firestore oluşturuldu mu? Kurallar yayınlandı mı (`npm run deploy`)? Tarayıcı konsolundaki hata kodunu okuyun. |
| `/admin` "not an admin" diyor | `admins/<UID>` belgesi yok ya da UID yanlış. |
| `/admin` "permission denied" | Aynı Google hesabıyla girdiğinizden ve belgenin `admins` koleksiyonunda olduğundan emin olun. |
| Değişiklikler sitede görünmüyor | `npm run deploy` derlemeyi kendisi yapar; tarayıcı önbelleğini temizleyin (JS dosyaları 1 saat önbelleğe alınır). |
