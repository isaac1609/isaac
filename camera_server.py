#!/usr/bin/env python3
import base64
import json
import os
import re
import urllib.error
import urllib.request
from http.server import SimpleHTTPRequestHandler, ThreadingHTTPServer
from pathlib import Path

ROOT = Path(__file__).resolve().parent / "www"
PORT = int(os.environ.get("PORT", "4173"))
MODELS = [m.strip() for m in os.environ.get("GEMINI_MODELS", "gemini-2.5-flash-lite,gemini-2.5-flash").split(",") if m.strip()]

PROMPT = """Eres un asistente profesional de peluquería canina. Analiza la imagen del perro y recomienda una combinación de carita coreana, corte y coloración estética Dog Color. No afirmes una raza con certeza: usa un tipo aproximado y expresa incertidumbre si corresponde.

Reglas de caritas y manto: considera forma de cara, textura, volumen, largo y estado del manto. Si hay nudos severos o irritación visible, prioriza bienestar y no recomiendes coloración.

Reglas del PDF Dog Color: preparar con shampoo astringente o desengrasante, enjuagar y secar muy bien; no usar acondicionador antes. La aplicación es sobre pelo limpio y seco. Para pastel, dejar 10 minutos, enjuagar y secar. El color natural modifica el resultado: blanco = tonos más puros y vibrantes; crema = tonos más cálidos; oscuro = menor intensidad o poca visibilidad. Se puede mezclar color para crear tonos. Hacer prueba de piel y esperar 24 horas. No aplicar ante reacción, en cachorros menores de 6 meses, perros senior mayores de 12 años, antecedentes alérgicos, heridas, irritación o enfermedad de piel. Evitar ojos, nariz, boca, mucosas y zonas íntimas. Es solo para perros y uso profesional.

Devuelve SOLO JSON válido, sin markdown, con estas claves exactas:
{
  "breed_or_type": "estimación",
  "coat_type": "liso|ondulado|rizado|largo|mixto|no concluyente",
  "coat_base_color": "blanco|crema|oscuro|mixto|no concluyente",
  "coat_condition": "bueno|moderado|severo|no concluyente",
  "face_shape": "descripción breve",
  "recommended_face": "carita sugerida",
  "recommended_cut": "corte sugerido",
  "recommended_color": "color o mezcla sugerida; o 'no aplicar'",
  "color_result": "cómo se verá según el color base",
  "application_method": "brocha|spray|aerógrafo|algodón|esponja|no aplicar",
  "safety_status": "apto con prueba de piel|requiere revisión|no aplicar",
  "explanation": "explicación breve en español",
  "warnings": ["advertencias breves"],
  "tags": ["etiquetas"]
}
"""


def json_response(handler, status, payload):
    body = json.dumps(payload, ensure_ascii=False).encode("utf-8")
    handler.send_response(status)
    handler.send_header("Content-Type", "application/json; charset=utf-8")
    handler.send_header("Content-Length", str(len(body)))
    handler.send_header("Access-Control-Allow-Origin", "*")
    handler.end_headers()
    handler.wfile.write(body)


class Handler(SimpleHTTPRequestHandler):
    def __init__(self, *args, **kwargs):
        super().__init__(*args, directory=str(ROOT), **kwargs)

    def end_headers(self):
        self.send_header("Cache-Control", "no-store")
        super().end_headers()

    def do_OPTIONS(self):
        self.send_response(204)
        self.send_header("Access-Control-Allow-Origin", "*")
        self.send_header("Access-Control-Allow-Headers", "Content-Type")
        self.send_header("Access-Control-Allow-Methods", "POST, OPTIONS")
        self.end_headers()

    def do_POST(self):
        if self.path != "/api/analyze-dog":
            json_response(self, 404, {"error": "Ruta no encontrada"})
            return
        api_key = os.environ.get("GEMINI_API_KEY")
        if not api_key:
            json_response(self, 503, {"error": "Gemini no está configurado en el servidor. Define GEMINI_API_KEY como variable privada."})
            return
        try:
            length = int(self.headers.get("Content-Length", "0"))
            if length > 12 * 1024 * 1024:
                raise ValueError("La solicitud supera el límite permitido")
            data = json.loads(self.rfile.read(length))
            image = data.get("image", "")
            match = re.match(r"^data:(image/[a-zA-Z0-9.+-]+);base64,(.+)$", image, re.S)
            if not match:
                raise ValueError("La imagen debe enviarse como data URL")
            mime_type, encoded = match.groups()
            raw = base64.b64decode(encoded)
            if len(raw) > 8 * 1024 * 1024:
                raise ValueError("La imagen supera el límite de 8 MB")
            request_body = {
                "contents": [{"parts": [{"text": PROMPT}, {"inline_data": {"mime_type": mime_type, "data": base64.b64encode(raw).decode("ascii")}}]}],
                "generationConfig": {"temperature": 0.2, "responseMimeType": "application/json"}
            }
            last_error = None
            for model in MODELS:
                try:
                    req = urllib.request.Request(
                        f"https://generativelanguage.googleapis.com/v1beta/models/{model}:generateContent",
                        data=json.dumps(request_body).encode("utf-8"),
                        headers={"Content-Type": "application/json", "x-goog-api-key": api_key},
                        method="POST",
                    )
                    with urllib.request.urlopen(req, timeout=45) as response:
                        gemini = json.loads(response.read().decode("utf-8"))
                    text = gemini["candidates"][0]["content"]["parts"][0]["text"]
                    text = re.sub(r"^```(?:json)?\s*|\s*```$", "", text.strip(), flags=re.I)
                    result = json.loads(text)
                    json_response(self, 200, {"analysis": result, "model": model})
                    return
                except urllib.error.HTTPError as error:
                    last_error = error
                    if error.code not in (404, 429, 500, 502, 503, 504):
                        raise
            raise last_error or RuntimeError("No hay un modelo Gemini disponible")
        except urllib.error.HTTPError as error:
            detail = error.read().decode("utf-8", "replace")[:400]
            json_response(self, 502, {"error": "Gemini rechazó el análisis", "detail": detail})
        except Exception as error:
            json_response(self, 400, {"error": str(error)})


if __name__ == "__main__":
    ThreadingHTTPServer(("0.0.0.0", PORT), Handler).serve_forever()
