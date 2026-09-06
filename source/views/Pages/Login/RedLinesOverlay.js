import React from 'react';

// Simplified version - solid dark gray background (original animated version saved as RedLinesOverlay.original.js)
const RedLinesOverlay = ({ zIndex = 10, className = '' }) => {
  return (
    <div
      style={{
        position: 'absolute',
        top: 0,
        left: 0,
        width: '100%',
        height: '100%',
        pointerEvents: 'none',
        zIndex: zIndex,
        backgroundColor: '#2d2d2d', // Dark gray
      }}
      className={className}
    />
  );
};

export default RedLinesOverlay;
