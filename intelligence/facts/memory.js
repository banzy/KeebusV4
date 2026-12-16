'use strict';
const { randomUUID } = require('crypto');
const { DEVICE_METADATA } = require('../deviceMetadata');
const fail = message => Object.assign(new Error(message), { statusCode: 400 });
function validate(input = {}) {
  if (!DEVICE_METADATA.some(x => x.enabled && x.line === input.line)) throw fail('Choose a configured line.');
  if (typeof input.text !== 'string' || !input.text.trim() || input.text.length > 2000) throw fail('Enter a note of up to 2,000 characters.');
  const from = new Date(input.from), to = new Date(input.to);
  if (![input.from, input.to].every(x => typeof x === 'string' && /(Z|[+-]\d\d:\d\d)$/.test(x)) || !Number.isFinite(+from) || !Number.isFinite(+to) || to <= from) throw fail('Provide a valid interval with timezone offsets.');
  return { line: input.line, text: input.text.trim(), from, to };
}
async function saveNote(db, input, author) {
  const fields = validate(input);
  const row = { _id: randomUUID(), ...fields, author, createdAt: new Date(), archived: false, revision: 0 };
  await db.collection('intel_context').insertOne(row);
  return row;
}
async function readNotes(db, line, from, to) {
  return db.collection('intel_context').find({ line, archived: false, from: { $lt: new Date(to) }, to: { $gt: new Date(from) } }).sort({ createdAt: -1 }).limit(21).maxTimeMS(2000).toArray();
}
async function updateNote(db, id, input, author) {
  if (typeof id !== 'string' || typeof input !== 'object' || !input || !Number.isInteger(input.revision)) throw fail('A note and revision are required.');
  const collection = db.collection('intel_context');
  const old = await collection.findOne({ _id: id });
  if (!old) throw Object.assign(new Error('Note not found.'), { statusCode: 404 });
  if ((old.revision || 0) !== input.revision || old.archived) throw Object.assign(new Error('This note has changed. Reload before editing.'), { statusCode: 409 });
  const fields = input.archive === true ? { archived: true } : validate(input);
  const updatedAt = new Date();
  const result = await collection.updateOne({ _id: id, revision: old.revision, archived: false }, {
    $set: { ...fields, revision: input.revision + 1, updatedAt, updatedBy: author },
    $push: { history: { text: old.text, line: old.line, from: old.from, to: old.to, revision: input.revision, changedAt: updatedAt, changedBy: author } },
  });
  if (!result.matchedCount) throw Object.assign(new Error('This note has changed. Reload before editing.'), { statusCode: 409 });
  return collection.findOne({ _id: id });
}
module.exports = { validate, saveNote, readNotes, updateNote };
