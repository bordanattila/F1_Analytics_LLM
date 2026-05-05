import { useMemo } from 'react';
import type { TrackMap as TrackMapData, CornerAnalysisData, Driver } from '../types/f1';
import './TrackMap.css';

interface Props {
  trackData: TrackMapData;
  highlightedCorner?: number | null;
  onCornerHover?: (cornerNumber: number | null) => void;
  cornerAnalysis?: CornerAnalysisData[];
  driver1?: Driver;
  driver2?: Driver;
}

export function TrackMap({ trackData, highlightedCorner, onCornerHover, cornerAnalysis, driver1, driver2 }: Props) {
  const { track_points, corners, rotation } = trackData;
  
  // Determine colors for each driver (always use team color)
  const color1 = driver1 ? `#${driver1.team_color}` : '#00ff00';
  const color2 = driver2 ? `#${driver2.team_color}` : '#ff4444';
  const sameTeam = driver1 && driver2 ? driver1.team_name === driver2.team_name : false;
  
  // Debug logging
  if (driver1 && driver2) {
    console.log('[TrackMap] Driver comparison:', {
      driver1: driver1.abbreviation,
      team1: driver1.team_name,
      driver2: driver2.abbreviation,
      team2: driver2.team_name,
      sameTeam,
    });
  }

  // Calculate SVG viewBox and transform coordinates
  // Note: We invert Y-axis because SVG has Y increasing downward, 
  // but telemetry data has Y increasing upward
  const { viewBox, pathData, transformedCorners, startPoint, invertedPoints } = useMemo(() => {
    if (!track_points || track_points.length === 0) {
      return { viewBox: '0 0 100 100', pathData: '', transformedCorners: [], startPoint: null, invertedPoints: [] };
    }

    // Invert Y coordinates
    const inverted = track_points.map(p => ({ x: p.x, y: -p.y }));
    const invertedCorners = corners.map(c => ({ ...c, y: -c.y }));

    // Get bounds from inverted coordinates
    let minX = Infinity, maxX = -Infinity;
    let minY = Infinity, maxY = -Infinity;

    inverted.forEach(p => {
      minX = Math.min(minX, p.x);
      maxX = Math.max(maxX, p.x);
      minY = Math.min(minY, p.y);
      maxY = Math.max(maxY, p.y);
    });

    invertedCorners.forEach(c => {
      minX = Math.min(minX, c.x);
      maxX = Math.max(maxX, c.x);
      minY = Math.min(minY, c.y);
      maxY = Math.max(maxY, c.y);
    });

    const width = maxX - minX;
    const height = maxY - minY;
    const padding = Math.max(width, height) * 0.1;

    // Create path data with inverted Y
    const path = inverted.map((p, i) => {
      const cmd = i === 0 ? 'M' : 'L';
      return `${cmd} ${p.x} ${p.y}`;
    }).join(' ') + ' Z';

    // Transform corners for display with inverted Y
    const transformed = invertedCorners.map(c => ({
      ...c,
      displayX: c.x,
      displayY: c.y,
    }));

    return {
      viewBox: `${minX - padding} ${minY - padding} ${width + padding * 2} ${height + padding * 2}`,
      pathData: path,
      transformedCorners: transformed,
      startPoint: inverted.length > 0 ? inverted[0] : null,
      invertedPoints: inverted,
    };
  }, [track_points, corners]);

  // Create colored segments based on corner analysis (which driver dominates each corner)
  const segmentPaths = useMemo(() => {
    if (!cornerAnalysis || !invertedPoints || invertedPoints.length === 0 || !corners.length) {
      return [];
    }
  
    // Map corners -> nearest track point index + analysis
    const cornerIndices: {
      corner: typeof corners[0];
      trackIdx: number;
      analysis: typeof cornerAnalysis[0] | undefined;
    }[] = [];
  
    corners.forEach((corner) => {
      const invertedY = -corner.y;
  
      let closestIdx = 0;
      let closestDist = Infinity;
  
      invertedPoints.forEach((p, i) => {
        const dx = p.x - corner.x;
        const dy = p.y - invertedY;
        const dist = Math.sqrt(dx * dx + dy * dy);
        if (dist < closestDist) {
          closestDist = dist;
          closestIdx = i;
        }
      });
  
      const analysis = cornerAnalysis.find((ca) => ca.corner === corner.number);
      cornerIndices.push({ corner, trackIdx: closestIdx, analysis });
    });
  
    // Sort by position on track (stable-ish)
    cornerIndices.sort((a, b) => a.trackIdx - b.trackIdx || a.corner.number - b.corner.number);
  
    const n = cornerIndices.length;
    const totalPoints = invertedPoints.length;
    if (n === 0) return [];
  
    // Helpers for circular track slicing
    const circularMid = (a: number, b: number) => {
      const aa = a;
      let bb = b;
      if (bb < aa) bb += totalPoints; // unwrap
      return Math.floor((aa + bb) / 2) % totalPoints;
    };
  
    const sliceCircular = (start: number, end: number) => {
      if (start <= end) return invertedPoints.slice(start, end + 1);
      return invertedPoints.slice(start).concat(invertedPoints.slice(0, end + 1));
    };
  
    const segments: { path: string; color: string; cornerNum: number; isDashed: boolean }[] = [];
  
    for (let i = 0; i < n; i++) {
      const prev = cornerIndices[(i - 1 + n) % n];
      const curr = cornerIndices[i];
      const next = cornerIndices[(i + 1) % n];
  
      // Find/borrow analysis for this corner
      let analysis = curr.analysis;
      if (!analysis) {
        // nearest analysis fallback
        for (let offset = 1; offset < n; offset++) {
          const left = cornerIndices[(i - offset + n) % n].analysis;
          const right = cornerIndices[(i + offset) % n].analysis;
          if (left) { analysis = left; break; }
          if (right) { analysis = right; break; }
        }
      }
      if (!analysis) continue; // if truly none exist
  
      // Segment bounds are midpoints between prev->curr and curr->next (circular)
      const startIdx = circularMid(prev.trackIdx, curr.trackIdx);
      const endIdx = circularMid(curr.trackIdx, next.trackIdx);
  
      const segmentPoints = sliceCircular(startIdx, endIdx);
  
      // ✅ allow 2-point segments to avoid tiny gray holes
      if (segmentPoints.length >= 2) {
        const segmentPath = segmentPoints
          .map((p, idx) => `${idx === 0 ? 'M' : 'L'} ${p.x} ${p.y}`)
          .join(' ');
  
        const driver1Faster = analysis.delta_time < 0;
        const segmentColor = driver1Faster ? color1 : color2;
        const isDashed = sameTeam && !driver1Faster; // Driver B dashed when same team
        
        segments.push({
          path: segmentPath,
          color: segmentColor,
          cornerNum: curr.corner.number,
          isDashed,
        });
      }
    }
    
    // Debug logging
    const dashedCount = segments.filter(s => s.isDashed).length;
    console.log('[TrackMap] Segments created:', {
      total: segments.length,
      dashed: dashedCount,
      sameTeam,
    });
  
    return segments;
  }, [cornerAnalysis, invertedPoints, corners, color1, color2, sameTeam]);
  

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

          {/* Racing line - base */}
          <path
            d={pathData}
            fill="none"
            stroke="#666"
            strokeWidth="150"
            strokeLinecap="round"
            strokeLinejoin="round"
            className="racing-line-base"
          />

          {/* Colored segments showing driver dominance */}
          {segmentPaths.map((segment, idx) => (
            <path
              key={`segment-${idx}`}
              d={segment.path}
              fill="none"
              stroke={segment.color}
              strokeWidth="200"
              strokeLinecap="round"
              strokeLinejoin="round"
              strokeDasharray={segment.isDashed ? "400 300" : undefined}
              opacity={highlightedCorner === segment.cornerNum ? 1 : 0.7}
              className="dominance-segment"
            />
          ))}

          {/* Start/Finish line */}
          {startPoint && (
            <g className="start-finish">
              <line
                x1={startPoint.x - 400}
                y1={startPoint.y}
                x2={startPoint.x + 400}
                y2={startPoint.y}
                stroke="#fff"
                strokeWidth="80"
              />
              <text
                x={startPoint.x}
                y={startPoint.y - 600}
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
      
      {/* Driver Dominance Legend */}
      {driver1 && driver2 && cornerAnalysis && (
        <div className="dominance-legend">
          <span className="legend-label">Faster through corner:</span>
          <div className="legend-item">
            <span className="legend-line solid" style={{ backgroundColor: color1 }}></span>
            <span>{driver1.abbreviation}</span>
          </div>
          <div className="legend-item">
            <span 
              className={`legend-line ${sameTeam ? 'dashed' : 'solid'}`} 
              style={{ backgroundColor: sameTeam ? 'transparent' : color2, borderColor: color2 }}
            ></span>
            <span>{driver2.abbreviation}</span>
          </div>
        </div>
      )}
    </div>
  );
}

