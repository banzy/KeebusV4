import React, { useEffect, useRef } from 'react';

const RedLinesOverlay = ({
  density = 64, // Default: 1 line per 40px of width
  minSpeed = 0.1,
  maxSpeed = 0.5,
  minWidth = 1,
  maxWidth = 2.8,
  minOpacity = 0.2,
  maxOpacity = 0.4,
  color = '235, 87, 6', // Default: red
  zIndex = 10,
  className = '',
}) => {
  const canvasRef = useRef(null);

  useEffect(() => {
    const canvas = canvasRef.current;
    if (!canvas) return;

    const ctx = canvas.getContext('2d');
    if (!ctx) return;

    // Ensure the canvas is transparent
    canvas.style.backgroundColor = 'transparent';

    // Line properties - Initialize lines array BEFORE resize
    const lines = [];

    // Create initial lines
    const createLines = () => {
      lines.length = 0; // Clear existing lines
      const lineCount = Math.floor(canvas.width / density);

      for (let i = 0; i < lineCount; i++) {
        lines.push({
          x: Math.random() * canvas.width,
          height: Math.random() * canvas.height * 0.8,
          speed: minSpeed + Math.random() * (maxSpeed - minSpeed),
          width: minWidth + Math.random() * (maxWidth - minWidth),
          opacity: minOpacity + Math.random() * (maxOpacity - minOpacity),
        });
      }
    };

    // Set canvas to full container size
    const resize = () => {
      const container = canvas.parentElement;
      if (!container) return;

      canvas.width = container.clientWidth;
      canvas.height = container.clientHeight;

      // Now lines is already defined
      createLines();
    };

    window.addEventListener('resize', resize);
    resize();

    // Animation loop
    let animationFrameId;

    const animate = () => {
      // Clear canvas with transparency
      ctx.clearRect(0, 0, canvas.width, canvas.height);

      // Draw and update each line
      lines.forEach((line, index) => {
        // Draw the line
        ctx.beginPath();
        ctx.moveTo(line.x, canvas.height);
        ctx.lineTo(line.x, canvas.height - line.height);

        // Add a small glow effect
        ctx.shadowBlur = 5;
        ctx.shadowColor = `rgba(${color}, 0.5)`;

        // Set line style
        ctx.strokeStyle = `rgba(${color}, ${line.opacity})`;
        ctx.lineWidth = line.width;
        ctx.stroke();

        // Add a dot at the top
        ctx.beginPath();
        ctx.arc(
          line.x,
          canvas.height - line.height,
          line.width + 1,
          0,
          Math.PI * 2
        );
        ctx.fillStyle = `rgba(${color}, ${line.opacity})`;
        ctx.fill();

        // Move the line up
        line.height += line.speed;

        // Reset line when it goes off screen
        if (canvas.height - line.height < 0) {
          lines[index] = {
            x: Math.random() * canvas.width,
            height: 0,
            speed: minSpeed + Math.random() * (maxSpeed - minSpeed),
            width: minWidth + Math.random() * (maxWidth - minWidth),
            opacity: minOpacity + Math.random() * (maxOpacity - minOpacity),
          };
        }
      });

      animationFrameId = requestAnimationFrame(animate);
    };

    animate();

    // Cleanup
    return () => {
      window.removeEventListener('resize', resize);
      cancelAnimationFrame(animationFrameId);
    };
  }, [
    density,
    minSpeed,
    maxSpeed,
    minWidth,
    maxWidth,
    minOpacity,
    maxOpacity,
    color,
  ]);

  return (
    <>
      <canvas
        ref={canvasRef}
        style={{
          position: 'absolute',
          top: 0,
          left: 0,
          width: '100%',
          height: '100%',
          pointerEvents: 'none',
          zIndex: zIndex,
          backgroundColor: 'transparent',
        }}
        className={className}
      />
      {/* Temporary debug element */}
      <div
        style={{
          position: 'absolute',
          top: 10,
          left: 10,
          color: 'white',
          zIndex: 9999,
        }}
      ></div>
    </>
  );
};

export default RedLinesOverlay;
