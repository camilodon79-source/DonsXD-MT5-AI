# Exness bridge — serveur de bougies MT5

Ce dossier est un **programme Python à part**, indépendant du site Next.js.
Il ne se déploie pas sur Vercel — il tourne en permanence sur ton **VPS
Windows**, connecté à ton compte Exness via MetaTrader 5, et expose une
petite API que le site interroge pour récupérer les bougies.

## Installation sur le VPS (une seule fois)

1. Installe **MetaTrader 5** sur le VPS, connecte-toi à ton compte Exness
   au moins une fois dans l'interface (pour que le terminal soit configuré).
   Utilise de préférence ton **mot de passe investisseur** (lecture seule) —
   ce serveur n'a besoin que de lire les prix, jamais de passer d'ordres.
2. Installe **Python 3.10+** sur le VPS (coche "Add to PATH" à l'installation).
3. Ouvre une invite de commande dans ce dossier et lance :
   ```
   pip install -r requirements.txt
   ```

## Configuration (variables d'environnement — jamais dans le code)

Sur Windows, dans l'invite de commande, avant de lancer le serveur :

```
set EXNESS_LOGIN=12345678
set EXNESS_PASSWORD=ton_mot_de_passe_investisseur
set EXNESS_SERVER=Exness-MT5Trial6
set BRIDGE_API_KEY=choisis-un-mot-de-passe-secret-different
```

(Pour que ça persiste après un redémarrage, utilise plutôt "Variables
d'environnement système" dans les paramètres Windows plutôt que `set`,
qui ne dure que le temps de la fenêtre ouverte.)

`BRIDGE_API_KEY` est un mot de passe que **tu inventes toi-même** — c'est
lui qui protège ton serveur pour que seul ton site puisse l'interroger.
Tu devras remettre cette même valeur dans les variables d'environnement
Vercel (`EXNESS_BRIDGE_API_KEY`) côté site.

## Lancer le serveur

```
python app.py
```

Tu dois voir `Connexion réussie à Exness MT5` s'afficher. Laisse cette
fenêtre ouverte — le serveur tourne tant qu'elle est ouverte.

## Tester

Depuis un navigateur sur le VPS lui-même :
```
http://localhost:5000/api/health
```
doit répondre `{"status": "ok"}`.

Pour tester la récupération de bougies (remplace `TA_CLE` par ta valeur
de `BRIDGE_API_KEY`) :
```
curl -H "X-Api-Key: TA_CLE" "http://localhost:5000/api/candles?symbol=EURUSD&timeframe=M15&count=5"
```

## Rendre ça accessible depuis Vercel (donc depuis internet)

`localhost` ne fonctionne que depuis le VPS lui-même. Pour que ton site
sur Vercel puisse l'appeler, il faut une adresse publique. Deux options,
du plus simple au plus solide :
1. Ouvrir le port 5000 sur le pare-feu du VPS et utiliser l'IP publique
   du VPS directement (`http://IP_DU_VPS:5000`) — simple pour tester,
   mais pas chiffré (HTTPS).
2. Mettre un nom de domaine + un reverse proxy (ex: Caddy ou nginx) devant,
   avec un certificat HTTPS gratuit (Let's Encrypt) — plus propre, à faire
   une fois que les tests de base fonctionnent.

On pourra voir cette étape ensemble une fois que le serveur tourne et
répond correctement en local sur le VPS.

## Pour que ça tourne 24h/24 (plus tard)

Une fois que tout est testé et validé, on pourra transformer ça en
service Windows (avec NSSM par exemple) pour qu'il redémarre tout seul
si le VPS reboote, au lieu de dépendre d'une fenêtre restée ouverte.
