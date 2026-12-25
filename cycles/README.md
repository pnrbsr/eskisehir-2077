# Eskişehir 2077 · Porsuk ve Adalar

Blender 5.3.1 ile **Eskisehir-2077-Motion.blend** dosyasını aç. Sahne kendi içinde çalışır. Oyunun tarayıcı sürümü ayrı kalır.

- **F12** etkin kameradan Cycles görüntüsü üretir. Dosyada 36 örnek ayarlı.
- **01 Porsuk** su seviyesine yakın konumdan İki Eylül köprüsüne bakar. **02 Adalar** havadan görünümü verir. Outliner'dan kamerayı seçip Ctrl + Numpad 0 ile etkinleştir.
- **Shift + Sol Ok**, ardından **Boşluk** ile 240 kareyi baştan oynat. 24 kare/sn hızında süre 10 saniyedir. Outliner'da “Fizik • 430 g” nesnesini seçip Numpad nokta ile yakından inceleyebilirsin.

## Veri ve tasarım kararları

[© OpenStreetMap katkıcıları, ODbL](https://www.openstreetmap.org/copyright). Projenin 14 Aralık 2026 tarihli yerel haritası kullanıldı. Türetilmiş harita verisi district.json aynı lisansa tabidir. Bina izleri, yollar, parklar, nehir ve hatlar yerel metre koordinatlarındadır. Doğu +X, kuzey +Y, yukarı +Z. Kesim sınırı 2.050 × 1.900 m. 5.082 bina parçası var. Ayrıntılar köprü çevresinde yoğunlaşır.

Zemin düzdür. Kıyı duvarları, ağaçlar, köprü ve tramvay tasarımları yaklaşık modeldir. Ana kanalın yarı genişliği 10,8 m, su kotu −1,65 m kabul edildi. Bina yükseklikleri yerel haritadan gelir ve en az 3,1 m kabul edilir. Haritada tahmini yükseklikler de bulunur. 2077 kurgusu cephe, tramvay ve aydınlatma detaylarında korunur. Tramvay köprü boyunca 17,6 m ilerler. Çevre binaları dış kabuk olarak modellenmiştir.

## Fizik ve doğrulama

1 birim 1 m, yerçekimi 9,81 m/s². Katı cisim dünyası kare başına 16 alt adım ve 20 çözücü yinelemesi kullanır. Seçili zemin, cephe, kıyı ve köprü ağlarında pasif çarpışma vardır. Her nesne fizik simülasyonuna katılmaz.

430 g kütleli 11 cm yarıçaplı top 1,555 m'den bırakılır. Yedinci karede merkez yüksekliği 1,2452 m ölçüldü. Serbest düşüş hesabı 1,2484 m verir. 99. karede merkez 0,135 m'de durur. Köprü yüzeyi 0,025 m'dedir.

## Hareket ve Porsuk

100 otomobil, 11 cadde ve sokakta haritadan çıkarılan şeritleri izler. 24 yaya İki Eylül Köprüsü üzerinde çift yönlü yürür. Araç, yaya ve tramvay hareketleri on saniyelik anahtar karelere kaydedildi. Sürücülerin çevreye tepki verdiği bir trafik modeli yoktur. Animasyon başa döndüğünde konumlar sıfırlanır.

Köprü çevresindeki 92 × 92 m alanda doğrusallaştırılmış sığ su denklemleri 0,5 m hücrelerde 48 Hz ile çözülür. Derinlik varsayımı 2,4 m. Kıyı ve köprü ayaklarında normal akı sıfırdır. Başlangıç dalgası ve hareketli basınç alanı yüzeyi uyarır. Bu model üç boyutlu türbülans, sıçrama veya ölçülmüş nehir debisi içermez. Üç şamandıranın düşey hareketi simülasyondaki su seviyesine, 998 kg/m³ yoğunluğa, 43 kg kütleye ve sönüme göre 240 Hz'de hesaplanır. Yüzey geometrisi ve hareketler Blender dosyasında saklanır.

## Yeniden üretim

Depodaki public/eskisehir-osm.json dosyasının mevcut sürümü, Python 3.13, NumPy, Shapely 2.2 ve Blender 5.3.1 kullanıldı. Yol sıralaması değişirse motion_data.py içindeki yol seçimlerini güncelle. PowerShell ile cycles klasöründen çalıştır. Çıktılar aynı adlı dosyaların üzerine yazılır.

```powershell
python prepare.py
python plant.py
python motion_data.py
$blender = 'C:/Program Files/Blender Foundation/Blender 5.3/blender.exe'
& $blender -b --factory-startup --python-exit-code 1 -P city.py -- --base
& $blender -b Eskisehir-2077.blend --python-exit-code 1 -P verify.py
& $blender -b Eskisehir-2077.blend --python-exit-code 1 -P animate.py
& $blender -b Eskisehir-2077-Motion.blend --python-exit-code 1 -P check_motion.py -- --preview
```

## Tarayıcı uyarlaması

Oyun çalışma sırasında Blender dosyası açmaz. Köprü ve araç konumları oyun haritasına uyarlandı. 100 başlangıç pozundan yakındaki yasal şeritlere uygun olanlar kullanılır. Aynı anda en fazla 11 araç çalışır. Oyunda sekiz yaya İki Eylül Köprüsü kenarlarında yürür. Orta geçiş ve girişler açık kalır. ESTRAM mevcut durak ve çarpışma sistemini kullanır.

Dalga eğimleri ve şamandıra yükseklikleri 48 Hz çözümden saniyede 8 örnekle alınır. Düşük kalitede ve çözünürlük ölçeği 0,8 altına indiğinde ek su efekti kapanır. Normal haritası ve şamandıralar çalışmaya devam eder.

Harita güncellenirse önce yukarıdaki hazırlık adımlarını motion_data.py dahil çalıştır. Ardından proje kökünde NumPy ve Pillow ile `python scripts/bake-motion.py` çalıştır. `node scripts/check-motion.cjs` gerçek haritada trafik, köprü, yaya çizim grupları ve su verisini sınar. Bu test GPU kare hızını ölçmez.
