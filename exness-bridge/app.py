"""
Petit serveur qui expose les bougies Exness/MT5 a ton site.
A lancer sur le VPS Windows (jamais sur Vercel).

Variables d'environnement necessaires (a definir sur le VPS, jamais
ecrites en dur dans ce fichier) :
  EXNESS_LOGIN     -> numero de compte Exness (ex: 12345678)
  EXNESS_PASSWORD  -> mot de passe INVESTISSEUR (lecture seule) du compte
  EXNESS_SERVER    -> nom exact du serveur (ex: Exness-MT5Trial6)
  BRIDGE_API_KEY   -> un mot de passe secret que TU inventes, pour que
                       seul ton site Vercel puisse interroger ce serveur
"""
import os
from flask import Flask, jsonify, request
from flask_cors import CORS
import exness_service as exness

app = Flask(__name__)
CORS(app)

EXNESS_LOGIN = int(os.environ.get("EXNESS_LOGIN", "0"))
EXNESS_PASSWORD = os.environ.get("EXNESS_PASSWORD", "")
EXNESS_SERVER = os.environ.get("EXNESS_SERVER", "")
BRIDGE_API_KEY = os.environ.get("BRIDGE_API_KEY", "")


def check_auth():
    """Verifie que la requete porte bien le bon mot de passe secret,
    envoye par le site via l'en-tete X-Api-Key. Sans BRIDGE_API_KEY
    configure, le serveur refuse de demarrer (voir plus bas) -
    on ne veut jamais d'un serveur de bougies ouvert a tout le monde."""
    return request.headers.get("X-Api-Key") == BRIDGE_API_KEY


@app.route("/api/health", methods=["GET"])
def health():
    """Sert juste a verifier rapidement, depuis un navigateur ou
    curl, que le serveur tourne et que MT5 est bien connecte."""
    connected = exness.ensure_connected(EXNESS_LOGIN, EXNESS_PASSWORD, EXNESS_SERVER)
    return jsonify({"status": "ok" if connected else "mt5_disconnected"})


@app.route("/api/candles", methods=["GET"])
def fetch_candles():
    if not check_auth():
        return jsonify({"status": "error", "message": "Unauthorized"}), 401

    symbol = request.args.get("symbol", "EURUSD")
    timeframe = request.args.get("timeframe", "M15")
    count = int(request.args.get("count", 250))

    if not exness.ensure_connected(EXNESS_LOGIN, EXNESS_PASSWORD, EXNESS_SERVER):
        return jsonify({"status": "error", "message": "MT5 non connecte"}), 503

    data, error = exness.get_candles(symbol, timeframe, count)
    if data is None:
        return jsonify({"status": "error", "message": error}), 400
    return jsonify({"status": "success", "symbol": symbol, "timeframe": timeframe, "data": data})


if __name__ == "__main__":
    if not BRIDGE_API_KEY:
        raise SystemExit(
            "BRIDGE_API_KEY n'est pas definie. Choisis un mot de passe secret et "
            "definis-le comme variable d'environnement avant de relancer ce serveur."
        )

    success, msg = exness.connect_mt5(EXNESS_LOGIN, EXNESS_PASSWORD, EXNESS_SERVER)
    print(msg)
    # debug=False : le mode debug de Flask permet d'executer du code
    # arbitraire si jamais ce serveur est exposé publiquement - jamais
    # activer ca sur un serveur accessible depuis internet.
    app.run(host="0.0.0.0", port=5000, debug=False)
