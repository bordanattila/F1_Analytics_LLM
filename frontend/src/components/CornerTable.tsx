import { useState, useMemo } from 'react';
import { ChevronUp, ChevronDown, ChevronRight, Target } from 'lucide-react';
import { CornerExpandedPanel } from './CornerExpandedPanel';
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

interface SortIconProps {
  columnKey: SortKey;
  activeKey: SortKey;
  dir: SortDir;
}

function SortIcon({ columnKey, activeKey, dir }: SortIconProps) {
  if (activeKey !== columnKey) return null;
  return dir === 'asc' ? <ChevronUp size={14} /> : <ChevronDown size={14} />;
}

interface DeltaBarProps {
  delta: number;
  maxDelta: number;
}

function DeltaBar({ delta, maxDelta }: DeltaBarProps) {
  const barWidth = Math.min((Math.abs(delta) / maxDelta) * 100, 100);
  const isGain = delta < 0;
  return (
    <div className="delta-bar-container">
      <div
        className={`delta-bar ${isGain ? 'gain' : 'loss'}`}
        style={{ width: `${barWidth}%` }}
      />
    </div>
  );
}

export function CornerTable({ corners, driver1, driver2, selectedCorner, onCornerSelect }: Props) {
  const [sortKey, setSortKey] = useState<SortKey>('corner');
  const [sortDir, setSortDir] = useState<SortDir>('asc');
  const [expandedRow, setExpandedRow] = useState<number | null>(null);

  const sameTeam = driver1.team_name === driver2.team_name;
  const color1 = `#${driver1.team_color}`;
  const color2 = `#${driver2.team_color}`; // Always use team color, differentiate with dashed style

  // Find max delta for bar scaling
  const maxDelta = useMemo(() => {
    return Math.max(...corners.map(c => Math.abs(c.delta_time)), 0.001);
  }, [corners]);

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

  const handleRowClick = (cornerNum: number) => {
    // Toggle expansion
    setExpandedRow(expandedRow === cornerNum ? null : cornerNum);
    // Also notify parent for track highlighting
    onCornerSelect(selectedCorner === cornerNum ? null : cornerNum);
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
        <p className="table-hint">Click row to expand details</p>
      </div>

      <div className="corner-table-wrapper">
        <div className="corner-table-scroll">
          <table className="corner-table">
            <thead>
              <tr>
                <th onClick={() => handleSort('corner')} className="sortable sticky-col col-corner">
                  Corner <SortIcon columnKey="corner" activeKey={sortKey} dir={sortDir} />
                </th>
                <th onClick={() => handleSort('delta_time')} className="sortable sticky-col col-delta">
                  Δt <SortIcon columnKey="delta_time" activeKey={sortKey} dir={sortDir} />
                </th>
                <th className="hide-compact">Entry</th>
                <th onClick={() => handleSort('min_speed')} className="sortable">
                  Min V <SortIcon columnKey="min_speed" activeKey={sortKey} dir={sortDir} />
                </th>
                <th>Exit</th>
                <th>Brake</th>
                <th>Throttle</th>
                <th onClick={() => handleSort('coast_time')} className="sortable">
                  Coast <SortIcon columnKey="coast_time" activeKey={sortKey} dir={sortDir} />
                </th>
              </tr>
            </thead>
            <tbody>
              {sortedCorners.map((corner) => {
                const isSelected = selectedCorner === corner.corner;
                const isExpanded = expandedRow === corner.corner;
                const deltaClass = corner.delta_time > 0 ? 'delta-positive' : corner.delta_time < 0 ? 'delta-negative' : '';
                
                return (
                  <>
                    <tr
                      key={corner.corner}
                      className={`corner-row ${isSelected ? 'selected' : ''} ${isExpanded ? 'expanded' : ''}`}
                      onClick={() => handleRowClick(corner.corner)}
                    >
                      <td className="corner-num sticky-col col-corner">
                        <ChevronRight 
                          size={14} 
                          className={`expand-icon ${isExpanded ? 'rotated' : ''}`}
                        />
                        T{corner.corner}{corner.corner_letter}
                      </td>
                      <td className={`delta-cell sticky-col col-delta ${deltaClass}`}>
                        <div className="delta-content">
                          <span className="delta-value">{formatDelta(corner.delta_time)}</span>
                          <DeltaBar delta={corner.delta_time} maxDelta={maxDelta} />
                        </div>
                      </td>
                      <td className="speed-cell hide-compact">
                        <div className="speed-compare">
                          <span className="driver-val driver-a" style={{ color: color1 }}>{corner.driver1.entry_speed}</span>
                          <span className="speed-divider">/</span>
                          <span className={`driver-val driver-b ${sameTeam ? 'same-team' : ''}`} style={{ color: color2 }}>{corner.driver2.entry_speed}</span>
                        </div>
                      </td>
                      <td className="speed-cell">
                        <div className="speed-compare">
                          <span className="driver-val driver-a" style={{ color: color1 }}>{corner.driver1.min_speed}</span>
                          <span className="speed-divider">/</span>
                          <span className={`driver-val driver-b ${sameTeam ? 'same-team' : ''}`} style={{ color: color2 }}>{corner.driver2.min_speed}</span>
                        </div>
                      </td>
                      <td className="speed-cell">
                        <div className="speed-compare">
                          <span className="driver-val driver-a" style={{ color: color1 }}>{corner.driver1.exit_speed}</span>
                          <span className="speed-divider">/</span>
                          <span className={`driver-val driver-b ${sameTeam ? 'same-team' : ''}`} style={{ color: color2 }}>{corner.driver2.exit_speed}</span>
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
                    
                    {/* Expanded Row Details */}
                    {isExpanded && (
                      <tr key={`${corner.corner}-expanded`} className="expanded-row">
                        <td colSpan={8}>
                          <div className="expanded-content">
                            <CornerExpandedPanel
                              corner={corner}
                              driver1={driver1}
                              driver2={driver2}
                              sameTeam={sameTeam}
                            />
                          </div>
                        </td>
                      </tr>
                    )}
                  </>
                );
              })}
            </tbody>
          </table>
        </div>
      </div>

      <div className="table-legend">
        <span className="legend-item">
          <span className="legend-bar gain"></span>
          <span className="delta-negative">-Δt</span> = {driver1.abbreviation} faster
        </span>
        <span className="legend-item">
          <span className="legend-bar loss"></span>
          <span className="delta-positive">+Δt</span> = {driver2.abbreviation} faster
        </span>
      </div>
    </div>
  );
}
