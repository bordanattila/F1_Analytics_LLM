import { BrowserRouter, Routes, Route } from 'react-router-dom';
import { Dashboard } from './pages/Dashboard';
import { TelemetryDetail } from './pages/TelemetryDetail';
import { AnalysisChat } from './pages/AnalysisChat';
import './App.css';

function App() {
  return (
    <BrowserRouter>
      <Routes>
        <Route path="/" element={<Dashboard />} />
        <Route path="/details" element={<TelemetryDetail />} />
        <Route path="/chat" element={<AnalysisChat />} />
      </Routes>
    </BrowserRouter>
  );
}

export default App;
