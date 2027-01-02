# Brotherhood: Oyun Tasarımı

Durum: 1., 2. (Dünya) ve 3. aşama (Nesiller) oynanabilir. **[Öneri]** işaretli maddeler henüz konuşulmadı; Claude'un önerisidir ve değişebilir.

## 1. Özet

Ortaçağ fantezisinde geçen, tek oyunculu bir idle yönetim oyunu. Bir kardeşliğin karargahını kurarsın, tavernana gelen adaylardan kardeş seçer, eğitir ve göreve yollarsın. Yolculuğun başında ve sonunda zarı sen atarsın. Kardeşler yaşlanır, yaralanır, esir düşer, ölür; kardeşlik ise nesiller boyunca sürer.

| Konu | Karar |
|---|---|
| Platform | Tarayıcı, mobil öncelikli, dikey ekran |
| Tempo | Idle; görevler 5 dakikadan 12 saate, oyun kapalıyken de ilerler |
| Ton | Sıcak ama ciddi fantezi |
| Dil | Türkçe; metinler ayrı dosyada, İngilizceye hazır |
| Teknoloji | Phaser + TypeScript + Vite; menüler HTML/CSS |
| Görseller | Tiny Swords (Free Pack, Update 010, Enemy Pack) |

## 2. Ana döngü

1. Tavernaya bak: yeni adaylar, söylentiler (görevler), kervanlar.
2. Ekip kur, **yola çıkış zarını** at.
3. Süre işler. Oyunu kapatabilirsin.
4. Dön, macera günlüğünü oku, **sonuç zarını** at.
5. Altın, loot, XP ve itibar al; yaralıları tedavi et, kayıpları karşıla.
6. Karargahı ve tavernayı büyüt, daha çok kardeş al, daha zor görevlere çık.

Sonuç zarı atılmadan görev kapanmaz. Dönen ekip seni kapıda bekler, sen yokken kimse ölmez. **[Öneri]**

## 3. Hikaye

Eski imparatorluğun beş sancağı vardı. Son imparator bir gecede öldüğünde dört sancak kendi krallığını kurdu ve suçu beşincisine, imparatorun yeminli muhafızları olan Kara Sancak'a yükledi. Kardeşlik dağıldı.

Yıllar sonra terk edilmiş bir adada, yıkık bir tavernanın mahzeninde sancağı buluyorsun. Kardeşliği yeniden kuracak ve o gece ne olduğunu ortaya çıkaracaksın. Dört krallık da gerçeğin bir parçasını saklıyor.

**Büyük sır (bozuntu):** Katil gerçekten bizden biriydi. Muhafız yüzbaşısı Maren, imparatorun ölümsüzlük ayini için dört eyaleti yakacağını öğrendi, yeminini bozup onu öldürdü. Dört kurucu fermanı biliyordu ama boşalacak tahtı bekledi. Maren sustu, çünkü konuşsaydı krallıklar savaşa girerdi. Tavernayı kuran da oydu. Ayrıntılar **[Öneri]**.

Her çağ bir bölümdür: Halvard, Karmen, Solmira, Morvane, sonra kendi mahzenimiz. Beşinci çağın sonunda oyuncu gerçeği açıklar ya da sırrı korur. Altıncı çağdan sonra oyun sonsuz sürer.

| Krallık | Renk | Karakter | Öne çıkan görevler |
|---|---|---|---|
| Halvard | Mavi | Onur ve yasa, soğuk kuzey | Koruma, canavar avı |
| Karmen | Kırmızı | Savaş lordları, güç | Kuşatma, düello |
| Solmira | Sarı | Tüccar prensler, altın | Kervan, kaçakçılık, casusluk |
| Morvane | Mor | Büyü, sırlar, tarikatlar | Harabe, lanet, suikast |

Free Pack'teki beş birim rengi bu yapıya denk geliyor: dört krallık ve siyah kardeşlik.

## 4. Kardeşler

**Sınıf yok.** Herkes çırak başlar; rolünü silahı ve seçtiği yetenekler belirler. Doğuştan gelen bonuslar kişinin neye yatkın olduğunu gösterir. Karar oyuncunundur: yatkın olduğu yola mı, kardeşliğin ihtiyacına mı?

**Statlar [Öneri]:** Güç, Çeviklik, Dayanıklılık, Akıl, Karizma. Doğrudan zar bonusu olarak gösterilir (-2 ile +5 arası). Karizma casusluk, pazarlık ve taverna için gerekli.

