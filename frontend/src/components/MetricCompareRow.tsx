import type { Driver } from '../types/f1';
import './MetricCompareRow.css';

interface Props {
  label: string;
  aValue: string | number;
  bValue: string | number;
  deltaValue?: string | number;
  deltaDirection?: 'gain' | 'loss' | 'neutral';
  unit?: string;
  driver1: Driver;
  driver2: Driver;
  sameTeam: boolean;
}

export function MetricCompareRow({
  label,
  aValue,
  bValue,
  deltaValue,
  deltaDirection = 'neutral',
  unit = '',
  driver1,
  driver2,
  sameTeam,
}: Props) {
  const color1 = `#${driver1.team_color}`;
  const color2 = `#${driver2.team_color}`;

  return (
    <div className="metric-compare-row">
      <div className="metric-label">{label}</div>
      <div className="metric-values">
        <div className="driver-value driver-a" style={{ color: color1 }}>
          <span className="driver-abbr">{driver1.abbreviation}</span>
          <span className="value">{aValue}{unit}</span>
        </div>
        <div 
          className={`driver-value driver-b ${sameTeam ? 'dashed' : ''}`} 
          style={{ color: color2 }}
        >
          <span className="driver-abbr">{driver2.abbreviation}</span>
          <span className="value">{bValue}{unit}</span>
        </div>
        {deltaValue !== undefined && (
          <div className={`metric-delta ${deltaDirection}`}>
            Δ {deltaValue}
          </div>
        )}
      </div>
    </div>
  );
}




