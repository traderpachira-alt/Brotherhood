import { defineConfig } from 'vitest/config';
export default defineConfig({
  base: './',
  // Phaser tek başına yaklaşık 1,4 MB; uyarı sınırı buna göre.
  build: { chunkSizeWarningLimit: 2000, target: 'es2022',
    // Paketlerdeki dosya adlarında boşluk var; bazı barındırıcılar sevmiyor.
    rolldownOptions: { output: { assetFileNames: (a) => `assets/${(a.names[0] ?? 'x').replace(/\.[^.]+$/, '').replace(/[^\w-]+/g, '_')}-[hash][extname]` } } },
});