**Yollar [Öneri]:**

| Silah | Rol | Yatkın stat | Görsel |
|---|---|---|---|
| Kılıç ve kalkan | Ön saf | Güç, Dayanıklılık | Warrior |
| Mızrak | Büyük canavar avcısı | Güç, Çeviklik | Lancer |
| Yay | Keşif, avcılık | Çeviklik | Archer |
| Asa | Şifa, lanet çözme | Akıl | Monk |
| Hançer | Casusluk, suikast | Çeviklik, Karizma | Pawn (bıçaklı) |

**Kişilik:**
- **Huylar:** 1-3 tane. Cesur, açgözlü, şanslı, korkak, sadık gibi. Belirli görev ve olaylarda avantaj ya da dezavantaj verir.
- **Bağlar:** Birlikte görev yapanlar yakınlaşır, aynı ekipte zar bonusu alır. Biri ölürse diğeri yas tutar.
- **Moral:** Zafer, ziyafet ve dinlenme yükseltir; kayıp ve yorgunluk düşürür. Düşük moral zarlara ceza getirir.
- **Geçmiş:** Kısa bir hikaye ve buna bağlı kişisel görev.

**Gelişim:** Binalarda eğitim stat ve yetenek açar. Rütbe yalnızca görev XP'siyle yükselir: Çırak, Yeminli, Kıdemli, Usta, Efsane.

## 5. Görevler ve zar

Görev türleri: canavar avı, koruma, keşif, kurtarma, casusluk, suikast, krallık görevi, kişisel görev. Her türün öne çıkan statları vardır; ekran, ekip seçilirken artı ve eksileri açıkça gösterir.

### Zorluk ve ekip

Başarı her zaman aynı zara bağlı değildir. Karşılaştırılan toplam `d20 + ekip bonusu + olay toplamı`, karşısındaki sayı görevin zorluğudur. Zorluk kademeye göre 11, 15, 17, 20, 22 çevresindedir; derinlik ±1, görevin kendisi ±1 oynatır. Ortalamadan zor görev puan başına %8 fazla öder.

Ekip bonusu: önderin statı + ekipteki her ek kardeş için +1 + işin ehli bir destekçi varsa +1 + bağ + görev yatkınlığı. Yol olaylarında en uygun kardeş atar. Kolay görevlerde başlangıç ekibiyle tek kişi %56, iki kişi %65 başarılı olur (10.000 deneme). Bedeli: her giden tehlikeye girer ve o sırada başka göreve gidemez.

### Akış **[Sayılar öneri]**

**1. Yola çıkış zarı (oyuncu):** d20 + ekip bonusunun yarısı.
- 17 ve üstü: yol olaylarında **avantaj** (iki zar, iyisi), süre %15 kısalır.
- 7-16: normal yolculuk.
- 6 ve altı: olaylarda **dezavantaj**, fazladan bir olay, süre %15 uzar.

**2. Yol olayları (otomatik):** Sayısı görevin derinliği, süresi ve zorluğuna göre 1-6. Olaya en uygun kardeş atar: d20 + bonus, zorluğa karşı.
- Doğal 20: +2, başarı: +1, başarısızlık: -1, doğal 1: -2 ve yaralanma.
- Toplam, sonuç zarına en fazla ±5 ekler.

**3. Sonuç zarı (oyuncu):** d20 + ekip bonusu + olay toplamı, görev zorluğuna karşı.

| Fark | Sonuç | Etki |
|---|---|---|
| +8 ve üstü veya doğal 20 | Parlak başarı | Ek loot, ek itibar |
| 0 ile +7 | Başarı | Tam ödül |
| -1 ile -5 | Kısmi başarı | Yarım ödül, tehlike zarı |
| -6 ile -12 | Başarısızlık | Ödül yok, zorlu tehlike zarı |
| -13 ve altı veya doğal 1 | Felaket | En ağır tehlike zarı |

**4. Tehlike zarı:** Kısmi başarı ve altında her kardeş ayrı atar: d20 + Dayanıklılık. Tutmazsa yaralanır. Çok kötü tutmazsa kader zarı atılır: esir düşer ya da ölür.

### Simülasyon

İlk sürümün kuralları 300.000 denemeyle sınandı; zorluk ve destek kuralı sonradan yukarıdaki gibi değişti. Yüzdeler görev başına; yaralanma, esaret ve ölüm kardeş başına.

