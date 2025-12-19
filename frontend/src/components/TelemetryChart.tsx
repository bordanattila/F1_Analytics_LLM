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
import type { TelemetryComparison, Driver } from '../types/f1';
import './TelemetryChart.css';

interface Props {
  data: TelemetryComparison;
  driver1: Driver;
  driver2: Driver;
}

export function TelemetryChart({ data, driver1, driver2 }: Props) {
  const color1 = `#${driver1.team_color}`;
  const color2 = `#${driver2.team_color}`;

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
    [`${driver1.abbreviation}_brake`]: t1.brake ? 100 : 0,
    [`${driver2.abbreviation}_brake`]: data.telemetry2[i]?.brake ? 100 : 0,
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

  return (
    <div className="telemetry-charts">
      {/* Speed Comparison */}
      <div className="chart-container">
        <h3 className="chart-title">Speed Comparison</h3>
        <ResponsiveContainer width="100%" height={300}>
          <LineChart data={sampledSpeedData} margin={{ top: 10, right: 30, left: 0, bottom: 0 }}>
            <CartesianGrid strokeDasharray="3 3" stroke="#333" />
            <XAxis
              dataKey="distance"
              stroke="#666"
              tickFormatter={(v) => `${(v / 1000).toFixed(1)}km`}
            />
            <YAxis stroke="#666" domain={['auto', 'auto']} />
            <Tooltip
              contentStyle={{
                backgroundColor: '#1a1a2e',
                border: '1px solid #333',
                borderRadius: '8px',
              }}
              labelFormatter={(v) => `${v}m`}
              formatter={(value) => [`${Number(value).toFixed(0)} km/h`]}
            />
            <Legend />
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
          <ComposedChart data={deltaData} margin={{ top: 10, right: 30, left: 0, bottom: 0 }}>
            <CartesianGrid strokeDasharray="3 3" stroke="#333" />
            <XAxis
              dataKey="distance"
              stroke="#666"
              tickFormatter={(v) => `${(v / 1000).toFixed(1)}km`}
            />
            <YAxis stroke="#666" />
            <Tooltip
              contentStyle={{
                backgroundColor: '#1a1a2e',
                border: '1px solid #333',
                borderRadius: '8px',
              }}
              formatter={(value) => {
                const v = Number(value);
                return [
                  `${v > 0 ? '+' : ''}${v.toFixed(1)} km/h`,
                  v > 0 ? `${driver1.abbreviation} faster` : `${driver2.abbreviation} faster`,
                ];
              }}
            />
            <ReferenceLine y={0} stroke="#666" strokeDasharray="3 3" />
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

      {/* Throttle & Brake */}
      <div className="chart-container">
        <h3 className="chart-title">Throttle & Brake</h3>
        <ResponsiveContainer width="100%" height={250}>
          <AreaChart data={sampledThrottleData} margin={{ top: 10, right: 30, left: 0, bottom: 0 }}>
            <CartesianGrid strokeDasharray="3 3" stroke="#333" />
            <XAxis
              dataKey="distance"
              stroke="#666"
              tickFormatter={(v) => `${(v / 1000).toFixed(1)}km`}
            />
            <YAxis stroke="#666" domain={[0, 105]} />
            <Tooltip
              contentStyle={{
                backgroundColor: '#1a1a2e',
                border: '1px solid #333',
                borderRadius: '8px',
              }}
              formatter={(value, name) => [`${Number(value).toFixed(0)}%`, String(name)]}
            />
            <Legend />
            <Area
              type="monotone"
              dataKey={`${driver1.abbreviation}_throttle`}
              stroke={color1}
              fill={color1}
              fillOpacity={0.3}
              strokeWidth={1.5}
              name={`${driver1.abbreviation} Throttle`}
            />
            <Area
              type="monotone"
              dataKey={`${driver2.abbreviation}_throttle`}
              stroke={color2}
              fill={color2}
              fillOpacity={0.3}
              strokeWidth={1.5}
              name={`${driver2.abbreviation} Throttle`}
            />
          </AreaChart>
        </ResponsiveContainer>
      </div>
    </div>
  );
}

