"""Data loading and validation layer for Zephyrlink Fibre Web Traffic Analytics."""

from __future__ import annotations

from pathlib import Path
from typing import Any, Dict, Tuple

import pandas as pd

BASE_DIR = Path(__file__).resolve().parent.parent
DATA_DIR = BASE_DIR / "data"
SESSIONS_PATH = DATA_DIR / "zephyrlink_web_sessions.csv"
FUNNEL_STEPS_PATH = DATA_DIR / "zephyrlink_funnel_steps.csv"

REQUIRED_SESSION_COLS = [
    "SessionID",
    "UserID",
    "SessionStart",
    "TrafficSource",
    "Device",
    "LandingPage",
    "PagesViewed",
    "SessionDurationSec",
    "Bounced",
    "FurthestStep",
    "ExitPage",
    "Converted",
    "OrderValueINR",
]

REQUIRED_STEP_COLS = [
    "SessionID",
    "StepNumber",
    "StepName",
    "PagePath",
    "Timestamp",
]

STEP_NAMES = [
    "Landing",
    "Plans",
    "Availability check",
    "Plan selected",
    "Checkout",
    "Order placed",
]

STEP_PATHS = {
    1: "Any Landing Page",
    2: "/plans",
    3: "/check-availability",
    4: "/plans/select",
    5: "/checkout",
    6: "/order/confirmed",
}

PAGE_LABELS = {
    "/": "Home Page",
    "/plans": "Plans & Pricing",
    "/check-availability": "Availability Check",
    "/plans/select": "Plan Selection",
    "/checkout": "Checkout & Payment",
    "/order/confirmed": "Order Confirmation",
    "/offers": "Offers Landing Page",
    "/blog/fibre-vs-cable": "Blog: Fibre vs Cable",
}

_CACHE: Dict[str, Any] = {
    "sessions": None,
    "steps": None,
    "validation": None,
    "loaded_at": None,
}


def _clean_text_series(series: pd.Series) -> pd.Series:
    return series.astype("string").str.strip()


