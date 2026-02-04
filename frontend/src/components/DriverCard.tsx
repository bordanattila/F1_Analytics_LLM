import type { Driver, DriverLap, DriverStats } from '../types/f1';
import './DriverCard.css';

interface Props {
  driver: Driver;
  lap: DriverLap | null;
  stats: DriverStats | null;
  gap: number | null;
  isLoading?: boolean;
  sameTeam?: boolean; // Dashed style for second driver in same-team comparison
}

export function DriverCard({ driver, lap, stats, gap, isLoading, sameTeam }: Props) {
  const teamColor = `#${driver.team_color}`;

  const formatGap = (gap: number | null) => {
    if (gap === null || gap === 0) return '-';
    return gap > 0 ? `+${gap.toFixed(3)}s` : `${gap.toFixed(3)}s`;
  };

  return (
    <div 
      className={`driver-card ${sameTeam ? 'same-team' : ''}`}
      style={{ borderLeftColor: teamColor }}
    >
      {isLoading && <div className="card-loading-overlay" />}
      
      <div className="card-header">
        <div className="position" style={{ color: teamColor }}>
          <span className="team-name positionNumber" style={{ fontSize: '1.2rem', fontWeight: 'bold' }}>Position</span>
          <br />
          {driver.position}
        </div>
        <div className="driver-info">
          <div className="driver-name">
            <span className="team-name" style={{ fontSize: '1.2rem', fontWeight: 'bold' }}>Driver</span>
            {driver.first_name}
            <span style={{ color: teamColor }}>{driver.last_name.toUpperCase()}</span>
          </div>
          <div className="team-name">{driver.team_name}</div>
        </div>
      </div>

      <div className="lap-times">
        <div className="time-box">
          <div className="time-label">LAP TIME</div>
          <div className="time-value">{lap?.lap_time || 'N/A'}</div>
        </div>
        <div className="time-box">
          <div className="time-label">GAP</div>
          <div className="time-value">{formatGap(gap)}</div>
        </div>
      </div>

      <div className="divider" />

      <div className="stats-grid">
        <div className="stat-box">
          <div className="stat-value throttle">{stats?.full_throttle || 0}%</div>
          <div className="stat-label">FULL THROTTLE</div>
        </div>
        <div className="stat-box">
          <div className="stat-value braking">{stats?.heavy_braking || 0}%</div>
          <div className="stat-label">HEAVY BRAKING</div>
        </div>
        <div className="stat-box">
          <div className="stat-value cornering">{stats?.cornering || 0}%</div>
          <div className="stat-label">CORNERING</div>
        </div>
      </div>

      {lap && (
        <>
          <div className="divider" />
          <div className="sector-times">
            <div className="sector">
              <span className="sector-label">S1</span>
              <span className="sector-value">
                {lap.sector1_time?.toFixed(3) || '-'}
              </span>
            </div>
            <div className="sector">
              <span className="sector-label">S2</span>
              <span className="sector-value">
                {lap.sector2_time?.toFixed(3) || '-'}
              </span>
            </div>
            <div className="sector">
              <span className="sector-label">S3</span>
              <span className="sector-value">
                {lap.sector3_time?.toFixed(3) || '-'}
              </span>
            </div>
          </div>
        </>
      )}
    </div>
  );
}

