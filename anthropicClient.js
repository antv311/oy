// @ts-check
// Direct fetch to Anthropic API — no SDK needed.
// Uses the SSE streaming protocol: each line is "data: {json}"

const ANTHROPIC_URL = 'https://api.anthropic.com/v1/messages';

async function streamClaude(apiKey, messages, systemPrompt, onChunk, onDone, onError) {
  try {
    const response = await fetch(ANTHROPIC_URL, {
      method: 'POST',
      headers: {
        'x-api-key':          apiKey,
        'anthropic-version':  '2023-06-01',
        'content-type':       'application/json',
      },
      body: JSON.stringify({
        model:      'claude-opus-4-5',
        max_tokens: 8096,
        stream:     true,
        system:     systemPrompt,
        messages,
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
      buffer = lines.pop() ?? '';   // hold incomplete last line

      for (const line of lines) {
        if (!line.startsWith('data: ')) continue;
        const data = line.slice(6).trim();
        if (!data || data === '[DONE]') continue;
        try {
          const evt = JSON.parse(data);
          if (evt.type === 'content_block_delta' && evt.delta?.type === 'text_delta') {
            onChunk(evt.delta.text);
          }
        } catch { /* malformed line — skip */ }
      }
    }

    onDone();
  } catch (err) {
    onError(err.message ?? 'Claude API error');
  }
}

// Rough token estimate: 1 token ≈ 4 chars
function estimateTokens(text) {
  return Math.ceil(text.length / 4);
}

module.exports = { streamClaude, estimateTokens };
