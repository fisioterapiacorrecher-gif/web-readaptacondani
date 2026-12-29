#!/bin/sh
# Copia a dist/ SOLO lo que es la web. Lo que no esté en esta lista no se publica.
# En Cloudflare Pages: comando de compilación "sh publicar.sh" y carpeta de salida "dist".
set -eu
cd "$(dirname "$0")"
rm -rf dist
mkdir dist
cp -R index.html 404.html styles.css script.js robots.txt sitemap.xml _headers \
  favicon.svg favicon.png apple-touch-icon.png img fonts dist/
