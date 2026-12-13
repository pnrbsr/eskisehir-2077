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

- K tuşu veya mobil Kızak düğmesi ile yürürken kızak modu açılıyor.
- Kızak modunda W/S ile karda kayma, A/D ile yön değiştirme ve Shift ile hızlanma var.
- K ile tekrar yürüyüşe dönülüyor.
- Gökyüzünde aralıklı Eskişehir jet geçişi eklendi.

## Sıradaki işler

- Kızak için karakterin altında görünür kızak modeli ve kar izi eklemek.
- Gerçek 3B bina verisi veya LiDAR bulunabilirse mevcut OSM binalarını bununla değiştirmek.
- Güncel sürümü GitHub ve Netlify’a göndermek.

## Çalıştırma

PowerShell içinde npm run dev çalıştır.

Yayın öncesi npm run typecheck, npm run check:game ve npm run check:performance çalıştır.
