import {centralLandmarks,esparkChimney} from './LocalPlaces';

const {ecan,tasbasi,resadiye,ada,stadyum}=centralLandmarks;

// Projected map coordinates. The approach point is chosen independently of
// the landmark centre so a visit never requires walking inside a building.
export const sights = [

  [3683087002,'kalyon','Kalyon Gemi Müzesi · Korsan Gemisi','Sazova',-3906.61,1480.5,'Gölet kıyısı','Yelkenleri görmek için göletin kıyısına in. Güney yönünde Masal Şatosu var.'],
  [305533162,'deney','Bilim Deney Merkezi','Sazova',-3909,1203,'Deney ve keşif','Merkezin uzun kanadını takip ederek kuzeydeki kubbeli Uzay Evi’ne geçebilirsin.'],
  [-260021,'uzay','Sabancı Uzay Evi','Sazova',-3886,1132,'Planetaryum','Bilim Deney Merkezi’nin kuzey ucundaki yuvarlak yapıyı bul.'],
  [6567180851,'japon','Japon Bahçesi','Sazova',-3905.9,825.77,'Bahçe yürüyüşü','Sazova’nın kuzeyinde kısa bir yürüyüş yap.'],
  [6567187720,'minyatur','Minyatür Kent','Sazova',-3751.73,1247.27,'Mimari maketler','Parkın doğu kesiminde Türk dünyasının mimari eserlerini tanıtan maketler bulunuyor.'],
  [11944322669,'gondol','Porsuk Gondol İskelesi','Adalar',-114.14,-87.63,'Nehir kıyısı','İskeleye yaklaş ve U ya da E ile gondola bin. Yaklaşık 53 saniyelik tur sonunda aynı iskeleye dönersin.'],
  [271072740,'haller','Haller Gençlik Merkezi','Eskibağlar',-523.73,-574.55,'Tarihî hal binası','Eski sebze ve meyve halinin tuğla cephesini incele. Buradan Espark’a yürüyebilirsin.'],
  [esparkChimney.id,'espark-baca',esparkChimney.name,'Eskibağlar',esparkChimney.x,esparkChimney.z,'Sanayi mirası','Espark’ın Bağlar girişindeki tuğla baca, burada üretim yapan Kurt Kiremit Fabrikası’nın izini taşıyor.'],
  [ecan.id,'ecan',ecan.name,'Doktorlar Caddesi',...ecan.position,'Buluşma noktası','Eski Kanatlı’nın taş cephesi ve ECAN tabelası, Doktorlar Caddesi’nden yürürken görülebilir.'],
  [tasbasi.id,'tasbasi',tasbasi.name,'Arifiye',...tasbasi.position,'Çarşı ve kuyumcular','Banka Caddesi tarafından vitrinlerin sıralandığı Taşbaşı girişine yaklaş.'],
  [resadiye.id,'resadiye',resadiye.name,'Arifiye',...resadiye.position,'Şehir silueti','Reşadiye Caddesi’nden caminin ana kubbesini ve iki şerefeli minarelerini görebilirsin.'],
  [ada.id,'kentpark-ada',ada.name,'Kentpark',...ada.position,'İklim ve ortak üretim','Kentpark’ın yaya köprüsünden geçip Porsuk kıyısındaki kiremit renkli yapının önüne ulaş.'],
  [stadyum.id,'stadyum',stadyum.name,'Sazova',...stadyum.position,'Kırmızı Şimşekler','Eskişehirspor’un Sazova’daki 33 bin kişilik evi. Kırmızı-siyah cephesi, tribünleri ve yeşil sahasıyla şehrin futbol kalbi.'],
  [265280153,'devrim','TÜRASAŞ Devrim Arabaları Müzesi','Hoşnudiye',-1435.89,187.16,'Sanayi tarihi','Demiryolu atölyelerinin bulunduğu bölgede Devrim otomobilinin hikâyesini keşfet.'],
  [273507558,'arkeoloji','ETİ Arkeoloji Müzesi','Odunpazarı',-504.22,1156.64,'Arkeoloji','Eskişehir çevresindeki kazılardan gelen eserlerin sergilendiği müze.'],
  [4899624123,'balmumu','Yılmaz Büyükerşen Balmumu Heykeller Müzesi','Odunpazarı',258.63,1224.88,'Balmumu heykeller','Yanındaki Çağdaş Cam Sanatları Müzesi ile birlikte gezebilirsin.'],
  [2397678980,'cam','Çağdaş Cam Sanatları Müzesi','Odunpazarı',237.23,1230.06,'Cam sanatı','Tarihî evlerdeki cam koleksiyonundan sonra doğuya doğru OMM’a yürü.'],
  [1061164222,'omm','OMM · Odunpazarı Modern Müze','Odunpazarı',290.56,1259.74,'Çağdaş sanat','Farklı açılarla üst üste yerleşen ahşap kütlelere sokak köşesinden bak.'],
  [5249905624,'kurtulus','Kurtuluş Müzesi','Odunpazarı',382.57,1280.65,'Kent tarihi','Konağın bulunduğu sokaktan Atlıhan’a doğru ilerle.'],
  [5298913021,'evler','Tarihî Odunpazarı Evleri','Odunpazarı',438.2,1234.63,'Tarihî sokaklar','Dar sokaklarda yürüyerek cumbalı evlerin farklı cephelerini keşfet.'],
  [7314573,'atlihan','Atlıhan El Sanatları Çarşısı','Odunpazarı',386.6,1343.53,'El sanatları','Han çevresinden Kurşunlu Külliyesi’ne doğru ilerle.'],
  [308879113,'kursunlu','Kurşunlu Külliyesi ve Camii','Odunpazarı',570,1460.65,'Osmanlı mimarisi','Külliyenin merkezindeki kubbe ve minareyi bul. Lületaşı Müzesi de burada.'],
  [-260022,'luletasi','Lületaşı Müzesi','Odunpazarı',494.08,1474.66,'Lületaşı işçiliği','Kurşunlu Külliyesi içindeki müzede Eskişehir’in beyaz taşından yapılan eserler sergileniyor.'],
  [664703259,'il-halk-kutuphanesi','Eskişehir İl Halk Kütüphanesi','İstiklal · Reşadiye',-291.0,555.4,'Kütüphane','İstiklal Mahallesi Reşadiye Caddesi üzerindeki merkez İl Halk Kütüphanesi.'],
  [761605589,'anadolu-kutuphane','Anadolu Üniversitesi Kütüphanesi','Yunus Emre Kampüsü',-1714.3,-1658.5,'Üniversite kütüphanesi','Yunus Emre Kampüsü içindeki Anadolu Üniversitesi Merkez Kütüphanesi.'],
  [275550317,'esogu-kutuphane','ESOGÜ Merkez Kütüphanesi','Meşelik Kampüsü',-2945.6,2811.6,'Üniversite kütüphanesi','Büyükdere Meşelik Kampüsü içindeki Eskişehir Osmangazi Üniversitesi Kütüphanesi.'],
  [12195203050,'estu-kutuphane','ESTÜ Merkez Kütüphanesi','İki Eylül Kampüsü',1000.0,-4451.0,'Üniversite kütüphanesi','İki Eylül Kampüsü içindeki Eskişehir Teknik Üniversitesi Merkez Kütüphanesi.'],
  [698348928,'odunpazari-kutuphane','Odunpazarı İlçe Halk Kütüphanesi','Odunpazarı',-2836.5,743.7,'Kütüphane','Odunpazarı İlçe Halk Kütüphanesi; okuma ve araştırma salonlarıyla hizmet veriyor.'],
  [-260041,'onder-baloglu-kutuphane','Önder Baloğlu Kütüphanesi','Yenibağlar · Akıcı Sk.',-824.5,-1468.6,'Gençlik kütüphanesi','Ceren Özdemir Adalar Gençlik Merkezi bünyesindeki okuma ve çalışma kütüphanesi.'],
  [726777052,'kucuk-prens-muzesi','Küçük Prens Kitap Müzesi','Tepebaşı',-3614.2,-1592.7,'Kitap müzesi','Dünyanın farklı dillerinden Küçük Prens baskılarının sergilendiği kitap müzesi.'],
] as const;
export const approaches:Record<typeof sights[number][1],readonly [number,number]>={
  kalyon:[-3906.2,1485.3],deney:[-3879.1,1209.3],uzay:[-3881.9,1116.4],
  japon:[-3925,829.2],minyatur:[-3742.2,1248.8],gondol:[-113.7,-88.7],haller:[-499.5,-595.3],
  'espark-baca':esparkChimney.approach,
  ecan:ecan.approach,tasbasi:tasbasi.approach,resadiye:resadiye.approach,
  'kentpark-ada':ada.approach,
  stadyum:stadyum.approach,
  devrim:[-1438.2,177.6],arkeoloji:[-503.7,1219],balmumu:[259.2,1212.7],cam:[217.2,1218.5],
  omm:[272.6,1268.3],kurtulus:[379.6,1285.8],evler:[417,1240.3],atlihan:[404.5,1355.9],
  kursunlu:[552.3,1480.1],luletasi:[494.3,1474.6],
  'il-halk-kutuphanesi':[-282,555],'anadolu-kutuphane':[-1704,-1658],'esogu-kutuphane':[-2936,2811],
  'estu-kutuphane':[1008,-4451],'odunpazari-kutuphane':[-2828,743],'onder-baloglu-kutuphane':[-820,-1468],
  'kucuk-prens-muzesi':[-3606,-1592],
};
