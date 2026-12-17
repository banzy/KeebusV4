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
  const states = [
    ['Running', m.runningMinutes, 'running'], ['Stopped', m.stoppedMinutes, 'stopped'],
    ['Reporting gap', m.gapMinutes, 'gap'], ['Unknown', m.unknownMinutes, 'unknown'],
    ['Missing data', row.coverage.missingSeconds / 60, 'missing'],
  ].filter(([, minutes]) => Number.isFinite(minutes) && minutes > 0);
  const totalMinutes = states.reduce((sum, [, minutes]) => sum + minutes, 0);
  return <section className="production-evidence">
    <h3>{row.line} <span>{time(row.from, timezone)} – {time(row.to, timezone)}</span></h3>
    <div className="production-metrics">
      {metrics.map(([label, value, unit]) =>
        <div key={label}><span>{label}</span><strong>{format(value)} <small>{unit}</small></strong></div>)}
    </div>
    {!row.coverage.overlapSeconds && totalMinutes > 0 && <div className="state-overview">
      <div className="state-overview-heading"><span>Time in each state</span><small>Within this period</small></div>
      <div className="state-bar" role="img" aria-label={states.map(([label, minutes]) => `${label}, ${format(minutes)} minutes`).join('. ')}>
        {states.map(([label, minutes, state]) => <span key={state} className={`state-${state}`} style={{ width: `${minutes / totalMinutes * 100}%` }} title={`${label} · ${format(minutes)} min`} />)}
      </div>
      <div className="state-legend">{states.map(([label, minutes, state]) => <span key={state}><i className={`state-${state}`} />{label}<b>{format(minutes)} min</b></span>)}</div>
    </div>}
    <div className="production-coverage">
      <span>{format(row.coverage.missingSeconds / 60)} min missing</span>
      <span>{format(m.gapMinutes)} min reporting gaps</span>
      <span>{format(m.unexplainedStopMinutes)} min unexplained stops</span>
    </div>
    {row.operationalContext?.length > 0 && <details><summary>Recorded operational context</summary>
      <p>User-provided context stored locally. It has not been independently verified and is not sent to the AI provider.</p>
      {row.operationalContext.map(note => <article key={note._id}><p>{note.text}</p><small>{note.author} · applies {time(note.from, timezone)} – {time(note.to, timezone)}</small></article>)}
      {row.contextTruncated && <p>Showing the latest 20 matching notes.</p>}
    </details>}
    {row.orders && <details open={operation === 'orders'}><summary>Production attributed to orders</summary>
      <p>{format(row.orders.attributedMinutes)} minutes attributed · {format(row.orders.unassignedMinutes)} minutes without an order · {format(row.orders.missingMinutes)} minutes missing</p>
      {row.orders.rows.length > 0 && <table><thead><tr><th>Order</th><th>Product</th><th>Recorded units</th><th>Running min</th><th>Stopped min</th><th>Units/min running</th></tr></thead>
        <tbody>{row.orders.rows.map(o => <tr key={o.orderRef}><td>{o.orderRef}</td><td>{o.productName || o.productId || 'Unknown'}</td>
          <td>{format(o.recordedUnits)}{!o.attributedCountsComplete ? ' (partial)' : ''}</td><td>{format(o.runningMinutes)}</td><td>{format(o.stoppedMinutes)}</td><td>{format(o.runningUnitsPerMinute)}</td></tr>)}</tbody></table>}
      {row.orders.truncated && <p>Showing the first 20 orders.</p>}
      <p>{row.orders.limitation}</p>
    </details>}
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

