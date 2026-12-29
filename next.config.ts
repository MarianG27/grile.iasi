import type { NextConfig } from 'next';

const nextConfig: NextConfig = {
  // Paginile se pregătesc dinainte, ca fișiere simple în out/. Site-ul merge pe orice găzduire, fără server.
  output: 'export',
  trailingSlash: true,
  // Adresele sunt scrise deja cu / la sfârșit. Altfel, din cauza punctului, „grile.iasi” ar fi luat drept fișier și ar rămâne fără el.
  skipTrailingSlashRedirect: true,
  // Pe GitHub Pages site-ul stă într-un folder, /grile.iasi. Publicarea completează singură valoarea.
  basePath: process.env.BASE_PATH ?? '',
  // Testele își construiesc propria copie, ca să nu o strice pe cea din out/.
  ...(process.env.OUT_DIR && { distDir: process.env.OUT_DIR }),
  // Iconița de dezvoltare ar sta peste butoanele de jos.
  devIndicators: false,
  turbopack: {
    root: import.meta.dirname,
    rules: { '*.css': { loaders: ['@tailwindcss/turbopack'], as: '*.css' } },
  },
};

export default nextConfig;
