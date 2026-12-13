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
| `npm run download:province` | Tüm il verisini `map-data/TR-26/` altına indirir (oyun henüz kullanmıyor) |

## Harita

Oyun yerel OpenStreetMap sahnesini kullanır. API anahtarı gerekmez. Google 3D yalnızca geliştirme sunucusunda, adrese `?preview=google3d` eklenirse ve `.env.local` içinde `VITE_GOOGLE_MAPS_API_KEY` tanımlıysa açılır. Bu deneysel önizleme yerel modelleri gizleyebilir.

## Yayın

Netlify ayarları `netlify.toml` içindedir.

## Veri

Harita verisi © OpenStreetMap contributors, ODbL.
