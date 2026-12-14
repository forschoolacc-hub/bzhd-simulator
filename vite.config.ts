import { defineConfig } from 'vite';
import react from '@vitejs/plugin-react';
import tailwindcss from '@tailwindcss/vite';

// base: './' дозволяє відкривати статичний бандл із будь-якої підпапки
// (GitHub Pages, Vercel, локальний перегляд зібраних файлів).
export default defineConfig({
  base: './',
  plugins: [react(), tailwindcss()],
});
