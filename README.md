# F1 Analytics Dashboard 🏎️

A Formula 1 qualifying analysis dashboard powered by FastF1, with a FastAPI backend and React frontend. Inspired by AWS F1 Insights.

![Python](https://img.shields.io/badge/Python-3.9+-blue.svg)
![FastAPI](https://img.shields.io/badge/FastAPI-0.100+-green.svg)
![React](https://img.shields.io/badge/React-18+-blue.svg)
![TypeScript](https://img.shields.io/badge/TypeScript-5.0+-blue.svg)

## Features

- **Session Selection**: Browse F1 sessions by year, Grand Prix, and session type
- **Driver Comparison**: Compare any two drivers head-to-head
- **Telemetry Analysis**: 
  - Speed comparison across the lap
  - Throttle and brake traces
  - Speed delta visualization
- **Performance Stats**: Full throttle %, heavy braking %, and cornering %
- **Sector Times**: Side-by-side sector comparison
- **Dark F1-themed UI**: Sleek design inspired by official F1 graphics

## Project Structure

```
F1_Analytics/
├── frontend/               # React + TypeScript frontend
│   ├── src/
│   │   ├── components/    # UI components
│   │   ├── services/      # API client
│   │   └── types/         # TypeScript types
│   └── package.json
│
├── backend/                # FastAPI backend
│   ├── main.py            # API entry point
│   ├── routes/            # API endpoints
│   └── services/          # Business logic
│
├── data/
│   ├── raw/               # Raw data collection from FastF1
│   │   └── collector.py   # F1DataCollector class
│   └── processed/         # LLM-ready processed data
│       └── processor.py   # F1DataProcessor class
│
├── llm/                   # LLM integration (future)
│   ├── prompts/
│   ├── agents/
│   └── models/
│
├── deploy/
│   ├── Dockerfile
│   └── k8s/
│
└── requirements.txt
```

## Getting Started

### Prerequisites

- Python 3.9+
- Node.js 18+
- npm or yarn

### Installation

1. **Clone the repository**
   ```bash
   git clone <repo-url>
   cd F1_Analytics
   ```

2. **Set up Python backend**
   ```bash
   python -m venv .venvf1
   source .venvf1/bin/activate  # Linux/Mac
   pip install -r requirements.txt
   ```

3. **Set up React frontend**
   ```bash
   cd frontend
   npm install
   ```

### Running the Application

**Terminal 1 - Backend:**
```bash
source .venvf1/bin/activate
uvicorn backend.main:app --reload --host 0.0.0.0 --port 8000
```

**Terminal 2 - Frontend:**
```bash
cd frontend
npm run dev
```

Open http://localhost:5173 in your browser.

## Data Collection CLI

Collect raw session data:
```bash
python -m data.raw.collector --year 2024 --round 14 --session Q
```

Process data for LLM:
```bash
python -m data.processed.processor --year 2024 --round 14 --session Q
```

## API Endpoints

| Endpoint | Description |
|----------|-------------|
| `GET /api/sessions/years` | Get available years |
| `GET /api/sessions/events/{year}` | Get events for a year |
| `GET /api/sessions/load` | Load a session |
| `GET /api/drivers/` | Get drivers in session |
| `GET /api/drivers/fastest-lap` | Get driver's fastest lap |
| `GET /api/drivers/stats` | Get driver stats |
| `GET /api/telemetry/compare` | Compare two drivers |

## Tech Stack

- **Backend**: FastAPI, FastF1, Pandas
- **Frontend**: React 18, TypeScript, Recharts, Axios
- **Styling**: Custom CSS with F1-inspired dark theme

## Future Enhancements

- [ ] Track map visualization with speed heatmap
- [ ] LLM-powered race strategy analysis
- [ ] Historical comparisons across seasons
- [ ] Tire degradation analysis
- [ ] Real-time session updates

## License

MIT
