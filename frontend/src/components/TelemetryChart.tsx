import {
  LineChart,
  Line,
  XAxis,
  YAxis,
  CartesianGrid,
  Tooltip,
  Legend,
  ResponsiveContainer,
  AreaChart,
  Area,
  ReferenceLine,
  ComposedChart,
  Bar,
} from 'recharts';
import type { TelemetryComparison, Driver, Corner } from '../types/f1';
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

interface BarShapeProps {
  x?: number;
  y?: number;
  width?: number;
  height?: number;
  payload?: { delta: number };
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

export function TelemetryChart({ data, driver1, driver2, corners }: Props) {
  const sameTeam = driver1.team_name === driver2.team_name;
  const color1 = `#${driver1.team_color}`;
  const color2 = `#${driver2.team_color}`; // Always use team color, differentiate with dashed line

  // Get the max distance from telemetry data
  const maxDistance = data.total_distance;

  // Combine telemetry data for charting
  const speedData = data.telemetry1.map((t1, i) => ({
    distance: t1.distance,
    [driver1.abbreviation]: t1.speed,
    [driver2.abbreviation]: data.telemetry2[i]?.speed || 0,
  }));

  // Downsample for performance (every 5th point)
  const sampledSpeedData = speedData.filter((_, i) => i % 5 === 0);

  const throttleData = data.telemetry1.map((t1, i) => ({
    distance: t1.distance,
    [`${driver1.abbreviation}_throttle`]: t1.throttle,
    [`${driver2.abbreviation}_throttle`]: data.telemetry2[i]?.throttle || 0,
  }));

  const sampledThrottleData = throttleData.filter((_, i) => i % 5 === 0);

  // Delta data
  const deltaData = data.delta
    .filter((_, i) => i % 5 === 0)
    .map((d) => ({
      distance: d.distance,
      delta: (data.telemetry1.find((t) => t.distance === d.distance)?.speed || 0) -
        (data.telemetry2.find((t) => t.distance === d.distance)?.speed || 0),
    }));

  // Get corner distances for ticks - filter to only corners within our data range
  const validCorners = corners.filter(c => c.distance <= maxDistance);
  const cornerTicks = validCorners.map(c => c.distance);

  // Format tooltip to show time delta instead of distance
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

  // Common XAxis props for turn-aligned axis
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
    <div className="telemetry-charts">

      {/* Speed Delta */}
      <div className="chart-container">
        <h3 className="chart-title">Speed Delta ({driver1.abbreviation} vs {driver2.abbreviation})</h3>
        <ResponsiveContainer width="100%" height={200}>
          <ComposedChart data={deltaData} margin={{ top: 10, right: 30, left: 10, bottom: 25 }}>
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
            {/* Corner reference lines */}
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
              shape={(props: unknown) => {
                const { x = 0, y = 0, width = 0, height = 0, payload } = props as BarShapeProps;
                const delta = payload?.delta ?? 0;
                const fill = delta > 0 ? '#00ff00' : '#ff4444';
                return (
                  <rect
                    x={x}
                    y={delta > 0 ? y : y - Math.abs(height)}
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

      {/* Throttle Application */}
      <div className="chart-container">
        <h3 className="chart-title">Throttle Application</h3>
        <ResponsiveContainer width="100%" height={250}>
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
            {/* Corner reference lines */}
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
            {/* Corner reference lines with labels */}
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
              strokeWidth={2.5}
              dot={false}
              name={driver1.abbreviation}
            />
            <Line
              type="monotone"
              dataKey={driver2.abbreviation}
              stroke={color2}
              strokeWidth={2}
              strokeDasharray={sameTeam ? "8 4" : undefined}
              dot={false}
              name={driver2.abbreviation}
            />
          </LineChart>
        </ResponsiveContainer>
      </div>
    </div>
  );
}
