'use strict';
const assert = require('assert');
const { createFakeDb } = require('./testing/fakeDb');
const { saveNote, readNotes, validate, updateNote } = require('./memory');
async function run() {
  const db = createFakeDb();
  const input = { line: 'B13', text: 'Scheduled maintenance', from: '2026-12-01T10:00:00Z', to: '2026-12-01T12:00:00Z' };
  const saved = await saveNote(db, input, 'operator');
  assert.equal(saved.author, 'operator');
  assert.equal((await readNotes(db, 'B13', '2026-12-01T11:00:00Z', '2026-12-01T13:00:00Z')).length, 1);
  assert.equal((await readNotes(db, 'B12', input.from, input.to)).length, 0);
  assert.equal((await readNotes(db, 'B13', input.to, '2026-12-01T13:00:00Z')).length, 0);
  assert.throws(() => validate({ ...input, to: input.from }), /interval/);
  assert.throws(() => validate({ ...input, line: 'users' }), /configured/);
  assert.throws(() => validate({ ...input, text: ' ' }), /note/);
  assert.throws(() => validate({ ...input, from: '2026-12-01' }), /interval/);
  const edited = await updateNote(db, saved._id, { ...input, text: 'Corrected maintenance', revision: 0 }, 'reviewer');
  assert.equal(edited.revision, 1);
  assert.equal(edited.history[0].text, input.text);
  assert.equal(edited.author, 'operator');
  assert.equal(edited.updatedBy, 'reviewer');
  await assert.rejects(updateNote(db, saved._id, { ...input, revision: 0 }, 'operator'), e => e.statusCode === 409);
  await updateNote(db, saved._id, { archive: true, revision: 1 }, 'reviewer');
  assert.equal((await readNotes(db, 'B13', input.from, input.to)).length, 0);
  assert.equal(db.all('intel_context')[0].history.length, 2);
  await assert.rejects(updateNote(db, saved._id, { ...input, revision: 2 }, 'operator'), e => e.statusCode === 409);
}
run().catch(e => { console.error(e); process.exitCode = 1; });
