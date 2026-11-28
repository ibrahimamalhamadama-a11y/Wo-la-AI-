"""Woïla AI — serveur Flask : discussion + génération d'images."""
import time
from collections import defaultdict, deque

from flask import Flask, jsonify, render_template, request

from config import Config
from services import chat as chat_service
from services import image as image_service

app = Flask(__name__)
app.config.from_object(Config)
Config.GENERATED_DIR.mkdir(parents=True, exist_ok=True)

_hits: dict[str, deque] = defaultdict(deque)


def rate_limited() -> bool:
    """Limiteur simple en mémoire : N requêtes IA par minute et par IP."""
    now, q = time.time(), _hits[request.remote_addr or "?"]
    while q and now - q[0] > 60:
        q.popleft()
    if len(q) >= Config.RATE_LIMIT_PER_MIN:
        return True
    q.append(now)
    return False


@app.get("/")
def index():
    return render_template("index.html")


@app.get("/api/health")
def health():
    return jsonify(status="ok", app="Woïla AI")


@app.post("/api/chat")
def api_chat():
    if rate_limited():
        return jsonify(error="Trop de requêtes, patientez un instant."), 429
    data = request.get_json(silent=True) or {}
    msgs = []
    for m in (data.get("messages") or [])[-Config.MAX_HISTORY:]:
        role, content = m.get("role"), str(m.get("content", "")).strip()
        if role in ("user", "assistant") and content:
            msgs.append({"role": role, "content": content[: Config.MAX_MESSAGE_CHARS]})
    if not msgs or msgs[-1]["role"] != "user":
        return jsonify(error="Message vide."), 400
    return jsonify(chat_service.ask(msgs))


@app.post("/api/image")
def api_image():
    if rate_limited():
        return jsonify(error="Trop de requêtes, patientez un instant."), 429
    data = request.get_json(silent=True) or {}
    prompt = str(data.get("prompt", "")).strip()[: Config.MAX_PROMPT_CHARS]
    if len(prompt) < 3:
        return jsonify(error="Décrivez l'image (3 caractères minimum)."), 400
    result = image_service.generate(prompt, data.get("style", "libre"), data.get("size", "carre"))
    return jsonify(result)


@app.get("/api/gallery")
def api_gallery():
    return jsonify(items=image_service.list_gallery())


@app.delete("/api/gallery/<name>")
def api_gallery_delete(name):
    ok = image_service.delete(name)
    return (jsonify(deleted=True), 200) if ok else (jsonify(error="Introuvable"), 404)


if __name__ == "__main__":
    app.run(host="0.0.0.0", port=Config.PORT, debug=Config.DEBUG)
