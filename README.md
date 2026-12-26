# Brotherhood

Ortaçağ fantezisinde geçen, tarayıcıda çalışan, mobil öncelikli bir idle kardeşlik yönetim oyunu. Tasarım: [docs/TASARIM.md](docs/TASARIM.md).

## Çalıştırma

```bash
npm install
npm run dev      # geliştirme; aynı ağdaki telefondan da açılır
npm test         # oyun kuralları testleri
npm run build    # dist/ klasörüne derler
```

## Yapı

| Klasör | İçerik |
|---|---|
| `src/core` | Oyun kuralları. Phaser'dan ve ekrandan bağımsız. Denge sayıları `data.ts` içinde |
| `src/scene` | Karargah haritası (Phaser) |
| `src/ui` | Menüler, zar ekranları (HTML/CSS) |
| `src/text` | Tüm metinler. Yeni dil için `tr.ts` ile aynı biçimde bir dosya |
| `assets/tiny-swords` | Tiny Swords paketleri, ham halleriyle. Derlemeye yalnızca `src/assets.ts` içinde seçilenler girer |
| `tools/make_ui.py` | Arayüz dokularını CSS çerçevelerine dönüştürür (`src/ui/gen`) |

Görseller: [Tiny Swords, Pixel Frog](https://pixelfrog-assets.itch.io/tiny-swords).
