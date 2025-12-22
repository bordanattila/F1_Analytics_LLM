import {
  LineChart,
  Line,
  XAxis,
  YAxis,
  CartesianGrid,
  Tooltip,
  Legend,
  ResponsiveContainer,
  ReferenceLine,
  ComposedChart,
  Bar,
  Area,
} from 'recharts';
import type { TelemetryComparison, Driver, Corner } from '../types/f1';
import './TelemetryChart.css';

interface Props {
  data: TelemetryComparison;
  driver1: Driver;
  driver2: Driver;
  corners: Corner[];
}

// Custom tick component that renders turn labels
const TurnTick = ({ x, y, payload, corners }: any) => {
  const corner = corners.find((c: Corner) => c.distance === payload.value);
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

export function SpeedChart({ data, driver1, driver2, corners }: Props) {
  const sameTeam = driver1.team_name === driver2.team_name;
  const color1 = `#${driver1.team_color}`;
  const color2 = sameTeam ? '#F5E050' : `#${driver2.team_color}`;

  const maxDistance = data.total_distance;

  // Combine telemetry data for charting
  const speedData = data.telemetry1.map((t1, i) => ({
    distance: t1.distance,
    [driver1.abbreviation]: t1.speed,
    [driver2.abbreviation]: data.telemetry2[i]?.speed || 0,
  }));

  const sampledSpeedData = speedData.filter((_, i) => i % 5 === 0);

  // Cumulative delta data for the lap scoreboard
  const cumulativeDeltaData = data.delta
    .filter((_, i) => i % 3 === 0)
    .map((d) => ({
      distance: d.distance,
      cumulative: d.cumulative_delta,
    }));
  
  // Calculate symmetric Y-axis domain around 0
  const allDeltas = cumulativeDeltaData.map(d => d.cumulative);
  const maxAbsDelta = Math.max(Math.abs(Math.min(...allDeltas)), Math.abs(Math.max(...allDeltas)));
  const yDomainPadding = maxAbsDelta * 0.15; // 15% padding
  const yMin = -maxAbsDelta - yDomainPadding;
  const yMax = maxAbsDelta + yDomainPadding;

  // Speed delta data (instantaneous)
  const speedDeltaData = data.delta
    .filter((_, i) => i % 5 === 0)
    .map((d) => ({
      distance: d.distance,
      delta: (data.telemetry1.find((t) => t.distance === d.distance)?.speed || 0) -
             (data.telemetry2.find((t) => t.distance === d.distance)?.speed || 0),
    }));

  const validCorners = corners.filter(c => c.distance <= maxDistance);
  const cornerTicks = validCorners.map(c => c.distance);
  
  // Final delta for display
  const finalDelta = data.delta[data.delta.length - 1]?.cumulative_delta || 0;

  const formatTooltipLabel = (distance: number) => {
    // Find cumulative delta at this distance
    const deltaPoint = data.delta.find(d => Math.abs(d.distance - distance) < 15);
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
    tick: (props: any) => <TurnTick {...props} corners={validCorners} />,
    tickLine: { stroke: '#e10600' },
    axisLine: { stroke: '#444' },
  };

  return (
    <div className="telemetry-charts">
      {/* Cumulative Delta - The Lap Scoreboard */}
      <div className="chart-container delta-scoreboard">
        <div className="chart-header">
          <h3 className="chart-title">
            Gap Over Lap
            <span className="chart-subtitle">
              {driver1.abbreviation} vs {driver2.abbreviation}
            </span>
          </h3>
          <div className={`final-delta ${finalDelta >= 0 ? 'ahead' : 'behind'}`}>
            <span className="delta-label">Final Gap:</span>
            <span className="delta-value">
              {finalDelta >= 0 ? '+' : ''}{finalDelta.toFixed(3)}s
            </span>
            <span className="delta-driver">
              {finalDelta >= 0 ? driver1.abbreviation : driver2.abbreviation} ahead
            </span>
          </div>
        </div>
        <ResponsiveContainer width="100%" height={220}>
          <ComposedChart data={cumulativeDeltaData} margin={{ top: 20, right: 30, left: 10, bottom: 25 }}>
            <defs>
              <linearGradient id="splitColor" x1="0" y1="0" x2="0" y2="1">
                <stop offset="0%" stopColor="#00ff00" stopOpacity={0.5}/>
                <stop offset="50%" stopColor="#00ff00" stopOpacity={0.1}/>
                <stop offset="50%" stopColor="#ff4444" stopOpacity={0.1}/>
                <stop offset="100%" stopColor="#ff4444" stopOpacity={0.5}/>
              </linearGradient>
            </defs>
            <CartesianGrid strokeDasharray="3 3" stroke="#333" />
            <XAxis {...xAxisProps} />
            <YAxis 
              stroke="#666" 
              domain={[yMin, yMax]}
              tickFormatter={(value) => `${value >= 0 ? '+' : ''}${value.toFixed(2)}s`}
            />
            <Tooltip
              contentStyle={{
                backgroundColor: '#1a1a2e',
                border: '1px solid #333',
                borderRadius: '8px',
              }}
              labelFormatter={(distance) => {
                const corner = corners.find(c => Math.abs(c.distance - Number(distance)) < 50);
                return corner ? `Turn ${corner.number}${corner.letter || ''}` : `${Math.round(Number(distance))}m`;
              }}
              formatter={(value) => {
                const v = Number(value);
                return [
                  `${v >= 0 ? '+' : ''}${v.toFixed(3)}s`,
                  v >= 0 ? `${driver1.abbreviation} ahead` : `${driver2.abbreviation} ahead`,
                ];
              }}
            />
            <ReferenceLine y={0} stroke="#888" strokeWidth={2} strokeDasharray="5 5" />
            {validCorners.map((corner) => (
              <ReferenceLine
                key={corner.number}
                x={corner.distance}
                stroke="#e1060055"
                strokeWidth={1}
                strokeDasharray="3 3"
              />
            ))}
            <Area
              type="monotone"
              dataKey="cumulative"
              stroke="none"
              fill="url(#splitColor)"
              baseValue={0}
            />
            <Line
              type="monotone"
              dataKey="cumulative"
              stroke="#fff"
              strokeWidth={2.5}
              dot={false}
              name="Gap"
            />
          </ComposedChart>
        </ResponsiveContainer>
        <div className="delta-legend scoreboard-legend">
          <span className="faster">▲ Above line: {driver1.abbreviation} ahead</span>
          <span className="slower">▼ Below line: {driver2.abbreviation} ahead</span>
        </div>
      </div>

      {/* Speed Comparison */}
      <div className="chart-container">
        <h3 className="chart-title">Speed Comparison</h3>
        <ResponsiveContainer width="100%" height={300}>
          <LineChart data={sampledSpeedData} margin={{ top: 10, right: 30, left: 10, bottom: 25 }}>
            <CartesianGrid strokeDasharray="3 3" stroke="#333" />
            <XAxis {...xAxisProps} />
            <YAxis stroke="#666" domain={['auto', 'auto']} unit=" km/h" />
            <Tooltip
              contentStyle={{
                backgroundColor: '#1a1a2e',
                border: '1px solid #333',
                borderRadius: '8px',
              }}
              labelFormatter={formatTooltipLabel}
              formatter={(value) => [`${Number(value).toFixed(0)} km/h`]}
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
            <Line
              type="monotone"
              dataKey={driver1.abbreviation}
              stroke={color1}
              strokeWidth={2}
              dot={false}
              name={driver1.abbreviation}
            />
            <Line
              type="monotone"
              dataKey={driver2.abbreviation}
              stroke={color2}
              strokeWidth={2}
              dot={false}
              name={driver2.abbreviation}
            />
          </LineChart>
        </ResponsiveContainer>
      </div>

      {/* Speed Delta */}
      <div className="chart-container">
        <h3 className="chart-title">Speed Delta ({driver1.abbreviation} vs {driver2.abbreviation})</h3>
        <ResponsiveContainer width="100%" height={200}>
          <ComposedChart data={speedDeltaData} margin={{ top: 10, right: 30, left: 10, bottom: 25 }}>
            <CartesianGrid strokeDasharray="3 3" stroke="#333" />
            <XAxis {...xAxisProps} />
            <YAxis stroke="#666" unit=" km/h" />
            <Tooltip
              contentStyle={{
                backgroundColor: '#1a1a2e',
                border: '1px solid #333',
                borderRadius: '8px',
              }}
              labelFormatter={formatTooltipLabel}
              formatter={(value) => {
                const v = Number(value);
                return [
                  `${v > 0 ? '+' : ''}${v.toFixed(1)} km/h`,
                  v > 0 ? `${driver1.abbreviation} faster` : `${driver2.abbreviation} faster`,
                ];
              }}
            />
            <ReferenceLine y={0} stroke="#666" strokeDasharray="3 3" />
            {validCorners.map((corner) => (
              <ReferenceLine
                key={corner.number}
                x={corner.distance}
                stroke="#e1060033"
                strokeWidth={1}
              />
            ))}
            <Bar
              dataKey="delta"
              fill="#666"
              name="Speed Δ"
              shape={(props: any) => {
                const { x, y, width, height, payload } = props;
                const fill = payload.delta > 0 ? '#00ff00' : '#ff4444';
                return (
                  <rect
                    x={x}
                    y={payload.delta > 0 ? y : y - Math.abs(height)}
                    width={width}
                    height={Math.abs(height)}
                    fill={fill}
                    opacity={0.7}
                  />
                );
              }}
            />
          </ComposedChart>
        </ResponsiveContainer>
        <div className="delta-legend">
          <span className="faster">▲ {driver1.abbreviation} faster</span>
          <span className="slower">▼ {driver2.abbreviation} faster</span>
        </div>
      </div>
    </div>
  );
}

