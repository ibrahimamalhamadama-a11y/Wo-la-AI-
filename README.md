# Woïla AI

Intelligence artificielle qui **discute** et **génère des images**.
Backend Python (Flask) · Front moderne animé (HTML/CSS/JS, thème clair/sombre).

## Installation (Windows / Linux / macOS)

```bash
python -m venv venv
venv\Scripts\activate          # Linux/macOS : source venv/bin/activate
pip install -r requirements.txt
copy .env.example .env         # Linux/macOS : cp .env.example .env
python app.py
```

Ouvrez ensuite http://localhost:5000

Raccourcis : `run.bat` (Windows) ou `./run.sh` (Linux/macOS) font tout automatiquement.

## Fonctionnalités

- Discussion avec historique, rendu Markdown, blocs de code copiables, effet machine à écrire
- Génération d'images : 7 styles, 3 formats, galerie, téléchargement, suppression
- Repli hors-ligne : si l'API est injoignable, une œuvre abstraite est générée localement (Pillow)
- Limiteur de requêtes par IP, validation des entrées, anti-traversée de chemin

## Configuration (.env)

| Variable | Rôle |
|---|---|
| CHAT_API_URL / CHAT_API_KEY / CHAT_MODEL | API de chat compatible OpenAI (Pollinations par défaut, sans clé) |
| IMAGE_API_URL / IMAGE_MODEL | Service de génération d'images |
| RATE_LIMIT_PER_MIN | Requêtes IA max par minute et par IP |

## API

| Méthode | Route | Description |
|---|---|---|
| POST | /api/chat | `{messages:[{role,content}]}` → `{reply, mode}` |
| POST | /api/image | `{prompt, style, size}` → `{url, name, prompt, mode}` |
| GET | /api/gallery | Liste des images |
| DELETE | /api/gallery/<nom> | Supprime une image |
| GET | /api/health | Vérification |
