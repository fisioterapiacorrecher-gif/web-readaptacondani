# RCD Clinic · Landing (Readapta con Dani)

Web de una sola página para **RCD Clinic**: fisioterapia online para runners/corredores
con tendinopatías. Es un sitio **estático** (HTML + CSS + JavaScript, sin framework ni
compilación): se puede abrir tal cual y subir a cualquier hosting.

> Proyecto **independiente**. No depende de ninguna otra web, cuenta ni repositorio.

## Archivos

```
index.html      → la página (estructura y textos)
styles.css       → estilos (tema oscuro: negro, blanco, rojo coral; verde menta puntual)
script.js        → interacciones (menú al hacer scroll, formulario → WhatsApp)
404.html         → página de "no encontrada" (no se indexa)
robots.txt       → SEO (permite indexar, también a los buscadores de IA; apunta al sitemap)
sitemap.xml      → SEO (lista la home)
favicon.*        → icono de la pestaña y de los resultados de Google
server.js        → mini-servidor local opcional (solo para previsualizar)
fonts/           → tipografías Geist y Outfit (woff2 + licencias)
img/             → fotos en WebP, con nombre descriptivo y menos de 100 KB
```

## Ver la web en local

Es estática, así que vale cualquiera de estas:

- **Lo más fácil:** abre `index.html` con doble clic en el navegador.
- Con un servidor local (recomendado, así cargan bien las rutas):
  - Con Python: `python3 -m http.server 4310` y abre `http://localhost:4310`
  - Con Node: `npx serve` (o `npx http-server`)

## Publicarla

Plan: **Cloudflare Pages**, con el dominio comprado en IONOS.

- Comando de compilación: `sh publicar.sh`. Carpeta de salida: `dist`. Así no se publican las notas ni `reels-kit/`.
- `_headers` evita que Google muestre la dirección de prueba (`*.pages.dev`).
- **Ojo con el correo:** existe `info@rcdclinic.com`. Antes de cambiar los servidores de nombres en IONOS hay que
  copiar a Cloudflare todos los registros de correo (MX, SPF, DKIM, DMARC y autodiscover) y comprobarlos uno a uno.

## Antes de publicar — personalizar

1. **Dominio:** `https://rcdclinic.com/` (sin www), ya puesto en `index.html`, `robots.txt` y `sitemap.xml`.
   Comprobar en el hosting que `www.` y `http://` redirigen a esa dirección. Si algún día cambia:

   ```bash
   sed -i 's#https://rcdclinic\.com/#https://NUEVO-DOMINIO/#g' index.html robots.txt sitemap.xml
   ```

2. **Versiones de prueba:** siempre con `noindex`, y quitarlo al publicar la buena.
3. **Página 404:** comprobar en el hosting que una dirección inventada enseña `404.html` y responde 404.
4. **Aviso legal, privacidad y cookies** (antes de instalar cualquier medición).
5. **Fotos:** retrato (`img/dani.jpg`) y capturas de la app (`img/app-*.jpg`, con datos de prueba).

## Textos y colores

Todo el texto visible está en `index.html`. Los colores están al principio de `styles.css`
(bloque `:root`, variables `--coral`, `--mint`, etc.).
