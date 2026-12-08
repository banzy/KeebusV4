'use strict';

// Adapt deterministic question results for a future AI path. This module has no
// database or network access and does not change the existing question API.
function buildAiEvidence(result) {
  if (!result || !result.evidence || !Array.isArray(result.limitations)) {
    throw new TypeError('Invalid question result');
  }
  const source = result.evidence;
  const overlaps = source.overlapSeconds > 0;
  const hasData = source.segmentCount > 0;
  const warnings = result.limitations.slice();
  if (!hasData) warnings.push('No production facts are available for this interval.');
  if (source.missingSeconds > 0) warnings.push('Some time is not covered by production facts.');
  if (overlaps) warnings.push('Overlapping facts prevent reliable state and output totals.');
  if (source.partialUnits) warnings.push('Output from segments crossing interval boundaries is excluded.');

  const states = {};
  for (const [name, values] of Object.entries(source.states || {})) {
    states[name] = {
      seconds: overlaps ? null : values.seconds,
      units: overlaps ? null : values.units,
    };
  }
  return {
    version: 1,
    line: result.line,
    operation: result.question,
    from: source.from,
    to: source.to,
    states,
    coverage: {
      coveredSeconds: source.coveredSeconds,
      missingSeconds: source.missingSeconds,
      overlapSeconds: source.overlapSeconds,
      unitsComplete: source.unitsComplete,
      partialUnits: source.partialUnits,
      segmentCount: source.segmentCount,
    },
    warnings,
  };
}

module.exports = { buildAiEvidence };
