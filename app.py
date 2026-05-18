import os
import json
import uuid
import time
import base64
import sqlite3
import threading
import requests as http_requests
from queue import Queue
from datetime import datetime

from flask import Flask, request, jsonify, send_from_directory, Response, stream_with_context

app = Flask(__name__, template_folder="templates", static_folder="static")

BASE_DIR = os.path.dirname(os.path.abspath(__file__))
UPLOAD_DIR = os.path.join(BASE_DIR, "uploads")
OUTPUT_DIR = os.path.join(BASE_DIR, "output")
DB_PATH = os.path.join(BASE_DIR, "photo_seeder.db")
SETTINGS_PATH = os.path.join(BASE_DIR, "settings.json")

OPENROUTER_API_URL = "https://openrouter.ai/api/v1/chat/completions"
OPENROUTER_MODELS_URL = "https://openrouter.ai/api/v1/models"

os.makedirs(UPLOAD_DIR, exist_ok=True)
os.makedirs(OUTPUT_DIR, exist_ok=True)

# SSE clients
sse_clients: list[Queue] = []
generation_running = False

# Cache for models list (avoid hammering the API)
_models_cache = {"data": None, "fetched_at": 0}
MODELS_CACHE_TTL = 300  # 5 minutes


# ---------------------------------------------------------------------------
# Database
# ---------------------------------------------------------------------------

def get_db():
    conn = sqlite3.connect(DB_PATH)
    conn.row_factory = sqlite3.Row
    conn.execute("PRAGMA journal_mode=WAL")
    return conn


def init_db():
    conn = get_db()
    conn.executescript("""
        CREATE TABLE IF NOT EXISTS app_config (
            key TEXT PRIMARY KEY,
            value TEXT
        );
        CREATE TABLE IF NOT EXISTS photo_sets (
            id TEXT PRIMARY KEY,
            reference_image_filename TEXT,
            reference_image_path TEXT,
            model TEXT,
            size TEXT,
            photos_requested INTEGER,
            photos_completed INTEGER DEFAULT 0,
            photos_failed INTEGER DEFAULT 0,
            created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP
        );
        CREATE TABLE IF NOT EXISTS photos (
            id TEXT PRIMARY KEY,
            set_id TEXT REFERENCES photo_sets(id),
            setting_id TEXT,
            setting_name TEXT,
            setting_category TEXT,
            output_path TEXT,
            prompt_used TEXT,
            status TEXT,
            error_message TEXT,
            created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP
        );
    """)
    conn.commit()
    conn.close()


init_db()


def get_config(key, default=None):
    conn = get_db()
    row = conn.execute("SELECT value FROM app_config WHERE key = ?", (key,)).fetchone()
    conn.close()
    return row["value"] if row else default


def set_config(key, value):
    conn = get_db()
    conn.execute(
        "INSERT INTO app_config (key, value) VALUES (?, ?) ON CONFLICT(key) DO UPDATE SET value = ?",
        (key, value, value),
    )
    conn.commit()
    conn.close()


# ---------------------------------------------------------------------------
# SSE helpers
# ---------------------------------------------------------------------------

def broadcast_sse(event_type: str, data: dict):
    msg = f"event: {event_type}\ndata: {json.dumps(data)}\n\n"
    dead = []
    for q in sse_clients:
        try:
            q.put_nowait(msg)
        except Exception:
            dead.append(q)
    for q in dead:
        if q in sse_clients:
            sse_clients.remove(q)


# ---------------------------------------------------------------------------
# Scene settings
# ---------------------------------------------------------------------------

def load_settings():
    with open(SETTINGS_PATH, "r") as f:
        return json.load(f)


# ---------------------------------------------------------------------------
# Routes — Pages
# ---------------------------------------------------------------------------

@app.route("/")
def index():
    return send_from_directory("templates", "index.html")


# ---------------------------------------------------------------------------
# Routes — Config (API key, selected model)
# ---------------------------------------------------------------------------

@app.route("/api/config", methods=["GET"])
def api_config_get():
    api_key = get_config("openrouter_api_key", "")
    selected_model = get_config("selected_model", "")
    # Mask the API key for display (show last 6 chars)
    masked = ""
    if api_key:
        masked = "•" * max(0, len(api_key) - 6) + api_key[-6:] if len(api_key) > 6 else api_key
    return jsonify({
        "api_key_set": bool(api_key),
        "api_key_masked": masked,
        "selected_model": selected_model,
    })


