import {
  ComposedChart,
  Area,
  XAxis,
  YAxis,
  CartesianGrid,
  Tooltip,
  ResponsiveContainer,
  ReferenceLine,
  ReferenceArea,
} from 'recharts';
import type { TelemetryComparison, Driver, Corner, CornerAnalysisData } from '../types/f1';
import './TelemetryChart.css';

interface Props {
  data: TelemetryComparison;
  driver1: Driver;
  driver2: Driver;
  corners: Corner[];
  selectedCorner?: CornerAnalysisData | null;
}

interface AxisTickProps {
  x?: number;
  y?: number;
  payload?: { value: number };
}

interface TurnTickProps extends AxisTickProps {
  corners: Corner[];
}

// Custom tick for turn labels
const TurnTick = ({ x, y, payload, corners }: TurnTickProps) => {
  if (!payload) return null;
  const corner = corners.find((c) => c.distance === payload.value);
  if (!corner) return null;
  
  return (
    <g transform={`translate(${x},${y})`}>
      <text x={0} y={0} dy={16} textAnchor="middle" fill="#e10600" fontSize={11} fontWeight="bold">
        T{corner.number}
      </text>
    </g>
  );
};

export function InputsChart({ data, driver1, driver2, corners, selectedCorner }: Props) {
  const sameTeam = driver1.team_name === driver2.team_name;
  const color1 = `#${driver1.team_color}`;
  const color2 = `#${driver2.team_color}`; // Always use team color, differentiate with dashed line

  const maxDistance = data.total_distance;

  // Process data with brake as negative (inverted) and coasting detection
  const inputsData = data.telemetry1.map((t1, i) => {
    const t2 = data.telemetry2[i];
    const brake1 = t1.brake ? 100 : 0;
    const brake2 = t2?.brake ? 100 : 0;
    
    // Coasting = throttle < 20% AND no brake
    const coast1 = t1.throttle < 20 && !t1.brake;
    const coast2 = t2 && t2.throttle < 20 && !t2.brake;
    
    return {
      distance: t1.distance,
      // Throttle positive (0-100)
      throttle1: t1.throttle,
      throttle2: t2?.throttle || 0,
      // Brake negative (-100 to 0) for visual separation
      brake1: -brake1,
      brake2: -brake2,
      // Coasting bands
      coast1: coast1 ? 50 : null,
      coast2: coast2 ? -50 : null,
    };
  });

  // Sample for performance
  const sampledData = inputsData.filter((_, i) => i % 3 === 0);

  // Find coasting regions for reference areas
  const coastingRegions1: { start: number; end: number }[] = [];
  const coastingRegions2: { start: number; end: number }[] = [];
  
  let inCoast1 = false;
  let inCoast2 = false;
  let coast1Start = 0;
  let coast2Start = 0;

  inputsData.forEach((d) => {
    // Driver 1 coasting
    if (d.coast1 !== null && !inCoast1) {
      inCoast1 = true;
      coast1Start = d.distance;
    } else if (d.coast1 === null && inCoast1) {
      inCoast1 = false;
      if (d.distance - coast1Start > 20) {
        coastingRegions1.push({ start: coast1Start, end: d.distance });
      }
    }
    
    // Driver 2 coasting
    if (d.coast2 !== null && !inCoast2) {
      inCoast2 = true;
      coast2Start = d.distance;
    } else if (d.coast2 === null && inCoast2) {
      inCoast2 = false;
      if (d.distance - coast2Start > 20) {
        coastingRegions2.push({ start: coast2Start, end: d.distance });
      }
    }
  });

  // Calculate total coast time
  const totalCoast1 = coastingRegions1.reduce((sum, r) => sum + (r.end - r.start), 0);
  const totalCoast2 = coastingRegions2.reduce((sum, r) => sum + (r.end - r.start), 0);

  const validCorners = corners.filter(c => c.distance <= maxDistance);
  const cornerTicks = validCorners.map(c => c.distance);

  const xAxisProps = {
    dataKey: "distance" as const,
    type: "number" as const,
    domain: [0, maxDistance],
    stroke: "#666",
    ticks: cornerTicks,
    tick: (props: AxisTickProps) => <TurnTick {...props} corners={validCorners} />,
    tickLine: { stroke: '#e10600' },
    axisLine: { stroke: '#444' },
  };

  return (
    <div className="chart-container inputs-chart">
      <div className="chart-header-row">
        <h3 className="chart-title inputs-title">
          Driver Inputs
          <div className="driver-chips">
            <span className="driver-chip" style={{ backgroundColor: color1, borderColor: color1 }}>
              {driver1.abbreviation}
            </span>
            <span className="chip-vs">vs</span>
            <span 
              className={`driver-chip ${sameTeam ? 'dashed' : ''}`} 
              style={{ backgroundColor: sameTeam ? 'transparent' : color2, borderColor: color2, color: sameTeam ? color2 : undefined }}
            >
              {driver2.abbreviation}
            </span>
          </div>
        </h3>
        <div className="coast-summary">
          <span className="coast-label">Coast Distance:</span>
          <span style={{ color: color1 }}>{driver1.abbreviation}: {totalCoast1.toFixed(0)}m</span>
          <span className={sameTeam ? 'dashed-text' : ''} style={{ color: color2 }}>{driver2.abbreviation}: {totalCoast2.toFixed(0)}m</span>
        </div>
      </div>

      <ResponsiveContainer width="100%" height={350}>
        <ComposedChart data={sampledData} margin={{ top: 20, right: 30, left: 10, bottom: 25 }}>
          <defs>
            <linearGradient id="throttle1Grad" x1="0" y1="0" x2="0" y2="1">
              <stop offset="0%" stopColor={color1} stopOpacity={0.6}/>
              <stop offset="100%" stopColor={color1} stopOpacity={0.1}/>
            </linearGradient>
            <linearGradient id="throttle2Grad" x1="0" y1="0" x2="0" y2="1">
              <stop offset="0%" stopColor={color2} stopOpacity={0.4}/>
              <stop offset="100%" stopColor={color2} stopOpacity={0.05}/>
            </linearGradient>
            <linearGradient id="brake1Grad" x1="0" y1="1" x2="0" y2="0">
              <stop offset="0%" stopColor="#ff4444" stopOpacity={0.6}/>
              <stop offset="100%" stopColor="#ff4444" stopOpacity={0.1}/>
            </linearGradient>
            <linearGradient id="brake2Grad" x1="0" y1="1" x2="0" y2="0">
              <stop offset="0%" stopColor="#ff8888" stopOpacity={0.4}/>
              <stop offset="100%" stopColor="#ff8888" stopOpacity={0.05}/>
            </linearGradient>
          </defs>
          
          <CartesianGrid strokeDasharray="3 3" stroke="#333" />
          <XAxis {...xAxisProps} />
          <YAxis 
            stroke="#666" 
            domain={[-110, 110]}
            ticks={[-100, -50, 0, 50, 100]}
            tickFormatter={(value) => {
              if (value === 0) return '0';
              if (value > 0) return `${value}%`;
              return `${Math.abs(value)}%`;
            }}
          />
          
          <Tooltip
            contentStyle={{
              backgroundColor: '#1a1a2e',
              border: '1px solid #333',
              borderRadius: '8px',
            }}
            formatter={(value, name) => {
              const numVal = Number(value) || 0;
              const absVal = Math.abs(numVal);
              const strName = String(name);
              if (strName.includes('throttle')) {
                return [`${absVal.toFixed(0)}%`, strName.includes('1') ? `${driver1.abbreviation} Throttle` : `${driver2.abbreviation} Throttle`];
              }
              if (strName.includes('brake')) {
                return [`${absVal.toFixed(0)}%`, strName.includes('1') ? `${driver1.abbreviation} Brake` : `${driver2.abbreviation} Brake`];
              }
              return [`${numVal}`, strName];
            }}
          />

          {/* Zero line */}
          <ReferenceLine y={0} stroke="#fff" strokeWidth={1} />

          {/* Selected corner highlight */}
          {selectedCorner && (
            <ReferenceArea
              x1={selectedCorner.entry_dist}
              x2={selectedCorner.exit_dist}
              fill="#e10600"
              fillOpacity={0.15}
            />
          )}

          {/* Corner markers */}
          {validCorners.map((corner) => (
            <ReferenceLine
              key={corner.number}
              x={corner.distance}
              stroke="#e1060033"
              strokeWidth={1}
            />
          ))}

          {/* Coasting regions - subtle gray bands */}
          {coastingRegions1.map((region, i) => (
            <ReferenceArea
              key={`coast1-${i}`}
              x1={region.start}
              x2={region.end}
              y1={0}
              y2={20}
              fill="#666"
              fillOpacity={0.3}
            />
          ))}
          {coastingRegions2.map((region, i) => (
            <ReferenceArea
              key={`coast2-${i}`}
              x1={region.start}
              x2={region.end}
              y1={-20}
              y2={0}
              fill="#666"
              fillOpacity={0.3}
            />
          ))}

          {/* Throttle areas (positive) */}
          <Area
            type="monotone"
            dataKey="throttle1"
            stroke={color1}
            fill="url(#throttle1Grad)"
            strokeWidth={2}
          />
          <Area
            type="monotone"
            dataKey="throttle2"
            stroke={color2}
            fill="url(#throttle2Grad)"
            strokeWidth={1.5}
            strokeDasharray={sameTeam ? "8 4" : undefined}
          />

          {/* Brake areas (negative) */}
          <Area
            type="monotone"
            dataKey="brake1"
            stroke="#ff4444"
            fill="url(#brake1Grad)"
            strokeWidth={1.5}
          />
          <Area
            type="monotone"
            dataKey="brake2"
            stroke="#ff8888"
            fill="url(#brake2Grad)"
            strokeWidth={1.5}
          />
        </ComposedChart>
      </ResponsiveContainer>

      <div className="inputs-legend">
        <div className="legend-section">
          <span className="legend-title">Throttle (↑)</span>
          <span style={{ color: color1 }}>{driver1.abbreviation}</span>
          <span style={{ color: color2 }}>{driver2.abbreviation}</span>
        </div>
        <div className="legend-section">
          <span className="legend-title">Brake (↓)</span>
          <span style={{ color: '#ff4444' }}>{driver1.abbreviation}</span>
          <span style={{ color: '#ff8888' }}>{driver2.abbreviation}</span>
        </div>
        <div className="legend-section">
          <span className="legend-title coast-legend">█</span>
          <span className="coast-text">Coasting</span>
        </div>
      </div>
    </div>
  );
}

