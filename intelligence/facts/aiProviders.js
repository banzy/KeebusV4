'use strict';

// Transport only. Calling code must enforce authorization, limits, and the
// independent AI kill switch before invoking a provider.
const axios = require('axios');

function createProvider({ provider, apiKey, model, transport = axios }) {
  if (!['openai', 'anthropic'].includes(provider)) throw new Error('Unsupported AI provider');
  if (typeof apiKey !== 'string' || !apiKey.trim() || typeof model !== 'string' || !model.trim()) {
    throw new Error('AI provider credentials and model are required');
  }
  return {
    async generate({ system, input, signal }) {
      if (typeof system !== 'string' || typeof input !== 'string' || system.length > 12000 || input.length > 24000) {
        throw new Error('Invalid AI provider input');
      }
      const openai = provider === 'openai';
      const url = openai ? 'https://api.openai.com/v1/responses' : 'https://api.anthropic.com/v1/messages';
      const headers = openai
        ? { Authorization: `Bearer ${apiKey}` }
        : { 'x-api-key': apiKey, 'anthropic-version': '2023-06-01' };
      const body = openai
        ? { model, instructions: system, input, max_output_tokens: 2048, store: false,
          ...(/^gpt-5(?:-mini|-nano)?(?:-\d{4}-\d{2}-\d{2})?$/.test(model) ? { reasoning: { effort: 'minimal' } } : {}) }
        : { model, system, messages: [{ role: 'user', content: input }], max_tokens: 2048 };
      // Do not leak provider error bodies or request headers to callers/logs.
      let data;
      try {
        ({ data } = await transport.post(url, body, { headers, signal, timeout: 15000, maxContentLength: 262144, maxRedirects: 0 }));
      } catch (error) {
        const status = error.response && error.response.status;
        const reason = status === 401 || status === 403 ? 'credentials or model access were rejected'
          : status === 429 ? 'rate limit or quota reached'
          : status === 400 ? 'request was rejected by the provider'
          : error.code === 'ECONNABORTED' ? 'request timed out'
          : status >= 500 ? 'provider service error' : 'connection failed';
        throw new Error(`AI provider request failed: ${reason}`);
      }
      if (openai && data.status !== 'completed') throw new Error(data.incomplete_details?.reason === 'max_output_tokens'
        ? 'AI provider response incomplete: output token limit reached' : 'AI provider response incomplete');
      if (!openai && data.stop_reason !== 'end_turn') throw new Error('AI provider response incomplete');
      const blocks = openai
        ? (data.output || []).flatMap(item => item.type === 'message' ? item.content || [] : [])
        : (data.content || []);
      const expectedType = openai ? 'output_text' : 'text';
      const text = blocks.filter(item => item.type === expectedType && typeof item.text === 'string').map(item => item.text).join('').trim();
      if (!text || text.length > 16000) throw new Error('Invalid AI provider response');
      return { text, provider, model, usage: data.usage || null };
    },
  };
}
module.exports = { createProvider };
