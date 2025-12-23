import type { Driver, DriverLap, CornerAnalysisData } from '../types/f1';
import './InsightCards.css';

interface InsightCardsProps {
  driver1: Driver;
  driver2: Driver;
  lap1: DriverLap | null;
  lap2: DriverLap | null;
  cornerAnalysis: CornerAnalysisData[] | undefined;
}

export function InsightCards({
  driver1,
  driver2,
  lap1,
  lap2,
  cornerAnalysis,
}: InsightCardsProps) {
  // Calculate total lap time delta
  const lapDelta = lap1?.lap_time_seconds && lap2?.lap_time_seconds
    ? lap1.lap_time_seconds - lap2.lap_time_seconds
    : null;

  // Find biggest gain and loss corners using reduce for proper TypeScript inference
  const biggestGain = cornerAnalysis && cornerAnalysis.length > 0
    ? cornerAnalysis.reduce<CornerAnalysisData | null>((best, corner) => {
        // Negative delta = driver1 faster (gain for driver1)
        if (!best || corner.delta_time < best.delta_time) return corner;
        return best;
      }, null)
    : null;

  const biggestLoss = cornerAnalysis && cornerAnalysis.length > 0
    ? cornerAnalysis.reduce<CornerAnalysisData | null>((worst, corner) => {
        // Positive delta = driver2 faster (loss for driver1)
        if (!worst || corner.delta_time > worst.delta_time) return corner;
        return worst;
      }, null)
    : null;

  // Find sector with largest delta
  const sectors = [
    { name: 'S1', delta: (lap1?.sector1_time ?? 0) - (lap2?.sector1_time ?? 0) },
    { name: 'S2', delta: (lap1?.sector2_time ?? 0) - (lap2?.sector2_time ?? 0) },
    { name: 'S3', delta: (lap1?.sector3_time ?? 0) - (lap2?.sector3_time ?? 0) },
  ];
  
  const largestSectorDelta = sectors.reduce((max, sector) => 
    Math.abs(sector.delta) > Math.abs(max.delta) ? sector : max
  , sectors[0]);

  const formatDelta = (delta: number | null, showSign = true) => {
    if (delta === null) return '—';
    const sign = delta > 0 ? '+' : delta < 0 ? '-' : '';
    const absVal = Math.abs(delta);
    return showSign ? `${sign}${absVal.toFixed(3)}s` : `${absVal.toFixed(3)}s`;
  };

  const sameTeam = driver1.team_name === driver2.team_name;
  const color1 = `#${driver1.team_color}`;
  const color2 = sameTeam ? '#F5E050' : `#${driver2.team_color}`;

  return (
    <div className="insight-cards">
      <h3 className="insight-title">📊 Key Insights</h3>
      
      <div className="insight-stack">
        {/* Total Lap Delta */}
        <div className="insight-card lap-delta">
          <div className="insight-label">Total Lap Delta</div>
          <div className="insight-value-row">
            <span 
              className="insight-value" 
              style={{ color: lapDelta && lapDelta < 0 ? color1 : color2 }}
            >
              {formatDelta(lapDelta)}
            </span>
            {lapDelta !== null && (
              <span className="insight-winner">
                {lapDelta < 0 ? driver1.abbreviation : driver2.abbreviation} faster
              </span>
            )}
          </div>
        </div>

        {/* Biggest Gain Corner */}
        {biggestGain && (
          <div className="insight-card gain">
            <div className="insight-label">
              <span className="insight-icon" style={{ color: color1 }}>▲</span>
              Best Corner ({driver1.abbreviation})
            </div>
            <div className="insight-value-row">
              <span className="corner-num">T{biggestGain.corner}</span>
              <span className="insight-value gain-value">
                {formatDelta(biggestGain.delta_time)}
              </span>
            </div>
          </div>
        )}

        {/* Biggest Loss Corner */}
        {biggestLoss && (
          <div className="insight-card loss">
            <div className="insight-label">
              <span className="insight-icon" style={{ color: color2 }}>▼</span>
              Worst Corner ({driver1.abbreviation})
            </div>
            <div className="insight-value-row">
              <span className="corner-num">T{biggestLoss.corner}</span>
              <span className="insight-value loss-value">
                {formatDelta(biggestLoss.delta_time)}
              </span>
            </div>
          </div>
        )}

        {/* Sector with Largest Delta */}
        <div className="insight-card sector">
          <div className="insight-label">Largest Sector Gap</div>
          <div className="insight-value-row">
            <span className="sector-badge">{largestSectorDelta.name}</span>
            <span 
              className="insight-value"
              style={{ color: largestSectorDelta.delta < 0 ? color1 : color2 }}
            >
              {formatDelta(largestSectorDelta.delta)}
            </span>
            <span className="insight-winner">
              {largestSectorDelta.delta < 0 ? driver1.abbreviation : driver2.abbreviation}
            </span>
          </div>
        </div>
      </div>
    </div>
  );
}