@app.route("/api/config", methods=["POST"])
def api_config_set():
    body = request.json
    if "api_key" in body:
        set_config("openrouter_api_key", body["api_key"].strip())
    if "selected_model" in body:
        set_config("selected_model", body["selected_model"])
    return jsonify({"status": "ok"})


# ---------------------------------------------------------------------------
# Routes — Models (proxy to OpenRouter)
# ---------------------------------------------------------------------------

@app.route("/api/models")
def api_models():
    api_key = get_config("openrouter_api_key", "")
    if not api_key:
        return jsonify({"error": "API key not configured", "models": []}), 400

    now = time.time()
    if _models_cache["data"] and (now - _models_cache["fetched_at"]) < MODELS_CACHE_TTL:
        return jsonify({"models": _models_cache["data"]})

    try:
        resp = http_requests.get(
            OPENROUTER_MODELS_URL,
            headers={"Authorization": f"Bearer {api_key}"},
            timeout=15,
        )
        resp.raise_for_status()
        all_models = resp.json().get("data", [])

        # Normalize into a simpler structure for the frontend
        models = []
        for m in all_models:
            arch = m.get("architecture", {})
            input_mods = arch.get("input_modalities", [])
            output_mods = arch.get("output_modalities", [])
            pricing = m.get("pricing", {})

            models.append({
                "id": m["id"],
                "name": m.get("name", m["id"]),
                "input_modalities": input_mods,
                "output_modalities": output_mods,
                "supports_vision": "image" in input_mods,
                "supports_image_output": "image" in output_mods,
                "context_length": m.get("context_length"),
                "pricing": {
                    "prompt": pricing.get("prompt", "0"),
                    "completion": pricing.get("completion", "0"),
                    "image": pricing.get("image", "0"),
                },
            })

        # Sort: image-output models first, then by name
        models.sort(key=lambda x: (not x["supports_image_output"], not x["supports_vision"], x["name"].lower()))

        _models_cache["data"] = models
        _models_cache["fetched_at"] = now

        return jsonify({"models": models})

    except http_requests.RequestException as e:
        return jsonify({"error": str(e), "models": []}), 502


# ---------------------------------------------------------------------------
# Routes — Scene settings
# ---------------------------------------------------------------------------

@app.route("/api/settings")
def api_settings():
    return jsonify(load_settings())


# ---------------------------------------------------------------------------
# Routes — Upload
# ---------------------------------------------------------------------------

@app.route("/api/upload", methods=["POST"])
def api_upload():
    if "files" not in request.files:
        return jsonify({"error": "No files provided"}), 400

    files = request.files.getlist("files")
    if len(files) > 20:
        return jsonify({"error": "Maximum 20 reference images allowed"}), 400

    saved = []
    for f in files:
        if not f.filename:
            continue
        ext = os.path.splitext(f.filename)[1].lower()
        if ext not in (".jpg", ".jpeg", ".png", ".webp"):
            continue
        safe_name = f"{uuid.uuid4().hex[:8]}_{f.filename}"
        path = os.path.join(UPLOAD_DIR, safe_name)
        f.save(path)
        saved.append({"filename": f.filename, "saved_as": safe_name})

    return jsonify({"uploaded": saved})


@app.route("/uploads/<path:filename>")
def serve_upload(filename):
    return send_from_directory(UPLOAD_DIR, filename)


@app.route("/output/<path:filepath>")
def serve_output(filepath):
    return send_from_directory(OUTPUT_DIR, filepath)


# ---------------------------------------------------------------------------
# Routes — Generate
# ---------------------------------------------------------------------------