| Kademe | Zorluk | Ekip bonusu | Olay | Tam veya parlak başarı | Yaralanma | Esaret | Ölüm |
|---|---|---|---|---|---|---|---|
| 1 | 11 | +3 | 1 | %66 | %10,7 | %1,2 | %0,8 |
| 2 | 14 | +5 | 2 | %62 | %13,5 | %1,4 | %1,0 |
| 3 | 16 | +7 | 3 | %65 | %14,8 | %1,5 | %1,0 |
| 4 | 18 | +9 | 4 | %68 | %14,4 | %1,8 | %1,2 |
| 5 | 20 | +11 | 6 | %72 | %14,5 | %1,9 | %1,3 |
| 3, zayıf ekip | 16 | +4 | 3 | %43 | %25,6 | %4,2 | %2,8 |
| 3, güçlü ekip | 16 | +10 | 3 | %85 | %6,5 | %0,6 | %0,4 |

Ekip hazırlığı sonucu belirgin biçimde değiştiriyor, ama doğal 1 yüzünden risk hiç sıfırlanmıyor. Uygun ekipte ölüm yaklaşık 100 görevde birdir; oynadıkça sertleştirebiliriz.

Zarlar görev başlarken üretilip kayda yazılır; sayfayı yenilemek sonucu değiştirmez.

### Esaret ve ölüm

- **Esaret:** Süreli bir kurtarma görevi açılır. Kurtarılamazsa kardeş kalıcı olarak kaybedilir.
- **Ölüm:** Kalıcıdır. Mezarlıkta adı, hikayesi ve başarıları kalır; rütbesine göre küçük bir miras bonusu bırakır. Bağlı kardeşler yas tutar.
- **Ekipman:** Ekipten sağ dönen varsa kurtarılır.

## 6. Karargah

Izgara üzerinde **serbest yerleşim**. Görevde olmayan kardeşler etrafta dolaşır, konuşur, talim yapar, yas tutar. Kaynak toplamazlar.

| Bina | İşlev |
|---|---|
| Karargah | Kardeş sınırı ve diğer binaların üst seviyesi |
| Taverna | Gelir, adaylar, söylentiler, kervanlar |
| Kışla | Güç, Dayanıklılık, kılıç ve mızrak eğitimi |
| Okçu alanı | Çeviklik, yay ve hançer eğitimi |
| Manastır | Akıl, asa eğitimi, tedavi |
| Demirci | Ekipman üretme ve yükseltme |
| Mezarlık | Anma ve miras bonusları |

Ada; kuzey platosu, üstündeki gözcü tepesi, doğu platosundaki maden ve köprüyle bağlanan iki adacıktan oluşur. Katlar arasında yalnızca rampadan geçilir, plato ve adacıklara da inşa edilebilir. Harita verisi: `src/core/map.ts`.

Kardeş sınırı **[Öneri]**: 4 ile başlar, karargah yükseldikçe 6, 9, 12, 16, 20.

## 7. Taverna

Tamamen pasif çalışır; oyuncunun iki kararı vardır: yükseltmek ve **başına kimi koyacağı**.
- Seviye arttıkça gelir, aday kalitesi ve söylenti çeşidi artar. Yüksek seviyede de az da olsa zayıf adaylar gelir.
- Tavernacının statları ve huyları etki eder: Karizma geliri artırır, Akıl daha iyi söylenti, açgözlü huyu daha çok altın ama daha az aday getirir.
- Tavernacı göreve gidemez. Yaşlanan ustalar için doğal bir yer olur.
- Adaylar her gün yenilenir. Kervanlar aralıklı gelir, geliştirme malzemesi ve nadir eşya satar.
- Giderler gelirden düşer; başlangıçta net kazanç küçüktür.

## 8. Ekonomi ve ekipman

- **Altın:** Görev ve taverna geliri.
- **Loot:** Ekipman ve geliştirme malzemeleri (demir, deri, rün, canavar parçası). Binalar altın ve malzeme ister; malzeme görevden veya kervandan gelir.
- **6 yuva [Öneri]:** silah, yan el, zırh, başlık, tılsım, yüzük.
- **Nadirlik:** Sıradan, İyi, Nadir, Destansı, Efsanevi.
- Eşyalar bonus ya da özel etki verir. Örnek: "Doğal 1 atarsan bir kez tekrar at."
- Setler, zanaat reçeteleri ve büyüler sonraki aşamalarda gelir.

