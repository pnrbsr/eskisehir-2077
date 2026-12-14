# Eskişehir 2077 · kaldığımız yer

## Hazır olanlar

- Eskişehir merkez, Porsuk, Kanlıkavak, Sazova ve Odunpazarı için indirilen OSM arşivi public/eskisehir-osm.json içinde.
- Yol rotası kapalı yolları, binaları, suyu, araç genişliğini ve tek yönleri kontrol ediyor.
- Odunpazarı, OMM, Kurşunlu, Haller, Kalyon, Bilim Deney Merkezi ve Sabancı Uzay Evi için sahne detayları var.
- İbis, Adımlar Kitap Cafe, Porsuk kıyısındaki kafeler, Ayten Usta Aynalı Kahve ve İnci Börek için yerel tabela ve cephe kayıtları eklendi.
- OMM önüne merdiven basamakları eklendi.
- Mobil tramvay çağırma, araç çağırma ve koş kontrolleri mevcut.
- Google 3B veri kaynağı görünür parça vermediğinde oyun OSM arşivine düşüyor.
- TypeScript, oyun ve performans kontrolleri son kontrolde başarılıydı.

## Son eklenen

- Ahşap doğramalı konut cepheleri Doktorlar, Gar–Espark, merkez mahalleleri, Sümer ve Kanlıkavak çevresine yayıldı. Alçak konutlarda cumbalar, apartmanlarda kat düzenine uygun cepheler kullanılıyor.
- Elle modellenmiş konak ve kafe kabukları tek kez çiziliyor. Cephe desenleri ortak bir dokuda birleşti ve uzak statik parçalar oyuncu yaklaşana kadar çizim ağacından çıkarılıyor.

- Adalar–Odunpazarı pilotundaki yükseklik ızgarası ve 73 Overture bina izi varsayılan harita paketine eklendi. OMM ve Kurşunlu çevresi için düz zemin ve eğimli arazi aynı bakış noktasından karşılaştırılabiliyor.
- Tarihî Odunpazarı çevresindeki küçük konutların cepheleri ahşap doğrama, taş kaide, kiremit çatı ve cumbalarla işlendi. Dükkân vitrinleri ve tenteler seçilen sokak cephesinde yer alıyor.

- Varsayılan şehir haritası yerel OpenStreetMap il arşivinden genişletildi. Batıkent, Çamlıca, Emek, 71 Evler ve Ihlamurkent dahil mahalleler haritadan seçilebiliyor. Mahalle görünümünde sokak adları gösteriliyor.
- Keşif panelinde dükkân filtresi, OpenStreetMap öğe bağlantıları ve yaklaşık konum bilgisi var. Tabelalar önce işletmenin kendi bina izini veya kayıtlı adresini kullanıyor.

- K tuşu veya mobil Kızak düğmesi ile yürürken kızak modu açılıyor.
- Kızak modunda karakter kızağa oturur. W hız kazandırır, A/D yön verir, S veya Space frenler. W bırakıldığında kızak yavaşlayarak kaymaya devam eder.
- K ile tekrar yürüyüşe dönülüyor.
- Gökyüzünde aralıklı Eskişehir jet geçişi eklendi.
- Porsuk boyunca 19 gondol durağı var. U en yakın durağa rota verir. Durağa vardığında E veya U ile tura binilir ve aynı durağa dönülür.

## Sıradaki işler

- Yayın öncesi harita paketi `npm run build:map` ile oluşuyor. Girdi `public/eskisehir-osm.json`, çıktı `public/map-pack/manifest.json` ve 1.024 metrelik hücrelere ayrılan JSON dosyaları. `npm run dev` ve `npm run build` bu adımı otomatik çalıştırıyor.
- Oyun başlangıçta paketi paralel indirip birleştiriyor. Rota ve çarpışma için tüm harita belleğe alınıyor. Paket okunamazsa mevcut OSM arşivi devreye giriyor.
- Adalar–Odunpazarı pilotu WGS84 sınırları `30.510,39.762,30.526,39.779` olan alanı kapsıyor. Overture verisinden güvenle eşleşen bina yükseklikleri ayrı bir oyun haritasına yazılıyor. Özel modellenmiş üç yapının ve açıkça kaydedilmiş bina yüksekliklerinin korunması için eşleştirme dışında tutuluyorlar. [Overture veri indirme kılavuzu](https://docs.overturemaps.org/getting-data/)
- Copernicus GLO-90 örnekleri ayrı bir dosyada üretiliyor. Bu dosya arazi, yol ve çarpışma yüksekliklerine henüz bağlanmadı. [Yükseklik API’si](https://open-meteo.com/en/docs/elevation-api)

Proje klasöründen Overture bina dosyasını ve Eskişehir’i kapsayan Copernicus GLO-30 karosunu birlikte indirmek için Windows PowerShell’de aşağıdaki ilk komutu çalıştır. Betik Overture aracını proje içindeki ayrı bir Python ortamına kurar. Çıktılar `map-data/adalar-odunpazari` klasörüne yazılır. İki kaynaktan biri başarısız olsa da diğeri denenir.

```powershell
powershell.exe -NoProfile -File .\scripts\download-pilot-data.ps1
npm run map:pilot -- --buildings map-data/adalar-odunpazari/overture-buildings.geojson
```

GitHub üzerinde `Download Eskişehir pilot map data` adlı manuel iş akışı alternatif indirme yoludur. İş akışı ana dala eklendiğinde başlatılabilir. Bina GeoJSON ve GLO-30 GeoTIFF dosyalarını ayrı Actions çıktıları olarak kaydeder.

Copernicus GLO-30 kaynağı `N39E030` karosudur. [Resmî karo listesi](https://copernicus-dem-30m.s3.amazonaws.com/tileList.txt)

Bina pilotu oluştuğunda oyun menüsündeki **Harita Dosyası Aç** ile `map-data/adalar-odunpazari/eskisehir-pilot.json` açılabilir. Harita değiştirme işlemi tarayıcıda kaydedilir.

İlk gerçek veri denemesinde 2.318 Overture yapı izi incelendi. Mevcut binalarla, yollarla veya açık alanlarla çakışmayan 73 yapı izi pilot haritaya eklendi. Kaynakta metre cinsinden bina yüksekliği bulunmadı. GLO-30 karosundan `python scripts/crop-pilot-dem.py` ile 94 × 47 örnekli yükseklik ızgarası üretildi. Atatürk Bulvarı, OMM ve Kurşunlu çevresinde zemin, yollar, bina tabanları ve oyuncu bu ızgarayı kullanıyor.

Yükseklikli pilot haritayı üretmek için `npm run map:pilot -- --buildings map-data/adalar-odunpazari/overture-buildings.geojson --terrain map-data/adalar-odunpazari/elevation-glo30.json` çalıştırılır. `npm run check:game -- --pilot` yaya ve araç rotalarını, çarpışmaları ve eğimleri kontrol eder.

Aynı komuta `--bundle` eklemek, varsayılan harita paketinin kullandığı `scripts/adalar-odunpazari-detail.json` verisini yeniler. Ana OSM arşivi yenilendiğinde yapı izlerini yeni arşivle tekrar eşleştirmek için bu komutu kullan.

- Kızak arkasında kar izi eklemek.
- Güncel sürümü GitHub ve Netlify’a göndermek.

## Çalıştırma

PowerShell içinde npm run dev çalıştır.

Yayın öncesi npm run typecheck, npm run check:game ve npm run check:performance çalıştır.
