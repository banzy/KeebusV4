import React from 'react';

const StopButton = ({ zeroblock, toggleChecked, showReported }) => {
  // Format timestamps for debugging tooltip
  const fromTimestamp = zeroblock.timeblock
    ? new Date(zeroblock.timeblock[0] * 1000).toLocaleString()
    : 'N/A';
  const toTimestamp = zeroblock.timeblock
    ? zeroblock.timeblock[1] === 0
      ? 'Still active'
      : new Date(zeroblock.timeblock[1] * 1000).toLocaleString()
    : 'N/A';

  const debugInfo = `ID: ${zeroblock.id}
Duration: ${zeroblock.duration} min
From timestamp: ${fromTimestamp}
To timestamp: ${toTimestamp}
Raw from: ${zeroblock.timeblock ? zeroblock.timeblock[0] : 'N/A'}
Raw to: ${zeroblock.timeblock ? zeroblock.timeblock[1] : 'N/A'}`;

  return (
    <div
      className={`square-button ${zeroblock.checked ? 'checked' : ''} 
        ${zeroblock.reported ? 'reported' : ''}
        ${zeroblock.auto_reported ? 'autoreported' : ''}
        ${zeroblock.reported && !showReported ? 'hide' : ''}`}
      onClick={() => toggleChecked(zeroblock.id, zeroblock.reported)}
      title={zeroblock.auto_reported ? 'parada ya reportada en SAP' : debugInfo}
    >
      <div style={{ lineHeight: 1.3 }}>
        {zeroblock.id}: <b>{zeroblock.duration}</b> min
        <br />
        {zeroblock.from}
        <br />
        {zeroblock.to}
      </div>
    </div>
  );
};

export default StopButton;
