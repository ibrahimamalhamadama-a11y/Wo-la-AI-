"""Service de discussion : appelle une API compatible OpenAI."""
import requests
from config import Config

SYSTEM_PROMPT = (
    "Tu es Woïla AI, une intelligence artificielle moderne, chaleureuse et précise. "
    "Réponds par défaut en français, sauf si l'utilisateur écrit dans une autre langue. "
    "Sois claire et concise. Utilise du Markdown (listes, **gras**, blocs de code) quand c'est utile. "
    "Si l'utilisateur veut une image, invite-le à utiliser l'onglet « Images »."
)


def ask(messages: list[dict]) -> dict:
    """Retourne {"reply": str, "mode": "online"|"offline"}."""
    payload = {
        "model": Config.CHAT_MODEL,
        "messages": [{"role": "system", "content": SYSTEM_PROMPT}] + messages,
        "temperature": 0.7,
    }
    headers = {"Content-Type": "application/json"}
    if Config.CHAT_API_KEY:
        headers["Authorization"] = f"Bearer {Config.CHAT_API_KEY}"
    try:
        r = requests.post(Config.CHAT_API_URL, json=payload, headers=headers, timeout=60)
        r.raise_for_status()
        text = r.json()["choices"][0]["message"]["content"].strip()
        if not text:
            raise ValueError("réponse vide")
        return {"reply": text, "mode": "online"}
    except Exception as exc:  # réseau, quota, format inattendu…
        return {"reply": _offline_reply(messages, exc), "mode": "offline"}


def _offline_reply(messages: list[dict], exc: Exception) -> str:
    last = messages[-1]["content"] if messages else ""
    return (
        "Je ne parviens pas à joindre mon moteur de langage pour le moment "
        "(vérifiez votre connexion ou la configuration `CHAT_API_URL` dans `.env`).\n\n"
        f"Votre message : « {last[:120]} »\n\n"
        f"Détail technique : `{type(exc).__name__}`"
    )
