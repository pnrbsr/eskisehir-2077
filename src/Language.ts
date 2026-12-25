// UI translation. Only whole, known phrases are translated, never fragments of
// words, so shop, street and place names from the map stay as they are.
export type Language='tr'|'en';

const phrases:Record<string,string>={
'Olta at':'Cast line','Porsuk kıyısına git':'Go to the riverbank','Şamandırayı izle…':'Watch the float…',
'Balık vurdu! Çek':'Fish on! Reel in','Suya dönüyor…':'Releasing…','Oltayı kaldır':'Put rod away',
'Porsuk’ta balık tut':'Fish on the Porsuk','Kıyıya git ve olta at':'Go to the bank and cast',
'Buradan olta at':'Cast from here','Balık tutmaya devam et':'Continue fishing','Oltana dön':'Return to your rod',
'Olta at · Çek · Suya bırak':'Cast · Reel in · Release','Balık kaçtı. F ile yeniden dene.':'It got away. Press F to try again.',
'Porsuk kıyısına gitmek için tekrar F tuşuna bas.':'Press F again to go to the riverbank.',
'KONUM':'LOCATION','Yaklaşık konum':'Approximate location','Adres kaynağı ↗':'Address source ↗','Giriş doğrulanmadı':'Entrance unverified','Harita noktası':'Map point','Haritadaki alanın merkezi':'Mapped area center',
'Bisiklete bin':'Ride a bike','Bisikletten in':'Dismount','Bisiklet':'Bike',
'Bisiklet · W pedal · A/D yön · S fren · Y in':'Bike · W pedal · A/D steer · S brake · Y dismount',
'Tramvay durağına rota':'Route to tram stop',
'ESKİŞEHİR / ŞEHİR HARİTASI':'ESKİŞEHİR / CITY MAP',
'Haritada mahalle seç':'Select a neighborhood on the map','Tüm şehir':'Whole city','Mahalleye git':'Go to neighborhood',
'Eskişehir haritası, araç ve seçili rota':'Eskişehir map, car and selected route',
'Eskişehir mahallelerini gerçek yol ve bina izleri boyunca gez. Başlangıç karakterin kadın; A/D ile karakter ve kamera birlikte döner.':'Explore Eskişehir neighborhoods along real street and building outlines. You start as a woman. A/D turns the character and camera together.',
'Haritadan bir mahalle seçerek sokak adlarını görebilir ve o bölgeye gidebilirsin.':'Choose a neighborhood on the map to see street names and go there.',
'Eskişehir haritası sonraki açılışlar için tarayıcıya kaydedilir.':'The Eskişehir map is saved in your browser for next time.',
'Dükkânlar':'Shops','OpenStreetMap kaydını aç':'Open the OpenStreetMap entry','Haritadaki konumu aç':'Open location on map',
'Bu kaydın konumu yaklaşık.':'This location is approximate.',
// App shell, HUD and menus
'ŞEHİR ROTASI':'CITY ROUTE','KIŞ':'WINTER','Harita bağlantısı kuruluyor':'Connecting to map','Harita bağlantısı kuruluyor…':'Connecting to map…','Harita dosyası okunuyor…':'Reading map file…',
'İleri':'Forward','Geri':'Back','Sola dön':'Turn left','Sağa dön':'Turn right','Gerçek Eskişehir sokak verileriyle 3D kış sahnesi':'3D winter scene built from real Eskişehir street data','Oyun menüsünü aç':'Open game menu','Şehir işlemleri':'City actions',
'YERLERİ KEŞFET':'EXPLORE PLACES','keşif':'found','TURİST & LEZZET REHBERİ':'CITY & FOOD GUIDE','YARIŞLAR':'RACES','ARAÇ':'CAR','ARACA GEÇ':'ENTER CAR','ARACI ÇAĞIR':'CALL CAR',
'Gerçek Eskişehir haritasını aç':'Open Eskişehir map','K ↑':'N ↑','M · HARİTA':'M · MAP','AÇIK · KAR':'CLEAR · SNOW','L · ETİKET KAPALI':'L · LABELS OFF','L · ETİKET AÇIK':'L · LABELS ON','SES AÇIK':'SOUND ON','SES KAPALI':'SOUND OFF','H · MENÜ':'H · MENU',
'GERÇEK SOKAKLAR. BİR KIŞ GÜNÜ.':'REAL STREETS. A WINTER DAY.','Eskişehir’e hoş geldin.':'Welcome to Eskişehir.','Menüden yarışları, haritayı ve rehberi aç. Ekranı sürükleyerek etrafına bak.':'Open races, map and guide from the menu. Drag the screen to look around.','W/S yürü · A/D dön · P ile Lezzet & Turist Rehberi · I ile yerler · E ile etkileş':'W/S walk · A/D turn · P for the city & food guide · I for places · E to interact','İpucunu kapat':'Close tip',
'DURAKTA:':'AT STOP:','DURAKTA İN':'EXIT HERE','SONRAKİ:':'NEXT:','Hat sonu':'End of line','DURACAK YANDI':'STOP REQUESTED','SONRAKİ DURAKTA İN':'EXIT AT NEXT STOP','W hızlan · C kabin / dış kamera · Fareyle etrafa bak':'W accelerate · C cab / outside camera · Look around with the mouse',
'KM/SA':'KM/H','ESTRAM TRAMVAYA BİN':'BOARD ESTRAM','ESTRAM HATTI':'ESTRAM LINE','ARACA BİN':'ENTER CAR','TRAMVAYI DURAĞA ÇAĞIR':'CALL TRAM TO STOP','VERİCİYİ ETKİNLEŞTİR':'ACTIVATE BEACON','Görev kartını gizle':'Hide mission card',
'SEÇİLİ DURAK':'SELECTED STOP','Sokak rotasını ve turkuaz hedefi takip et. Ulaşınca keşif puanı kazanırsın.':'Follow the street route to the turquoise marker. You earn discovery points when you arrive.','ROTAYI KALDIR':'REMOVE ROUTE','KIŞ ROTASI':'WINTER ROUTE','Eskişehir turu tamamlandı.':'Eskişehir tour complete.','Rota hazırlanıyor…':'Preparing route…','Şehri serbestçe keşfetmeye devam edebilirsin.':'Keep exploring the city at your own pace.','Vericiye ulaştın. E ile bağlantıyı kur.':'You reached the beacon. Press E to connect.','Haritadaki turkuaz hedefi bul. Köprülerden geç, kıyıda kal.':'Find the turquoise marker. Cross bridges and follow the river.','KIŞ ROTASINI GÖSTER':'SHOW WINTER ROUTE','Yer bilgisini aç':'Open place details',
'ESTRAM TRAMVAY':'ESTRAM TRAM','YAYA':'ON FOOT','ŞAHIS':'PERSON','3. ŞAHIS':'3RD PERSON','1. ŞAHIS':'1ST PERSON','Gaz / Fren':'Accelerate / brake','Direksiyon':'Steering','Yürü':'Walk','Dön':'Turn','Araç / Etkileşim':'Car / interact','Kamera':'Camera','Koş / Hızlan':'Run / accelerate','Zıpla':'Jump','Fren':'Brake','Gaz':'Gas','Hızlan':'Accelerate','Menü':'Menu','İn':'Exit','Bin':'Enter','Etkileş':'Interact','Koşu açık':'Run on','Koş':'Run',
'ESKİŞEHİR / MERKEZ · SÜMER · SAZOVA':'ESKİŞEHİR / CENTER · SÜMER · SAZOVA','Eskişehir haritası.':'Eskişehir map.','Şehre devam.':'Back to the city.','Kapat':'Close','Lezzet Durağı':'Food stop','Hedef':'Destination','Araç':'Car','Sen':'You','Kuzey yukarı':'North up',
'Yerleri keşfet':'Explore places','Lezzet rehberi':'Food guide','Yarışlar':'Races','Harita':'Map','Etiketler':'Labels','Kapalı':'Off','Açık':'On','Tramvaya bin':'Board tram','Tramvayı çağır':'Call tram','En yakın durağa rota':'Route to nearest stop','Araca geç':'Enter car','Aracı çağır':'Call car','Kediyi bırak':'Dismiss cat','Kediyi çağır':'Call cat','Kediyi sev':'Pet cat',
'Yürümek için oklara bas, etrafına bakmak için ekranı sürükle. Araçta sol elinle yön ver, sağ elinle gaz ve freni kontrol et.':'Press the arrows to walk and drag the screen to look around. In the car, steer with your left hand and use gas and brake with your right.',
'Gerçek yol ve bina izleri üzerinde Eskişehir Merkez, Porsuk kıyısı, Sümer Mahallesi, Kanlıkavak ve Sazova Parkı (Masal Şatosu) boyunca gez. Başlangıç karakterin kadın; A/D ile karakter ve kamera birlikte döner.':'Explore central Eskişehir, the Porsuk riverside, Sümer, Kanlıkavak and Sazova Park (Fairy Tale Castle) on real street and building outlines. You start as a woman; A/D turns the character and camera together.',
'İleri / geri yürü · araçta gaz / fren':'Walk forward / backward · accelerate / brake','Karakter ve kamerayı döndür · araçta direksiyon':'Turn character and camera · steer car','FARE':'MOUSE','Sürükleyerek bak · çift tıkla kilitle':'Drag to look · double-click to lock','Bin, durup in / vericiyi etkinleştir':'Enter, exit when stopped / activate beacon','Birinci / üçüncü şahıs kamera':'First / third-person camera','Koş / araçta hızlan':'Run / accelerate','Zıpla / el freni':'Jump / handbrake','İsteğe bağlı kedi eşlikçisi / sev':'Optional cat companion / pet','Dükkânlar, bilgiler ve keşif rotaları':'Shops, details and discovery routes','Kontrol noktalı yarışlar ve yerel süre rekorları':'Checkpoint races and local best times','Harita / grafik / ses':'Map / graphics / sound',
'GİT':'GO TO','GRAFİK':'GRAPHICS','DÜŞÜK':'LOW','ORTA':'MEDIUM','YÜKSEK':'HIGH','SES':'SOUND','AÇIK':'ON','KAPALI':'OFF','ARACI KURTAR':'RESET CAR','BAŞLANGICA DÖN':'RETURN TO START','HARİTAYI DOSYAYA İNDİR':'DOWNLOAD MAP','HARİTA DOSYASI AÇ':'OPEN MAP FILE','VARSAYILAN HARİTAYA DÖN':'RESTORE DEFAULT MAP','İLERLEMEYİ SIFIRLA':'RESET PROGRESS',
'bina':'buildings','yol':'roads','kayıtlı yer':'listed places','Kaynak: OpenStreetMap':'Source: OpenStreetMap','Merkez, Sümer / Kanlıkavak ve Sazova Parkı gerçek yol, park ve bina izlerinden oluşur; Masal Şatosu gerçek koordinatına özel 3D olarak yerleştirilir.':'Center, Sümer / Kanlıkavak and Sazova Park are built from real road, park and building outlines; the Fairy Tale Castle is a custom 3D model at its real coordinates.','ŞEHRE DÖN':'RETURN TO CITY',
'Eskişehir kış oyunu':'Eskişehir winter game','ESKİŞEHİR / KIŞ ROTASI':'ESKİŞEHİR / WINTER ROUTE','Harita yüklenemedi.':'Map failed to load.','Gerçek şehir yükleniyor.':'Loading the real city.','01 / Merkez, Porsuk kıyısı, Sümer ve Kanlıkavak':'01 / Center, Porsuk riverside, Sümer and Kanlıkavak','02 / Sazova Parkı ve 3D Masal Şatosu':'02 / Sazova Park and the 3D Fairy Tale Castle','03 / ESTRAM rayları · beyaz / turuncu tramvay':'03 / ESTRAM tracks · white / orange tram','Eskişehir Merkez, Sümer Mahallesi ve Sazova Parkı (yaklaşık 5,8 × 2,9 km) indirilir ve sonraki açılışlar için tarayıcıya kaydedilir.':'Central Eskişehir, Sümer and Sazova Park (about 5.8 × 2.9 km) are downloaded and saved in the browser for next time.','TEKRAR DENE':'RETRY','OVERPASS JSON / HARİTA DOSYASI AÇ':'OPEN OVERPASS JSON / MAP FILE',
'Merkez · Doktorlar':'Center · Doktorlar','Sümer · Kanlıkavak Parkı':'Sümer · Kanlıkavak Park','Sümer Mahallesi':'Sümer District','Sazova · Masal Şatosu':'Sazova · Fairy Tale Castle',
'MERKEZ · DOKTORLAR':'CENTER · DOKTORLAR','SÜMER · KANLIKAVAK PARKI':'SÜMER · KANLIKAVAK PARK','SÜMER MAHALLESİ':'SÜMER DISTRICT','SAZOVA · MASAL ŞATOSU':'SAZOVA · FAIRY TALE CASTLE',
// World labels
'SİMGE':'LANDMARK','BÖLGE':'DISTRICT','MEYDAN':'SQUARE','MAHALLE':'NEIGHBOURHOOD','BANKA':'BANK','BAR · BİSTRO':'BAR · BISTRO','ECZANE':'PHARMACY','EĞİTİM':'EDUCATION','FIRIN · PASTANE':'BAKERY · PATISSERIE','KAFE':'CAFE','KÜLTÜR · SANAT':'CULTURE · ARTS','MAĞAZA':'STORE','OTEL':'HOTEL','RESTORAN':'RESTAURANT','SAĞLIK':'HEALTH',
// Explore
'Tümü':'All','Yeme içme':'Food & drink','Kültür':'Culture','Diğer':'Other','Eskişehir yerlerini keşfet':'Explore Eskişehir places','Keşfi kapat':'Close explorer','ESKİŞEHİR / YEREL KAYITLAR':'ESKİŞEHİR / LOCAL PLACES','Bir sonraki durağın.':'Your next stop.','KEŞFEDİLEN YER':'PLACES DISCOVERED','Dükkân veya sokak ara':'Search shops or streets','Dükkân veya sokak ara…':'Search shops or streets…','kayıt':'places','yakından uzağa':'nearest first','Bu aramayla eşleşen kayıt yok. Kayıtsız işletmeler gösterilmiyor.':'No places match this search. Unlisted businesses are not shown.','Yerlere dön':'Back to places','KEŞFEDİLDİ':'DISCOVERED','YENİ DURAK':'NEW STOP','Kuş uçuşu':'Straight-line distance','rotası oluşturulacak':'route will be created','ADRES':'ADDRESS','Bu kayıtta adres bilgisi yok.':'No address listed.','ÇALIŞMA SAATLERİ':'OPENING HOURS','Bu kayıtta çalışma saatleri yok.':'No opening hours listed.','MUTFAK':'CUISINE','TELEFON':'PHONE','Kayıtlı web sitesi':'Website listed in map data','Kayıtlı fotoğrafı aç':'Open linked photo','Harita kaydını aç':'Open map entry','Rota, mevcut sokak bağlantılarından hesaplanır. Hedef, kaydın yakınındaki ulaşılabilir yol noktasıdır. Yakınına ulaştığında keşif puanı kazanırsın.':'Routes follow connected streets to the nearest accessible point. Visit the area to earn discovery points.','BU YERE ROTA OLUŞTUR':'ROUTE HERE','Mevcut rotayı kaldır':'Remove current route','Bu haritada adlandırılmış bir işletme veya kültür noktası bulunamadı.':'This map has no named business or cultural site.','Bilgiler harita kayıtlarıdır; açık olma durumu canlı doğrulanmaz.':'Details come from map data; current opening status is not verified.','Bu başlangıçtan bağlı bir sokak rotası bulunamadı. Yaya olarak veya başka bir noktadan dene.':'No connected street route from here. Try walking or choose another place.',
// Guide
'Eskişehir Turist ve Lezzet Rehberi':'Eskişehir city and food guide','Rehberi kapat':'Close guide','ESKİŞEHİR / TURİST & LEZZET REHBERİ':'ESKİŞEHİR / CITY & FOOD GUIDE','Meşhur duraklar.':'Local favourites.','LEZZET PASAPORTU':'FOOD PASSPORT','TÜM DURAKLAR TAMAM':'ALL STOPS COLLECTED','Yaklaşarak mühür topla':'Visit to collect stamps','Lezzet':'Food','LEZZET':'FOOD','Tatlı & Kafe':'Sweets & Café','TATLI & KAFE':'SWEETS & CAFÉ','Gezi':'Sights','GEZİ':'SIGHTS','Duraklara dön':'Back to stops','ZİYARET EDİLDİ':'VISITED','MEŞHUR LEZZET / DENEYİM':'SIGNATURE DISH / EXPERIENCE','Kapı önünde':'Outside,','kişi':'people','sırada bekliyor · Palmiye soba ve sıcak servis açık':'are queuing · patio heaters and hot service on','SOKAK ROTASI ÇİZ':'DRAW STREET ROUTE','DURAĞIN ÖNÜNE GİT':'GO TO THE DOOR','Eskişehir’in en popüler lezzet ve gezi durakları · Haritada altın yıldızlarla işaretli':'Eskişehir’s most popular food and sightseeing stops · marked with gold stars on the map','P tuşuyla her zaman açabilirsin':'Press P to open this any time','Bu noktadan bağlı sokak rotası bulunamadı; doğrudan durağa gidebilirsin.':'No connected street route from here; you can go straight to the stop.','Bu durak mevcut harita sınırının dışında.':'This stop is outside the current map.',
'Balaban Köfte & Kebap':'Balaban meatball & kebab','BALABAN KÖFTE':'BALABAN MEATBALLS','ŞİŞ':'SKEWERS','ŞIRA':'GRAPE MUST','Kırım Usulü Çıtır Çibörek':'Crisp Crimean-style çibörek','SICAK ÇİBÖREK':'HOT ÇİBÖREK','DEMLİ ÇAY':'BREWED TEA','Eskişehir’in Yerli Burger Efsanesi':'Eskişehir’s home-grown burger legend','PİNO SOS':'PİNO SAUCE','PATATES':'FRIES','Su Muhallebisi & Kazandibi':'Milk pudding & kazandibi','SU MUHALLEBİSİ':'MILK PUDDING','KAZANDİBİ':'KAZANDİBİ','Eskişehir Met Helvası & Nuga':'Eskişehir met halva & nougat','MET HELVASI':'MET HALVA','TAHİN':'TAHINI','NUGA':'NOUGAT','Yaprak Ciğer & Sıcak Ocakbaşı':'Sliced liver & charcoal grill','YAPRAK CİĞER':'SLICED LIVER','KÖZ BİBER':'ROASTED PEPPERS','İKRAM MEZE':'COMPLIMENTARY MEZE','Geleneksel Tatar Çiböreği & Sorpa':'Traditional Tatar çibörek & sorpa soup','TATAR ÇİBÖREĞİ':'TATAR ÇİBÖREK','KÖBETE':'KÖBETE PIE','Porsuk Manzaralı Salep & Kahve':'Salep & coffee with a Porsuk view','TARÇINLI SALEP':'CINNAMON SALEP','TÜRK KAHVESİ':'TURKISH COFFEE','TOST':'TOASTIE','Masal Şatosu':'Fairy Tale Castle','Gölet':'Lake','Sıcak Çikolata':'Hot chocolate','MASAL ŞATOSU':'FAIRY TALE CASTLE','KORSAN GEMİSİ':'PIRATE SHIP',
'Eskişehir’in en köklü Balaban durağı. Et suyuyla ıslatılmış tırnak pide, süzme yoğurt ve kızgın tereyağıyla servis edilir; öğle saatlerinde kapıda mutlaka sıra olur.':'Eskişehir’s longest-standing balaban house. Broth-soaked pide served with strained yoghurt and sizzling butter; expect a queue at lunchtime.',
'Köprübaşı’nın ara sokağında 1975’ten beri incecik açılıp anında kızartılan çibörek. Kışın buharı tüten porsiyon ve ince belli çay için kapıda kuyruk beklenir.':'Paper-thin çibörek fried to order on a Köprübaşı side street since 1975. In winter people queue for a steaming plate and a glass of tea.',
'Eskişehir’de büyüyen herkesin ve üniversite öğrencilerinin uğrak noktası. Kendine özgü sıcak soslu Pino menüsü özellikle akşamüstü çok kalabalık olur.':'A fixture for anyone who grew up in Eskişehir and for students. The Pino menu with its hot sauce gets very busy in the late afternoon.',
'Tarihi sebze-meyve hali binasındaki nostaljik tatlıcı. Gül sulu su muhallebisi, fırın sütlaç ve kışın tarçınlı sıcak salep için mutlaka uğra.':'A nostalgic dessert shop in the old market hall. Come for rose-water pudding, baked rice pudding and, in winter, hot cinnamon salep.',
'150 yıllık Eskişehir geleneği. Kış günlerinde sade, kakaolu ve fıstıklı met helvası ile taze çekilmiş tahin almak için kapıda sıraya girilir.':'A 150-year Eskişehir tradition. On winter days people line up for plain, cocoa and pistachio met halva and freshly ground tahini.',
'Sıcak servisi, bol mezesi ve sokağa taşan ızgara kokusuyla ünlü. Akşam saatlerinde kapı önünde bekleyen kalabalıktan hemen tanınır.':'Known for warm service, generous meze and grill smoke drifting into the street. In the evening you can spot it by the crowd outside.',
'Tarihi Odunpazarı evlerinin arasında, geleneksel Kırım mutfağı. Çibörek yanında sıcak sorpa çorbası kış gezisi için birebir.':'Traditional Crimean cooking among the old Odunpazarı houses. Hot sorpa soup with çibörek is ideal on a winter walk.',
'Porsuk Çayı boyunca uzanan çim alanlar ve yürüyüş yolu. Kışın palmiye sobaların altında sıcak salep içip nehri izlemek Eskişehir’in klasiğidir.':'Lawns and a walking path along the Porsuk. Drinking hot salep under patio heaters while watching the river is an Eskişehir winter classic.',
'Eskişehir’in simgesi Masal Şatosu ve gölet çevresi. Kar altında şato önünde fotoğraf çekilip sıcak salep veya kestane molası verilir.':'The Fairy Tale Castle, an Eskişehir icon, and its lake. Take a photo in the snow, then stop for salep or chestnuts.',
// Races
'Yarış etkinlikleri':'Race events','Etkinlikleri kapat':'Close events','ESKİŞEHİR / KIŞ OYUNLARI':'ESKİŞEHİR / WINTER GAMES','Şehri biraz hızlandır.':'Pick up the pace.','Gerçek sokaklarda sprint at. Kontrol noktalarını sırayla geç, temiz sürüşle yerel rekorunu geliştir.':'Race on real streets. Pass each checkpoint and set a clean local best.','Kent Sprinti':'City Sprint','KENT SPRİNTİ':'CITY SPRINT','Uzun Rota':'Long Route','UZUN ROTA':'LONG ROUTE','02 / UZUN ROTA':'02 / LONG ROUTE','Yaklaşık 650 metrelik sokak rotası. Sarı kapıları sırayla geç; çarpışma başına +2 saniye ceza.':'A 650 m street route. Pass each yellow gate. Each collision adds a 2 second penalty.','3 saniye geri sayım · yerel süre rekoru':'3 second countdown · local best time','SPRİNTİ BAŞLAT':'START SPRINT','Biraz daha ileri.':'Go a little farther.','Yaklaşık 1,5 kilometrelik bağlı yol parkuru. Trafiği ve dar dönüşleri hesaba kat.':'A connected 1.5 km route. Watch traffic and tight turns.','Kontrol noktaları · süre + hasar skoru':'Checkpoints · time + damage score','UZUN ROTAYI BAŞLAT':'START LONG ROUTE','ARAÇ HAZIR':'CAR READY','ÖNCE SARI ARACA BİN':'ENTER THE YELLOW CAR FIRST','Menüler açıkken süre durur. R tuşu veya Aracı kurtar denemeyi iptal eder.':'The timer pauses in menus. The R key or Reset car cancels the attempt.','SERBEST DOLAŞIMA DÖN':'RETURN TO FREE ROAM','HAZIR OL':'GET READY','BAŞLA':'GO','SONUÇ':'RESULT','KONTROL NOKTASI':'CHECKPOINT','HASAR':'DAMAGE','sn ceza':'s penalty','YENİ YEREL REKOR!':'NEW LOCAL BEST!','SPRINT TAMAMLANDI':'SPRINT COMPLETE','DENEME SONA ERDİ':'RUN ENDED','Bu parkurun en iyi süresi:':'Best time for this route:','YENİDEN DENE':'TRY AGAIN','J · ETKİNLİKLER':'J · EVENTS','KAPAT':'CLOSE','İPTAL ET':'CANCEL','Bu etkinlik araçla oynanır. Sarı araca yaklaş ve E ile bin.':'This event requires a car. Approach the yellow car and press E to enter.','Bu konumda güvenli bir parkur veya başlangıç bulunamadı. Ana caddeye geçip tekrar dene.':'No safe route or start found here. Try again from a main road.',
'Kontrol noktalarını sırayla geç.':'Pass the checkpoints in order.','Başla!':'Go!','Parkur dışındasın. Haritadaki çizgiye dön.':'You are off course. Return to the line on the map.','Sonraki sarı kapıya ilerle.':'Head to the next yellow gate.','Sprint tamamlandı!':'Sprint complete!','Araç hasarı sınırı aşıldı.':'Car damage limit exceeded.','Yarış sırasında araçtan indin.':'You left the car during the race.','Konum değiştirildi; bu deneme sayılmadı.':'Position changed; this attempt does not count.','Bu konumda bağlı bir yarış parkuru bulunamadı. Ana caddeye geçip tekrar dene.':'No connected race route here. Move to a main road and try again.','Bitiş noktası':'Finish',
// In-game notices
'Araç çevresi dolu. Tekrar çağır.':'The space around the car is blocked. Call it again.','W / S gaz ve fren':'W / S accelerate and brake','A / D direksiyon':'A / D steering','Yakın sokak':'Nearby street','V ile araca geç':'press V to get in','150 m içinde boş yol bulunamadı. Caddeye yaklaş.':'No free road within 150 m. Move closer to a street.','Bu bölge yüklü harita sınırının dışında.':'This area is outside the loaded map.','Bu bölgede güvenli bir geçiş noktası bulunamadı.':'No safe arrival point found in this area.','ESTRAM tramvayına bindin':'You boarded the ESTRAM tram','Duraklarda E ile in':'Press E at a stop to exit','C kamera':'C camera','W hızlan':'W accelerate','Bu haritada etkin tramvay durağı bulunamadı.':'This map has no active tram stop.','DURACAK TALEBİ':'STOP REQUESTED','Burada inecek boş yer yok. Sonraki durakta tekrar dene.':'No room to get off here. Try again at the next stop.','İnmek için E’ye bas.':'Press E to exit.','Yaya modundasın.':'You are on foot.','İnmek için boş bir alana geç.':'Move to a clear spot to get out.','Araç için güvenli yol noktası bulunamadı.':'No safe road point found for the car.','İnsan karakteri için güvenli başlangıç noktası bulunamadı.':'No safe starting point found for the character.','Bu konuma bağlı bir sokak rotası bulunamadı. Başka bir noktadan veya yaya olarak dene.':'No connected street route to this place. Try from elsewhere or on foot.','Seçili rota kaldırıldı.':'Route removed.','+100 keşif puanı':'+100 discovery points','Yarış için önce sarı araca bin.':'Enter the yellow car before racing.','Yarış başlıyor.':'The race is starting.','Serbest dolaşıma döndün.':'Back to free roam.','İlerleme sıfırlandı.':'Progress reset.','Fareyi sürükleyerek de etrafa bakabilirsin.':'You can also drag the mouse to look around.','KIŞ ROTASI TAMAMLANDI':'WINTER ROUTE COMPLETE','Eskişehir turu bitti.':'Eskişehir tour finished.','VERİCİ AKTİF':'BEACON ACTIVE','Sonraki sinyal haritada.':'The next signal is on the map.','İnmek için önce dur.':'Stop before getting out.','I ile yerleri, P ile lezzet duraklarını aç':'I opens places, P opens food stops','Tramvaya veya araca yaklaş.':'Move closer to a tram or the car.','Kedi eşlikçisi açıldı. Oyuncun insan karakteri.':'Cat companion on. You still play the human character.','Kediyi yere bıraktın.':'You put the cat down.','Mırrr… Kedi seni sevdi.':'Purrr… The cat likes you.','Kedi eşlikçisi kapalı. G ile çağırabilirsin.':'Cat companion off. Press G to call it.','Başlangıç noktası şu an dolu, biraz bekle.':'The start point is busy, wait a moment.','Başlangıç noktasına döndün.':'Back at the start point.','Araç başlangıç noktası şu an dolu.':'The car’s start point is busy.','Araç yola alındı.':'Car reset.','Yer ve dükkân etiketleri açık.':'Place and shop labels on.','Yer etiketleri gizlendi.':'Labels hidden.','Ses bu tarayıcıda kullanılamıyor.':'Sound is not available in this browser.','Çarpışma':'Collision','Önündeki alan kapalı.':'The way ahead is blocked.','Araç, bina veya kıyı sınırı.':'Car, building or shore in the way.',
// Map loading errors
'Geçerli bir Overpass JSON haritası değil.':'Not a valid Overpass JSON map.','İndirilen harita eksik: yol ve bina verileri bulunamadı.':'The map is incomplete: no road or building data.','Harita sınırları geçerli değil.':'Invalid map bounds.','Harita yol ve bina verilerini içermiyor.':'The map has no road or building data.','Haritadaki yol veya ray verisi bozuk.':'Road or track data is corrupt.','Haritadaki bina verisi bozuk.':'Building data is corrupt.','Haritadaki su veya yer bilgisi bozuk.':'Water or place data is corrupt.','Haritadaki park verisi bozuk.':'Park data is corrupt.','Haritadaki ağaç verisi bozuk.':'Tree data is corrupt.','Haritanın kayıt tarihi geçerli değil.':'Invalid map date.','Harita kaynakları şu anda yanıt vermiyor. Yeniden deneyebilir veya indirilmiş bir harita dosyasını açabilirsin.':'Map sources are not responding. Retry or open a downloaded map file.',
'İndirilmiş Eskişehir haritası kontrol ediliyor…':'Checking the downloaded Eskişehir map…',
};

