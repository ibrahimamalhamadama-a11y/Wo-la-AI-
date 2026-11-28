"""Service de génération d'images : API distante + repli artistique local (Pillow)."""
import hashlib
import io
import random
import time
import uuid
from urllib.parse import quote

import requests
from PIL import Image, ImageDraw, ImageFilter

from config import Config

STYLES = {
    "libre": "",
    "photo": ", ultra realistic photography, 85mm, cinematic lighting, high detail",
    "anime": ", anime style, vibrant colors, detailed illustration, studio quality",
    "3d": ", 3d render, octane, soft studio light, glossy, trending on artstation",
    "neon": ", neon cyberpunk, glowing lights, synthwave palette, night city",
    "aquarelle": ", watercolor painting, soft gradients, paper texture, delicate",
    "afrofuturiste": ", afrofuturism, vivid gold and violet colors, futuristic african patterns",
}

SIZES = {
    "carre": (1024, 1024),
    "paysage": (1280, 720),
    "portrait": (720, 1280),
}


def generate(prompt: str, style: str = "libre", size: str = "carre") -> dict:
    width, height = SIZES.get(size, SIZES["carre"])
    full_prompt = prompt + STYLES.get(style, "")
    seed = random.randint(1, 999_999)
    name = f"{int(time.time())}_{uuid.uuid4().hex[:8]}"

    try:
        url = f"{Config.IMAGE_API_URL}/{quote(full_prompt)}"
        params = {"width": width, "height": height, "seed": seed,
                  "model": Config.IMAGE_MODEL, "nologo": "true"}
        r = requests.get(url, params=params, timeout=120)
        r.raise_for_status()
        Image.open(io.BytesIO(r.content)).verify()  # s'assure que c'est bien une image
        img = Image.open(io.BytesIO(r.content)).convert("RGB")
        mode = "online"
    except Exception:
        img = _fallback_art(prompt, width, height)
        mode = "offline"

    filename = f"{name}.jpg"
    img.save(Config.GENERATED_DIR / filename, "JPEG", quality=92)
    (Config.GENERATED_DIR / f"{name}.txt").write_text(prompt, encoding="utf-8")
    return {"url": f"/static/generated/{filename}", "name": filename,
            "prompt": prompt, "mode": mode}


def _fallback_art(prompt: str, w: int, h: int) -> Image.Image:
    """Art abstrait déterministe (dégradé + orbes floutés) quand l'API est injoignable."""
    rnd = random.Random(int(hashlib.sha256(prompt.encode()).hexdigest(), 16))

    def color():
        return (rnd.randint(40, 255), rnd.randint(20, 220), rnd.randint(90, 255))

    top, bottom = color(), color()
    grad = Image.new("RGB", (1, h))
    for y in range(h):
        t = y / h
        grad.putpixel((0, y), tuple(int(top[i] * (1 - t) + bottom[i] * t) for i in range(3)))
    base = grad.resize((w, h))
    layer = Image.new("RGB", (w, h), (0, 0, 0))
    d = ImageDraw.Draw(layer)
    for _ in range(9):
        r = rnd.randint(w // 8, w // 3)
        x, y = rnd.randint(0, w), rnd.randint(0, h)
        d.ellipse((x - r, y - r, x + r, y + r), fill=color())
    layer = layer.filter(ImageFilter.GaussianBlur(w // 12))
    return Image.blend(base, layer, 0.65)


def list_gallery(limit: int = 60) -> list[dict]:
    items = []
    for f in sorted(Config.GENERATED_DIR.glob("*.jpg"), reverse=True)[:limit]:
        txt = f.with_suffix(".txt")
        prompt = txt.read_text(encoding="utf-8") if txt.exists() else ""
        items.append({"url": f"/static/generated/{f.name}", "name": f.name, "prompt": prompt})
    return items


def delete(name: str) -> bool:
    f = (Config.GENERATED_DIR / name).resolve()
    if f.parent != Config.GENERATED_DIR.resolve() or f.suffix != ".jpg" or not f.exists():
        return False
    f.unlink()
    f.with_suffix(".txt").unlink(missing_ok=True)
    return True