def load_datasets(force_reload: bool = False) -> Tuple[pd.DataFrame, pd.DataFrame, Dict[str, Any]]:
    """Load, clean, enrich, and validate both CSV datasets."""
    if not force_reload and _CACHE["sessions"] is not None and _CACHE["steps"] is not None:
        return _CACHE["sessions"], _CACHE["steps"], _CACHE["validation"]

    if not SESSIONS_PATH.exists():
        raise FileNotFoundError(f"Sessions dataset not found: {SESSIONS_PATH}")
    if not FUNNEL_STEPS_PATH.exists():
        raise FileNotFoundError(f"Funnel steps dataset not found: {FUNNEL_STEPS_PATH}")

    sessions = pd.read_csv(SESSIONS_PATH)
    steps = pd.read_csv(FUNNEL_STEPS_PATH)

    missing_s = [c for c in REQUIRED_SESSION_COLS if c not in sessions.columns]
    if missing_s:
        raise ValueError(f"Sessions CSV missing required columns: {missing_s}")

    missing_f = [c for c in REQUIRED_STEP_COLS if c not in steps.columns]
    if missing_f:
        raise ValueError(f"Funnel steps CSV missing required columns: {missing_f}")

    # Track raw null counts before cleaning
    raw_session_nulls = int(sessions.isna().sum().sum())
    raw_step_nulls = int(steps.isna().sum().sum())

    # Deduplicate by SessionID just in case (preserves first occurrence)
    raw_session_rows = len(sessions)
    sessions = sessions.drop_duplicates(subset=["SessionID"]).copy()
    duplicate_sessions_removed = raw_session_rows - len(sessions)

    # Strip whitespace on text columns
    for col in ["SessionID", "UserID", "TrafficSource", "Device", "LandingPage", "Bounced", "ExitPage", "Converted"]:
        sessions[col] = _clean_text_series(sessions[col]).fillna("Unknown")

    for col in ["SessionID", "StepName", "PagePath"]:
        steps[col] = _clean_text_series(steps[col]).fillna("Unknown")

    # Parse timestamps
    sessions["SessionStart"] = pd.to_datetime(sessions["SessionStart"], errors="coerce")
    steps["Timestamp"] = pd.to_datetime(steps["Timestamp"], errors="coerce")

    invalid_session_dates = int(sessions["SessionStart"].isna().sum())
    invalid_step_dates = int(steps["Timestamp"].isna().sum())
    sessions = sessions.dropna(subset=["SessionStart"]).copy()
    steps = steps.dropna(subset=["Timestamp"]).copy()

    # Coerce numeric columns safely
    for col in ["PagesViewed", "SessionDurationSec", "FurthestStep", "OrderValueINR"]:
        sessions[col] = pd.to_numeric(sessions[col], errors="coerce").fillna(0).astype(int)
    steps["StepNumber"] = pd.to_numeric(steps["StepNumber"], errors="coerce").fillna(0).astype(int)

    # Derived helper columns (matching task workbook & guide)
    sessions["SessionDate"] = sessions["SessionStart"].dt.strftime("%Y-%m-%d")
    sessions["SessionMonth"] = sessions["SessionStart"].dt.to_period("M").astype(str)

    # User first-visit cohort across the entire dataset
    user_first_ts = sessions.groupby("UserID")["SessionStart"].min()
    sessions["UserFirstMonth"] = sessions["UserID"].map(user_first_ts.dt.to_period("M").astype(str))
    sessions["UserFirstDate"] = sessions["UserID"].map(user_first_ts.dt.strftime("%Y-%m-%d"))

    # Sort chronologically and flag first session of each user
    sessions = sessions.sort_values(["SessionStart", "SessionID"]).reset_index(drop=True)
    sessions["FirstSessionOfUser"] = (~sessions["UserID"].duplicated(keep="first")).astype(int)

    # Boolean convenience flags
    sessions["IsBounced"] = sessions["Bounced"].str.lower() == "yes"
    sessions["IsEngaged"] = ~sessions["IsBounced"]
    sessions["IsConverted"] = sessions["Converted"].str.lower() == "yes"

    # Compute validation checks from 1-web-metrics-guide.pdf
    validation = validate_datasets(
        sessions=sessions,
        steps=steps,
        raw_session_nulls=raw_session_nulls,
        raw_step_nulls=raw_step_nulls,
        duplicate_sessions_removed=duplicate_sessions_removed,
        invalid_session_dates=invalid_session_dates,
        invalid_step_dates=invalid_step_dates,
    )

    loaded_at = pd.Timestamp.now().strftime("%Y-%m-%d %H:%M:%S")
    _CACHE["sessions"] = sessions
    _CACHE["steps"] = steps
    _CACHE["validation"] = validation
    _CACHE["loaded_at"] = loaded_at

    return sessions, steps, validation