## 9. Krallıklar ve itibar

Her krallıkla -100 ile +100 arası ayrı itibar. Aşağıdaki sayılar **[Öneri]**; hepsi `src/core/data.ts` içinde.

| Krallık | Tanışma | Rakip | İşleri | İş avantajı | Kervanı |
|---|---|---|---|---|---|
| Halvard | Baştan | Karmen | Koruma, av, keşif, casusluk | +%20 XP | Demir, deri, zırh |
| Karmen | Taverna 2 | Halvard | Kuşatma, av, suikast, koruma | Eşya şansı x1,5 | Demir, canavar parçası, kılıç, mızrak |
| Solmira | Taverna 2 | Morvane | Casusluk, elçilik, koruma | +%35 altın | Deri, demir, rün, yay, hançer |
| Morvane | Taverna 3 | Solmira | Harabe, suikast, casusluk | +%50 malzeme | Rün, canavar parçası, tılsım |

**İtibar nasıl değişir**
- İşi veren: parlak +6, başarı +4, kısmi +1, başarısızlık -2, felaket -4. Kolay işte yarısı, gizli işte 1,5 katı, mühürlü görevde iki katı. 70 üstünde kazanç yarıya iner.
- Rakip: açık işten kazanılanın %30'u kadar düşer; dostlukta %60'ı, ittifakta tamamı. Açık işler rakibi -60'ın altına itmez.
- Hediye: günde bir, +4 (kırgın krallıkta +8), en fazla 39'a kadar. Gerisi iş ister.
- Eksi itibar günde bir puan toparlanır.

**Eşikler**
- 40 (Dost): 72 saatte bir mühürlü görev (zorluk +2, 1,7 kat altın, garantili en az Nadir armağan) ve seçkin gönüllüler. O krallıktan gelen kardeş, memleketiyle ilgili işlerde +1 katar.
- 70 (Müttefik): her gün bir gönüllü.
- -30 (Düşman): iş ve kervan gelmez, yollarda ödül avcıları çıkar, kıyıya baskın düzenlenir.

**Casusluk ve suikast** Zorlu kademeden itibaren gelir. Sonuçtan sonra gizlilik zarı atılır: d20 + ekibin en sinsi üyesi, 8 + 2 x kademe'ye karşı (kısmi sonuçta +4, başarısızlıkta +7).
- Gizli kalırsa hedef hiçbir şey öğrenmez.
- Fark edilirse casuslukta -8, suikastta -14.
- Yakalanırsa (felaket ya da esir düşen kardeş) -16 ve -28.

**Kuşatma** açık savaştır; hedefte her durumda -2 ile -6 arası düşer.

**Baskın:** Düşmanlıktan 4 saat sonra, ardından en sık 60 saatte bir. 16 saat önceden haber verir. Karargahta savunulur, esir düşülmez. Savunulmazsa ya da kaybedilirse altının %20'si, malzemenin %15'i gider. Uzun arada en fazla bir baskın yağmalar.

**Kervan:** 10 saat kalır, 4-9 saat sonra yenisi gelir. Malzeme ve eşya satar, sandıktaki eşyayı alır. Fiyat itibarla ve tavernacının Karizmasıyla düşer.

Otomatik oyuncu denemelerinde (günde 6 giriş, 40 gün, 4 oyun) karargah 14-16. günde tamamlandı. Her oyunda farklı dostluklar oluştu, çoğunda en az bir krallıkla ilişkiler bozuldu.

## 10. Zaman ve nesiller

- **Yaşlanma gerçek zamanlıdır ve hep akar:** 1 gün 1 yaş. Oyuna girilmeyen günler de sayılır. Adaylar 16-24 yaşında gelir.
- **Yaşlılık [Öneri]:** 45, 49 ve 53 yaşlarında Güç, Çeviklik ve Dayanıklılık birer puan düşer; Akıl ve Karizma 45'ten sonra +1 olur.
- **Emeklilik:** 55 yaşında. Emekli göreve çıkmaz, yatak tutmaz, ekipmanını sandığa bırakır, tavernanın başına geçebilir. 66-78 yaş arasında eceliyle gider **[Öneri]**.
- **Hikaye görevleri:** Her çağda üç tane. Süresi dolmaz. Başarısız her deneme sonrakini 2 puan kolaylaştırır **[Öneri]**.

