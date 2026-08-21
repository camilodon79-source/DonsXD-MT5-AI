# DONSXD MT5 AI

Application Forex — sélection de marché/timeframe, analyse technique automatisée
via **Twelve Data**, signal BUY/SELL/NO TRADE, et vérification automatique
WIN/LOSS. Interface noir & blanc, vert = BUY, rouge = SELL.

Le moteur d'analyse (`lib/engine.js` + `lib/smc.js` + `lib/zones.js`) est un
portage fidèle de la logique de l'ancien bot Telegram **DONSXD TRADE BOT** :
indicateurs classiques, Smart Money Concepts, zones/niveaux, scoring BUY/SELL,
filtre ADX, filtre multi-timeframe, et une couche de validation **Gemini**.
Voir "Comment le moteur calcule un signal" plus bas pour le détail complet.

Projet indépendant de `DONSXD POCKET-OPTION AI` — logique d'analyse différente,
architecture séparée (frontend Next.js + API routes qui font office de backend).

## ⚠️ Avant tout — sécurité des clés API

Une clé Twelve Data a été partagée en clair dans la conversation qui a servi à
générer ce projet. Traite-la comme compromise :

1. Va sur ton compte Twelve Data et **régénère une nouvelle clé**.
2. Ne mets JAMAIS une clé dans un fichier versionné (`lib/twelvedata.js` et
   `lib/gemini.js` les lisent uniquement via `process.env.*`, jamais en dur).
3. `.env.local` et `.env` sont déjà dans `.gitignore` — ne les retire pas.
4. Sur Vercel, ajoute les clés dans **Project → Settings → Environment Variables**,
   jamais dans le code.

Même règle pour la nouvelle clé **Gemini** (`GEMINI_API_KEY`) que tu vas
fournir : elle ne doit exister que côté serveur, jamais dans le frontend.

Le frontend n'appelle jamais Twelve Data ou Gemini directement : tout passe
par `/api/markets`, `/api/analyze`, `/api/verify`, qui tournent côté serveur.

## Installation locale

```bash
npm install
cp .env.example .env.local
# édite .env.local : colle ta clé Twelve Data (nouvelle, régénérée)
# et ta clé Gemini (GEMINI_API_KEY)
npm run dev
```

Ouvre http://localhost:3000

## Déploiement GitHub → Vercel

```bash
git init
git add .
git commit -m "DONSXD MT5 AI"
git branch -M main
git remote add origin <url-de-ton-repo-github>
git push -u origin main
```

