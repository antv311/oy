// @ts-check
// Direct fetch to Gemini REST API — no Google SDK needed.
// Uses alt=sse so the response is the same SSE format as Anthropic.

function buildGeminiUrl(apiKey) {
  return `https://generativelanguage.googleapis.com/v1beta/models/gemini-2.0-flash:streamGenerateContent?key=${apiKey}&alt=sse`;
}

async function streamGemini(apiKey, messages, systemPrompt, onChunk, onDone, onError) {
  // Convert our { role, content } messages to Gemini's { role, parts } format
  // Gemini uses "model" instead of "assistant"
  const contents = messages.map((m) => ({
    role:  m.role === 'assistant' ? 'model' : 'user',
    parts: [{ text: m.content }],
  }));

  try {
    const response = await fetch(buildGeminiUrl(apiKey), {
      method: 'POST',
      headers: { 'content-type': 'application/json' },
      body: JSON.stringify({
        system_instruction: { parts: [{ text: systemPrompt }] },
        contents,
      }),
    });

    if (!response.ok) {
      const err = await response.json().catch(() => ({}));
      onError(err.error?.message ?? `HTTP ${response.status}`);
      return;
    }

    const reader  = response.body.getReader();
    const decoder = new TextDecoder();
    let buffer    = '';

    while (true) {
      const { done, value } = await reader.read();
      if (done) break;

      buffer += decoder.decode(value, { stream: true });
      const lines = buffer.split('\n');
      buffer = lines.pop() ?? '';

      for (const line of lines) {
        if (!line.startsWith('data: ')) continue;
        const data = line.slice(6).trim();
        if (!data) continue;
        try {
          const evt  = JSON.parse(data);
          const text = evt.candidates?.[0]?.content?.parts?.[0]?.text;
          if (text) onChunk(text);
        } catch { /* malformed line — skip */ }
      }
    }

    onDone();
  } catch (err) {
    onError(err.message ?? 'Gemini API error');
  }
}

module.exports = { streamGemini };
