import { useState, useEffect } from 'react';
import { useNavigate } from 'react-router-dom';
import { ChevronRight } from 'lucide-react';
import {
  SessionSelector,
  DriverCard,
  DriverSelector,
  SpeedChart,
} from '../components';
import {
  loadSession,
  getDrivers,
  getDriverFastestLap,
  getDriverStats,
  getTelemetryComparison,
  getCircuitCorners,
} from '../services/api';
import type {
  Driver,
  DriverLap,
  DriverStats,
  TelemetryComparison,
  SelectedSession,
  Corner,
} from '../types/f1';
import './Dashboard.css';

export function Dashboard() {
  const navigate = useNavigate();
  
  // Session state
  const [selectedSession, setSelectedSession] = useState<SelectedSession | null>(null);
  const [isLoadingSession, setIsLoadingSession] = useState(false);
  const [sessionLoaded, setSessionLoaded] = useState(false);

  // Driver state
  const [drivers, setDrivers] = useState<Driver[]>([]);
  const [driver1, setDriver1] = useState<Driver | null>(null);
  const [driver2, setDriver2] = useState<Driver | null>(null);

  // Comparison data
  const [lap1, setLap1] = useState<DriverLap | null>(null);
  const [lap2, setLap2] = useState<DriverLap | null>(null);
  const [stats1, setStats1] = useState<DriverStats | null>(null);
  const [stats2, setStats2] = useState<DriverStats | null>(null);
  const [telemetry, setTelemetry] = useState<TelemetryComparison | null>(null);
  const [corners, setCorners] = useState<Corner[]>([]);
  const [isLoadingComparison, setIsLoadingComparison] = useState(false);

  // Load session
  const handleSessionSelect = async (session: SelectedSession) => {
    setIsLoadingSession(true);
    setSessionLoaded(false);
    setDrivers([]);
    setDriver1(null);
    setDriver2(null);
    setTelemetry(null);

    try {
      await loadSession(session.year, session.round, session.sessionType);
      const driversData = await getDrivers(session.year, session.round, session.sessionType);
      
      setSelectedSession(session);
      setDrivers(driversData);
      setSessionLoaded(true);

      // Fetch circuit corners
      try {
        const cornersData = await getCircuitCorners(session.year, session.round, session.sessionType);
        setCorners(cornersData);
      } catch {
        setCorners([]);
      }

      // Auto-select first two drivers
      if (driversData.length >= 2) {
        setDriver1(driversData[0]);
        setDriver2(driversData[1]);
      }
    } catch (error) {
      console.error('Failed to load session:', error);
      alert('Failed to load session. Please try again.');
    } finally {
      setIsLoadingSession(false);
    }
  };

  // Load comparison data when drivers change
  useEffect(() => {
    if (!selectedSession || !driver1 || !driver2) {
      return;
    }

    const loadComparison = async () => {
      setIsLoadingComparison(true);

      try {
        const [lapData1, lapData2, statsData1, statsData2, telData] = await Promise.all([
          getDriverFastestLap(selectedSession.year, selectedSession.round, selectedSession.sessionType, driver1.abbreviation),
          getDriverFastestLap(selectedSession.year, selectedSession.round, selectedSession.sessionType, driver2.abbreviation),
          getDriverStats(selectedSession.year, selectedSession.round, selectedSession.sessionType, driver1.abbreviation),
          getDriverStats(selectedSession.year, selectedSession.round, selectedSession.sessionType, driver2.abbreviation),
          getTelemetryComparison(
            selectedSession.year,
            selectedSession.round,
            selectedSession.sessionType,
            driver1.abbreviation,
            driver2.abbreviation
          ),
        ]);

        setLap1(lapData1);
        setLap2(lapData2);
        setStats1(statsData1);
        setStats2(statsData2);
        setTelemetry(telData);
      } catch (error) {
        console.error('Failed to load comparison:', error);
      } finally {
        setIsLoadingComparison(false);
      }
    };

    loadComparison();
  }, [selectedSession, driver1, driver2]);

  // Calculate gap
  const gap = lap1?.lap_time_seconds && lap2?.lap_time_seconds
    ? lap2.lap_time_seconds - lap1.lap_time_seconds
    : null;

  // Navigate to detail page
  const handleViewDetails = () => {
    if (selectedSession && driver1 && driver2) {
      const params = new URLSearchParams({
        year: selectedSession.year.toString(),
        round: selectedSession.round.toString(),
        session: selectedSession.sessionType,
        driver1: driver1.abbreviation,
        driver2: driver2.abbreviation,
      });
      navigate(`/details?${params.toString()}`);
    }
  };

  return (
    <div className="dashboard">
      <SessionSelector
        onSessionSelect={handleSessionSelect}
        isLoading={isLoadingSession}
      />

      <main className="main-content">
        {/* Header */}
        <header className="header">
          <h1>
            <span className="f1-logo">🏎️</span>
            <span className="f1-red">F1</span> ANALYSIS
          </h1>
          {selectedSession && (
            <div className="session-info">
              {selectedSession.eventName}
            </div>
          )}
        </header>

        {!sessionLoaded ? (
          <div className="empty-state">
            <div className="empty-icon">🏁</div>
            <h2>Select a Session</h2>
            <p>Choose a year, Grand Prix, and session type from the sidebar to begin analysis</p>
          </div>
        ) : (
          <>
            {/* Driver Selector */}
            <DriverSelector
              drivers={drivers}
              driver1={driver1}
              driver2={driver2}
              onDriver1Change={setDriver1}
              onDriver2Change={setDriver2}
              disabled={isLoadingComparison}
            />

            {/* Driver Cards */}
            {driver1 && driver2 && (
              <div className="comparison-grid">
                <DriverCard
                  driver={driver1}
                  lap={lap1}
                  stats={stats1}
                  gap={null}
                  isLoading={isLoadingComparison}
                />
                <DriverCard
                  driver={driver2}
                  lap={lap2}
                  stats={stats2}
                  gap={gap}
                  isLoading={isLoadingComparison}
                  colorOverride={driver1.team_name === driver2.team_name ? '#F5E050' : undefined}
                />
              </div>
            )}

            {/* Speed Charts */}
            {telemetry && driver1 && driver2 && (
              <div className="charts-section">
                <SpeedChart
                  data={telemetry}
                  driver1={driver1}
                  driver2={driver2}
                  corners={corners}
                />
                
                {/* View Details Button */}
                <button className="view-details-btn" onClick={handleViewDetails}>
                  View Detailed Analysis
                  <ChevronRight size={20} />
                </button>
              </div>
            )}

            {isLoadingComparison && (
              <div className="loading-overlay">
                <div className="loading-spinner" />
                <p>Loading telemetry data...</p>
              </div>
            )}
          </>
        )}
      </main>
    </div>
  );
}

