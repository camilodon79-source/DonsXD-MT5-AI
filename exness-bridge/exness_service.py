"""
Connexion a MetaTrader 5 (Exness) et recuperation des bougies.
Ce fichier tourne UNIQUEMENT sur le VPS Windows, jamais sur Vercel.
"""
import MetaTrader5 as mt5
import pandas as pd
import time

TIMEFRAME_MAP = {
    "M1": mt5.TIMEFRAME_M1,
    "M5": mt5.TIMEFRAME_M5,
    "M15": mt5.TIMEFRAME_M15,
    "M30": mt5.TIMEFRAME_M30,
    "H1": mt5.TIMEFRAME_H1,
    "H4": mt5.TIMEFRAME_H4,
    "D1": mt5.TIMEFRAME_D1,
}


def connect_mt5(login, password, server):
    """Initialise le terminal MT5 et se connecte au compte Exness.
    A appeler une fois au demarrage du serveur."""
    if not mt5.initialize():
        return False, f"Erreur d'initialisation MT5 : {mt5.last_error()}"
    authorized = mt5.login(login, password=password, server=server)
    if not authorized:
        return False, f"Echec de connexion Exness : {mt5.last_error()}"
    return True, "Connexion reussie a Exness MT5"


def ensure_connected(login, password, server):
    """MT5 peut se deconnecter tout seul (perte reseau, redemarrage du
    terminal, etc.). On verifie et on se reconnecte si besoin avant
    chaque requete, plutot que de ne se connecter qu'au demarrage."""
    info = mt5.terminal_info()
    if info is not None and info.connected:
        return True
    ok, _ = connect_mt5(login, password, server)
    return ok


def get_candles(symbol, timeframe_str="M15", count=250):
    """Retourne les `count` dernieres bougies pour `symbol`, dans
    l'ordre chronologique (la plus ancienne en premier), sous la forme
    attendue par le site : time / open / high / low / close / volume."""
    tf = TIMEFRAME_MAP.get(timeframe_str.upper())
    if tf is None:
        return None, f"Timeframe inconnu : {timeframe_str}"

    # S'assurer que le symbole est visible dans le Market Watch MT5,
    # sinon copy_rates_from_pos renvoie None meme si le symbole existe.
    if not mt5.symbol_select(symbol, True):
        return None, f"Symbole introuvable ou indisponible chez ce broker : {symbol}"

    # Si c'est la premiere fois qu'on demande ce symbole/timeframe, MT5
    # peut ne pas avoir encore fini de charger l'historique depuis le
    # serveur du broker et renvoyer moins de bougies que demande, sans
    # erreur. On retente quelques fois en laissant le temps a MT5 de
    # rattraper l'historique avant d'abandonner.
    rates = None
    for attempt in range(4):
        rates = mt5.copy_rates_from_pos(symbol, tf, 0, count)
        if rates is not None and len(rates) >= count:
            break
        time.sleep(1.2)

    if rates is None or len(rates) == 0:
        return None, f"Aucune donnee renvoyee par MT5 pour {symbol} ({timeframe_str})"

    if len(rates) < count:
        print(
            f"[avertissement] {symbol} {timeframe_str} : seulement {len(rates)}/{count} bougies "
            "disponibles apres plusieurs tentatives. Ouvre ce graphique manuellement dans MT5 "
            "et augmente le nombre max. de barres dans Outils > Options > Graphiques."
        )

    df = pd.DataFrame(rates)
    df["time"] = pd.to_datetime(df["time"], unit="s").dt.strftime("%Y-%m-%dT%H:%M:%S")
    df = df.rename(columns={"tick_volume": "volume"})
    return df[["time", "open", "high", "low", "close", "volume"]].to_dict(orient="records"), None