const metricLabels = { recordedUnits: 'Recorded output', runningMinutes: 'Running time', stoppedMinutes: 'Stopped time', runningUnitsPerMinute: 'Running speed' };
function Result({ result }) {
  if (result.status === 'clarification') return <article className="production-answer"><span className="production-eyebrow">A LITTLE MORE CONTEXT</span><p className="production-answer-text">{result.clarification}</p></article>;
  const partial = result.evidence.some(r => !r.coverage.unitsComplete);
  return <article className="production-answer">
    <header className="result-heading"><div><span className="production-eyebrow">PRODUCTION INSIGHT</span><h2>{result.context.lines.join(' & ')} <span>· {result.context.operation}</span></h2></div>
      <span className={`result-quality ${partial ? 'is-partial' : ''}`}>{partial ? 'Partial production counts' : 'Complete production counts'}</span></header>
    <p className="result-period">{time(result.context.from, result.context.timezone)} — {time(result.context.to, result.context.timezone)} · {result.context.timezone}</p>
    <div className="result-takeaway"><span className="production-eyebrow">AT A GLANCE</span><p>{result.answer}</p></div>
    {result.evidence.map(row => <Evidence key={row.line} row={row} timezone={result.context.timezone} operation={result.context.operation} />)}
    {result.baselines?.filter(b => Object.values(b.metrics).some(m => m.median !== null)).map(b => <section className="result-comparison" key={b.line}>
      <h3>{b.line} compared with previous periods</h3><div className="comparison-legend"><span>● Current period</span><span>● Historical median</span></div>
      <div className="comparison-grid">{Object.entries(b.metrics).filter(([, m]) => m.median !== null).map(([name, m]) => {
        const scale = Math.max(m.current || 0, m.median, 1);
        return <div className="comparison-card" key={name}><div className="comparison-title"><strong>{metricLabels[name]}</strong><span>{m.percentChange === null ? 'Not comparable' : `${m.percentChange > 0 ? '+' : ''}${format(m.percentChange)}%`}</span></div>
          <div className="comparison-bar-row"><span>Current</span><div><i style={{ width: `${(m.current || 0) / scale * 100}%` }} /></div><b>{format(m.current)}</b></div>
          <div className="comparison-bar-row historical"><span>Median</span><div><i style={{ width: `${m.median / scale * 100}%` }} /></div><b>{format(m.median)}</b></div>
          <small>{m.samples} comparable periods · {name === 'runningUnitsPerMinute' ? 'units/min' : name === 'recordedUnits' ? 'units' : 'minutes'}</small></div>;
      })}</div><p className="result-caveat">{b.limitation}</p></section>)}
    {result.analysis && <section className="result-analysis"><span className="production-eyebrow">WHAT THIS MAY MEAN</span><h3>Analysis</h3><p>{result.analysis}</p><small>AI interpretation. Verify conclusions against the measured evidence.</small></section>}
    {result.analysisStatus === 'unavailable' && <p className="production-notice">Analysis unavailable. Calculated evidence is shown above.</p>}
    <details className="result-sources"><summary>Sources and previous periods · {(result.references?.length || 0) + result.evidence.length} evidence sets</summary>
      {result.analysisSources?.length > 0 && <ul aria-label="Analysis sources">{result.analysisSources.map(s => <li key={s.id}>{s.line} · {time(s.from, result.context.timezone)} — {time(s.to, result.context.timezone)}</li>)}</ul>}
      {result.references?.map(row => <Evidence key={`${row.line}-${row.from}`} row={row} timezone={result.context.timezone} />)}
    </details><footer className="result-footer">{result.answerSource}</footer>
  </article>;
}

