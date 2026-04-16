import { useState, useEffect, useRef } from 'react';
import { useSearchParams, useNavigate } from 'react-router-dom';
import { ArrowLeft, Send, Bot, User, AlertCircle, ChevronDown, ChevronUp } from 'lucide-react';
import {
  loadSession,
  getDrivers,
  sendChatMessage,
  getChatStatus,
  getAnalysisSummary,
} from '../services/api';
import type { Driver, ChatMessage, ChatStatus, AnalysisSummary } from '../types/f1';
import './AnalysisChat.css';

function fmtDelta(val: number | null, unit = 's'): string {
  if (val === null || val === undefined) return 'N/A';
  return (val > 0 ? '+' : '') + val.toFixed(3) + unit;
}

function deltaClass(val: number | null): string {
  if (val === null) return '';
  return val > 0 ? 'positive' : val < 0 ? 'negative' : '';
}

export function AnalysisChat() {
  const [searchParams] = useSearchParams();
  const navigate = useNavigate();
  const messagesEndRef = useRef<HTMLDivElement>(null);

  const year = parseInt(searchParams.get('year') || '0');
  const round = parseInt(searchParams.get('round') || '0');
  const sessionType = searchParams.get('session') || 'Q';
  const driver1Abbr = searchParams.get('driver1') || '';
  const driver2Abbr = searchParams.get('driver2') || '';

  const [isLoading, setIsLoading] = useState(true);
  const [isSending, setIsSending] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const [driver1, setDriver1] = useState<Driver | null>(null);
  const [driver2, setDriver2] = useState<Driver | null>(null);
  const [eventName, setEventName] = useState('');
  const [chatStatus, setChatStatus] = useState<ChatStatus | null>(null);
  const [summary, setSummary] = useState<AnalysisSummary | null>(null);
  const [insightsOpen, setInsightsOpen] = useState(true);

  const [messages, setMessages] = useState<ChatMessage[]>([]);
  const [inputValue, setInputValue] = useState('');

  useEffect(() => {
    messagesEndRef.current?.scrollIntoView({ behavior: 'smooth' });
  }, [messages]);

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
        const [status, sessionInfo, driversData, summaryData] = await Promise.all([
          getChatStatus(),
          loadSession(year, round, sessionType),
          getDrivers(year, round, sessionType),
          getAnalysisSummary(year, round, sessionType, driver1Abbr, driver2Abbr),
        ]);

        setChatStatus(status);
        setEventName(sessionInfo.event);
        setSummary(summaryData);

        const d1 = driversData.find(d => d.abbreviation === driver1Abbr);
        const d2 = driversData.find(d => d.abbreviation === driver2Abbr);

        if (!d1 || !d2) throw new Error('Drivers not found');

        setDriver1(d1);
        setDriver2(d2);

        setMessages([{
          role: 'assistant',
          content: `Ready to analyse **${d1.full_name}** vs **${d2.full_name}** at the **${sessionInfo.event}**. The key stats are shown above — ask me anything about their performance.`,
        }]);

      } catch (err) {
        console.error('Failed to load data:', err);
        setError('Failed to load session data');
      } finally {
        setIsLoading(false);
      }
    };

    loadData();
  }, [year, round, sessionType, driver1Abbr, driver2Abbr]);

  const handleSendMessage = async () => {
    if (!inputValue.trim() || isSending) return;

    const userMessage: ChatMessage = { role: 'user', content: inputValue.trim() };
    setMessages(prev => [...prev, userMessage]);
    setInputValue('');
    setIsSending(true);

    try {
      const response = await sendChatMessage(
        [...messages, userMessage],
        year, round, sessionType, driver1Abbr, driver2Abbr,
      );
      setMessages(prev => [...prev, { role: 'assistant', content: response }]);
    } catch {
      setMessages(prev => [...prev, {
        role: 'assistant',
        content: 'Sorry, I encountered an error processing your request. Please try again.',
      }]);
    } finally {
      setIsSending(false);
    }
  };

  const handleKeyDown = (e: React.KeyboardEvent) => {
    if (e.key === 'Enter' && !e.shiftKey) {
      e.preventDefault();
      handleSendMessage();
    }
  };

  const handleBack = () => {
    navigate(`/details?year=${year}&round=${round}&session=${sessionType}&driver1=${driver1Abbr}&driver2=${driver2Abbr}`);
  };

  const sameTeam = driver1?.team_name === driver2?.team_name;

  if (isLoading) {
    return (
      <div className="chat-page">
        <div className="chat-loading">
          <div className="loading-spinner" />
          <p>Computing telemetry analysis...</p>
        </div>
      </div>
    );
  }

  if (error) {
    return (
      <div className="chat-page">
        <div className="chat-error">
          <h2>Error</h2>
          <p>{error}</p>
          <button onClick={() => navigate('/')}>Go to Dashboard</button>
        </div>
      </div>
    );
  }

  const lt = summary?.lap_times;
  const topCorners = summary
    ? [...summary.corners].sort((a, b) => Math.abs(b.time_delta) - Math.abs(a.time_delta)).slice(0, 5)
    : [];

  return (
    <div className="chat-page">
      {/* Header */}
      <header className="chat-header">
        <button className="back-btn" onClick={handleBack}>
          <ArrowLeft size={20} />
          Back
        </button>

        <div className="chat-title">
          <h1>
            <Bot size={24} />
            <span className="f1-red">AI</span> Performance Analysis
          </h1>
          <div className="chat-subtitle">{eventName}</div>
        </div>

        <div className="driver-badges">
          <span className="driver-badge" style={{ backgroundColor: `#${driver1?.team_color}` }}>
            {driver1?.abbreviation}
          </span>
          <span className="vs">vs</span>
          <span
            className={`driver-badge driver-b ${sameTeam ? 'same-team' : ''}`}
            style={{ backgroundColor: `#${driver2?.team_color}` }}
          >
            {driver2?.abbreviation}
          </span>
        </div>
      </header>

      {/* LLM status banner */}
      {chatStatus && !chatStatus.configured && (
        <div className="status-banner">
          <AlertCircle size={16} />
          <span>{chatStatus.message}</span>
        </div>
      )}

      {/* Key Insights Panel (Python-computed, no LLM) */}
      {summary && (
        <div className="insights-panel">
          <button className="insights-toggle" onClick={() => setInsightsOpen(o => !o)}>
            <span>Key Insights</span>
            {insightsOpen ? <ChevronUp size={16} /> : <ChevronDown size={16} />}
          </button>

          {insightsOpen && (
            <div className="insights-body">
              {/* Lap time gap */}
              <div className="insights-section">
                <h3>Lap Times</h3>
                <div className="lap-time-row">
                  <span className="driver-code">{driver1Abbr}</span>
                  <span className="lap-time">{lt?.driver1.formatted}</span>
                  {lt?.gap !== null && (
                    <span className={`gap-badge ${deltaClass(lt?.gap ?? null)}`}>
                      {fmtDelta(lt?.gap ?? null)} ({lt?.gap !== null && lt!.gap > 0 ? driver1Abbr : driver2Abbr} faster)
                    </span>
                  )}
                  <span className="lap-time">{lt?.driver2.formatted}</span>
                  <span className="driver-code">{driver2Abbr}</span>
                </div>

                {/* Sector deltas */}
                <div className="sector-row">
                  {(['s1_delta', 's2_delta', 's3_delta'] as const).map((key, i) => (
                    <div key={key} className="sector-cell">
                      <span className="sector-label">S{i + 1}</span>
                      <span className={`sector-delta ${deltaClass(lt?.[key] ?? null)}`}>
                        {fmtDelta(lt?.[key] ?? null)}
                      </span>
                    </div>
                  ))}
                </div>
              </div>

              {/* Top corners */}
              {topCorners.length > 0 && (
                <div className="insights-section">
                  <h3>Top 5 Corners by Time Impact</h3>
                  <table className="corner-table">
                    <thead>
                      <tr>
                        <th>Corner</th>
                        <th>Δ Time</th>
                        <th>Δ Apex spd</th>
                        <th>Δ Brake pt</th>
                      </tr>
                    </thead>
                    <tbody>
                      {topCorners.map(c => (
                        <tr key={c.number}>
                          <td>C{c.number}</td>
                          <td className={deltaClass(c.time_delta)}>{fmtDelta(c.time_delta)}</td>
                          <td className={deltaClass(c.apex_speed_delta)}>
                            {c.apex_speed_delta > 0 ? '+' : ''}{c.apex_speed_delta.toFixed(1)} km/h
                          </td>
                          <td className={c.brake_point_delta !== null ? deltaClass(c.brake_point_delta) : ''}>
                            {c.brake_point_delta !== null
                              ? `${c.brake_point_delta > 0 ? '+' : ''}${c.brake_point_delta.toFixed(1)} m`
                              : '—'}
                          </td>
                        </tr>
                      ))}
                    </tbody>
                  </table>
                  <p className="table-note">
                    Positive = {driver1Abbr} has the advantage
                  </p>
                </div>
              )}

              {/* Braking insights */}
              {summary.braking_insights.avg_brake_delta !== null && (
                <div className="insights-section">
                  <h3>Braking</h3>
                  <p>Avg brake point delta: <strong>{fmtDelta(summary.braking_insights.avg_brake_delta, ' m')}</strong> (positive = {driver1Abbr} brakes later)</p>
                  {summary.braking_insights.late_brake_corners.length > 0 && (
                    <p>{driver1Abbr} brakes later at corners: <strong>{summary.braking_insights.late_brake_corners.join(', ')}</strong></p>
                  )}
                  {summary.braking_insights.early_brake_corners.length > 0 && (
                    <p>{driver1Abbr} brakes earlier at corners: <strong>{summary.braking_insights.early_brake_corners.join(', ')}</strong></p>
                  )}
                </div>
              )}

              {/* Driving style */}
              <div className="insights-section style-row">
                <h3>Driving Style</h3>
                <div className="style-grid">
                  <div className="style-cell">
                    <span className="style-label">Full throttle</span>
                    <span>{driver1Abbr} {summary.driving_style.driver1.full_throttle?.toFixed(1)}%</span>
                    <span>{driver2Abbr} {summary.driving_style.driver2.full_throttle?.toFixed(1)}%</span>
                  </div>
                  <div className="style-cell">
                    <span className="style-label">Heavy braking</span>
                    <span>{driver1Abbr} {summary.driving_style.driver1.heavy_braking?.toFixed(1)}%</span>
                    <span>{driver2Abbr} {summary.driving_style.driver2.heavy_braking?.toFixed(1)}%</span>
                  </div>
                  <div className="style-cell">
                    <span className="style-label">Cornering</span>
                    <span>{driver1Abbr} {summary.driving_style.driver1.cornering?.toFixed(1)}%</span>
                    <span>{driver2Abbr} {summary.driving_style.driver2.cornering?.toFixed(1)}%</span>
                  </div>
                </div>
              </div>
            </div>
          )}
        </div>
      )}

      {/* Messages */}
      <div className="chat-messages">
        {messages.map((message, index) => (
          <div key={index} className={`message ${message.role}`}>
            <div className="message-icon">
              {message.role === 'assistant' ? <Bot size={20} /> : <User size={20} />}
            </div>
            <div className="message-content">
              <div className="message-text">
                {message.content.split('\n').map((line, i) => (
                  <p key={i}>{line || <br />}</p>
                ))}
              </div>
            </div>
          </div>
        ))}

        {isSending && (
          <div className="message assistant">
            <div className="message-icon"><Bot size={20} /></div>
            <div className="message-content">
              <div className="typing-indicator">
                <span /><span /><span />
              </div>
            </div>
          </div>
        )}

        <div ref={messagesEndRef} />
      </div>

      {/* Input */}
      <div className="chat-input-container">
        <div className="chat-input-wrapper">
          <textarea
            value={inputValue}
            onChange={(e) => setInputValue(e.target.value)}
            onKeyDown={handleKeyDown}
            placeholder="Ask about driver performance..."
            rows={1}
            disabled={isSending}
          />
          <button
            className="send-btn"
            onClick={handleSendMessage}
            disabled={!inputValue.trim() || isSending}
          >
            <Send size={20} />
          </button>
        </div>
        <div className="input-hint">Press Enter to send, Shift+Enter for new line</div>
      </div>
    </div>
  );
}
