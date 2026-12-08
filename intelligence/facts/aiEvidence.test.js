'use strict';
const assert = require('assert');
const { buildAiEvidence } = require('./aiEvidence');

const base = {
  line: 'B13', question: 'overview', limitations: ['Stop causes are unavailable.'],
  evidence: {
    from: new Date('2026-12-03T00:00:00Z'), to: new Date('2026-12-03T00:05:00Z'),
    states: { RUNNING: { seconds: 120, units: 80 } },
    coveredSeconds: 120, missingSeconds: 180, overlapSeconds: 0,
    unitsComplete: false, partialUnits: false, segmentCount: 1,
  },
};
const evidence = buildAiEvidence(base);
assert.equal(evidence.states.RUNNING.units, 80);
assert.equal(evidence.coverage.missingSeconds, 180);
assert.match(evidence.warnings.join(' '), /not covered/);
const overlapping = buildAiEvidence({ ...base, evidence: { ...base.evidence, overlapSeconds: 20 } });
assert.equal(overlapping.states.RUNNING.seconds, null);
assert.equal(overlapping.states.RUNNING.units, null);
assert.match(overlapping.warnings.join(' '), /Overlapping/);
const partial = buildAiEvidence({ ...base, evidence: { ...base.evidence, partialUnits: true } });
assert.match(partial.warnings.join(' '), /boundaries/);
const empty = buildAiEvidence({ ...base, evidence: { ...base.evidence, states: {}, segmentCount: 0 } });
assert.match(empty.warnings.join(' '), /No production facts/);
assert.throws(() => buildAiEvidence({}), /Invalid question result/);
assert.equal(base.evidence.states.RUNNING.units, 80);
