import React, { useEffect, useRef, useState } from 'react';
import axios from 'axios';
import Config from '../components/config';
import './intelligence.css';

const endpoint = `${Config.serverURL}/api/intelligence/master/assistant`;
const format = value => value === null || value === undefined ? '—' : new Intl.NumberFormat(undefined, { maximumFractionDigits: 1 }).format(value);
const time = (value, timezone) => new Date(value).toLocaleString(undefined, { timeZone: timezone, dateStyle: 'medium', timeStyle: 'short' });
function readMemory(key) {
  try { return JSON.parse(sessionStorage.getItem(key)) || {}; } catch (_) { return {}; }
}

function Evidence({ row, timezone, operation = 'overview' }) {
  const m = row.metrics;
  const output = [row.coverage.unitsComplete ? 'Recorded output' : 'Partial recorded output', m.recordedUnits, 'units'];
  const running = ['Running', m.runningMinutes, 'min'];
  const stopped = ['Stopped', m.stoppedMinutes, 'min'];
  const speed = ['Running speed', m.runningUnitsPerMinute, 'units/min'];
  const metrics = operation === 'production' ? [output] : operation === 'speed' ? [speed, running]
    : operation === 'downtime' || operation === 'causes' ? [stopped, ['Without a reported reason', m.unexplainedStopMinutes, 'min']]
    : [output, running, stopped, speed];
  const showStops = operation === 'downtime' || operation === 'causes';
  return <section className="production-evidence">
    <h3>{row.line} <span>{time(row.from, timezone)} – {time(row.to, timezone)}</span></h3>
    <div className="production-metrics">
      {metrics.map(([label, value, unit]) =>
        <div key={label}><span>{label}</span><strong>{format(value)} <small>{unit}</small></strong></div>)}
    </div>
    <div className="production-coverage">
      <span>{format(row.coverage.missingSeconds / 60)} min missing</span>
      <span>{format(m.gapMinutes)} min reporting gaps</span>
      <span>{format(m.unexplainedStopMinutes)} min unexplained stops</span>
    </div>
    {showStops && row.reasons.length > 0 && <div className="production-reasons"><h4>Reported stop reasons</h4>
      {row.reasons.map((reason, i) => <div key={`${reason.code}-${i}`}>
        <span>{reason.label}</span><strong>{format(reason.minutes)} min</strong>
        <progress value={reason.seconds} max={Math.max(...row.reasons.map(r => r.seconds))} />
      </div>)}
      <small>Reports overlap measured stops. Different reasons may overlap each other.</small>
    </div>}
    {showStops && row.longestStops?.length > 0 && <div className="production-reasons"><h4>Longest observed stops</h4>
      {row.longestStops.map(stop => <div key={stop.id}>
        <span>{time(stop.start, timezone)} – {time(stop.end, timezone)}</span><strong>{format(stop.minutes)} min</strong>
      </div>)}
      <small>These are counter-based stopped intervals, not necessarily unplanned downtime. Reasons above may overlap them.</small>
    </div>}
    <details><summary>Coverage and supporting evidence</summary>
      <ul>{row.warnings.map(w => <li key={w}>{w}</li>)}</ul>
      <details><summary>Inspect timeline</summary>
      <p>{row.coverage.segmentCount} segments, grouped below into continuous states. {row.timelineTruncated ? 'Showing the first 200 intervals.' : ''}</p>
      <div className="production-timeline">{row.timeline.map(s => <div key={s.id}>
        <span>{time(s.start, timezone)} – {time(s.end, timezone)}</span><b data-state={s.state}>{s.state}</b>
      </div>)}</div>
      </details>
    </details>
  </section>;
}