| Adım | Karargah | En az bir kardeş | Çağın günü |
|---|---|---|---|
| 1 | 2 | Yeminli | 2 |
| 2 | 4 | Kıdemli | 9 |
| 3 | 5 | Usta | 16 |

Gün şartı, binaları hazır gelen kuşakların da 2-3 hafta yaşaması içindir; o olmadan sonraki çağlar 2-4 günde bitiyordu.

- **Kuşağı kapatma:** Üç hikaye görevi bitince açılır, zamanını oyuncu seçer. Ekip yoldayken ya da esir varken kapanmaz.
- **Yumuşak geçiş:** Kardeşler ve altın gider. Binalar, süsler, itibar, malzeme ve sandık kalır.
- **Varis [Öneri]:** Seçilen kişinin statlarının yarısını, bir huyunu ve bir yeteneğini taşıyan 16 yaşında biri katılır. Yanında iki yeni kardeş gelir.
- **Yadigar [Öneri]:** Seçilen eşya taşıyana tüm zarlarda +1 verir.
- **Miras puanı [Öneri]:** Bölüm 4, yetişen kardeşler en çok 10, dost krallıklar en çok 4, hazine en çok 8, geçen zaman en çok 6. Yedi miras bonusu, beşer seviye; L. seviye L puan tutar.

| Miras | Seviye başına |
|---|---|
| Eski şöhret | Taverna geliri +%5 |
| Yemin sözleri | Görev XP'si +%5 |
| Dolu kese | Görev altını +%4 |
| Kuşaktan kuşağa merhem | İyileşme süresi −%6 |
| Talim defteri | Eğitim süresi −%6 |
| Ocak terbiyesi | Yeni kardeşe +20 XP |
| Uzun ömür | Yaşlılık ve emeklilik 1 yıl geç |

- Her yeni çağda görev zorluğu +1 olur, en çok +3 **[Öneri]**.

## 11. Teknik yaklaşım

- Oyun kuralları (zar, ekonomi, görev, yaşlanma) Phaser'dan bağımsız saf TypeScript modülleri; birim testli.
- İlerleme zaman damgalarından hesaplanır, arka planda çalışan bir şeye gerek yoktur.
- Kayıt tarayıcıda, sürüm numaralı; metin olarak kopyalanıp başka cihaza taşınabilir.
- Metinler ve denge sayıları koddan ayrı veri dosyalarında.

### Görseller

Üç paketin tamamı ham haliyle `assets/tiny-swords/` içinde: `free-pack` (410 PNG), `update-010` (197 PNG), `enemy-pack` (123 PNG), kaynak `.aseprite` dosyalarıyla birlikte. Karargah çevresindeki dekorasyon ve aksesuarlar da bu dokulardan gelir. Oyun derlemesine yalnızca kullanılan dosyalar girer.

Yapımcı: Pixel Frog, https://pixelfrog-assets.itch.io/tiny-swords. Oyun istenen seviyeye gelince paketler repodan kaldırılacak ya da repo gizli yapılacak.

## 12. Yol haritası

1. **İlk sürüm, çekirdek döngü (oynanabilir):** Serbest yerleşimli karargah, dolaşan kardeşler, taverna ve tavernacı, adaylar, eğitim, zarlı görevler, yaralanma, esaret, ölüm, 3 temel ekipman yuvası, tek krallık (Halvard), çevrimdışı ilerleme, kayıt.
2. **Dünya (oynanabilir):** Diğer üç krallık, itibar dengesi, casusluk ve suikast, kervanlar.
3. **Nesiller (oynanabilir):** Yaşlanma, emeklilik, çağ kapatma, miras, ana hikaye.
4. **Derinlik:** 6 yuva, setler, reçeteler, büyüler, kişisel görevler, ses ve müzik, İngilizce.

İlk sürümde eklenen ayrıntılar: çevrimdışı taverna geliri en fazla 24 saat birikir; adaylar gece yarısı yenilenir; hiç kardeş kalmazsa adaylar bedavadır; binalar anında kurulur; süsler dinlenme moralini yükseltir; Karizma eğitimi karargahta verilir. Otomatik oyuncu denemelerinde (günde 6 giriş, 40 gün) karargah en üst seviyeye 15-18. günde ulaştı, 10-20 kardeş kaybedildi.

Kayıtlar eski sürümlerden taşınır; 2. aşama kayıtları ilk çağın içinde devam eder.
