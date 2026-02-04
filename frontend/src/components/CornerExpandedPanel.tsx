import { MetricCompareRow } from './MetricCompareRow';
import type { CornerAnalysisData, Driver } from '../types/f1';
import './CornerExpandedPanel.css';

interface Props {
  corner: CornerAnalysisData;
  driver1: Driver;
  driver2: Driver;
  sameTeam: boolean;
}

export function CornerExpandedPanel({ corner, driver1, driver2, sameTeam }: Props) {
  const color1 = `#${driver1.team_color}`;
  const color2 = `#${driver2.team_color}`;
  
  const driver1Faster = corner.delta_time < 0;
  const fasterDriver = driver1Faster ? driver1 : driver2;

  // Calculate deltas
  const entryDelta = corner.driver1.entry_speed - corner.driver2.entry_speed;
  const minDelta = corner.driver1.min_speed - corner.driver2.min_speed;
  const exitDelta = corner.driver1.exit_speed - corner.driver2.exit_speed;
  const coastDelta = corner.driver1.coast_time - corner.driver2.coast_time;

  // Braking deltas
  const brakeDelta = corner.driver1.brake_start && corner.driver2.brake_start 
    ? corner.driver1.brake_start - corner.driver2.brake_start 
    : null;
  const throttleDelta = corner.driver1.throttle_pickup && corner.driver2.throttle_pickup
    ? corner.driver1.throttle_pickup - corner.driver2.throttle_pickup
    : null;

  return (
    <div className="corner-expanded-panel">
      {/* Header */}
      <div className="panel-header">
        <div className="corner-title">
          <span className="turn-num">Turn {corner.corner}{corner.corner_letter}</span>
          <span className={`time-delta ${driver1Faster ? 'gain' : 'loss'}`}>
            {driver1Faster ? '-' : '+'}{Math.abs(corner.delta_time).toFixed(3)}s
          </span>
        </div>
        <div className="faster-indicator">
          <span style={{ color: driver1Faster ? color1 : color2 }}>
            {fasterDriver.abbreviation}
          </span>
          <span className="text-muted">faster</span>
        </div>
      </div>

      {/* Two-column grid */}
      <div className="panel-grid">
        {/* Column 1: Speed */}
        <div className="panel-section">
          <h5 className="section-title">Speed (km/h)</h5>
          <div className="section-content">
            <MetricCompareRow
              label="Entry"
              aValue={corner.driver1.entry_speed}
              bValue={corner.driver2.entry_speed}
              deltaValue={`${entryDelta > 0 ? '+' : ''}${entryDelta.toFixed(0)}`}
              deltaDirection={entryDelta > 0 ? 'gain' : entryDelta < 0 ? 'loss' : 'neutral'}
              driver1={driver1}
              driver2={driver2}
              sameTeam={sameTeam}
            />
            <MetricCompareRow
              label="Min (Apex)"
              aValue={corner.driver1.min_speed}
              bValue={corner.driver2.min_speed}
              deltaValue={`${minDelta > 0 ? '+' : ''}${minDelta.toFixed(0)}`}
              deltaDirection={minDelta > 0 ? 'gain' : minDelta < 0 ? 'loss' : 'neutral'}
              driver1={driver1}
              driver2={driver2}
              sameTeam={sameTeam}
            />
            <MetricCompareRow
              label="Exit"
              aValue={corner.driver1.exit_speed}
              bValue={corner.driver2.exit_speed}
              deltaValue={`${exitDelta > 0 ? '+' : ''}${exitDelta.toFixed(0)}`}
              deltaDirection={exitDelta > 0 ? 'gain' : exitDelta < 0 ? 'loss' : 'neutral'}
              driver1={driver1}
              driver2={driver2}
              sameTeam={sameTeam}
            />
          </div>
        </div>

        {/* Column 2: Braking & Traction */}
        <div className="panel-section">
          <h5 className="section-title">Braking & Traction</h5>
          <div className="section-content">
            <MetricCompareRow
              label="Brake Start"
              aValue={corner.driver1.brake_start ? corner.driver1.brake_start : '-'}
              bValue={corner.driver2.brake_start ? corner.driver2.brake_start : '-'}
              deltaValue={brakeDelta ? `${Math.abs(brakeDelta).toFixed(0)}m ${brakeDelta > 0 ? 'later' : 'earlier'}` : undefined}
              deltaDirection={brakeDelta ? (brakeDelta > 0 ? 'gain' : 'loss') : 'neutral'}
              unit={corner.driver1.brake_start ? 'm' : ''}
              driver1={driver1}
              driver2={driver2}
              sameTeam={sameTeam}
            />
            <MetricCompareRow
              label="Throttle Pickup"
              aValue={corner.driver1.throttle_pickup ? corner.driver1.throttle_pickup : '-'}
              bValue={corner.driver2.throttle_pickup ? corner.driver2.throttle_pickup : '-'}
              deltaValue={throttleDelta ? `${Math.abs(throttleDelta).toFixed(0)}m ${throttleDelta < 0 ? 'earlier' : 'later'}` : undefined}
              deltaDirection={throttleDelta ? (throttleDelta < 0 ? 'gain' : 'loss') : 'neutral'}
              unit={corner.driver1.throttle_pickup ? 'm' : ''}
              driver1={driver1}
              driver2={driver2}
              sameTeam={sameTeam}
            />
            <MetricCompareRow
              label="Coast Time"
              aValue={corner.driver1.coast_time.toFixed(3)}
              bValue={corner.driver2.coast_time.toFixed(3)}
              deltaValue={`${coastDelta > 0 ? '+' : ''}${coastDelta.toFixed(3)}s`}
              deltaDirection={coastDelta < 0 ? 'gain' : coastDelta > 0 ? 'loss' : 'neutral'}
              driver1={driver1}
              driver2={driver2}
              sameTeam={sameTeam}
            />
          </div>
        </div>
      </div>
    </div>
  );
}




