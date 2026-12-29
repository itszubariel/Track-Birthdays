import {
  preflight,
  rateLimited,
  requireUser,
  type ApiRequest,
  type ApiResponse,
} from "./_lib.js";

export default async function handler(req: ApiRequest, res: ApiResponse) {
  if (preflight(req, res)) return;

  try {
    const user = await requireUser(req, res);
    if (!user) return;
    if (rateLimited(res, `groq:${user.id}`, 20, 60 * 60_000)) return;

    let body: any;
    try {
      body = typeof req.body === 'string' ? JSON.parse(req.body) : req.body || {};
    } catch {
      res.status(400).json({ error: 'Invalid request' });
      return;
    }
    const { prompt } = body;
    if (typeof prompt !== 'string' || prompt.length > 4000) {
      res.status(400).json({ error: 'Invalid prompt' });
      return;
    }
    const apiKey = process.env.GROQ_API_KEY || process.env.VITE_GROQ_API_KEY;

    if (!apiKey) {
      console.error('Missing Groq API key');
      res.status(500).json({ error: 'Server error' });
      return;
    }

    const response = await fetch('https://api.groq.com/openai/v1/chat/completions', {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
        Authorization: `Bearer ${apiKey}`,
      },
      body: JSON.stringify({
        model: 'openai/gpt-oss-120b',
        messages: [{ role: 'user', content: prompt }],
        temperature: 0.8,
        max_completion_tokens: 3000,
        reasoning_effort: 'low',
      }),
    });

    const data = await response.json();
    if (!response.ok) {
      console.error('Groq request failed', response.status, data?.error?.message);
      res.status(response.status >= 500 ? 502 : response.status).json({
        error: 'Upstream error',
      });
      return;
    }

    res.status(200).json(data);
  } catch (err: any) {
    console.error('Groq handler failed', err?.message);
    res.status(500).json({ error: 'Server error' });
  }
}
