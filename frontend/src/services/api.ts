import axios from 'axios';
import type {
  Event,
  SessionType,
  Driver,
  DriverLap,
  DriverStats,
  TelemetryComparison,
  SessionInfo,
  Corner,
  TrackMap,
  ChatMessage,
  ChatStatus,
  TyreInfo,
  CornerAnalysis,
  AnalysisSummary,
} from '../types/f1';

const API_BASE = import.meta.env.VITE_API_BASE_URL ?? 'http://localhost:8000/api';

const api = axios.create({
  baseURL: API_BASE,
  timeout: 120000, // 2 min timeout for data loading
});

// Sessions
export const getYears = async (): Promise<number[]> => {
  const response = await api.get<{ years: number[] }>('/sessions/years');
  return response.data.years;
};

export const getEvents = async (year: number): Promise<Event[]> => {
  const response = await api.get<Event[]>(`/sessions/events/${year}`);
  return response.data;
};

export const getSessionTypes = async (): Promise<SessionType[]> => {
  const response = await api.get<{ session_types: SessionType[] }>('/sessions/types');
  return response.data.session_types;
};

export const loadSession = async (
  year: number,
  round: number,
  sessionType: string
): Promise<SessionInfo> => {
  const response = await api.get<SessionInfo>('/sessions/load', {
    params: { year, round, session_type: sessionType },
  });
  return response.data;
};

// Drivers
export const getDrivers = async (
  year: number,
  round: number,
  sessionType: string
): Promise<Driver[]> => {
  const response = await api.get<Driver[]>('/drivers/', {
    params: { year, round, session_type: sessionType },
  });
  return response.data;
};

export const getDriverFastestLap = async (
  year: number,
  round: number,
  sessionType: string,
  driver: string
): Promise<DriverLap> => {
  const response = await api.get<DriverLap>('/drivers/fastest-lap', {
    params: { year, round, session_type: sessionType, driver },
  });
  return response.data;
};

export const getDriverStats = async (
  year: number,
  round: number,
  sessionType: string,
  driver: string
): Promise<DriverStats> => {
  const response = await api.get<DriverStats>('/drivers/stats', {
    params: { year, round, session_type: sessionType, driver },
  });
  return response.data;
};

// Telemetry
export const getTelemetryComparison = async (
  year: number,
  round: number,
  sessionType: string,
  driver1: string,
  driver2: string
): Promise<TelemetryComparison> => {
  const response = await api.get<TelemetryComparison>('/telemetry/compare', {
    params: { year, round, session_type: sessionType, driver1, driver2 },
  });
  return response.data;
};

export const getCircuitCorners = async (
  year: number,
  round: number,
  sessionType: string
): Promise<Corner[]> => {
  const response = await api.get<Corner[]>('/telemetry/corners', {
    params: { year, round, session_type: sessionType },
  });
  return response.data;
};

export const getTrackMap = async (
  year: number,
  round: number,
  sessionType: string
): Promise<TrackMap> => {
  const response = await api.get<TrackMap>('/telemetry/track-map', {
    params: { year, round, session_type: sessionType },
  });
  return response.data;
};

export const getTyreInfo = async (
  year: number,
  round: number,
  sessionType: string,
  driver: string
): Promise<TyreInfo> => {
  const response = await api.get<TyreInfo>('/telemetry/tyre-info', {
    params: { year, round, session_type: sessionType, driver },
  });
  return response.data;
};

export const getCornerAnalysis = async (
  year: number,
  round: number,
  sessionType: string,
  driver1: string,
  driver2: string
): Promise<CornerAnalysis> => {
  const response = await api.get<CornerAnalysis>('/telemetry/corner-analysis', {
    params: { year, round, session_type: sessionType, driver1, driver2 },
  });
  return response.data;
};

// Chat
export const sendChatMessage = async (
  messages: ChatMessage[],
  year: number,
  round: number,
  sessionType: string,
  driver1: string,
  driver2: string
): Promise<string> => {
  const response = await api.post<{ response: string }>('/chat/', {
    messages,
    year,
    round,
    session_type: sessionType,
    driver1,
    driver2,
  });
  return response.data.response;
};

export const getChatStatus = async (): Promise<ChatStatus> => {
  const response = await api.get<ChatStatus>('/chat/status');
  return response.data;
};

export const getAnalysisSummary = async (
  year: number,
  round: number,
  sessionType: string,
  driver1: string,
  driver2: string,
): Promise<AnalysisSummary> => {
  const response = await api.get<AnalysisSummary>('/chat/summary', {
    params: { year, round, session_type: sessionType, driver1, driver2 },
  });
  return response.data;
};

