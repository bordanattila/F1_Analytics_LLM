import { Users } from 'lucide-react';
import type { Driver } from '../types/f1';
import './DriverSelector.css';

interface Props {
  drivers: Driver[];
  driver1: Driver | null;
  driver2: Driver | null;
  onDriver1Change: (driver: Driver) => void;
  onDriver2Change: (driver: Driver) => void;
  disabled?: boolean;
}

export function DriverSelector({
  drivers,
  driver1,
  driver2,
  onDriver1Change,
  onDriver2Change,
  disabled,
}: Props) {
  return (
    <div className="driver-selector">
      <h3 className="selector-heading">
        <Users size={18} />
        Driver Comparison
      </h3>
      
      <div className="driver-selects">
        <div className="driver-select-group">
          <label>Driver 1</label>
          <select
            value={driver1?.abbreviation || ''}
            onChange={(e) => {
              const driver = drivers.find((d) => d.abbreviation === e.target.value);
              if (driver) onDriver1Change(driver);
            }}
            disabled={disabled || drivers.length === 0}
            style={{ borderColor: driver1 ? `#${driver1.team_color}` : undefined }}
          >
            <option value="">Select Driver</option>
            {drivers.map((driver) => (
              <option key={driver.abbreviation} value={driver.abbreviation}>
                P{driver.position} - {driver.abbreviation} ({driver.team_name})
              </option>
            ))}
          </select>
        </div>

        <div className="vs-badge">VS</div>

        <div className="driver-select-group">
          <label>Driver 2</label>
          <select
            value={driver2?.abbreviation || ''}
            onChange={(e) => {
              const driver = drivers.find((d) => d.abbreviation === e.target.value);
              if (driver) onDriver2Change(driver);
            }}
            disabled={disabled || drivers.length === 0}
            style={{ borderColor: driver2 ? `#${driver2.team_color}` : undefined }}
          >
            <option value="">Select Driver</option>
            {drivers.map((driver) => (
              <option key={driver.abbreviation} value={driver.abbreviation}>
                P{driver.position} - {driver.abbreviation} ({driver.team_name})
              </option>
            ))}
          </select>
        </div>
      </div>
    </div>
  );
}

