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


def build_system_prompt_from_summary(summary: dict) -> str:
    """Build a token-efficient system prompt from a pre-computed analysis summary."""
    d1 = summary["driver1"]["code"]
    d2 = summary["driver2"]["code"]
    lt = summary["lap_times"]
    style = summary["driving_style"]
    speeds = summary["top_speeds"]
    tyres = summary["tyres"]
    braking = summary["braking_insights"]

    def _fmt_delta(val, unit="s"):
        if val is None:
            return "N/A"
        sign = "+" if val > 0 else ""
        return f"{sign}{val:.3f}{unit}"

    def _fmt_speed(val):
        return f"{val:.1f} km/h" if val else "N/A"

    session_ctx = (
        f"Event: {summary['session']['event']}\n"
        f"Session: {summary['session']['session']}\n"
        f"Date: {summary['session']['date']}"
    )

    lap_ctx = (
        f"Lap times: {d1} {lt['driver1']['formatted']} | {d2} {lt['driver2']['formatted']}\n"
        f"Overall gap: {_fmt_delta(lt['gap'])} (positive = {d1} faster)\n"
        f"Sector 1: {_fmt_delta(lt['s1_delta'])}  "
        f"Sector 2: {_fmt_delta(lt['s2_delta'])}  "
        f"Sector 3: {_fmt_delta(lt['s3_delta'])}"
    )

    style_ctx = (
        f"{d1}: throttle {style['driver1'].get('full_throttle', 'N/A')}%  "
        f"braking {style['driver1'].get('heavy_braking', 'N/A')}%  "
        f"cornering {style['driver1'].get('cornering', 'N/A')}%\n"
        f"{d2}: throttle {style['driver2'].get('full_throttle', 'N/A')}%  "
        f"braking {style['driver2'].get('heavy_braking', 'N/A')}%  "
        f"cornering {style['driver2'].get('cornering', 'N/A')}%"
    )

    tyre_ctx = (
        f"{d1}: {tyres['driver1']['compound']} (life {tyres['driver1']['life']} laps)  "
        f"Top speed: {_fmt_speed(speeds['driver1'])}\n"
        f"{d2}: {tyres['driver2']['compound']} (life {tyres['driver2']['life']} laps)  "
        f"Top speed: {_fmt_speed(speeds['driver2'])}"
    )

    # Top 5 most impactful corners by |time_delta|
    sorted_corners = sorted(
        summary["corners"], key=lambda c: abs(c["time_delta"]), reverse=True
    )[:5]
    corner_lines = []
    for c in sorted_corners:
        who = d1 if c["time_delta"] > 0 else d2
        corner_lines.append(
            f"  C{c['number']:>2}: Δt={_fmt_delta(c['time_delta'])} ({who} faster) | "
            f"apex Δspd={c['apex_speed_delta']:+.1f} km/h | "
            f"brake Δpt={c['brake_point_delta']:+.1f} m" if c['brake_point_delta'] is not None
            else f"  C{c['number']:>2}: Δt={_fmt_delta(c['time_delta'])} ({who} faster) | "
                 f"apex Δspd={c['apex_speed_delta']:+.1f} km/h"
        )
    corner_ctx = "\n".join(corner_lines) or "No corner data available"

    brake_ctx = (
        f"Avg brake point delta: {braking['avg_brake_delta']:+.1f} m (positive = {d1} brakes later)\n"
        f"Corners where {d1} brakes later: {braking['late_brake_corners'] or 'none'}\n"
        f"Corners where {d1} brakes earlier: {braking['early_brake_corners'] or 'none'}"
    ) if braking["avg_brake_delta"] is not None else "Braking data not available"

    prompt_body = (
        f"SESSION:\n{session_ctx}\n\n"
        f"LAP TIMES & SECTOR DELTAS:\n{lap_ctx}\n\n"
        f"DRIVING STYLE:\n{style_ctx}\n\n"
        f"TYRES & TOP SPEED:\n{tyre_ctx}\n\n"
        f"TOP 5 CORNERS BY TIME IMPACT:\n{corner_ctx}\n\n"
        f"BRAKING ANALYSIS:\n{brake_ctx}"
    )

    return SYSTEM_PROMPT.format(
        session_context=summary["session"]["event"],
        driver1_name=d1,
        driver1_data=f"Position: P{summary['driver1']['position']}  Team: {summary['driver1']['team']}",
        driver2_name=d2,
        driver2_data=f"Position: P{summary['driver2']['position']}  Team: {summary['driver2']['team']}",
        comparison_summary=prompt_body,
    )

