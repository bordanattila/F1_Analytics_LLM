import { useState, useEffect, useRef } from 'react';
import { useSearchParams, useNavigate } from 'react-router-dom';
import { ArrowLeft, Send, Bot, User, AlertCircle } from 'lucide-react';
import {
  loadSession,
  getDrivers,
  sendChatMessage,
  getChatStatus,
} from '../services/api';
import type { Driver, ChatMessage, ChatStatus } from '../types/f1';
import './AnalysisChat.css';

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
  
  const [messages, setMessages] = useState<ChatMessage[]>([]);
  const [inputValue, setInputValue] = useState('');

  // Auto-scroll to bottom when messages change
  useEffect(() => {
    messagesEndRef.current?.scrollIntoView({ behavior: 'smooth' });
  }, [messages]);

  // Load initial data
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
        // Check chat status
        const status = await getChatStatus();
        setChatStatus(status);

        // Load session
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

        // Add initial assistant message
        setMessages([{
          role: 'assistant',
          content: `Hello! I'm your F1 performance analyst. I have access to the telemetry and timing data for **${d1.full_name}** and **${d2.full_name}** from the **${sessionInfo.event}** ${sessionType === 'Q' ? 'Qualifying' : 'session'}.

I can help you understand:
- Lap time differences and where time is gained/lost
- Driving style comparisons (throttle, braking, cornering)
- Sector-by-sector analysis
- Corner-specific performance

What would you like to know about their performance?`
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

    const userMessage: ChatMessage = {
      role: 'user',
      content: inputValue.trim(),
    };

    setMessages(prev => [...prev, userMessage]);
    setInputValue('');
    setIsSending(true);

    try {
      const response = await sendChatMessage(
        [...messages, userMessage],
        year,
        round,
        sessionType,
        driver1Abbr,
        driver2Abbr
      );

      setMessages(prev => [...prev, {
        role: 'assistant',
        content: response,
      }]);
    } catch (err) {
      console.error('Failed to send message:', err);
      setMessages(prev => [...prev, {
        role: 'assistant',
        content: 'Sorry, I encountered an error processing your request. Please try again.',
      }]);
    } finally {
      setIsSending(false);
    }
  };

  const handleKeyPress = (e: React.KeyboardEvent) => {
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
          <p>Loading analysis session...</p>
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
          <div className="chat-subtitle">
            {eventName}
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
            className={`driver-badge driver-b ${sameTeam ? 'same-team' : ''}`}
            style={{ backgroundColor: `#${driver2?.team_color}` }}
          >
            {driver2?.abbreviation}
          </span>
        </div>
      </header>

      {/* Status Banner */}
      {chatStatus && !chatStatus.configured && (
        <div className="status-banner">
          <AlertCircle size={16} />
          <span>{chatStatus.message}</span>
        </div>
      )}

      {/* Messages */}
      <div className="chat-messages">
        {messages.map((message, index) => (
          <div 
            key={index} 
            className={`message ${message.role}`}
          >
            <div className="message-icon">
              {message.role === 'assistant' ? (
                <Bot size={20} />
              ) : (
                <User size={20} />
              )}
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
            <div className="message-icon">
              <Bot size={20} />
            </div>
            <div className="message-content">
              <div className="typing-indicator">
                <span></span>
                <span></span>
                <span></span>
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
            onKeyPress={handleKeyPress}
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
        <div className="input-hint">
          Press Enter to send, Shift+Enter for new line
        </div>
      </div>
    </div>
  );
}