@app.route("/api/generate", methods=["POST"])
def api_generate():
    global generation_running
    if generation_running:
        return jsonify({"error": "Generation already in progress"}), 409

    api_key = get_config("openrouter_api_key", "")
    if not api_key:
        return jsonify({"error": "API key not configured. Go to Settings."}), 400

    selected_model = get_config("selected_model", "")
    if not selected_model:
        return jsonify({"error": "No model selected. Go to Settings."}), 400

    body = request.json
    reference_images = body.get("reference_images", [])
    enabled_setting_ids = body.get("enabled_settings", [])
    photos_per_set = body.get("photos_per_set", 7)
    aspect_ratio = body.get("aspect_ratio", "1:1")

    if not reference_images:
        return jsonify({"error": "No reference images provided"}), 400

    all_settings = load_settings()
    enabled_settings = [s for s in all_settings if s["id"] in enabled_setting_ids]

    if not enabled_settings:
        return jsonify({"error": "No settings enabled"}), 400

    actual_per_set = min(photos_per_set, len(enabled_settings))

    generation_running = True
    thread = threading.Thread(
        target=run_generation,
        args=(api_key, selected_model, reference_images, enabled_settings,
              actual_per_set, aspect_ratio),
        daemon=True,
    )
    thread.start()

    return jsonify({
        "status": "started",
        "total_sets": len(reference_images),
        "photos_per_set": actual_per_set,
        "total_images": len(reference_images) * actual_per_set,
    })


# ---------------------------------------------------------------------------
# Routes — Progress SSE
# ---------------------------------------------------------------------------

@app.route("/api/progress")
def api_progress():
    def stream():
        q = Queue()
        sse_clients.append(q)
        try:
            yield "event: connected\ndata: {}\n\n"
            while True:
                msg = q.get()
                yield msg
                if "event: done" in msg or "event: error" in msg:
                    break
        except GeneratorExit:
            pass
        finally:
            if q in sse_clients:
                sse_clients.remove(q)

    return Response(
        stream_with_context(stream()),
        mimetype="text/event-stream",
        headers={
            "Cache-Control": "no-cache",
            "X-Accel-Buffering": "no",
            "Connection": "keep-alive",
        },
    )


# ---------------------------------------------------------------------------
# Routes — Results
# ---------------------------------------------------------------------------

@app.route("/api/results")
def api_results():
    conn = get_db()
    sets_rows = conn.execute(
        "SELECT * FROM photo_sets ORDER BY created_at DESC"
    ).fetchall()
    results = []
    for s in sets_rows:
        photos = conn.execute(
            "SELECT * FROM photos WHERE set_id = ? ORDER BY created_at",
            (s["id"],),
        ).fetchall()
        results.append({
            **dict(s),
            "photos": [dict(p) for p in photos],
        })
    conn.close()
    return jsonify(results)


# ---------------------------------------------------------------------------
# Generation logic (OpenRouter)
# ---------------------------------------------------------------------------

def call_openrouter(api_key, model, prompt, ref_image_path, aspect_ratio):
    """Call OpenRouter chat completions with a reference image + text prompt.
    Returns the path to the saved output image, or raises on failure.
    """
    # Read and encode reference image
    with open(ref_image_path, "rb") as f:
        img_bytes = f.read()

    b64_image = base64.b64encode(img_bytes).decode("utf-8")
    ext = os.path.splitext(ref_image_path)[1].lower().lstrip(".")
    mime_map = {"jpg": "jpeg", "jpeg": "jpeg", "png": "png", "webp": "webp"}
    mime = f"image/{mime_map.get(ext, 'jpeg')}"
    data_url = f"data:{mime};base64,{b64_image}"

    payload = {
        "model": model,
        "messages": [
            {
                "role": "user",
                "content": [
                    {"type": "text", "text": prompt},
                    {"type": "image_url", "image_url": {"url": data_url}},
                ],
            }
        ],
        "modalities": ["image", "text"],
    }

    if aspect_ratio and aspect_ratio != "auto":
        payload["image_config"] = {"aspect_ratio": aspect_ratio}

    headers = {
        "Authorization": f"Bearer {api_key}",
        "Content-Type": "application/json",
        "HTTP-Referer": "http://localhost:5000",
        "X-Title": "Photo Seeder",
    }

    resp = http_requests.post(OPENROUTER_API_URL, headers=headers, json=payload, timeout=120)
    resp.raise_for_status()
    result = resp.json()

    # Check for API-level errors
    if "error" in result:
        raise Exception(result["error"].get("message", str(result["error"])))

    message = result["choices"][0]["message"]
    images = message.get("images", [])

    if not images:
        raise Exception("Model returned no images. It may not support image generation.")

    # Extract base64 image data
    img_data_url = images[0]["image_url"]["url"]
    b64_data = img_data_url.split(",", 1)[1]
    return base64.b64decode(b64_data)


