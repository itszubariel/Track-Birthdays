import {
  preflight,
  requireUser,
  type ApiRequest,
  type ApiResponse,
} from "./_lib.js";

export default async function handler(req: ApiRequest, res: ApiResponse) {
  if (preflight(req, res)) return;

  try {
    if (!(await requireUser(req, res))) return;

    const body = typeof req.body === 'string' ? JSON.parse(req.body) : req.body || {};
    const { prompt } = body;
    if (typeof prompt !== 'string' || prompt.length > 4000) {
      res.status(400).json({ error: 'Invalid prompt' });
      return;
    }
    const apiKey = process.env.GROQ_API_KEY || process.env.VITE_GROQ_API_KEY;

    if (!apiKey) {
      res.status(500).json({ error: 'Missing GROQ_API_KEY environment variable' });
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
      res.status(response.status).json({
        error: data?.error?.message || 'Groq request failed',
        details: data,
      });
      return;
    }

    res.status(200).json(data);
  } catch (err: any) {
    res.status(500).json({ error: 'Server error', details: err.message });
  }
}
