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

