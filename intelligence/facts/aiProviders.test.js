'use strict';
const assert = require('assert');
const { createProvider } = require('./aiProviders');

async function run() {
  for (const provider of ['openai', 'anthropic']) {
    let request;
    const transport = { post: async (...args) => {
      request = args;
      return { data: provider === 'openai'
        ? { status: 'completed', output: [{ type: 'message', content: [{ type: 'output_text', text: 'answer' }] }], usage: { output_tokens: 5 } }
        : { stop_reason: 'end_turn', content: [{ type: 'text', text: 'answer' }], usage: { output_tokens: 5 } } };
    } };
    const client = createProvider({ provider, model: 'test-model', apiKey: 'secret', transport });
    assert.equal((await client.generate({ system: 'rules', input: 'question' })).text, 'answer');
    assert.equal(request[0], provider === 'openai' ? 'https://api.openai.com/v1/responses' : 'https://api.anthropic.com/v1/messages');
    assert.equal(request[2].maxRedirects, 0);
    assert.equal(request[2].timeout, 15000);
    if (provider === 'openai') assert.equal(request[1].store, false);
    else assert.equal(request[1].max_tokens, 2048);
    await assert.rejects(client.generate({ system: 'rules', input: 'x'.repeat(24001) }), /Invalid/);
  }
  assert.throws(() => createProvider({ provider: 'other', model: 'x', apiKey: 'x' }), /Unsupported/);
  const failing = createProvider({ provider: 'openai', model: 'x', apiKey: 'secret', transport: { post: async () => { throw new Error('secret'); } } });
  await assert.rejects(failing.generate({ system: '', input: '' }), error => error.message === 'AI provider request failed: connection failed');
  let reasoningBody;
  const reasoning = createProvider({ provider: 'openai', model: 'gpt-5-mini', apiKey: 'secret', transport: { post: async (_url, body) => {
    reasoningBody = body; return { data: { status: 'completed', output: [{ type: 'message', content: [{ type: 'output_text', text: '{}' }] }] } };
  } } });
  await reasoning.generate({ system: 'rules', input: 'question' });
  assert.deepStrictEqual(reasoningBody.reasoning, { effort: 'minimal' });
  assert.equal(reasoningBody.max_output_tokens, 2048);
  const incomplete = createProvider({ provider: 'anthropic', model: 'x', apiKey: 'x', transport: { post: async () => ({ data: { stop_reason: 'max_tokens', content: [] } }) } });
  await assert.rejects(incomplete.generate({ system: '', input: '' }), /incomplete/);
}
run().catch(error => { console.error(error); process.exitCode = 1; });
