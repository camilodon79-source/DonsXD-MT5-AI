import { NextResponse } from "next/server";

// Mode maintenance : quand SITE_PAUSED=true (variable d'environnement
// Vercel), toutes les requêtes -- pages ET routes API -- reçoivent cette
// page à la place du site normal. Rien n'est supprimé ni cassé : dès que
// la variable repasse à false (ou est retirée) et que le site est
// redéployé, tout redevient comme avant.
const MAINTENANCE_HTML = `<!DOCTYPE html>
<html lang="fr">
<head>
<meta charset="UTF-8" />
<meta name="viewport" content="width=device-width, initial-scale=1" />
<title>DONSXD MT5 AI — Maintenance</title>
<style>
  html, body { height:100%; margin:0; }
  body {
    background:#000; color:#f5f5f7; font-family:-apple-system, "Segoe UI", Roboto, sans-serif;
    display:flex; align-items:center; justify-content:center; text-align:center; padding:24px;
  }
  .box{ max-width:420px; display:flex; flex-direction:column; align-items:center; gap:16px; }
  img{ width:64px; height:64px; border-radius:50%; }
  h1{ font-size:18px; font-weight:800; letter-spacing:.04em; margin:0; }
  p{ font-size:13.5px; color:#9a9aa2; line-height:1.5; margin:0; }
  .dot{ width:6px; height:6px; border-radius:50%; background:#ffb020; display:inline-block; margin-right:6px; }
</style>
</head>
<body>
  <div class="box">
    <img src="/logo-dx.png" alt="DONSXD MT5 AI" />
    <h1>DONSXD MT5 AI</h1>
    <p><span class="dot"></span>Site en maintenance</p>
    <p>Le site est temporairement mis en pause. De retour très bientôt.</p>
  </div>
</body>
</html>`;

export function middleware() {
  if (process.env.SITE_PAUSED === "true") {
    return new NextResponse(MAINTENANCE_HTML, {
      status: 503,
      headers: { "content-type": "text/html; charset=utf-8", "Retry-After": "3600" },
    });
  }
  return NextResponse.next();
}

// Laisse passer les fichiers statiques (logo, favicon, vidéo d'intro...)
// pour que la page de maintenance elle-même puisse afficher le logo.
export const config = {
  matcher: [
    "/((?!_next/static|_next/image|favicon.ico|favicon-32.png|apple-touch-icon.png|logo-dx.png|intro.mp4).*)",
  ],
};
