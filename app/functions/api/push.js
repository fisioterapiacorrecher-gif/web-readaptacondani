/* RCD · envío de notificaciones al móvil (Web Push) en Cloudflare Pages Functions → POST /api/push.
   Solo lo llama el motor de Google (Code.gs), que demuestra quién es con PUSH_SECRETO.
   Claves en Cloudflare › el proyecto › Settings › Variables and Secrets:
   VAPID_PUBLIC_KEY, VAPID_PRIVATE_KEY, PUSH_SECRETO (y opcional VAPID_SUBJECT).
   Web Push hecho con WebCrypto, sin librerías: firma VAPID (RFC 8292) y cifrado aes128gcm (RFC 8291). */

const enc = new TextEncoder();
const b64u = buf => btoa(String.fromCharCode(...new Uint8Array(buf))).replace(/\+/g, '-').replace(/\//g, '_').replace(/=+$/, '');
const desdeB64u = s => { s = String(s).replace(/-/g, '+').replace(/_/g, '/'); s += '='.repeat((4 - s.length % 4) % 4); return Uint8Array.from(atob(s), c => c.charCodeAt(0)); };
const unir = (...partes) => { const n = partes.reduce((t, p) => t + p.length, 0), out = new Uint8Array(n); let i = 0; partes.forEach(p => { out.set(p, i); i += p.length; }); return out; };
const json = (status, o) => new Response(JSON.stringify(o), { status, headers: { 'Content-Type': 'application/json' } });

/** Comparación en tiempo constante (el secreto no se puede adivinar por lo que tarda la respuesta). */
function iguales(a, b) {
  const x = enc.encode(String(a || '')), y = enc.encode(String(b || ''));
  if (!x.length || x.length !== y.length) return false;
  let d = 0; for (let i = 0; i < x.length; i++) d |= x[i] ^ y[i];
  return d === 0;
}

async function hkdf(salt, ikm, info, bytes) {
  const k = await crypto.subtle.importKey('raw', ikm, 'HKDF', false, ['deriveBits']);
  return new Uint8Array(await crypto.subtle.deriveBits({ name: 'HKDF', hash: 'SHA-256', salt, info }, k, bytes * 8));
}

/** Firma VAPID: JWT ES256 para el servicio de notificaciones del navegador del paciente. */
async function cabeceraVapid(endpoint, pub, priv, sujeto) {
  const p = desdeB64u(pub);
  const clave = await crypto.subtle.importKey('jwk', { kty: 'EC', crv: 'P-256', d: priv, x: b64u(p.slice(1, 33)), y: b64u(p.slice(33, 65)), ext: true }, { name: 'ECDSA', namedCurve: 'P-256' }, false, ['sign']);
  const cab = b64u(enc.encode(JSON.stringify({ typ: 'JWT', alg: 'ES256' })));
  const cuerpo = b64u(enc.encode(JSON.stringify({ aud: new URL(endpoint).origin, exp: Math.floor(Date.now() / 1000) + 12 * 3600, sub: sujeto })));
  const firma = await crypto.subtle.sign({ name: 'ECDSA', hash: 'SHA-256' }, clave, enc.encode(cab + '.' + cuerpo));
  return `vapid t=${cab}.${cuerpo}.${b64u(firma)}, k=${pub}`;
}

/** Cifra el mensaje para ese móvil (aes128gcm, un solo bloque). */
async function cifrar(texto, p256dh, auth) {
  const uaPub = desdeB64u(p256dh), secretoAuth = desdeB64u(auth);
  const efimera = await crypto.subtle.generateKey({ name: 'ECDH', namedCurve: 'P-256' }, true, ['deriveBits']);
  const asPub = new Uint8Array(await crypto.subtle.exportKey('raw', efimera.publicKey));
  const clavePaciente = await crypto.subtle.importKey('raw', uaPub, { name: 'ECDH', namedCurve: 'P-256' }, false, []);
  const compartido = new Uint8Array(await crypto.subtle.deriveBits({ name: 'ECDH', public: clavePaciente }, efimera.privateKey, 256));
  const ikm = await hkdf(secretoAuth, compartido, unir(enc.encode('WebPush: info\0'), uaPub, asPub), 32);
  const sal = crypto.getRandomValues(new Uint8Array(16));
  const cek = await hkdf(sal, ikm, enc.encode('Content-Encoding: aes128gcm\0'), 16);
  const nonce = await hkdf(sal, ikm, enc.encode('Content-Encoding: nonce\0'), 12);
  const claveAes = await crypto.subtle.importKey('raw', cek, 'AES-GCM', false, ['encrypt']);
  const cifrado = new Uint8Array(await crypto.subtle.encrypt({ name: 'AES-GCM', iv: nonce }, claveAes, unir(enc.encode(texto), new Uint8Array([2]))));
  const rs = new Uint8Array([0, 0, 0x10, 0]);   // tamaño de bloque 4096
  return unir(sal, rs, new Uint8Array([asPub.length]), asPub, cifrado);
}

export async function onRequestPost({ request, env }) {
  let b;
  try { b = await request.json(); } catch { return json(400, { ok: false, error: 'json' }); }
  if (!iguales(b.secreto, env.PUSH_SECRETO)) return json(401, { ok: false, error: 'secreto' });
  const pub = env.VAPID_PUBLIC_KEY, priv = env.VAPID_PRIVATE_KEY;
  if (!pub || !priv) return json(500, { ok: false, error: 'faltan claves' });
  // Texto genérico y corto: nunca datos clínicos en una notificación
  const payload = JSON.stringify({ titulo: String(b.titulo || 'RCD Clinic').slice(0, 80), texto: String(b.texto || '').slice(0, 200), url: String(b.url || '/').slice(0, 200) });
  const subs = Array.isArray(b.subs) ? b.subs.slice(0, 20) : [];
  const resultados = await Promise.all(subs.map(async s => {
    try {
      if (!/^https:\/\//.test(s.endpoint || '') || !s.keys?.p256dh || !s.keys?.auth) return { endpoint: s.endpoint, ok: false, status: 0 };
      const r = await fetch(s.endpoint, {
        method: 'POST',
        headers: { Authorization: await cabeceraVapid(s.endpoint, pub, priv, env.VAPID_SUBJECT || 'mailto:info@rcdclinic.com'), 'Content-Encoding': 'aes128gcm', 'Content-Type': 'application/octet-stream', TTL: '86400', Urgency: 'normal' },
        body: await cifrar(payload, s.keys.p256dh, s.keys.auth),
      });
      return { endpoint: s.endpoint, ok: r.status >= 200 && r.status < 300, status: r.status };
    } catch (e) { return { endpoint: s.endpoint, ok: false, status: 0 }; }
  }));
  return json(200, { ok: true, resultados });
}

export const onRequest = () => json(405, { ok: false });

// Para las pruebas en Node
export const _interno = { cifrar, cabeceraVapid, b64u, desdeB64u };
