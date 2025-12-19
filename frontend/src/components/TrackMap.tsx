import { useMemo } from 'react';
import type { TrackMap as TrackMapData } from '../types/f1';
import './TrackMap.css';

interface Props {
  trackData: TrackMapData;
  highlightedCorner?: number | null;
  onCornerHover?: (cornerNumber: number | null) => void;
}

export function TrackMap({ trackData, highlightedCorner, onCornerHover }: Props) {
  const { track_points, corners, rotation } = trackData;

  // Calculate SVG viewBox and transform coordinates
  const { viewBox, pathData, transformedCorners } = useMemo(() => {
    if (!track_points || track_points.length === 0) {
      return { viewBox: '0 0 100 100', pathData: '', transformedCorners: [] };
    }

    // Get bounds
    let minX = Infinity, maxX = -Infinity;
    let minY = Infinity, maxY = -Infinity;

    track_points.forEach(p => {
      minX = Math.min(minX, p.x);
      maxX = Math.max(maxX, p.x);
      minY = Math.min(minY, p.y);
      maxY = Math.max(maxY, p.y);
    });

    corners.forEach(c => {
      minX = Math.min(minX, c.x);
      maxX = Math.max(maxX, c.x);
      minY = Math.min(minY, c.y);
      maxY = Math.max(maxY, c.y);
    });

    const width = maxX - minX;
    const height = maxY - minY;
    const padding = Math.max(width, height) * 0.1;

    // Create path data
    const path = track_points.map((p, i) => {
      const cmd = i === 0 ? 'M' : 'L';
      return `${cmd} ${p.x} ${p.y}`;
    }).join(' ') + ' Z';

    // Transform corners for display
    const transformed = corners.map(c => ({
      ...c,
      displayX: c.x,
      displayY: c.y,
    }));

    return {
      viewBox: `${minX - padding} ${minY - padding} ${width + padding * 2} ${height + padding * 2}`,
      pathData: path,
      transformedCorners: transformed,
    };
  }, [track_points, corners]);

  if (!track_points || track_points.length === 0) {
    return (
      <div className="track-map-container">
        <div className="track-map-placeholder">
          <p>Track map not available</p>
        </div>
      </div>
    );
  }

  return (
    <div className="track-map-container">
      <h3 className="track-map-title">🏁 Circuit Layout</h3>
      <div className="track-map-wrapper">
        <svg
          viewBox={viewBox}
          className="track-map-svg"
          style={{ transform: `rotate(${-rotation}deg)` }}
        >
          {/* Track outline */}
          <path
            d={pathData}
            fill="none"
            stroke="#333"
            strokeWidth="800"
            strokeLinecap="round"
            strokeLinejoin="round"
            className="track-outline"
          />
          
          {/* Track surface */}
          <path
            d={pathData}
            fill="none"
            stroke="#1a1a2e"
            strokeWidth="600"
            strokeLinecap="round"
            strokeLinejoin="round"
            className="track-surface"
          />

          {/* Racing line */}
          <path
            d={pathData}
            fill="none"
            stroke="#e10600"
            strokeWidth="100"
            strokeLinecap="round"
            strokeLinejoin="round"
            strokeDasharray="400 200"
            className="racing-line"
          />

          {/* Start/Finish line */}
          {track_points.length > 0 && (
            <g className="start-finish">
              <line
                x1={track_points[0].x - 400}
                y1={track_points[0].y}
                x2={track_points[0].x + 400}
                y2={track_points[0].y}
                stroke="#fff"
                strokeWidth="80"
              />
              <text
                x={track_points[0].x}
                y={track_points[0].y - 600}
                textAnchor="middle"
                fill="#fff"
                fontSize="400"
                fontWeight="bold"
              >
                S/F
              </text>
            </g>
          )}

          {/* Corner markers */}
          {transformedCorners.map((corner) => (
            <g
              key={`${corner.number}${corner.letter}`}
              className={`corner-marker ${highlightedCorner === corner.number ? 'highlighted' : ''}`}
              onMouseEnter={() => onCornerHover?.(corner.number)}
              onMouseLeave={() => onCornerHover?.(null)}
            >
              <circle
                cx={corner.displayX}
                cy={corner.displayY}
                r="300"
                fill={highlightedCorner === corner.number ? '#e10600' : '#1a1a2e'}
                stroke="#e10600"
                strokeWidth="60"
              />
              <text
                x={corner.displayX}
                y={corner.displayY}
                textAnchor="middle"
                dominantBaseline="central"
                fill="#fff"
                fontSize="350"
                fontWeight="bold"
                style={{ transform: `rotate(${rotation}deg)`, transformOrigin: `${corner.displayX}px ${corner.displayY}px` }}
              >
                {corner.number}
              </text>
            </g>
          ))}
        </svg>
      </div>
      
      {/* Corner Legend */}
      {/* <div className="corner-legend">
        {corners.map((corner) => (
          <div
            key={`${corner.number}${corner.letter}`}
            className={`corner-badge ${highlightedCorner === corner.number ? 'highlighted' : ''}`}
            onMouseEnter={() => onCornerHover?.(corner.number)}
            onMouseLeave={() => onCornerHover?.(null)}
          >
            T{corner.number}{corner.letter}
          </div>
        ))}
      </div> */}
    </div>
  );
}

