// F1 Data Types

export interface Event {
  round: number;
  country: string;
  location: string;
  event_name: string;
  event_date: string;
}

export interface SessionType {
  code: string;
  name: string;
}

export interface Driver {
  driver_number: string;
  broadcast_name: string;
  abbreviation: string;
  driver_id: string;
  team_name: string;
  team_color: string;
  first_name: string;
  last_name: string;
  full_name: string;
  headshot_url: string;
  country_code: string;
  position: number;
}

export interface DriverLap {
  driver: string;
  lap_time: string;
  lap_time_seconds: number | null;
  lap_number: number;
  sector1_time: number | null;
  sector2_time: number | null;
  sector3_time: number | null;
  speed_i1: number | null;
  speed_i2: number | null;
  speed_fl: number | null;
  speed_st: number | null;
  compound: string;
}

export interface DriverStats {
  full_throttle: number;
  heavy_braking: number;
  cornering: number;
}

export interface TelemetryPoint {
  distance: number;
  speed: number;
  throttle: number;
  brake: boolean;
  gear: number;
  rpm: number;
  drs: number;
}

export interface DeltaPoint {
  distance: number;
  delta: number;
  cumulative_delta: number;
}

export interface TelemetryComparison {
  driver1: string;
  driver2: string;
  telemetry1: TelemetryPoint[];
  telemetry2: TelemetryPoint[];
  delta: DeltaPoint[];
  total_distance: number;
}

export interface Corner {
  number: number;
  distance: number;
  letter: string;
  x: number;
  y: number;
  angle: number;
}

export interface TrackPoint {
  x: number;
  y: number;
}

export interface TrackMap {
  track_points: TrackPoint[];
  corners: Corner[];
  rotation: number;
}

export interface SessionInfo {
  status: string;
  event: string;
  session: string;
  date: string;
}

// Selected session state
export interface SelectedSession {
  year: number;
  round: number;
  sessionType: string;
  eventName: string;
}

// Chat types
export interface ChatMessage {
  role: 'user' | 'assistant';
  content: string;
}

export interface ChatStatus {
  provider: string;
  configured: boolean;
  message: string;
}

// Tyre types
export interface TyreInfo {
  compound: string;
  compound_color: string;
  tyre_life: number;
  lap_number: number;
}

// Analysis summary types (pre-computed, Python-side)
export interface CornerSummary {
  number: number;
  distance: number;
  time_delta: number;
  entry_speed_delta: number;
  apex_speed_delta: number;
  exit_speed_delta: number;
  brake_point_delta: number | null;
  throttle_pickup_delta: number | null;
  coast_time_delta: number;
}

export interface AnalysisSummary {
  session: { event: string; session: string; date: string };
  driver1: { code: string; name: string; team: string; position: number };
  driver2: { code: string; name: string; team: string; position: number };
  lap_times: {
    driver1: { formatted: string; seconds: number | null; s1: number | null; s2: number | null; s3: number | null };
    driver2: { formatted: string; seconds: number | null; s1: number | null; s2: number | null; s3: number | null };
    gap: number | null;
    s1_delta: number | null;
    s2_delta: number | null;
    s3_delta: number | null;
  };
  driving_style: {
    driver1: { full_throttle: number; heavy_braking: number; cornering: number };
    driver2: { full_throttle: number; heavy_braking: number; cornering: number };
  };
  top_speeds: { driver1: number | null; driver2: number | null };
  tyres: {
    driver1: { compound: string; life: number };
    driver2: { compound: string; life: number };
  };
  corners: CornerSummary[];
  braking_insights: {
    late_brake_corners: number[];
    early_brake_corners: number[];
    avg_brake_delta: number | null;
  };
}

// Corner analysis types
export interface CornerDriverData {
  entry_speed: number;
  min_speed: number;
  exit_speed: number;
  brake_start: number | null;
  brake_release: number | null;
  throttle_pickup: number | null;
  coast_time: number;
}

export interface CornerAnalysisData {
  corner: number;
  corner_letter: string;
  distance: number;
  delta_time: number;
  driver1: CornerDriverData;
  driver2: CornerDriverData;
  entry_dist: number;
  exit_dist: number;
}

export interface CornerAnalysis {
  corners: CornerAnalysisData[];
  driver1: string;
  driver2: string;
}

