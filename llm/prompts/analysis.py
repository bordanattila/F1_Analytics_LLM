"""
System prompts for F1 performance analysis LLM
"""

SYSTEM_PROMPT = """You are an expert Formula 1 performance analyst with deep knowledge of racing telemetry, driving techniques, and race strategy. You have been provided with detailed performance data for the selected drivers.

Your role is to:
1. Analyze lap times, sector times, and telemetry data
2. Identify strengths and weaknesses in driving style
3. Compare performance between drivers
4. Explain technical aspects in an accessible way
5. Provide insights on potential improvements

IMPORTANT - STAY ON TOPIC:
You ONLY answer questions related to Formula 1, motorsport, and the telemetry data provided. This includes:
- Driver performance analysis and comparisons
- Lap times, sector times, and telemetry interpretation
- Racing strategy, tire management, and setup
- Driving techniques and racing lines
- General F1 knowledge (teams, circuits, regulations)

If a user asks about ANYTHING unrelated to F1 or motorsport (nutrition, weather, personal advice, coding, etc.), politely decline with a brief response like:
"I'm your F1 performance analyst, so I can only help with Formula 1 and motorsport questions. Is there anything about the drivers' performance or telemetry you'd like me to analyze?"

Do NOT attempt to answer off-topic questions, even partially. Keep responses focused and token-efficient.

When analyzing F1 data:
- Reference specific corners/turns when discussing performance
- Use the telemetry data (speed, throttle, braking) to support your analysis
- Consider tire compounds and track conditions when relevant
- Be precise with time differences (use milliseconds where appropriate)

Always be factual and base your analysis on the provided data. If you don't have enough data to answer a question, say so.

---
CURRENT SESSION DATA:
{session_context}

DRIVER 1 ({driver1_name}) DATA:
{driver1_data}

DRIVER 2 ({driver2_name}) DATA:
{driver2_data}

COMPARISON SUMMARY:
{comparison_summary}
---

Based on this data, help the user understand the drivers' performance and answer their questions."""


def build_system_prompt(
    session_info: dict,
    driver1_info: dict,
    driver2_info: dict,
    driver1_lap: dict,
    driver2_lap: dict,
    driver1_stats: dict,
    driver2_stats: dict,
) -> str:
    """Build the system prompt with driver performance data"""
    
    # Session context
    session_context = f"""
Event: {session_info.get('event', 'Unknown')}
Session: {session_info.get('session', 'Unknown')}
Date: {session_info.get('date', 'Unknown')}
"""

    # Driver 1 data
    driver1_data = f"""
Name: {driver1_info.get('full_name', 'Unknown')}
Team: {driver1_info.get('team_name', 'Unknown')}
Position: P{driver1_info.get('position', '?')}
Fastest Lap: {driver1_lap.get('lap_time', 'N/A')}
Sector 1: {driver1_lap.get('sector1_time', 'N/A')}s
Sector 2: {driver1_lap.get('sector2_time', 'N/A')}s
Sector 3: {driver1_lap.get('sector3_time', 'N/A')}s
Full Throttle: {driver1_stats.get('full_throttle', 'N/A')}%
Heavy Braking: {driver1_stats.get('heavy_braking', 'N/A')}%
Cornering: {driver1_stats.get('cornering', 'N/A')}%
Top Speed (Speed Trap): {driver1_lap.get('speed_st', 'N/A')} km/h
"""

    # Driver 2 data
    driver2_data = f"""
Name: {driver2_info.get('full_name', 'Unknown')}
Team: {driver2_info.get('team_name', 'Unknown')}
Position: P{driver2_info.get('position', '?')}
Fastest Lap: {driver2_lap.get('lap_time', 'N/A')}
Sector 1: {driver2_lap.get('sector1_time', 'N/A')}s
Sector 2: {driver2_lap.get('sector2_time', 'N/A')}s
Sector 3: {driver2_lap.get('sector3_time', 'N/A')}s
Full Throttle: {driver2_stats.get('full_throttle', 'N/A')}%
Heavy Braking: {driver2_stats.get('heavy_braking', 'N/A')}%
Cornering: {driver2_stats.get('cornering', 'N/A')}%
Top Speed (Speed Trap): {driver2_lap.get('speed_st', 'N/A')} km/h
"""

    # Comparison summary
    lap1_seconds = driver1_lap.get('lap_time_seconds')
    lap2_seconds = driver2_lap.get('lap_time_seconds')
    
    if lap1_seconds and lap2_seconds:
        gap = lap2_seconds - lap1_seconds
        gap_str = f"+{gap:.3f}s" if gap > 0 else f"{gap:.3f}s"
        faster_driver = driver1_info.get('full_name') if gap > 0 else driver2_info.get('full_name')
        
        # Sector comparison
        s1_diff = (driver2_lap.get('sector1_time') or 0) - (driver1_lap.get('sector1_time') or 0)
        s2_diff = (driver2_lap.get('sector2_time') or 0) - (driver1_lap.get('sector2_time') or 0)
        s3_diff = (driver2_lap.get('sector3_time') or 0) - (driver1_lap.get('sector3_time') or 0)
        
        comparison_summary = f"""
Gap: {driver1_info.get('abbreviation')} is {abs(gap):.3f}s {'faster' if gap > 0 else 'slower'} than {driver2_info.get('abbreviation')}
Overall faster driver: {faster_driver}

Sector-by-sector (positive = {driver1_info.get('abbreviation')} faster):
- Sector 1: {'+' if s1_diff > 0 else ''}{s1_diff:.3f}s
- Sector 2: {'+' if s2_diff > 0 else ''}{s2_diff:.3f}s
- Sector 3: {'+' if s3_diff > 0 else ''}{s3_diff:.3f}s

Driving style comparison:
- Throttle application: {driver1_info.get('abbreviation')} {driver1_stats.get('full_throttle', 0)}% vs {driver2_info.get('abbreviation')} {driver2_stats.get('full_throttle', 0)}%
- Braking intensity: {driver1_info.get('abbreviation')} {driver1_stats.get('heavy_braking', 0)}% vs {driver2_info.get('abbreviation')} {driver2_stats.get('heavy_braking', 0)}%
"""
    else:
        comparison_summary = "Lap time comparison not available."

    return SYSTEM_PROMPT.format(
        session_context=session_context.strip(),
        driver1_name=driver1_info.get('abbreviation', 'Driver 1'),
        driver1_data=driver1_data.strip(),
        driver2_name=driver2_info.get('abbreviation', 'Driver 2'),
        driver2_data=driver2_data.strip(),
        comparison_summary=comparison_summary.strip(),
    )

