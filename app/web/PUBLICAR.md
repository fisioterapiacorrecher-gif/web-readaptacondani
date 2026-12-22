# Publicar las apps en app.rcdclinic.com (Cloudflare Pages)

La carpeta `app/web/` es la app ya terminada: no hay que compilar nada.
- `https://app.rcdclinic.com` → app del paciente
- `https://app.rcdclinic.com/panel` → tu panel
- `app/functions/api/push.js` → la función que manda las notificaciones al móvil (`/api/push`)

Usamos **Cloudflare Pages** (gratis, sin publicidad, HTTPS automático). Hasta diciembre de 2026 estuvo en
Netlify (proyecto ya borrado): el plan gratuito de Netlify cobra créditos por cada publicación y mete un botón «Powered by Netlify».
El DNS del dominio sigue en **IONOS**: allí solo se cambia una línea.

## 1. Cloudflare: conectar el repositorio

1. Regístrate en <https://dash.cloudflare.com/sign-up> con **info@rcdclinic.com** y confirma el correo.
2. **Workers & Pages → Create → Pages → Connect to Git → GitHub**. Autoriza solo el repositorio `web-readaptacondani`.
3. Elige `web-readaptacondani` → **Begin setup** y rellena:
   - **Project name**: `rcd-app` (si está cogido, `rcd-clinic-app`)
   - **Production branch**: `claude/beautiful-brown-d4d5t4` (cuando esté todo revisado pasamos a `main`)
   - **Framework preset**: None
   - **Build command**: vacío
   - **Build output directory**: `web`
   - **Root directory (advanced)**: `app`
4. **Save and Deploy**. En un minuto sale la dirección `rcd-app.pages.dev`.

## 2. Tu dominio

1. En el proyecto: **Custom domains → Set up a custom domain** → `app.rcdclinic.com` → **Continue**.
2. En IONOS (<https://my.ionos.es> → Dominios y SSL → `rcdclinic.com` → **DNS**): edita el registro **CNAME `app`**
   y cambia «Apunta a» por `rcd-app.pages.dev`. No toques los de `@`, `www`, MX ni los TXT.
3. Cuando Cloudflare ponga el dominio como **Active**, ya está (de 5 minutos a unas horas).

## 3. Notificaciones al móvil

Panel › Ajustes › Notificaciones › **Generar claves**. Copia las tres en Cloudflare: proyecto › **Settings ›
Variables and Secrets › Add** (tipo Secret, Production): `VAPID_PUBLIC_KEY`, `VAPID_PRIVATE_KEY`, `PUSH_SECRETO`.
Después **Deployments › … › Retry deployment**.

## 4. Comprobar

- `https://app.rcdclinic.com` → «Entra en tu plan»
- `https://app.rcdclinic.com/panel` → «Panel de Dani» → entra con **info@rcdclinic.com**

Cada vez que se sube un cambio a la rama, Cloudflare publica solo (gratis, hasta 500 publicaciones al mes).
