import { useState, useEffect } from 'react';
import { useSearchParams, useNavigate } from 'react-router-dom';
import { ArrowLeft, MessageSquare } from 'lucide-react';
import { 
  SectorChart, 
  TrackMap, 
  TyreAge,
  CornerTable,
  CornerDetail,
  InputsChart,
} from '../components';
import {
  loadSession,
  getDrivers,
  getDriverFastestLap,
  getTelemetryComparison,
  getTrackMap,
  getTyreInfo,
  getCornerAnalysis,
} from '../services/api';
import type {
  Driver,
  DriverLap,
  TelemetryComparison,
  Corner,
  TrackMap as TrackMapData,
  TyreInfo,
  CornerAnalysis,
  CornerAnalysisData,
} from '../types/f1';
import './TelemetryDetail.css';

export function TelemetryDetail() {
  const [searchParams] = useSearchParams();
  const navigate = useNavigate();
  
  const year = parseInt(searchParams.get('year') || '0');
  const round = parseInt(searchParams.get('round') || '0');
  const sessionType = searchParams.get('session') || 'Q';
  const driver1Abbr = searchParams.get('driver1') || '';
  const driver2Abbr = searchParams.get('driver2') || '';

  const [isLoading, setIsLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  
  const [driver1, setDriver1] = useState<Driver | null>(null);
  const [driver2, setDriver2] = useState<Driver | null>(null);
  const [lap1, setLap1] = useState<DriverLap | null>(null);
  const [lap2, setLap2] = useState<DriverLap | null>(null);
  const [tyre1, setTyre1] = useState<TyreInfo | null>(null);
  const [tyre2, setTyre2] = useState<TyreInfo | null>(null);
  const [telemetry, setTelemetry] = useState<TelemetryComparison | null>(null);
  const [corners, setCorners] = useState<Corner[]>([]);
  const [trackData, setTrackData] = useState<TrackMapData | null>(null);
  const [cornerAnalysis, setCornerAnalysis] = useState<CornerAnalysis | null>(null);
  const [eventName, setEventName] = useState('');
  const [selectedCorner, setSelectedCorner] = useState<number | null>(null);

  useEffect(() => {
    if (!year || !round || !driver1Abbr || !driver2Abbr) {
      setError('Missing required parameters');
      setIsLoading(false);
      return;
    }

    const loadData = async () => {
      setIsLoading(true);
      setError(null);

      try {
        // Load session first
        const sessionInfo = await loadSession(year, round, sessionType);
        setEventName(sessionInfo.event);

        // Get drivers
        const driversData = await getDrivers(year, round, sessionType);
        const d1 = driversData.find(d => d.abbreviation === driver1Abbr);
        const d2 = driversData.find(d => d.abbreviation === driver2Abbr);
        
        if (!d1 || !d2) {
          throw new Error('Drivers not found');
        }
        
        setDriver1(d1);
        setDriver2(d2);

        // Load all data in parallel
        const [lapData1, lapData2, telData, trackMapData, tyreData1, tyreData2, cornerData] = await Promise.all([
          getDriverFastestLap(year, round, sessionType, driver1Abbr),
          getDriverFastestLap(year, round, sessionType, driver2Abbr),
          getTelemetryComparison(year, round, sessionType, driver1Abbr, driver2Abbr),
          getTrackMap(year, round, sessionType).catch(() => null),
          getTyreInfo(year, round, sessionType, driver1Abbr).catch(() => null),
          getTyreInfo(year, round, sessionType, driver2Abbr).catch(() => null),
          getCornerAnalysis(year, round, sessionType, driver1Abbr, driver2Abbr).catch(() => null),
        ]);

        setLap1(lapData1);
        setLap2(lapData2);
        setTelemetry(telData);
        setTyre1(tyreData1);
        setTyre2(tyreData2);
        setCornerAnalysis(cornerData);
        
        if (trackMapData && trackMapData.corners) {
          setTrackData(trackMapData);
          setCorners(trackMapData.corners);
        }
      } catch (err) {
        console.error('Failed to load data:', err);
        setError('Failed to load telemetry data');
      } finally {
        setIsLoading(false);
      }
    };

    loadData();
  }, [year, round, sessionType, driver1Abbr, driver2Abbr]);

  const handleBack = () => {
    // Preserve state in URL when going back
    const params = new URLSearchParams({
      year: year.toString(),
      round: round.toString(),
      session: sessionType,
      driver1: driver1Abbr,
      driver2: driver2Abbr,
    });
    navigate(`/?${params.toString()}`);
  };

  const handleOpenChat = () => {
    const params = new URLSearchParams({
      year: year.toString(),
      round: round.toString(),
      session: sessionType,
      driver1: driver1Abbr,
      driver2: driver2Abbr,
    });
    navigate(`/chat?${params.toString()}`);
  };

  if (isLoading) {
    return (
      <div className="detail-page">
        <div className="detail-loading">
          <div className="loading-spinner" />
          <p>Loading detailed telemetry...</p>
        </div>
      </div>
    );
  }

  if (error) {
    return (
      <div className="detail-page">
        <div className="detail-error">
          <h2>Error</h2>
          <p>{error}</p>
          <button onClick={handleBack}>Go Back</button>
        </div>
      </div>
    );
  }

  const sameTeam = driver1?.team_name === driver2?.team_name;

  return (
    <div className="detail-page">
      {/* Header */}
      <header className="detail-header">
        <button className="back-btn" onClick={handleBack}>
          <ArrowLeft size={20} />
          Back to Dashboard
        </button>
        
        <div className="detail-title">
          <h1>
            <span className="f1-red">Detailed Analysis</span>
          </h1>
          <div className="detail-subtitle">
            {eventName} • {driver1?.abbreviation} vs {driver2?.abbreviation}
          </div>
        </div>

        <div className="driver-badges">
          <span 
            className="driver-badge"
            style={{ backgroundColor: `#${driver1?.team_color}` }}
          >
            {driver1?.abbreviation}
          </span>
          <span className="vs">vs</span>
          <span 
            className="driver-badge"
            style={{ backgroundColor: sameTeam ? '#F5E050' : `#${driver2?.team_color}` }}
          >
            {driver2?.abbreviation}
          </span>
        </div>
      </header>

      {/* Content */}
      <main className="detail-content">
        {/* Track Map and Sectors side by side */}
        <div className="detail-grid">
          {/* Track Map */}
          {trackData && driver1 && driver2 && (
            <TrackMap
              trackData={trackData}
              highlightedCorner={selectedCorner}
              onCornerHover={setSelectedCorner}
              cornerAnalysis={cornerAnalysis?.corners}
              driver1={driver1}
              driver2={driver2}
            />
          )}

        </div>

        {/* Corner Breakdown Section */}
        {cornerAnalysis && driver1 && driver2 && (
            <div className="corner-section">
            <div className="corner-table-wrapper">
              <CornerTable
                corners={cornerAnalysis.corners}
                driver1={driver1}
                driver2={driver2}
                selectedCorner={selectedCorner}
                onCornerSelect={setSelectedCorner}
                />
            {/* Corner Detail Card - shown when a corner is selected */}
            {selectedCorner && (
                <div className="corner-detail-wrapper">
                <CornerDetail
                  corner={cornerAnalysis.corners.find(c => c.corner === selectedCorner) as CornerAnalysisData}
                  driver1={driver1}
                  driver2={driver2}
                  />
              </div>
            )}
            </div>
            
          </div>
        )}

        {/* Sector Chart */}
        {driver1 && driver2 && (
          <SectorChart
            driver1={driver1}
            driver2={driver2}
            lap1={lap1}
            lap2={lap2}
          />
        )}
        {/* Tyre Strategy */}
        {driver1 && driver2 && (
          <TyreAge
            driver1={driver1}
            driver2={driver2}
            tyre1={tyre1}
            tyre2={tyre2}
          />
        )}

        {/* Inputs Chart (Throttle + Brake) */}
        {telemetry && driver1 && driver2 && (
          <InputsChart
            data={telemetry}
            driver1={driver1}
            driver2={driver2}
            corners={corners}
            selectedCorner={cornerAnalysis?.corners.find(c => c.corner === selectedCorner) || null}
          />
        )}

        {/* AI Analysis Button */}
        <button className="ai-chat-btn" onClick={handleOpenChat}>
          <MessageSquare size={20} />
          Ask AI for Analysis
        </button>
      </main>
    </div>
  );
}
