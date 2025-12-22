import { ArrowRight, Gauge, Target } from 'lucide-react';
import type { CornerAnalysisData, Driver } from '../types/f1';
import './CornerDetail.css';

interface Props {
  corner: CornerAnalysisData;
  driver1: Driver;
  driver2: Driver;
}

export function CornerDetail({ corner, driver1, driver2 }: Props) {
  const sameTeam = driver1.team_name === driver2.team_name;
  const color1 = `#${driver1.team_color}`;
  const color2 = sameTeam ? '#F5E050' : `#${driver2.team_color}`;

  const deltaClass = corner.delta_time > 0 ? 'delta-loss' : corner.delta_time < 0 ? 'delta-gain' : '';
  const deltaSign = corner.delta_time >= 0 ? '+' : '';

  const SpeedCard = ({ 
    label, 
    speed1, 
    speed2, 
    icon 
  }: { 
    label: string; 
    speed1: number; 
    speed2: number; 
    icon: React.ReactNode;
  }) => {
    const diff = speed1 - speed2;
    const diffClass = diff > 0 ? 'faster' : diff < 0 ? 'slower' : '';
    
    return (
      <div className="speed-card">
        <div className="speed-card-header">
          {icon}
          <span>{label}</span>
        </div>
        <div className="speed-card-values">
          <div className="driver-speed" style={{ borderColor: color1 }}>
            <span className="speed-abbr" style={{ color: color1 }}>{driver1.abbreviation}</span>
            <span className="speed-value">{speed1}</span>
            <span className="speed-unit">km/h</span>
          </div>
          <div className="speed-diff-arrow">
            <ArrowRight size={16} />
            <span className={`speed-diff ${diffClass}`}>
              {diff > 0 ? '+' : ''}{diff.toFixed(0)}
            </span>
          </div>
          <div className="driver-speed" style={{ borderColor: color2 }}>
            <span className="speed-abbr" style={{ color: color2 }}>{driver2.abbreviation}</span>
            <span className="speed-value">{speed2}</span>
            <span className="speed-unit">km/h</span>
          </div>
        </div>
      </div>
    );
  };

  return (
    <div className="corner-detail">
      <div className="corner-detail-header">
        <div className="corner-badge">
          <Target size={18} />
          <span className="corner-name">Turn {corner.corner}{corner.corner_letter}</span>
        </div>
        <div className={`corner-delta ${deltaClass}`}>
          <span className="delta-label">Time Δ</span>
          <span className="delta-value">{deltaSign}{corner.delta_time.toFixed(3)}s</span>
        </div>
      </div>

      <div className="speed-cards-grid">
        <SpeedCard
          label="Entry"
          speed1={corner.driver1.entry_speed}
          speed2={corner.driver2.entry_speed}
          icon={<span className="phase-icon entry">→</span>}
        />
        <SpeedCard
          label="Apex"
          speed1={corner.driver1.min_speed}
          speed2={corner.driver2.min_speed}
          icon={<Gauge size={14} />}
        />
        <SpeedCard
          label="Exit"
          speed1={corner.driver1.exit_speed}
          speed2={corner.driver2.exit_speed}
          icon={<span className="phase-icon exit">→</span>}
        />
      </div>

      <div className="corner-metrics">
        <div className="metric-group">
          <h4>Braking</h4>
          <div className="metric-row">
            <span className="metric-label">Brake Point</span>
            <div className="metric-values">
              <span style={{ color: color1 }}>
                {corner.driver1.brake_start ? `${corner.driver1.brake_start}m` : '-'}
              </span>
              <span className="metric-vs">vs</span>
              <span style={{ color: color2 }}>
                {corner.driver2.brake_start ? `${corner.driver2.brake_start}m` : '-'}
              </span>
            </div>
          </div>
          <div className="metric-row">
            <span className="metric-label">Release</span>
            <div className="metric-values">
              <span style={{ color: color1 }}>
                {corner.driver1.brake_release ? `${corner.driver1.brake_release}m` : '-'}
              </span>
              <span className="metric-vs">vs</span>
              <span style={{ color: color2 }}>
                {corner.driver2.brake_release ? `${corner.driver2.brake_release}m` : '-'}
              </span>
            </div>
          </div>
        </div>

        <div className="metric-group">
          <h4>Traction</h4>
          <div className="metric-row">
            <span className="metric-label">Throttle On</span>
            <div className="metric-values">
              <span style={{ color: color1 }}>
                {corner.driver1.throttle_pickup ? `${corner.driver1.throttle_pickup}m` : '-'}
              </span>
              <span className="metric-vs">vs</span>
              <span style={{ color: color2 }}>
                {corner.driver2.throttle_pickup ? `${corner.driver2.throttle_pickup}m` : '-'}
              </span>
            </div>
          </div>
          <div className="metric-row">
            <span className="metric-label">Coast Time</span>
            <div className="metric-values">
              <span style={{ color: color1 }}>
                {corner.driver1.coast_time.toFixed(2)}s
              </span>
              <span className="metric-vs">vs</span>
              <span style={{ color: color2 }}>
                {corner.driver2.coast_time.toFixed(2)}s
              </span>
            </div>
          </div>
        </div>
      </div>
    </div>
  );
}

