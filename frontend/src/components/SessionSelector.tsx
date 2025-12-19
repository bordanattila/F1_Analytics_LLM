import { useState, useEffect } from 'react';
import { Calendar, MapPin, Flag } from 'lucide-react';
import { getYears, getEvents, getSessionTypes } from '../services/api';
import type { Event, SessionType, SelectedSession } from '../types/f1';
import './SessionSelector.css';

interface Props {
  onSessionSelect: (session: SelectedSession) => void;
  isLoading: boolean;
}

export function SessionSelector({ onSessionSelect, isLoading }: Props) {
  const [years, setYears] = useState<number[]>([]);
  const [events, setEvents] = useState<Event[]>([]);
  const [sessionTypes, setSessionTypes] = useState<SessionType[]>([]);
  
  const [selectedYear, setSelectedYear] = useState<number | null>(null);
  const [selectedEvent, setSelectedEvent] = useState<Event | null>(null);
  const [selectedSessionType, setSelectedSessionType] = useState<string>('Q');

  useEffect(() => {
    const fetchInitialData = async () => {
      try {
        const [yearsData, typesData] = await Promise.all([
          getYears(),
          getSessionTypes(),
        ]);
        setYears(yearsData);
        setSessionTypes(typesData);
        if (yearsData.length > 0) {
          setSelectedYear(yearsData[0]);
        }
      } catch (error) {
        console.error('Failed to fetch initial data:', error);
      }
    };
    fetchInitialData();
  }, []);

  useEffect(() => {
    if (selectedYear) {
      const fetchEvents = async () => {
        try {
          const eventsData = await getEvents(selectedYear);
          setEvents(eventsData);
          setSelectedEvent(null);
        } catch (error) {
          console.error('Failed to fetch events:', error);
        }
      };
      fetchEvents();
    }
  }, [selectedYear]);

  const handleLoadSession = () => {
    if (selectedYear && selectedEvent) {
      onSessionSelect({
        year: selectedYear,
        round: selectedEvent.round,
        sessionType: selectedSessionType,
        eventName: selectedEvent.event_name,
      });
    }
  };

  return (
    <div className="session-selector">
      <h2 className="selector-title">
        <Calendar size={20} />
        Session Selection
      </h2>
      
      <div className="selector-group">
        <label>Year</label>
        <select
          value={selectedYear || ''}
          onChange={(e) => setSelectedYear(Number(e.target.value))}
          disabled={isLoading}
        >
          <option value="">Select Year</option>
          {years.map((year) => (
            <option key={year} value={year}>{year}</option>
          ))}
        </select>
      </div>

      <div className="selector-group">
        <label>
          <MapPin size={14} />
          Grand Prix
        </label>
        <select
          value={selectedEvent?.round || ''}
          onChange={(e) => {
            const event = events.find((ev) => ev.round === Number(e.target.value));
            setSelectedEvent(event || null);
          }}
          disabled={isLoading || !selectedYear}
        >
          <option value="">Select Event</option>
          {events.map((event) => (
            <option key={event.round} value={event.round}>
              R{event.round}: {event.event_name}
            </option>
          ))}
        </select>
      </div>

      <div className="selector-group">
        <label>
          <Flag size={14} />
          Session
        </label>
        <select
          value={selectedSessionType}
          onChange={(e) => setSelectedSessionType(e.target.value)}
          disabled={isLoading}
        >
          {sessionTypes.map((type) => (
            <option key={type.code} value={type.code}>{type.name}</option>
          ))}
        </select>
      </div>

      <button
        className="load-button"
        onClick={handleLoadSession}
        disabled={isLoading || !selectedYear || !selectedEvent}
      >
        {isLoading ? (
          <>
            <span className="spinner"></span>
            Loading...
          </>
        ) : (
          '🔄 Load Session'
        )}
      </button>
    </div>
  );
}

