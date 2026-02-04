import type { TyreInfo, Driver } from '../types/f1';
import './TyreAge.css';

interface Props {
  driver1: Driver;
  driver2: Driver;
  tyre1: TyreInfo | null;
  tyre2: TyreInfo | null;
}

export function TyreAge({ driver1, driver2, tyre1, tyre2 }: Props) {
  const sameTeam = driver1.team_name === driver2.team_name;
  
  const renderTyreCard = (driver: Driver, tyre: TyreInfo | null, isSecondDriver: boolean) => {
    const teamColor = `#${driver.team_color}`;
    const isDashed = isSecondDriver && sameTeam;
    
    if (!tyre) {
      return (
        <div 
          className={`tyre-card ${isDashed ? 'dashed' : ''}`} 
          style={{ borderColor: teamColor }}
        >
          <div className="tyre-driver">
            <span className="driver-abbr" style={{ color: teamColor }}>
              {driver.abbreviation}
            </span>
          </div>
          <div className="tyre-no-data">No tyre data available</div>
        </div>
      );
    }

    return (
      <div 
        className={`tyre-card ${isDashed ? 'dashed' : ''}`} 
        style={{ borderColor: teamColor }}
      >
        <div className="tyre-driver">
          <span className="driver-abbr" style={{ color: teamColor }}>
            {driver.abbreviation}
          </span>
          <span className="driver-name">{driver.full_name}</span>
        </div>
        
        <div className="tyre-visual">
          {/* Tyre compound circle */}
          <div 
            className="tyre-compound-circle"
            style={{ 
              backgroundColor: tyre.compound_color,
              boxShadow: `0 0 20px ${tyre.compound_color}40`
            }}
          >
            <span className="compound-letter">
              {tyre.compound.charAt(0)}
            </span>
          </div>
          
          <div className="tyre-details">
            <div className="compound-name">
              {tyre.compound}
            </div>
            <div className="tyre-age">
              <span className="age-value">{tyre.tyre_life}</span>
              <span className="age-label">laps old</span>
            </div>
          </div>
        </div>
        
        <div className="tyre-meta">
          <div className="meta-item">
            <span className="meta-label">Fastest on Lap</span>
            <span className="meta-value">#{tyre.lap_number}</span>
          </div>
        </div>
      </div>
    );
  };

  return (
    <div className="tyre-age-section">
      <h3 className="section-title">
        <span className="tyre-icon">🛞</span>
        Tyre Age
      </h3>
      
      <div className="tyre-comparison">
        {renderTyreCard(driver1, tyre1, false)}
        {renderTyreCard(driver2, tyre2, true)}
      </div>
      
      <div className="tyre-legend">
        <div className="legend-item">
          <span className="legend-color" style={{ backgroundColor: '#FF3333' }}></span>
          <span>Soft</span>
        </div>
        <div className="legend-item">
          <span className="legend-color" style={{ backgroundColor: '#FFF200' }}></span>
          <span>Medium</span>
        </div>
        <div className="legend-item">
          <span className="legend-color" style={{ backgroundColor: '#EBEBEB' }}></span>
          <span>Hard</span>
        </div>
        <div className="legend-item">
          <span className="legend-color" style={{ backgroundColor: '#43B02A' }}></span>
          <span>Inter</span>
        </div>
        <div className="legend-item">
          <span className="legend-color" style={{ backgroundColor: '#0067AD' }}></span>
          <span>Wet</span>
        </div>
      </div>
    </div>
  );
}