export default function Intelligence() {
  let user = {};
  try { user = JSON.parse(sessionStorage.getItem('user')) || {}; } catch (_) { /* show access message */ }
  const allowed = Boolean(user.token && (user.role === 0 || user.role === '0'));
  const memoryKey = `production-question-chat-v2:${user.company || ''}:${user.name || user.id || ''}`;
  const [capabilities, setCapabilities] = useState(null);
  const [provider, setProvider] = useState('');
  const [line, setLine] = useState('B13');
  const [timezone, setTimezone] = useState('Europe/Madrid');
  const [question, setQuestion] = useState('');
  const [messages, setMessages] = useState(() => readMemory(memoryKey).messages || []);
  const [context, setContext] = useState(() => readMemory(memoryKey).context || null);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState('');
  const [discovery, setDiscovery] = useState(null);
  const [discoveryBusy, setDiscoveryBusy] = useState(false);
  const [overview, setOverview] = useState(null);
  const [overviewStatus, setOverviewStatus] = useState('loading');
  const [overviewInsight, setOverviewInsight] = useState(null);
  const [note, setNote] = useState('');
  const [noteFrom, setNoteFrom] = useState('');
  const [noteTo, setNoteTo] = useState('');
  const [noteStatus, setNoteStatus] = useState('');
  const [savingNote, setSavingNote] = useState(false);
  const [storedNotes, setStoredNotes] = useState([]);
  const [editingNote, setEditingNote] = useState(null);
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
      setProvider(data.providers?.find(p => p.name === data.provider && p.configured)?.name || data.providers?.find(p => p.configured)?.name || data.provider);
    }).catch(e => { if (!controller.signal.aborted) setError(e.response?.data?.error || 'Unable to reach the local production API.'); });
    return () => { controller.abort(); request.current?.abort(); };
  }, [allowed]);
  useEffect(() => { bottom.current?.scrollIntoView({ behavior: 'smooth', block: 'nearest' }); }, [messages, busy]);
  useEffect(() => {
    const selected = capabilities?.data?.find(d => d.line === line);
    if (!selected?.to) { setOverview(null); setOverviewStatus(capabilities ? 'empty' : 'loading'); return undefined; }
    const controller = new AbortController();
    setOverview(null); setOverviewInsight(null); setOverviewStatus('loading');
    const date = new Intl.DateTimeFormat('sv-SE', { timeZone: timezone, year: 'numeric', month: '2-digit', day: '2-digit' }).format(new Date(new Date(selected.to).getTime() - 1));
    axios.post(`${Config.serverURL}/api/intelligence/master/discover`, { lines: [line], date, timezone }, { headers, signal: controller.signal, timeout: 60000 })
      .then(({ data }) => { setOverview(data); setOverviewStatus('ready'); })
      .catch(() => { if (!controller.signal.aborted) setOverviewStatus('error'); });
    axios.post(`${Config.serverURL}/api/intelligence/master/overview-insight`, { line, date, timezone, provider }, { headers, signal: controller.signal, timeout: 60000 })
      .then(({ data }) => setOverviewInsight(data))
      .catch(() => { if (!controller.signal.aborted) setOverviewInsight({ status: 'unavailable' }); });
    return () => controller.abort();
  }, [capabilities, line, timezone, provider]);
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
      const { data } = await axios.post(endpoint, { question: text, line, timezone, context, history, provider },
        { headers, signal: controller.signal, timeout: 75000 });
      setMessages(old => [...old, { result: data }]);
      if (data.context) setContext(data.context);
    } catch (e) {
      if (!controller.signal.aborted) { setError(e.response?.data?.error || 'The question could not be answered. Please try again.'); setQuestion(text); }
    } finally { inFlight.current = false; setBusy(false); request.current = null; }
  }

  if (!allowed) return <div className="production-assistant"><h1>Production questions</h1><p>Sign in with a role 0 account to use this page.</p></div>;
  const selectedData = capabilities?.data?.find(d => d.line === line);
  async function discoverChanges() {
    if (!selectedData?.to || discoveryBusy) return;
    setDiscoveryBusy(true); setError('');
    try {
      const date = new Intl.DateTimeFormat('sv-SE', { timeZone: timezone, year: 'numeric', month: '2-digit', day: '2-digit' }).format(new Date(new Date(selectedData.to).getTime() - 1));
      const lines = [line, ...(capabilities?.data || []).filter(d => d.line !== line && d.to).map(d => d.line)].slice(0, 4);
      const { data } = await axios.post(`${Config.serverURL}/api/intelligence/master/discover`, { lines, date, timezone }, { headers, timeout: 60000 });
      setDiscovery(data);
    } catch (e) { setError(e.response?.data?.error || 'Unable to compare production periods.'); }
    finally { setDiscoveryBusy(false); }
  }
  const suggestedQuestions = [
    ['Output', `How much did ${line} produce on its latest available day?`],
    ['Stop reasons', `Why did ${line} stop on its latest available day?`],
    ['Running speed', `How fast was ${line} running on its latest available day?`],
    ['Daily overview', `Give me an overview of ${line} on its latest available day.`],
    ['Historical comparison', `Compare ${line} running speed on its latest available day with the three preceding days.`],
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
      <label>AI provider<select value={provider} disabled={busy || !capabilities} onChange={e => setProvider(e.target.value)}>
        {(capabilities?.providers || []).map(p => <option key={p.name} value={p.name} disabled={!p.configured}>{p.name === 'openai' ? 'OpenAI' : 'Anthropic'}{p.configured ? ` · ${p.model}` : ' · not configured'}</option>)}
      </select></label>
      <label>Default line<select value={line} disabled={busy} onChange={e => { setLine(e.target.value); setContext(null); setEditingNote(null); setNote(''); setStoredNotes([]); }}>
        {(capabilities?.lines || ['B13']).map(l => <option key={l}>{l}</option>)}</select></label>
      <label>Factory timezone<select value={timezone} disabled={busy} onChange={e => { setTimezone(e.target.value); setContext(null); }}>
        {[...new Set(['Europe/Madrid', 'Europe/Prague', 'UTC', timezone])].map(t => <option key={t}>{t}</option>)}</select></label>
      <div className="production-data-period"><span>Available data for {line}</span>
        <strong>{selectedData?.from ? `${time(selectedData.from, timezone)} – ${time(selectedData.to, timezone)}` : 'No synchronized facts found'}</strong>
        <small>Dates describe available facts, not a guarantee of complete synchronization.</small>
      </div>
    </div>
    <section className="overview-panel" aria-labelledby="overview-title">
      <div className="overview-head"><div><span className="overview-kicker">YOUR PRODUCTION AT A GLANCE</span><h2 id="overview-title">{line} · latest available day</h2></div>
        {overview && <span className="overview-date">{overview.date} · {overview.timezone}</span>}</div>
      {overviewStatus === 'loading' && <p className="overview-status" role="status">Loading production summary…</p>}
      {overviewStatus === 'empty' && <p className="overview-status">No production facts are available for this line yet.</p>}
      {overviewStatus === 'error' && <p className="overview-status" role="status">The summary is unavailable. You can still ask a question below.</p>}
      {overviewStatus === 'ready' && overview?.results?.[0] && (() => {
        const row = overview.results[0].current;
        const states = [['Running', row.metrics.runningMinutes, 'running'], ['Stopped', row.metrics.stoppedMinutes, 'stopped'], ['Reporting gap', row.metrics.gapMinutes, 'gap'], ['Unknown', row.metrics.unknownMinutes, 'unknown'], ['Missing', row.coverage.missingSeconds / 60, 'missing']].filter(([, value]) => Number.isFinite(value) && value > 0);
        const total = states.reduce((sum, [, value]) => sum + value, 0);
        const finding = overviewInsight?.status === 'ready' ? overviewInsight.comparison : null;
        const findingLabels = { runningUnitsPerMinute: ['Running speed', 'units/min'], stoppedMinutes: ['Stopped time', 'min'], runningMinutes: ['Running time', 'min'], recordedUnits: ['Recorded output', 'units'] };
        return <>{<div className="overview-insight" role="status"><span className="overview-insight-label">✦ AI HIGHLIGHT</span>
          {!overviewInsight ? <p>Looking for a meaningful change…</p> : finding ? <><p><strong>{findingLabels[overviewInsight.metric][0]} was {format(Math.abs(finding.percentChange))}% {finding.percentChange >= 0 ? 'higher' : 'lower'}</strong> than the median of the previous {finding.samples} comparable days.</p><small>{format(finding.current)} {findingLabels[overviewInsight.metric][1]} vs {format(finding.median)} {findingLabels[overviewInsight.metric][1]} median. This is a descriptive comparison; schedules, products and maintenance are not controlled.</small></> : <p>{overviewInsight.status === 'insufficient' ? 'Not enough complete comparable data to identify a reliable change.' : overviewInsight.status === 'no_change' ? 'No notable change was selected from the available comparisons.' : overviewInsight.status === 'disabled' ? 'AI highlights are disabled.' : 'AI highlight is temporarily unavailable.'}</p>}
        </div>}<div className="overview-grid">
          <div className="overview-card overview-output"><span>Recorded output</span><strong>{format(row.metrics.recordedUnits)} <small>units</small></strong><small>{row.coverage.unitsComplete ? 'Complete count' : 'Partial count'}</small></div>
          <div className="overview-card overview-running"><span>Running speed</span><strong>{format(row.metrics.runningUnitsPerMinute)} <small>units/min</small></strong><small>While running</small></div>
          <div className="overview-card overview-stop"><span>Stopped</span><strong>{format(row.metrics.stoppedMinutes)} <small>min</small></strong><small>{format(row.metrics.unexplainedStopMinutes)} min without reported reason</small></div>
          </div>
          {total > 0 && !row.coverage.overlapSeconds && <div className="overview-chart"><div className="overview-chart-title">Time breakdown <span>Full calendar day</span></div>
            <div className="overview-track" role="img" aria-label={states.map(([label, value]) => `${label}: ${format(value)} minutes`).join(', ')}>{states.map(([label, value, state]) => <span key={state} className={`state-${state}`} style={{ width: `${value / total * 100}%` }} title={`${label}: ${format(value)} min`} />)}</div>
            <div className="overview-legend">{states.map(([label, value, state]) => <span key={state}><i className={`state-${state}`} />{label} <b>{format(value)} min</b></span>)}</div></div>}
          <div className="overview-foot"><span>Latest fact {time(capabilities.data.find(d => d.line === line).to, timezone)} · {overview.timezone}. Missing time and partial counts are shown explicitly.</span><button type="button" onClick={() => { setQuestion(`Give me an overview of ${line} on its latest available day.`); questionInput.current?.focus(); }}>Explore this day →</button></div></>;
      })()}
    </section>
    {capabilities && !capabilities.enabled && <div className="production-notice" role="status">{capabilities.message}</div>}
    <details><summary>Record operational context</summary>
      <p>Save something you know about {line} that the machine data cannot tell us. When you investigate a matching period, the note appears alongside the results.</p>
      <div className="context-example"><strong>Example</strong><p>“{line} was stopped for planned maintenance on Tuesday morning.”</p><small>Enter the start and end of the maintenance below. A later question about that time will show this note with the production evidence.</small></div>
      <p>Notes stay in the local database and are not sent to the AI. Times below use your browser timezone.</p>
      <form onSubmit={async e => {
        e.preventDefault(); if (savingNote) return; setSavingNote(true); setNoteStatus('');
        try {
          const payload = { line, text: note, from: new Date(noteFrom).toISOString(), to: new Date(noteTo).toISOString() };
          const base = `${Config.serverURL}/api/intelligence/master/context`;
          if (editingNote) await axios.patch(`${base}/${editingNote._id}`, { ...payload, revision: editingNote.revision || 0 }, { headers, timeout: 10000 });
          else await axios.post(base, payload, { headers, timeout: 10000 });
          setEditingNote(null); setStoredNotes([]);
          setNote(''); setNoteStatus('Saved. Run a new question or comparison to see the note with its evidence.');
        } catch (err) { setNoteStatus(err.response?.data?.error || 'Unable to save the note. Check its dates.'); }
        finally { setSavingNote(false); }
      }}>
        <label>Applies from<input type="datetime-local" required value={noteFrom} onChange={e => setNoteFrom(e.target.value)} /></label>
        <label>Applies until<input type="datetime-local" required value={noteTo} onChange={e => setNoteTo(e.target.value)} /></label>
        <label>Operational note<textarea required maxLength={2000} value={note} placeholder={`For example: ${line} was stopped for planned maintenance.`} onChange={e => setNote(e.target.value)} /></label>
        <button disabled={savingNote || !note.trim()} type="submit">{savingNote ? 'Saving…' : editingNote ? 'Save changes' : 'Save context'}</button>
        {editingNote && <button type="button" disabled={savingNote} onClick={() => { setEditingNote(null); setNote(''); }}>Cancel edit</button>}
        <p role="status">{noteStatus}</p>
      </form>
      <button type="button" disabled={savingNote} onClick={async () => {
        try { const { data } = await axios.get(`${Config.serverURL}/api/intelligence/master/context`, { headers, params: { line } }); setStoredNotes(data); setNoteStatus(data.length ? 'Latest 50 active notes. Editing preserves earlier versions.' : 'No active notes for this line.'); }
        catch (_) { setNoteStatus('Unable to load notes.'); }
      }}>Load saved notes</button>
      {storedNotes.filter(n => n.line === line).map(n => <article key={n._id}><p>{n.text}</p><small>{n.author} · {time(n.from, timezone)} – {time(n.to, timezone)}</small>
        <button type="button" disabled={savingNote} onClick={() => {
          const localInput = value => { const d = new Date(value); return new Date(d.getTime() - d.getTimezoneOffset() * 60000).toISOString().slice(0, 16); };
          setEditingNote(n); setNote(n.text); setNoteFrom(localInput(n.from)); setNoteTo(localInput(n.to));
        }}>Edit note</button>
        <button type="button" disabled={savingNote} onClick={async () => {
          setSavingNote(true);
          try { await axios.patch(`${Config.serverURL}/api/intelligence/master/context/${n._id}`, { revision: n.revision || 0, archive: true }, { headers }); setStoredNotes(old => old.filter(x => x._id !== n._id)); setEditingNote(null); setNoteStatus('Archived. Previous answers remain snapshots; new investigations exclude this note.'); }
          catch (e) { setNoteStatus(e.response?.data?.error || 'Unable to archive note.'); }
          finally { setSavingNote(false); }
        }}>Archive note</button>
      </article>)}
    </details>
    <details className="production-discovery"><summary>Explore changes across lines</summary><section className="production-welcome"><h2>Compare recent production</h2>
      <p>Compare the selected line and up to three other lines with the preceding three calendar days.</p>
      <button type="button" disabled={!selectedData?.to || discoveryBusy} onClick={discoverChanges}>{discoveryBusy ? 'Comparing…' : 'Find changes'}</button>
      {discovery && <div><p>{discovery.date} · {discovery.timezone}</p><p>{discovery.limitation}</p>
        {discovery.results.map(({ line: foundLine, current, baseline, references }) => <details key={foundLine}>
          <summary>{foundLine} · {baseline.metrics.runningUnitsPerMinute.percentChange === null ? 'Insufficient comparable speed data' : `Running speed ${format(baseline.metrics.runningUnitsPerMinute.percentChange)}% versus median`} · {baseline.metrics.stoppedMinutes.percentChange === null ? 'No comparable stop change' : `Stopped time ${format(baseline.metrics.stoppedMinutes.percentChange)}% versus median`}</summary>
          <Evidence row={current} timezone={discovery.timezone} />
          <details><summary>Previous periods</summary>{references.map(row => <Evidence key={row.from} row={row} timezone={discovery.timezone} />)}</details>
        </details>)}</div>}
    </section></details>
    {!messages.length && <section className="production-welcome"><h2>Start with a real question</h2>
      <p>Use a date, say “yesterday”, or start with the latest day in your synced data. You can ask in English or Spanish.</p>
    </section>}
    <div className="production-messages" aria-live="polite">{messages.map((message, index) => message.question
      ? <div className="production-question" key={index}>{message.question}</div>
      : <Result key={index} result={message.result} />)}
      {busy && <div className="production-thinking" role="status">Reading the production evidence…</div>}
      <div ref={bottom} />
    </div>
    {error && <div className="production-error" role="alert">{error}</div>}
    <details className="production-presets" open={!messages.length}><summary>Question ideas</summary><section aria-label="Suggested production questions">
      <h2>Suggested questions</h2>
      <p>Start with the selected line’s latest available day. Choose a question to edit before sending. The latest day may have incomplete coverage.</p>
      <div className="production-preset-buttons">{suggestedQuestions.map(([label, text]) =>
        <button type="button" key={label} disabled={busy} title={text} onClick={() => {
          setQuestion(text);
          questionInput.current?.focus();
        }}>{label}</button>)}</div>
    </section></details>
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
