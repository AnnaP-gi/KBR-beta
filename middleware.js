/* Ochrona całej strony loginem i hasłem (Basic Auth) – Vercel Routing Middleware.
   Login i hasło NIE są w kodzie. Ustaw je w Vercel: Project → Settings → Environment Variables:
     BASIC_AUTH_USER      – login
     BASIC_AUTH_PASSWORD  – hasło
   Po dodaniu lub zmianie zmiennych zrób ponowne wdrożenie (Deployments → … → Redeploy).
   Bez ustawionych zmiennych strona się nie otworzy (błąd 503) – celowo, żeby nie była przypadkiem publiczna. */

export const config = { matcher: '/:path*' };

function safeEqual(a, b) {
  if (a.length !== b.length) return false;
  let diff = 0;
  for (let i = 0; i < a.length; i++) diff |= a.charCodeAt(i) ^ b.charCodeAt(i);
  return diff === 0;
}

function decodeBasic(value) {
  try {
    const bytes = Uint8Array.from(atob(value), (c) => c.charCodeAt(0));
    return new TextDecoder().decode(bytes);   // obsługa polskich znaków w loginie i haśle
  } catch (e) {
    return '';
  }
}

export default function middleware(request) {
  const user = process.env.BASIC_AUTH_USER;
  const pass = process.env.BASIC_AUTH_PASSWORD;

  if (!user || !pass) {
    return new Response('Strona nie jest skonfigurowana: brak zmiennych BASIC_AUTH_USER i BASIC_AUTH_PASSWORD.', {
      status: 503,
      headers: { 'Content-Type': 'text/plain; charset=utf-8' }
    });
  }

  const header = request.headers.get('authorization') || '';
  const [scheme, encoded] = header.split(' ');
  if (scheme === 'Basic' && encoded) {
    const decoded = decodeBasic(encoded);
    const i = decoded.indexOf(':');
    if (i !== -1 && safeEqual(decoded.slice(0, i), user) && safeEqual(decoded.slice(i + 1), pass)) {
      return; // poprawne dane – strona otwiera się normalnie
    }
  }

  return new Response('Wymagane logowanie.', {
    status: 401,
    headers: {
      'WWW-Authenticate': 'Basic realm="KBR prototyp", charset="UTF-8"',
      'Content-Type': 'text/plain; charset=utf-8'
    }
  });
}
