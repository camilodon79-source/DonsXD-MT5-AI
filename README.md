# DONSXD MT5 AI

Application Forex — sélection de marché/timeframe, analyse technique automatisée
via **Twelve Data**, signal BUY/SELL/NO SIGNAL avec score de confiance, et
vérification automatique WIN/LOSS. Interface noir & blanc, vert = BUY, rouge = SELL.

Projet indépendant de `DONSXD POCKET-OPTION AI` — logique d'analyse différente,
architecture séparée (frontend Next.js + API routes qui font office de backend).

## ⚠️ Avant tout — sécurité de la clé API

Une clé Twelve Data a été partagée en clair dans la conversation qui a servi à
générer ce projet. Traite-la comme compromise :

1. Va sur ton compte Twelve Data et **régénère une nouvelle clé**.
2. Ne mets JAMAIS la clé dans un fichier versionné (`lib/twelvedata.js` la lit
   uniquement via `process.env.TWELVE_DATA_API_KEY`, jamais en dur).
3. `.env.local` et `.env` sont déjà dans `.gitignore` — ne les retire pas.
4. Sur Vercel, ajoute la clé dans **Project → Settings → Environment Variables**,
   jamais dans le code.

Le frontend n'appelle jamais Twelve Data directement : tout passe par
`/api/markets`, `/api/analyze`, `/api/verify`, qui tournent côté serveur.

## Installation locale

```bash
npm install
cp .env.example .env.local
# édite .env.local et colle ta clé Twelve Data (nouvelle, régénérée)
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
dans **Environment Variables**, ajoute `TWELVE_DATA_API_KEY` → Deploy.
Next.js est détecté automatiquement, aucune configuration supplémentaire requise.

## Architecture

```
FRONTEND        pages/index.js + components/*        (sélection marché/timeframe, affichage)
BACKEND         pages/api/*.js                        (routes serverless Vercel)
TWELVE DATA     lib/twelvedata.js                      (seul point de contact avec l'API externe)
ANALYSIS ENGINE lib/indicators.js, priceAction.js,
                levels.js, engine.js                   (calcul du score et du signal)
SIGNAL ENGINE   pages/api/analyze.js                   (orchestration : fetch → engine → réponse)
RESULT ENGINE   pages/api/verify.js                    (compare prix d'entrée / prix actuel)
HISTORY         état client (localStorage) alimenté
                par le résultat de /api/verify
```

## Comment le moteur calcule un signal

`lib/engine.js` combine plusieurs familles d'indicateurs (aucune décision n'est
basée sur un seul indicateur) :

- **Tendance** — EMA 20/50/200, ADX (force de tendance)
- **Momentum** — RSI, MACD (ligne + histogramme), Stochastique
- **Structure** — détection HH/HL (haussière) ou LH/LL (baissière) via points
  pivots
- **Price action** — engulfing, pin bar, bougie d'impulsion sur la dernière
  bougie clôturée
- **Support/Résistance** — regroupement des points pivots en niveaux, bonus si
  le prix réagit près d'un niveau
- **Volatilité** — ATR / Bollinger Bands utilisés pour *pondérer* le score (pas
  pour donner une direction) : marché trop calme ou trop erratique → score réduit
- **Multi-timeframe** — confirmation optionnelle via une unité de temps
  supérieure quand disponible

Chaque famille distribue des points au camp BUY ou SELL. Le camp gagnant doit
dépasser un seuil minimum ET avoir une marge suffisante sur l'autre camp,
sinon la réponse est `NO SIGNAL`. Le détail du calcul (`breakdown`) est
retourné par `analyzeMarket()` pour du debug/logs côté serveur, mais n'est
volontairement pas affiché dans la carte de signal du frontend.

**Important :** c'est un système heuristique basé sur des règles d'analyse
technique classiques — pas un modèle statistiquement validé. Aucune fiabilité
ni performance n'est garantie. Avant tout usage avec de l'argent réel, teste
et backteste sérieusement la logique dans `lib/engine.js`, et ajuste les poids
selon tes propres résultats.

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
- Le plan **Free/Basic** de Twelve Data interdit l'usage commercial. Si ce
  projet est destiné à d'autres utilisateurs que toi (vente, mise à disposition
  publique), vérifie le tier nécessaire (Grow et au-dessus pour un usage
  commercial interne, Venture+ si tu affiches les données à tes propres
  clients — avec attribution obligatoire "Data provided by Twelve Data").
- Respecte les limites de requêtes de ton plan ; `/api/markets` est mis en
  cache 1h côté Vercel pour limiter les appels.

## Disclaimer

Cet outil ne constitue pas un conseil en investissement. Les signaux sont le
résultat d'un calcul automatisé basé sur des indicateurs techniques publics et
peuvent être faux. Toute décision de trading reste sous ta seule responsabilité.
