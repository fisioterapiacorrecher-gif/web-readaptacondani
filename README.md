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

## Publicarla (elige una)

Al ser estática, el deploy es de los más sencillos:

- **Netlify** (drag & drop): entra en app.netlify.com → arrastra esta carpeta → listo.
- **Vercel**: `vercel` en la carpeta, o importando el repo de GitHub.
- **GitHub Pages**: sube la carpeta a un repo y actívalo en Settings → Pages.
- **Cloudflare Pages**, etc.

## Antes de publicar — personalizar

1. **Dominio en el SEO.** `rcdclinic.com` es un dominio **de ejemplo**. Si se publica así, le dice a
   Google que la página buena es otra y puede no salir en el buscador. Se cambia en todas partes a la vez:

   ```bash
   sed -i 's#https://rcdclinic\.com/#https://TU-DOMINIO/#g' index.html robots.txt sitemap.xml
   ```

   Después, comprobar que no queda ninguno: `grep -rn "rcdclinic.com" index.html robots.txt sitemap.xml`
2. **Versiones de prueba:** siempre con `noindex`, y quitarlo al publicar la buena.
3. **Página 404:** comprobar en el hosting que una dirección inventada enseña `404.html` y responde 404.
4. **Datos de Dani** en los datos estructurados y en la web: nombre completo, titulación y colegiado.
5. **Aviso legal, privacidad y cookies** (antes de instalar cualquier medición).
6. **Fotos:** retrato (`img/dani.jpg`) y capturas de la app (`img/app-*.jpg`, con datos de prueba).

## Textos y colores

Todo el texto visible está en `index.html`. Los colores están al principio de `styles.css`
(bloque `:root`, variables `--coral`, `--mint`, etc.).
