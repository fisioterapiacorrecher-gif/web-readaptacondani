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
- **Proyecto aparte:** en esa cuenta de Cloudflare ya existe `rcd-app`, que publica la app de pacientes
  (`app.rcdclinic.com`) desde la rama `claude/beautiful-brown-d4d5t4` de este mismo repositorio. **No tocarlo.** La landing
  va en otro proyecto (`rcdclinic`) con la rama `claude/funny-volta-nu75bl`.
- `rcd-app` también intenta compilar la rama de la landing y sale "Build failed": es una vista previa, no afecta a la app.
- **DNS en IONOS, delicado:** de ahí cuelgan la app (CNAME `app`) y el correo `info@rcdclinic.com` (Google: MX, SPF,
  DKIM y DMARC). No se cambian los servidores de nombres ni esas líneas. Orden, cuando estén los textos legales:
  1. Cloudflare, proyecto `rcdclinic` > Custom domains > `www.rcdclinic.com`.
  2. IONOS: CNAME `www` hacia `rcdclinic.pages.dev`.
  3. IONOS: redirigir `rcdclinic.com` a `https://www.rcdclinic.com/` y comprobarlo con https.
- La web de prueba está en `https://rcdclinic.pages.dev` y se actualiza con cada push a esta rama.

## Antes de publicar — personalizar

1. **Dominio:** `https://www.rcdclinic.com/` (con www, confirmado por Dani el 30-12-2026), ya puesto en `index.html`,
   `robots.txt` y `sitemap.xml`. Comprobar que `rcdclinic.com` y `http://` redirigen a esa dirección. Si algún día cambia:

   ```bash
   sed -i 's#https://www\.rcdclinic\.com/#https://NUEVO-DOMINIO/#g' index.html robots.txt sitemap.xml
   ```

2. **Versiones de prueba:** siempre con `noindex`, y quitarlo al publicar la buena.
3. **Página 404:** comprobar en el hosting que una dirección inventada enseña `404.html` y responde 404.
4. **Aviso legal, privacidad y cookies** (antes de instalar cualquier medición).
5. **Fotos:** retrato (`img/dani.jpg`) y capturas de la app (`img/app-*.jpg`, con datos de prueba).

## Textos y colores

Todo el texto visible está en `index.html`. Los colores están al principio de `styles.css`
(bloque `:root`, variables `--coral`, `--mint`, etc.).