// Sentences that carry a name or a number.
const patterns:[RegExp,(match:string[])=>string][]=[
  [/^(.+) mahalle haritası$/,m=>m[1]+' neighborhood map'],
  [/^(\d+) m UZAKLIKTA$/,m=>m[1]+' m AWAY'],
  [/^(\d+) m (araç|yaya) rotası hazır\.$/,m=>m[1]+' m '+(m[2]==='araç'?'driving':'walking')+' route ready.'],
  [/^Grafik kalitesi: (.+)$/,m=>'Graphics quality: '+translateText(m[1])],
  [/^(.+) bölgesine geçildi\.$/,m=>'Arrived at '+translateText(m[1])+'.'],
  [/^(.+) durağında indin\.$/,m=>'You got off at '+m[1]+'.'],
  [/^ESTRAM tramvayı (.+) durağına yaklaşıyor…$/,m=>'ESTRAM tram approaching '+m[1]+'…'],
  [/^Sonraki durakta( \(.+\))? inebilirsin\.$/,m=>'You can get off at the next stop'+(m[1]||'')+'.'],
  [/^(.+) durağı$/,m=>m[1]+' stop'],
  [/^(.+) ziyaret edildi!$/,m=>m[1]+' visited!'],
  [/^(.+) yakınına ulaştın\.$/,m=>'You reached '+m[1]+'.'],
  [/^(.+) vericisi$/,m=>m[1]+' beacon'],
  [/^Error: (.+)$/,m=>'Error: '+translateText(m[1])],
];