def run_generation(api_key, model, reference_images, enabled_settings,
                   photos_per_set, aspect_ratio):
    global generation_running
    import random

    total_sets = len(reference_images)
    total_completed = 0
    total_failed = 0

    broadcast_sse("start", {
        "total_sets": total_sets,
        "photos_per_set": photos_per_set,
        "total_images": total_sets * photos_per_set,
    })

    try:
        for set_idx, ref_img in enumerate(reference_images):
            set_id = uuid.uuid4().hex[:12]
            set_dir = os.path.join(OUTPUT_DIR, f"set_{set_id}")
            os.makedirs(set_dir, exist_ok=True)

            ref_path = os.path.join(UPLOAD_DIR, ref_img["saved_as"])

            conn = get_db()
            conn.execute(
                """INSERT INTO photo_sets
                   (id, reference_image_filename, reference_image_path, model, size, photos_requested)
                   VALUES (?, ?, ?, ?, ?, ?)""",
                (set_id, ref_img["filename"], ref_path, model, aspect_ratio, photos_per_set),
            )
            conn.commit()
            conn.close()

            selected_settings = random.sample(enabled_settings, photos_per_set)

            broadcast_sse("set_start", {
                "set_index": set_idx + 1,
                "total_sets": total_sets,
                "set_id": set_id,
                "reference_image": ref_img["filename"],
                "reference_thumb": ref_img["saved_as"],
            })

            set_completed = 0
            set_failed = 0

            for photo_idx, setting in enumerate(selected_settings):
                photo_id = uuid.uuid4().hex[:12]
                prompt = f"Realistic photo. {setting['prompt']}. Natural, authentic, high quality."
                output_filename = f"{photo_idx + 1}_{setting['id']}.png"
                output_path = os.path.join(f"set_{set_id}", output_filename)
                full_output_path = os.path.join(OUTPUT_DIR, output_path)

                broadcast_sse("photo_start", {
                    "set_index": set_idx + 1,
                    "photo_index": photo_idx + 1,
                    "photos_per_set": photos_per_set,
                    "setting_name": setting["name"],
                    "setting_id": setting["id"],
                })

                status = "failed"
                error_message = None
                max_retries = 3

                for attempt in range(max_retries):
                    try:
                        image_bytes = call_openrouter(
                            api_key, model, prompt, ref_path, aspect_ratio
                        )
                        with open(full_output_path, "wb") as out_f:
                            out_f.write(image_bytes)

                        status = "completed"
                        error_message = None
                        break

                    except Exception as e:
                        error_message = str(e)
                        if attempt < max_retries - 1:
                            broadcast_sse("photo_retry", {
                                "set_index": set_idx + 1,
                                "photo_index": photo_idx + 1,
                                "setting_name": setting["name"],
                                "attempt": attempt + 2,
                                "error": error_message,
                            })
                            time.sleep(2)

                conn = get_db()
                conn.execute(
                    """INSERT INTO photos
                       (id, set_id, setting_id, setting_name, setting_category,
                        output_path, prompt_used, status, error_message)
                       VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?)""",
                    (photo_id, set_id, setting["id"], setting["name"], setting["category"],
                     output_path, prompt, status, error_message),
                )

                if status == "completed":
                    set_completed += 1
                    total_completed += 1
                else:
                    set_failed += 1
                    total_failed += 1

                conn.execute(
                    "UPDATE photo_sets SET photos_completed = ?, photos_failed = ? WHERE id = ?",
                    (set_completed, set_failed, set_id),
                )
                conn.commit()
                conn.close()

                event = "photo_complete" if status == "completed" else "photo_failed"
                broadcast_sse(event, {
                    "set_index": set_idx + 1,
                    "photo_index": photo_idx + 1,
                    "photos_per_set": photos_per_set,
                    "setting_name": setting["name"],
                    "status": status,
                    "output_path": output_path if status == "completed" else None,
                    "error": error_message,
                    "total_completed": total_completed,
                    "total_failed": total_failed,
                })

            broadcast_sse("set_complete", {
                "set_index": set_idx + 1,
                "total_sets": total_sets,
                "set_id": set_id,
                "completed": set_completed,
                "failed": set_failed,
            })

        broadcast_sse("done", {
            "total_completed": total_completed,
            "total_failed": total_failed,
            "total_sets": total_sets,
        })

    except Exception as e:
        broadcast_sse("error", {"message": str(e)})

    finally:
        generation_running = False


# ---------------------------------------------------------------------------

if __name__ == "__main__":
    app.run(debug=True, port=5000, threaded=True)