Puis sur [vercel.com](https://vercel.com) : **New Project** → importer le repo →
dans **Environment Variables**, ajoute `TWELVE_DATA_API_KEY` et `GEMINI_API_KEY`
→ Deploy. Next.js est détecté automatiquement, aucune configuration
supplémentaire requise.

Si tu as déjà déployé une fois et que tu ajoutes seulement `GEMINI_API_KEY`
après coup : **Settings → Environment Variables → Add**, puis va dans
**Deployments** et relance un déploiement (les nouvelles variables ne
s'appliquent pas rétroactivement à un déploiement déjà construit).

## Architecture

```
FRONTEND        pages/index.js + components/*        (sélection marché/timeframe, affichage)
BACKEND         pages/api/*.js                        (routes serverless Vercel)
TWELVE DATA     lib/twelvedata.js                      (seul point de contact avec l'API externe)
INDICATEURS     lib/indicators.js                      (EMA, RSI, MACD, Bollinger, StochRSI, ADX, ATR)
SMC             lib/smc.js                             (BOS, CHoCH, Order Blocks, Liquidity Sweep)
ZONES/NIVEAUX   lib/zones.js                            (FVG, Supply/Demand, Pivots, VWAP, Volume Profile)
PRICE ACTION    lib/priceAction.js, levels.js           (swings, structure, support/résistance)
SCORING ENGINE  lib/engine.js                           (score BUY/SELL, filtre ADX, score minimum)
HTF             lib/htf.js                              (correspondance timeframe supérieur + tendance)
GEMINI          lib/gemini.js                           (couche de validation, jamais bloquante si down)
SIGNAL ENGINE   pages/api/analyze.js                   (orchestration complète, voir ci-dessous)
RESULT ENGINE   pages/api/verify.js                    (compare prix d'entrée / prix actuel)
HISTORY         état client (localStorage) alimenté
                par le résultat de /api/verify
```

## Comment le moteur calcule un signal

Portage fidèle du bot Telegram **DONSXD TRADE BOT**. Pipeline exact, exécuté
dans `pages/api/analyze.js` :

```
250 bougies Twelve Data
  → indicateurs classiques (poids 1) : EMA 50/200, RSI 14, MACD 12/26/9,
    Bollinger 20/2, Stochastic RSI 14/3/3, Support/Résistance (30 bougies)
  → Smart Money Concepts (poids 2) : BOS, CHoCH, Order Blocks, Liquidity Sweep
  → Zones/niveaux (poids 1) : FVG, Supply/Demand, Pivot Points, VWAP, Volume Profile
  → score_buy vs score_sell → direction candidate (égalité = NO TRADE)
  → filtre ADX(14) >= 18 (sinon NO TRADE : "Marché sans tendance claire")
  → score minimum 3 points (sinon NO TRADE : "Score de confirmation insuffisant")
  → filtre multi-timeframe (M1→M15, M5→H1, M15→H1, M30→H1, H1→H1 ;
    contradiction = NO TRADE)
  → validation Gemini (confirme, bloque en NO TRADE si désaccord, ou est
    ignorée si indisponible/erreur — le signal technique est alors conservé)
  → BUY / SELL / NO TRADE
```

Chaque indicateur vote BUY, SELL, ou ne vote pas (conditions non réunies) —
aucune décision n'est basée sur un seul indicateur. Le détail complet des
votes (`confirmations`) est retourné par l'API et affiché dans le panneau
"Score breakdown" du frontend, y compris quand le résultat est NO TRADE.

**Important :** c'est un système heuristique basé sur des règles d'analyse
technique classiques — pas un modèle statistiquement validé. Aucune fiabilité
ni performance n'est garantie. Le score affiché représente la force des
confirmations techniques, pas un taux de réussite réel.

## Vérification automatique du résultat

Quand un signal BUY/SELL est émis, le frontend démarre un compte à rebours égal
au timeframe choisi. À zéro, il appelle `/api/verify` qui récupère le prix
actuel via Twelve Data et compare avec le prix d'entrée pour déterminer
WIN/LOSS, puis met à jour l'historique.

**Limite connue :** cette vérification est déclenchée par le navigateur — elle
fonctionne tant que l'onglet reste ouvert. Pour une vérification garantie même
onglet fermé (persistance serveur), il faudrait ajouter une base de données
(Vercel KV/Postgres) + un Vercel Cron Job qui reprend les signaux en attente.
Non inclus dans cette V1 pour rester simple à déployer, mais l'architecture
(signal engine / result engine séparés) est prête pour cette évolution.

## Twelve Data — plan et limites

- Les intervalles utilisés (`1min`, `5min`, `15min`, `30min`, `1h`) sont tous
  supportés par l'API Twelve Data standard.
- Chaque analyse récupère **250 bougies** sur le timeframe choisi, **+ 250
  bougies supplémentaires sur le timeframe supérieur** pour le filtre HTF —
  sauf en H1, où le timeframe supérieur est H1 lui-même et les mêmes données
  sont réutilisées (pas de double appel). Une analyse consomme donc 1 ou 2
  requêtes `/time_series` selon le timeframe.
- Le plan **Free/Basic** de Twelve Data interdit l'usage commercial. Si ce
  projet est destiné à d'autres utilisateurs que toi (vente, mise à disposition
  publique), vérifie le tier nécessaire (Grow et au-dessus pour un usage
  commercial interne, Venture+ si tu affiches les données à tes propres
  clients — avec attribution obligatoire "Data provided by Twelve Data").
- Respecte les limites de requêtes de ton plan ; `/api/markets` est mis en
  cache 1h côté Vercel pour limiter les appels.

## Gemini — plan et limites

- `lib/gemini.js` utilise le modèle `gemini-2.5-flash` par défaut (modifiable
  sans toucher au code via la variable optionnelle `GEMINI_MODEL`). La
  gamme de modèles Gemini évolue régulièrement ; si l'appel commence à
  renvoyer une erreur 404, vérifie la liste des modèles disponibles sur
  [ai.google.dev/gemini-api/docs/models](https://ai.google.dev/gemini-api/docs/models).
- Timeout de 8 secondes : au-delà, ou en cas d'erreur/clé manquante, l'appel
  est traité comme indisponible et **le signal technique est conservé tel
  quel** (spec section 11 — Gemini ne fait jamais planter ni bloquer
  arbitrairement une analyse).
- Gemini n'est appelé que lorsqu'un signal BUY/SELL technique a déjà passé
  tous les filtres (ADX, score minimum, HTF) — pas à chaque analyse.

## Disclaimer

Cet outil ne constitue pas un conseil en investissement. Les signaux sont le
résultat d'un calcul automatisé basé sur des indicateurs techniques publics et
peuvent être faux. Toute décision de trading reste sous ta seule responsabilité.
