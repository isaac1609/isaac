const PROMPT = `Eres un asistente profesional de peluquería canina. Analiza la imagen del perro y recomienda una combinación de carita coreana, corte y coloración estética Dog Color. No afirmes una raza con certeza.

Reglas Dog Color: pelaje limpio y seco, sin acondicionador antes; pastel 10 minutos y luego enjuagar y secar; blanco muestra tonos más puros, crema tonos más cálidos, oscuro puede reducir la intensidad. Hacer prueba de piel y esperar 24 horas. No aplicar en cachorros menores de 6 meses, perros senior mayores de 12 años, alergias, heridas, irritación o enfermedad de piel. Evitar ojos, nariz, boca, mucosas y zonas íntimas. Si hay nudos severos o irritación, prioriza bienestar y responde no aplicar.

Devuelve SOLO JSON válido con: breed_or_type, coat_type, coat_base_color, coat_condition, face_shape, recommended_face, recommended_cut, recommended_color, color_result, application_method, safety_status, explanation, warnings, tags. Responde en español.`;

exports.handler = async (event) => {
  if (event.httpMethod === 'OPTIONS') return response('', 204);
  if (event.httpMethod !== 'POST') return response({ error: 'Método no permitido' }, 405);
  const apiKey = process.env.GEMINI_API_KEY;
  if (!apiKey) return response({ error: 'Gemini no está configurado en el servidor.' }, 503);
  try {
    const { image } = JSON.parse(event.body || '{}');
    const match = /^data:(image\/[\w.+-]+);base64,(.+)$/s.exec(image || '');
    if (!match) return response({ error: 'La imagen debe enviarse como data URL.' }, 400);
    const models = (process.env.GEMINI_MODELS || 'gemini-2.5-flash-lite,gemini-2.5-flash').split(',').map(x => x.trim()).filter(Boolean);
    let lastStatus = 0;
    for (const model of models) {
      const res = await fetch(`https://generativelanguage.googleapis.com/v1beta/models/${model}:generateContent`, {
        method: 'POST', headers: { 'Content-Type': 'application/json', 'x-goog-api-key': apiKey },
        body: JSON.stringify({ contents: [{ parts: [{ text: PROMPT }, { inline_data: { mime_type: match[1], data: match[2] } }] }], generationConfig: { temperature: 0.2, responseMimeType: 'application/json' } })
      });
      if ([404, 429, 500, 502, 503, 504].includes(res.status)) { lastStatus = res.status; continue; }
      if (!res.ok) return response({ error: 'Gemini rechazó el análisis.' }, 502);
      const body = await res.json();
      const text = body.candidates?.[0]?.content?.parts?.[0]?.text?.replace(/^```(?:json)?\s*|\s*```$/gi, '').trim();
      return response({ analysis: JSON.parse(text), model });
    }
    return response({ error: `Gemini no está disponible temporalmente (${lastStatus || 'sin modelo'}).` }, 503);
  } catch (error) { return response({ error: error.message || 'Error al analizar la imagen.' }, 400); }
};

function response(body, status = 200) {
  return { statusCode: status, headers: { 'Content-Type': 'application/json; charset=utf-8', 'Access-Control-Allow-Origin': '*', 'Access-Control-Allow-Headers': 'Content-Type', 'Access-Control-Allow-Methods': 'POST, OPTIONS' }, body: typeof body === 'string' ? body : JSON.stringify(body) };
}