export default function Intelligence() {
  let user = {};
  try { user = JSON.parse(sessionStorage.getItem('user')) || {}; } catch (_) { /* show access message */ }
  const allowed = Boolean(user.token && (user.role === 0 || user.role === '0'));
  const memoryKey = `production-question-chat-v2:${user.company || ''}:${user.name || user.id || ''}`;
  const [capabilities, setCapabilities] = useState(null);
  const [line, setLine] = useState('B13');
  const [timezone, setTimezone] = useState('Europe/Madrid');
  const [question, setQuestion] = useState('');
  const [messages, setMessages] = useState(() => readMemory(memoryKey).messages || []);
  const [context, setContext] = useState(() => readMemory(memoryKey).context || null);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState('');
  const request = useRef(null);
  const inFlight = useRef(false);
  const bottom = useRef(null);
  const questionInput = useRef(null);
  const headers = { Authorization: user.token };
  function clearConversation() {
    setContext(null);
    setMessages([]);
    setQuestion('');
    setError('');
    try { sessionStorage.removeItem(memoryKey); } catch (_) { /* storage may be unavailable */ }
  }

  useEffect(() => {
    if (!allowed) return undefined;
    const controller = new AbortController();
    axios.get(endpoint, { headers, signal: controller.signal }).then(({ data }) => {
      setCapabilities(data); setTimezone(data.timezone);
    }).catch(e => { if (!controller.signal.aborted) setError(e.response?.data?.error || 'Unable to reach the local production API.'); });
    return () => { controller.abort(); request.current?.abort(); };
  }, [allowed]);
  useEffect(() => { bottom.current?.scrollIntoView({ behavior: 'smooth', block: 'nearest' }); }, [messages, busy]);
  useEffect(() => {
    try { sessionStorage.setItem(memoryKey, JSON.stringify({ messages: messages.slice(-30), context })); } catch (_) { /* storage may be unavailable */ }
  }, [messages, context]);

  async function ask(text = question) {
    if (inFlight.current || !text.trim() || !capabilities?.enabled) return;
    inFlight.current = true; setBusy(true); setError(''); setQuestion('');
    const controller = new AbortController(); request.current = controller;
    setMessages(old => [...old, { question: text }]);
    try {
      const history = messages.slice(-8).map(message => message.question
        ? { role: 'user', text: message.question.slice(0, 800) }
        : { role: 'assistant', text: (message.result.clarification || message.result.answer || '').slice(0, 800) });
      const { data } = await axios.post(endpoint, { question: text, line, timezone, context, history },
        { headers, signal: controller.signal, timeout: 45000 });
      setMessages(old => [...old, { result: data }]);
      if (data.context) setContext(data.context);
    } catch (e) {
      if (!controller.signal.aborted) { setError(e.response?.data?.error || 'The question could not be answered. Please try again.'); setQuestion(text); }
    } finally { inFlight.current = false; setBusy(false); request.current = null; }
  }

  if (!allowed) return <div className="production-assistant"><h1>Production questions</h1><p>Sign in with a role 0 account to use this page.</p></div>;
  const selectedData = capabilities?.data?.find(d => d.line === line);
  const suggestedQuestions = [
    ['B13 output', 'How much did B13 produce on 11 December 2026?'],
    ['B13 stop reasons', 'Why did B13 stop on 11 December 2026?'],
    ['B13 downtime', 'How long was B13 stopped on 11 December 2026?'],
    ['B13 running speed', 'How fast was B13 running on 11 December 2026?'],
    ['B13 daily overview', 'Give me an overview of B13 on 11 December 2026.'],
    ['Compare B13 and B41', 'Compare production on B13 and B41 on 11 December 2026.'],
    ['Selected line: output', `How much did ${line} produce on 11 December 2026?`],
    ['Selected line: stops', `Why did ${line} stop on 11 December 2026?`],
  ];
  return <div className="production-assistant">
    <header className="production-heading"><div><span className="production-eyebrow">FACTORY INTELLIGENCE</span>
      <h1>Ask your production.</h1><p>Output, stops, speed, and the reasons operators reported.</p></div>
      <div className="production-header-actions">
        <span className="production-status">{capabilities?.enabled ? 'Ready to investigate' : capabilities ? 'Not available' : 'Connecting…'}</span>
        <button type="button" className="production-clear-chat" disabled={busy || !messages.length} onClick={clearConversation}>Clear chat</button>
      </div>
    </header>
    <div className="production-context">
      <label>Default line<select value={line} disabled={busy} onChange={e => { setLine(e.target.value); setContext(null); }}>
        {(capabilities?.lines || ['B13']).map(l => <option key={l}>{l}</option>)}</select></label>
      <label>Factory timezone<select value={timezone} disabled={busy} onChange={e => { setTimezone(e.target.value); setContext(null); }}>
        {[...new Set(['Europe/Madrid', 'Europe/Prague', 'UTC', timezone])].map(t => <option key={t}>{t}</option>)}</select></label>
      <div className="production-data-period"><span>Available data for {line}</span>
        <strong>{selectedData?.from ? `${time(selectedData.from, timezone)} – ${time(selectedData.to, timezone)}` : 'No synchronized facts found'}</strong>
        <small>Dates describe available facts, not a guarantee of complete synchronization.</small>
      </div>
    </div>
    {capabilities && !capabilities.enabled && <div className="production-notice" role="status">{capabilities.message}</div>}
    {!messages.length && <section className="production-welcome"><h2>Start with a real question</h2>
      <p>Use a date, say “yesterday”, or start with the latest day in your synced data. You can ask in English or Spanish.</p>
    </section>}
    <div className="production-messages" aria-live="polite">{messages.map((message, index) => message.question
      ? <div className="production-question" key={index}>{message.question}</div>
      : <article className="production-answer" key={index}>
        <span className="production-eyebrow">PRODUCTION ANSWER</span>
        {message.result.status === 'clarification' ? <p>{message.result.clarification}</p> : <>
          <p className="production-answer-text">{message.result.answer}</p>
          {message.result.evidence.map(row => <Evidence key={row.line} row={row} timezone={message.result.context.timezone} operation={message.result.context.operation} />)}
          {message.result.references?.length > 0 && <details><summary>Previous period used for comparison</summary>
            {message.result.references.map(row => <Evidence key={row.line} row={row} timezone={message.result.context.timezone} />)}</details>}
          <small>{message.result.answerSource}</small>
        </>}
      </article>)}
      {busy && <div className="production-thinking" role="status">Reading the production evidence…</div>}
      <div ref={bottom} />
    </div>
    {error && <div className="production-error" role="alert">{error}</div>}
    <section className="production-presets" aria-label="Suggested production questions">
      <h2>Suggested questions</h2>
      <p>These examples use 11 December 2026, a day with production in the local synced data. Select Europe/Madrid for the verified factory-day interval. Choose a question to edit before sending; other lines may have incomplete data or no reported reasons.</p>
      <div className="production-preset-buttons">{suggestedQuestions.map(([label, text]) =>
        <button type="button" key={label} disabled={busy} title={text} onClick={() => {
          setQuestion(text);
          questionInput.current?.focus();
        }}>{label}</button>)}</div>
    </section>
    <form className="production-composer" onSubmit={e => { e.preventDefault(); ask(); }}>
      {messages.length > 0 && <div className="production-followup">{context ? `Following ${context.lines.join(', ')} · ${time(context.from, context.timezone)}` : 'Conversation remembered in this browser tab'}
        <button type="button" disabled={busy} onClick={clearConversation}>New conversation</button></div>}
      {messages.length > 0 && <div className="production-quick-replies" aria-label="Quick replies">
        <button type="button" disabled={busy || !capabilities?.enabled} onClick={() => ask('Yes')}>Yes</button>
        <button type="button" disabled={busy || !capabilities?.enabled} onClick={() => ask('No')}>No</button>
      </div>}
      <label htmlFor="production-question">Your question</label>
      <div><textarea ref={questionInput} id="production-question" rows="2" maxLength="2000" value={question} disabled={busy}
        placeholder="Why did B13 stop yesterday? And what about B12?"
        onChange={e => setQuestion(e.target.value)} onKeyDown={e => { if (e.key === 'Enter' && !e.shiftKey) { e.preventDefault(); ask(); } }} />
        <button type="submit" disabled={busy || !question.trim() || !capabilities?.enabled}>{busy ? 'Investigating…' : 'Ask production →'}</button></div>
      <small>Up to two lines and seven days per question. Numbers come from production records.</small>
    </form>
  </div>;
}