def validate_datasets(
    sessions: pd.DataFrame,
    steps: pd.DataFrame,
    raw_session_nulls: int = 0,
    raw_step_nulls: int = 0,
    duplicate_sessions_removed: int = 0,
    invalid_session_dates: int = 0,
    invalid_step_dates: int = 0,
) -> Dict[str, Any]:
    """Run all integrity checks prescribed in the Workora web metrics guide."""
    total_sessions = int(len(sessions))
    total_users = int(sessions["UserID"].nunique())
    total_orders = int(sessions["IsConverted"].sum())

    # Funnel comparison between sessions.FurthestStep and funnel_steps.csv
    session_funnel = [int((sessions["FurthestStep"] >= k).sum()) for k in range(1, 7)]
    steps_funnel = [int(steps.loc[steps["StepNumber"] == k, "SessionID"].nunique()) for k in range(1, 7)]
    funnel_monotonic = all(session_funnel[i] >= session_funnel[i + 1] for i in range(5))
    steps_exact_match = session_funnel == steps_funnel

    # Source & device additivity
    source_sum = int(sessions.groupby("TrafficSource")["SessionID"].count().sum())
    device_sum = int(sessions.groupby("Device")["SessionID"].count().sum())
    source_orders_sum = int(sessions.groupby("TrafficSource")["IsConverted"].sum().sum())

    # Cohort additivity
    cohort_users_sum = int(sessions.groupby("UserFirstMonth")["UserID"].nunique().sum())
    cohort_sessions_sum = int(sessions.groupby("UserFirstMonth")["SessionID"].count().sum())

    # Bounce integrity: bounced sessions must have PagesViewed == 1 and duration == 0
    bounces_multi_page = int((sessions["IsBounced"] & (sessions["PagesViewed"] > 1)).sum())
    bounces_nonzero_dur = int((sessions["IsBounced"] & (sessions["SessionDurationSec"] > 0)).sum())

    # Duration sanity: engaged avg > overall avg
    avg_dur = float(sessions["SessionDurationSec"].mean()) if total_sessions else 0.0
    engaged_dur = float(sessions.loc[sessions["IsEngaged"], "SessionDurationSec"].mean()) if sessions["IsEngaged"].any() else 0.0

    # Exit page integrity
    non_converted_count = int((~sessions["IsConverted"]).sum())
    non_conv_confirm_exits = int(((~sessions["IsConverted"]) & (sessions["ExitPage"] == "/order/confirmed")).sum())
    conv_non_confirm_exits = int((sessions["IsConverted"] & (sessions["ExitPage"] != "/order/confirmed")).sum())

    checks = [
        {
            "id": "sources_add_up",
            "label": "Traffic sources sum to total sessions & orders",
            "passed": source_sum == total_sessions and source_orders_sum == total_orders,
            "detail": f"{source_sum:,} sessions / {source_orders_sum:,} orders",
        },
        {
            "id": "devices_add_up",
            "label": "Devices sum to total sessions",
            "passed": device_sum == total_sessions,
            "detail": f"{device_sum:,} of {total_sessions:,} sessions",
        },
        {
            "id": "funnel_monotonic",
            "label": "Funnel sessions never increase across steps",
            "passed": funnel_monotonic,
            "detail": " → ".join(f"{c:,}" for c in session_funnel),
        },
        {
            "id": "funnel_bounds",
            "label": "Step 1 equals all sessions; Step 6 equals total orders",
            "passed": session_funnel[0] == total_sessions and session_funnel[5] == total_orders,
            "detail": f"Step 1: {session_funnel[0]:,} | Step 6: {session_funnel[5]:,}",
        },
        {
            "id": "steps_file_match",
            "label": "Funnel steps CSV matches sessions FurthestStep",
            "passed": steps_exact_match,
            "detail": "Exact 6/6 match" if steps_exact_match else f"Mismatch: {steps_funnel}",
        },
        {
            "id": "cohorts_add_up",
            "label": "Cohort users and sessions sum to totals",
            "passed": cohort_users_sum == total_users and cohort_sessions_sum == total_sessions,
            "detail": f"{cohort_users_sum:,} users / {cohort_sessions_sum:,} sessions",
        },
        {
            "id": "bounces_one_page",
            "label": "Bounced sessions have 1 pageview and 0s duration",
            "passed": bounces_multi_page == 0 and bounces_nonzero_dur == 0,
            "detail": f"{bounces_multi_page} multi-page, {bounces_nonzero_dur} non-zero duration",
        },
        {
            "id": "engaged_longer",
            "label": "Engaged average duration exceeds all-visits average",
            "passed": engaged_dur > avg_dur,
            "detail": f"{engaged_dur:.1f}s engaged vs {avg_dur:.1f}s all",
        },
        {
            "id": "exits_clean",
            "label": "Non-converted exits exclude /order/confirmed",
            "passed": non_conv_confirm_exits == 0 and conv_non_confirm_exits == 0,
            "detail": f"{non_converted_count:,} non-converted exits validated",
        },
    ]

    return {
        "all_passed": all(c["passed"] for c in checks),
        "checks_passed": sum(1 for c in checks if c["passed"]),
        "total_checks": len(checks),
        "checks": checks,
        "sessions_rows": total_sessions,
        "steps_rows": int(len(steps)),
        "unique_users": total_users,
        "date_min": sessions["SessionStart"].min().strftime("%Y-%m-%d") if total_sessions else None,
        "date_max": sessions["SessionStart"].max().strftime("%Y-%m-%d") if total_sessions else None,
        "raw_session_nulls": raw_session_nulls,
        "raw_step_nulls": raw_step_nulls,
        "duplicate_sessions_removed": duplicate_sessions_removed,
        "invalid_session_dates": invalid_session_dates,
        "invalid_step_dates": invalid_step_dates,
        "session_funnel_counts": session_funnel,
        "steps_funnel_counts": steps_funnel,
    }