const lead=/^[\s★✓⌖⚑☰←·•]+/,tail=/[\s↗→×✓:·•]+$/;

export function translateText(text:string):string{
  const before=text.match(/^\s*/)![0],core=text.slice(before.length).trimEnd(),after=text.slice(before.length+core.length);
  return core?before+translateCore(core)+after:text;
}

function translateCore(core:string):string{
  if(Object.hasOwn(phrases,core))return phrases[core];
  const head=core.match(lead)?.[0]||'',rest=core.slice(head.length),end=rest.match(tail)?.[0]||'',body=rest.slice(0,rest.length-end.length);
  if((head||end)&&body)return head+translateCore(body)+end;
  for(const [pattern,format] of patterns){const match=core.match(pattern);if(match)return format(match);}
  const parts=core.split(/( [·•] )/);
  return parts.length>1?parts.map((part,i)=>i%2?part:translateText(part)).join(''):core;
}

const attributes=['aria-label','title','placeholder'];
type Change={original:string;translated:string};

/** Translates the rendered page in place. Returns a function that restores the Turkish text. */
export function translateDom(root:Element){
  const texts=new Map<Node,Change>(),attrs=new Map<Element,Map<string,Change>>();
  const convert=(value:string,previous:Change|undefined,write:(next:string)=>void,remember:(change:Change)=>void)=>{
    if(previous?.translated===value)return;
    const translated=translateText(value);
    if(translated===value)return;
    remember({original:value,translated});write(translated);
  };
  // Proper names from the map are marked translate="no" and left alone.
  const text=(node:Node)=>node.parentElement?.closest('[translate="no"]')?undefined:convert(node.nodeValue||'',texts.get(node),next=>{node.nodeValue=next},change=>texts.set(node,change));
  const attribute=(el:Element,name:string)=>{
    const value=el.getAttribute(name);if(value===null)return;
    convert(value,attrs.get(el)?.get(name),next=>el.setAttribute(name,next),change=>{const map=attrs.get(el)||new Map<string,Change>();map.set(name,change);attrs.set(el,map)});
  };
  const visit=(node:Node)=>{
    if(node.nodeType===3){text(node);return;}
    if(node.nodeType!==1||(node as Element).getAttribute('translate')==='no')return;
    for(const name of attributes)attribute(node as Element,name);
    node.childNodes.forEach(visit);
  };
  const observer=new MutationObserver(records=>{
    for(const record of records){
      if(record.type==='childList')record.addedNodes.forEach(visit);
      else if(record.type==='characterData')text(record.target);
      else attribute(record.target as Element,record.attributeName!);
    }
    // Forget nodes React has removed so the maps do not grow while playing.
    for(const node of texts.keys())if(!node.isConnected)texts.delete(node);
    for(const el of attrs.keys())if(!el.isConnected)attrs.delete(el);
  });
  visit(root);
  observer.observe(root,{subtree:true,childList:true,characterData:true,attributes:true,attributeFilter:attributes});
  return()=>{
    observer.disconnect();
    for(const [node,change] of texts)if(node.nodeValue===change.translated)node.nodeValue=change.original;
    for(const [el,map] of attrs)for(const [name,change] of map)if(el.getAttribute(name)===change.translated)el.setAttribute(name,change.original);
  };
}
