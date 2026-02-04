import {
  BarChart,
  Bar,
  XAxis,
  YAxis,
  CartesianGrid,
  Tooltip,
  Legend,
  ResponsiveContainer,
} from 'recharts';
import type { DriverLap, Driver } from '../types/f1';
import './SectorChart.css';

interface Props {
  driver1: Driver;
  driver2: Driver;
  lap1: DriverLap | null;
  lap2: DriverLap | null;
}

export function SectorChart({ driver1, driver2, lap1, lap2 }: Props) {
  const sameTeam = driver1.team_name === driver2.team_name;
  const color1 = `#${driver1.team_color}`;
  const color2 = `#${driver2.team_color}`; // Always use team color

  const data = [
    {
      sector: 'Sector 1',
      [driver1.abbreviation]: lap1?.sector1_time || 0,
      [driver2.abbreviation]: lap2?.sector1_time || 0,
    },
    {
      sector: 'Sector 2',
      [driver1.abbreviation]: lap1?.sector2_time || 0,
      [driver2.abbreviation]: lap2?.sector2_time || 0,
    },
    {
      sector: 'Sector 3',
      [driver1.abbreviation]: lap1?.sector3_time || 0,
      [driver2.abbreviation]: lap2?.sector3_time || 0,
    },
  ];

  // Calculate who's faster in each sector
  const getSectorWinner = (sector: number) => {
    const s1 = sector === 1 ? lap1?.sector1_time : sector === 2 ? lap1?.sector2_time : lap1?.sector3_time;
    const s2 = sector === 1 ? lap2?.sector1_time : sector === 2 ? lap2?.sector2_time : lap2?.sector3_time;
    if (!s1 || !s2) return null;
    return s1 < s2 ? driver1.abbreviation : driver2.abbreviation;
  };

  return (
    <div className="sector-chart">
      <h3 className="chart-title">
        <span className="icon">⏱️</span>
        Sector Times
      </h3>
      
      <ResponsiveContainer width="100%" height={280}>
        <BarChart data={data} margin={{ top: 20, right: 30, left: 20, bottom: 5 }}>
          <defs>
            {sameTeam && (
              <pattern id="stripePattern" patternUnits="userSpaceOnUse" width="6" height="6" patternTransform="rotate(45)">
                <rect width="3" height="6" fill={color2} />
                <rect x="3" width="3" height="6" fill={`${color2}88`} />
              </pattern>
            )}
          </defs>
          <CartesianGrid strokeDasharray="3 3" stroke="#333" />
          <XAxis dataKey="sector" stroke="#888" />
          <YAxis 
            stroke="#888" 
            tickFormatter={(v) => `${v.toFixed(1)}s`}
            domain={['auto', 'auto']}
          />
          <Tooltip
            contentStyle={{
              backgroundColor: '#1a1a2e',
              border: '1px solid #333',
              borderRadius: '8px',
            }}
            formatter={(value) => [`${Number(value).toFixed(3)}s`]}
          />
          <Legend />
          <Bar 
            dataKey={driver1.abbreviation} 
            fill={color1} 
            radius={[4, 4, 0, 0]}
            name={driver1.abbreviation}
          />
          <Bar 
            dataKey={driver2.abbreviation} 
            fill={sameTeam ? 'url(#stripePattern)' : color2}
            stroke={color2}
            strokeWidth={sameTeam ? 2 : 0}
            strokeDasharray={sameTeam ? "4 2" : undefined}
            radius={[4, 4, 0, 0]}
            name={driver2.abbreviation}
          />
        </BarChart>
      </ResponsiveContainer>

      <div className="sector-summary">
        {[1, 2, 3].map((sector) => {
          const winner = getSectorWinner(sector);
          return (
            <div key={sector} className="sector-badge">
              <span className="sector-num">S{sector}</span>
              {winner && (
                <span 
                  className="sector-winner"
                  style={{ 
                    color: winner === driver1.abbreviation ? color1 : color2 
                  }}
                >
                  {winner}
                </span>
              )}
            </div>
          );
        })}
      </div>
    </div>
  );
}

