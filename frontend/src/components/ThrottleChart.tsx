import {
  XAxis,
  YAxis,
  CartesianGrid,
  Tooltip,
  Legend,
  ResponsiveContainer,
  AreaChart,
  Area,
  ReferenceLine,
} from 'recharts';
import type { TelemetryComparison, Driver, Corner, DeltaPoint } from '../types/f1';
import './TelemetryChart.css';

interface Props {
  data: TelemetryComparison;
  driver1: Driver;
  driver2: Driver;
  corners: Corner[];
}

interface AxisTickProps {
  x?: number;
  y?: number;
  payload?: { value: number };
}

interface TurnTickProps extends AxisTickProps {
  corners: Corner[];
}

// Custom tick component that renders turn labels
const TurnTick = ({ x, y, payload, corners }: TurnTickProps) => {
  if (!payload) return null;
  const corner = corners.find((c) => c.distance === payload.value);
  if (!corner) return null;
  
  return (
    <g transform={`translate(${x},${y})`}>
      <text
        x={0}
        y={0}
        dy={16}
        textAnchor="middle"
        fill="#e10600"
        fontSize={11}
        fontWeight="bold"
      >
        T{corner.number}
      </text>
    </g>
  );
};

export function ThrottleChart({ data, driver1, driver2, corners }: Props) {
  const sameTeam = driver1.team_name === driver2.team_name;
  const color1 = `#${driver1.team_color}`;
  const color2 = `#${driver2.team_color}`; // Always use team color, differentiate with dashed line

  const maxDistance = data.total_distance;

  const throttleData = data.telemetry1.map((t1, i) => ({
    distance: t1.distance,
    [`${driver1.abbreviation}_throttle`]: t1.throttle,
    [`${driver2.abbreviation}_throttle`]: data.telemetry2[i]?.throttle || 0,
  }));

  const sampledThrottleData = throttleData.filter((_, i) => i % 5 === 0);

  const validCorners = corners.filter(c => c.distance <= maxDistance);
  const cornerTicks = validCorners.map(c => c.distance);

  const formatTooltipLabel = (distance: number) => {
    // Find cumulative delta at this distance
    const deltaPoint = data.delta.find((d: DeltaPoint) => Math.abs(d.distance - distance) < 15);
    const cumulativeDelta = deltaPoint?.cumulative_delta || 0;
    const deltaStr = cumulativeDelta >= 0 
      ? `+${cumulativeDelta.toFixed(3)}s` 
      : `${cumulativeDelta.toFixed(3)}s`;
    const deltaColor = cumulativeDelta >= 0 ? '🟢' : '🔴';
    
    const corner = corners.find(c => Math.abs(c.distance - distance) < 50);
    if (corner) {
      return `Turn ${corner.number}${corner.letter || ''} | Δ ${deltaColor} ${deltaStr}`;
    }
    return `Δ ${deltaColor} ${deltaStr}`;
  };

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
    <div className="chart-container">
      <h3 className="chart-title">
        Throttle Application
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
      <ResponsiveContainer width="100%" height={300}>
        <AreaChart data={sampledThrottleData} margin={{ top: 10, right: 30, left: 10, bottom: 25 }}>
          <CartesianGrid strokeDasharray="3 3" stroke="#333" />
          <XAxis {...xAxisProps} />
          <YAxis stroke="#666" domain={[0, 105]} unit="%" />
          <Tooltip
            contentStyle={{
              backgroundColor: '#1a1a2e',
              border: '1px solid #333',
              borderRadius: '8px',
            }}
            labelFormatter={formatTooltipLabel}
            formatter={(value, name) => [`${Number(value).toFixed(0)}%`, String(name)]}
          />
          <Legend />
          {validCorners.map((corner) => (
            <ReferenceLine
              key={corner.number}
              x={corner.distance}
              stroke="#e1060033"
              strokeWidth={1}
            />
          ))}
          <Area
            type="monotone"
            dataKey={`${driver1.abbreviation}_throttle`}
            stroke={color1}
            fill={color1}
            fillOpacity={0.3}
            strokeWidth={2}
            name={`${driver1.abbreviation} Throttle`}
          />
          <Area
            type="monotone"
            dataKey={`${driver2.abbreviation}_throttle`}
            stroke={color2}
            fill={color2}
            fillOpacity={sameTeam ? 0.15 : 0.3}
            strokeWidth={1.5}
            strokeDasharray={sameTeam ? "8 4" : undefined}
            name={`${driver2.abbreviation} Throttle`}
          />
        </AreaChart>
      </ResponsiveContainer>
    </div>
  );
}

