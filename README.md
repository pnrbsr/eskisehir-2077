# Eskişehir · Kış Rotası

Gerçek OpenStreetMap verisiyle kurulmuş, kar altında bir Eskişehir'de yürüyerek, araçla ve tramvayla gezilen tarayıcı oyunu. React, TypeScript, Vite ve three.js kullanır.

## Çalıştırma

    npm install
    npm run dev

Node 22 veya üstü gerekir.

| Komut | İşlev |
|---|---|
| `npm run build` | Tip kontrolü ve üretim derlemesi (`dist/`) |
| `npm run check:game` | Oyun mantığı testleri |
| `npm run check:performance` | Mekânsal dizin, parça görünürlüğü ve yarış testleri |
| `npm run download:map` | Oyunun kullandığı `public/eskisehir-osm.json` dosyasını yeniler |
| `npm run download:province` | Tüm il verisini `map-data/TR-26/` altına indirir |
| `npm run import:province` | Yerel il arşivinden Eskişehir şehir haritasını üretir |

## Harita

Oyun yerel OpenStreetMap sahnesini kullanır. API anahtarı gerekmez. Google 3D yalnızca geliştirme sunucusunda, adrese `?preview=google3d` eklenirse ve `.env.local` içinde `VITE_GOOGLE_MAPS_API_KEY` tanımlıysa açılır. Bu deneysel önizleme yerel modelleri gizleyebilir.

Varsayılan harita, il arşivindeki Eskişehir kent alanını kapsar. Batıkent, Çamlıca, Emek, 71 Evler ve Ihlamurkent dahil mahalleleri harita panelinden seçebilirsin. Mahalle görünümünde sokak adları ve mahalleye gitme düğmesi bulunur. Keşif panelindeki Dükkânlar filtresi, kaynağı olan OpenStreetMap işletme kayıtlarına doğrudan bağlantı verir.

Varsayılan harita paketi Adalar–Odunpazarı pilotunun yapı izlerini ve arazi yüksekliğini de içerir. Harita panelinden **OMM** veya **Kurşunlu** bakış noktasını seç. **Düz zemin** bağlantısı aynı konumu düz arazide açar.

## Yayın

Netlify ayarları `netlify.toml` içindedir.

## Veri

Harita verisi © OpenStreetMap contributors, ODbL.

Ek yapı izleri [Overture Maps](https://overturemaps.org/attribution/) aracılığıyla sağlanmıştır, ODbL 1.0.

Produced using Copernicus WorldDEM-30 © DLR e.V. 2010-2014 and © Airbus Defence and Space GmbH 2014-2018 provided under COPERNICUS by the European Union and ESA; all rights reserved.
