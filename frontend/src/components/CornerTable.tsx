import { useState, useMemo } from 'react';
import { ChevronUp, ChevronDown, Target } from 'lucide-react';
import type { CornerAnalysisData, Driver } from '../types/f1';
import './CornerTable.css';

interface Props {
  corners: CornerAnalysisData[];
  driver1: Driver;
  driver2: Driver;
  selectedCorner: number | null;
  onCornerSelect: (corner: number | null) => void;
}

type SortKey = 'corner' | 'delta_time' | 'min_speed' | 'coast_time';
type SortDir = 'asc' | 'desc';

export function CornerTable({ corners, driver1, driver2, selectedCorner, onCornerSelect }: Props) {
  const [sortKey, setSortKey] = useState<SortKey>('corner');
  const [sortDir, setSortDir] = useState<SortDir>('asc');

  const sameTeam = driver1.team_name === driver2.team_name;
  const color2 = sameTeam ? '#F5E050' : `#${driver2.team_color}`;

  const sortedCorners = useMemo(() => {
    return [...corners].sort((a, b) => {
      let aVal: number, bVal: number;
      
      switch (sortKey) {
        case 'corner':
          aVal = a.corner;
          bVal = b.corner;
          break;
        case 'delta_time':
          aVal = Math.abs(a.delta_time);
          bVal = Math.abs(b.delta_time);
          break;
        case 'min_speed':
          aVal = a.driver1.min_speed;
          bVal = b.driver1.min_speed;
          break;
        case 'coast_time':
          aVal = a.driver1.coast_time + a.driver2.coast_time;
          bVal = b.driver1.coast_time + b.driver2.coast_time;
          break;
        default:
          return 0;
      }
      
      return sortDir === 'asc' ? aVal - bVal : bVal - aVal;
    });
  }, [corners, sortKey, sortDir]);

  const handleSort = (key: SortKey) => {
    if (sortKey === key) {
      setSortDir(sortDir === 'asc' ? 'desc' : 'asc');
    } else {
      setSortKey(key);
      setSortDir('desc');
    }
  };

  const SortIcon = ({ columnKey }: { columnKey: SortKey }) => {
    if (sortKey !== columnKey) return null;
    return sortDir === 'asc' ? <ChevronUp size={14} /> : <ChevronDown size={14} />;
  };

  const formatDelta = (delta: number) => {
    const sign = delta >= 0 ? '+' : '';
    return `${sign}${delta.toFixed(3)}s`;
  };

  return (
    <div className="corner-table-container">
      <div className="corner-table-header">
        <h3>
          <Target size={18} />
          Corner Breakdown
        </h3>
        <p className="table-hint">Click a row to highlight on track & charts</p>
      </div>

      <div className="corner-table-scroll">
        <table className="corner-table">
          <thead>
            <tr>
              <th onClick={() => handleSort('corner')} className="sortable">
                Corner <SortIcon columnKey="corner" />
              </th>
              <th onClick={() => handleSort('delta_time')} className="sortable">
                Δt <SortIcon columnKey="delta_time" />
              </th>
              <th>Entry</th>
              <th onClick={() => handleSort('min_speed')} className="sortable">
                Min V <SortIcon columnKey="min_speed" />
              </th>
              <th>Exit</th>
              <th>Brake</th>
              <th>Throttle</th>
              <th onClick={() => handleSort('coast_time')} className="sortable">
                Coast <SortIcon columnKey="coast_time" />
              </th>
            </tr>
          </thead>
          <tbody>
            {sortedCorners.map((corner) => {
              const isSelected = selectedCorner === corner.corner;
              const deltaClass = corner.delta_time > 0 ? 'delta-positive' : corner.delta_time < 0 ? 'delta-negative' : '';
              
              return (
                <tr
                  key={corner.corner}
                  className={`corner-row ${isSelected ? 'selected' : ''}`}
                  onClick={() => onCornerSelect(isSelected ? null : corner.corner)}
                >
                  <td className="corner-num">
                    T{corner.corner}{corner.corner_letter}
                  </td>
                  <td className={`delta-cell ${deltaClass}`}>
                    {formatDelta(corner.delta_time)}
                  </td>
                  <td className="speed-cell">
                    <div className="speed-compare">
                      <span style={{ color: `#${driver1.team_color}` }}>
                        {corner.driver1.entry_speed}
                      </span>
                      <span className="speed-divider">/</span>
                      <span style={{ color: color2 }}>
                        {corner.driver2.entry_speed}
                      </span>
                    </div>
                  </td>
                  <td className="speed-cell">
                    <div className="speed-compare">
                      <span style={{ color: `#${driver1.team_color}` }}>
                        {corner.driver1.min_speed}
                      </span>
                      <span className="speed-divider">/</span>
                      <span style={{ color: color2 }}>
                        {corner.driver2.min_speed}
                      </span>
                    </div>
                  </td>
                  <td className="speed-cell">
                    <div className="speed-compare">
                      <span style={{ color: `#${driver1.team_color}` }}>
                        {corner.driver1.exit_speed}
                      </span>
                      <span className="speed-divider">/</span>
                      <span style={{ color: color2 }}>
                        {corner.driver2.exit_speed}
                      </span>
                    </div>
                  </td>
                  <td className="distance-cell">
                    {corner.driver1.brake_start ? `${corner.driver1.brake_start}m` : '-'}
                  </td>
                  <td className="distance-cell">
                    {corner.driver1.throttle_pickup ? `${corner.driver1.throttle_pickup}m` : '-'}
                  </td>
                  <td className="coast-cell">
                    <div className="coast-compare">
                      <span>{corner.driver1.coast_time.toFixed(2)}s</span>
                      <span className="coast-divider">/</span>
                      <span>{corner.driver2.coast_time.toFixed(2)}s</span>
                    </div>
                  </td>
                </tr>
              );
            })}
          </tbody>
        </table>
      </div>

      <div className="table-legend">
        <span className="legend-item">
          <span className="delta-positive">+Δt</span> = {driver2.abbreviation} faster
        </span>
        <span className="legend-item">
          <span className="delta-negative">-Δt</span> = {driver1.abbreviation} faster
        </span>
      </div>
    </div>
  );
}

