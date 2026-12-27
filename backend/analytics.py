"""Analytical calculation engine for Zephyrlink Fibre Web Traffic Analytics.

All metrics follow the definitions in the Workora Task 3 web metrics guide:
- Bounce Rate: Bounced Sessions / Total Sessions * 100
- Average Session Duration: Mean of SessionDurationSec across all sessions (bounces = 0s)
- Engaged Session Duration: Mean of SessionDurationSec where Bounced = No
- Pages Per Session: Mean of PagesViewed
- Conversion Rate: Converted Sessions / Total Sessions * 100
- Revenue Per Session: Total OrderValueINR / Total Sessions
- Pageviews Per User (Cohort): Total Pageviews of cohort / Unique Users in cohort
- Step Conversion: Sessions reaching step k / Sessions reaching step k-1 * 100
- Drop-off Rate: 100 - Step Conversion
"""

from __future__ import annotations

from datetime import datetime
from typing import Any, Dict, List, Optional, Tuple

import numpy as np
import pandas as pd

from data_loader import PAGE_LABELS, STEP_NAMES, STEP_PATHS

VALID_SOURCES = ["Organic", "Direct", "Ads", "Social"]
VALID_DEVICES = ["Mobile", "Desktop", "Tablet"]
COHORT_LABELS = {
    "2026-09": "Sep 2026",
    "2026-10": "Oct 2026",
    "2026-11": "Nov 2026",
}
ATTENTION_EXIT_PAGES = [
    "/plans",
    "/check-availability",
    "/plans/select",
    "/checkout",
    "/offers",
    "/blog/fibre-vs-cable",
]
EXIT_PAGE_STEP_MAP = {
    "/": 1,
    "/offers": 1,
    "/blog/fibre-vs-cable": 1,
    "/plans": 2,
    "/check-availability": 3,
    "/plans/select": 4,
    "/checkout": 5,
    "/order/confirmed": 6,
}

# Festive offer period highlighted in the Task 3 guide (Example A)
OFFER_START = "2026-10-20"
OFFER_END = "2026-11-15"


def _safe_round(val: Any, digits: int = 2) -> float:
    if val is None or (isinstance(val, float) and (np.isnan(val) or np.isinf(val))):
        return 0.0
    return round(float(val), digits)


def _validate_date(date_str: Optional[str], field: str) -> Optional[pd.Timestamp]:
    if not date_str:
        return None
    try:
        return pd.Timestamp(datetime.strptime(date_str.strip(), "%Y-%m-%d"))
    except ValueError as exc:
        raise ValueError(f"Invalid {field} '{date_str}'. Expected YYYY-MM-DD.") from exc


def filter_sessions_by_date(
    sessions: pd.DataFrame,
    start_date: Optional[str] = None,
    end_date: Optional[str] = None,
) -> pd.DataFrame:
    start_ts = _validate_date(start_date, "start_date")
    end_ts = _validate_date(end_date, "end_date")
    if start_ts is not None and end_ts is not None and start_ts > end_ts:
        raise ValueError("start_date cannot be later than end_date.")

    df = sessions
    if start_ts is not None:
        df = df[df["SessionStart"] >= start_ts]
    if end_ts is not None:
        end_inclusive = end_ts + pd.Timedelta(days=1) - pd.Timedelta(seconds=1)
        df = df[df["SessionStart"] <= end_inclusive]
    return df


def _summary_metrics(frame: pd.DataFrame) -> Dict[str, Any]:
    total = int(len(frame))
    if total == 0:
        return {
            "total_sessions": 0,
            "unique_users": 0,
            "bounced_sessions": 0,
            "engaged_sessions": 0,
            "bounce_rate": 0.0,
            "avg_session_duration": 0.0,
            "engaged_session_duration": 0.0,
            "avg_pages_per_session": 0.0,
            "total_pageviews": 0,
            "total_orders": 0,
            "conversion_rate": 0.0,
            "total_revenue": 0.0,
            "revenue_per_session": 0.0,
            "avg_order_value": 0.0,
        }

    engaged_mask = frame["IsEngaged"]
    bounced_count = int((~engaged_mask).sum())
    engaged_count = int(engaged_mask.sum())
    orders_count = int(frame["IsConverted"].sum())
    revenue = float(frame["OrderValueINR"].sum())
    engaged_dur = float(frame.loc[engaged_mask, "SessionDurationSec"].mean()) if engaged_count > 0 else 0.0
    aov = float(frame.loc[frame["IsConverted"], "OrderValueINR"].mean()) if orders_count > 0 else 0.0

    return {
        "total_sessions": total,
        "unique_users": int(frame["UserID"].nunique()),
        "bounced_sessions": bounced_count,
        "engaged_sessions": engaged_count,
        "bounce_rate": _safe_round(bounced_count / total * 100, 2),
        "avg_session_duration": _safe_round(frame["SessionDurationSec"].mean(), 2),
        "engaged_session_duration": _safe_round(engaged_dur, 2),
        "avg_pages_per_session": _safe_round(frame["PagesViewed"].mean(), 2),
        "total_pageviews": int(frame["PagesViewed"].sum()),
        "total_orders": orders_count,
        "conversion_rate": _safe_round(orders_count / total * 100, 2),
        "total_revenue": _safe_round(revenue, 0),
        "revenue_per_session": _safe_round(revenue / total, 2),
        "avg_order_value": _safe_round(aov, 2),
    }


def get_overview(
    sessions: pd.DataFrame,
    start_date: Optional[str] = None,
    end_date: Optional[str] = None,
) -> Dict[str, Any]:
    df = filter_sessions_by_date(sessions, start_date, end_date)
    kpis = _summary_metrics(df)

    # Daily trend with 7-day rolling average
    daily_trend: List[Dict[str, Any]] = []
    if len(df) > 0:
        daily = (
            df.groupby("SessionDate")
            .agg(
                sessions=("SessionID", "count"),
                users=("UserID", "nunique"),
                orders=("IsConverted", "sum"),
                revenue=("OrderValueINR", "sum"),
                bounced=("IsBounced", "sum"),
                pageviews=("PagesViewed", "sum"),
            )
            .reset_index()
            .sort_values("SessionDate")
        )
        daily["ma7_sessions"] = daily["sessions"].rolling(7, min_periods=1).mean()
        daily["ma7_revenue"] = daily["revenue"].rolling(7, min_periods=1).mean()
        daily["conversion_rate"] = daily["orders"] / daily["sessions"] * 100
        daily["bounce_rate"] = daily["bounced"] / daily["sessions"] * 100
        daily["in_offer_period"] = (daily["SessionDate"] >= OFFER_START) & (daily["SessionDate"] <= OFFER_END)

        for _, row in daily.iterrows():
            daily_trend.append(
                {
                    "date": str(row["SessionDate"]),
                    "sessions": int(row["sessions"]),
                    "users": int(row["users"]),
                    "orders": int(row["orders"]),
                    "revenue": _safe_round(row["revenue"], 0),
                    "bounced": int(row["bounced"]),
                    "pageviews": int(row["pageviews"]),
                    "ma7_sessions": _safe_round(row["ma7_sessions"], 1),
                    "ma7_revenue": _safe_round(row["ma7_revenue"], 0),
                    "conversion_rate": _safe_round(row["conversion_rate"], 2),
                    "bounce_rate": _safe_round(row["bounce_rate"], 2),
                    "in_offer_period": bool(row["in_offer_period"]),
                }
            )

    # Offer-period lift calculation from actual filtered daily data
    offer_days = [d for d in daily_trend if d["in_offer_period"]]
    non_offer_days = [d for d in daily_trend if not d["in_offer_period"]]
    offer_avg = float(np.mean([d["sessions"] for d in offer_days])) if offer_days else 0.0
    non_offer_avg = float(np.mean([d["sessions"] for d in non_offer_days])) if non_offer_days else 0.0
    offer_lift_pct = ((offer_avg - non_offer_avg) / non_offer_avg * 100) if non_offer_avg > 0 else 0.0

    # Source distribution
    source_dist: List[Dict[str, Any]] = []
    if len(df) > 0:
        for source in VALID_SOURCES:
            sub = df[df["TrafficSource"] == source]
            if len(sub) == 0:
                continue
            m = _summary_metrics(sub)
            source_dist.append(
                {
                    "source": source,
                    "sessions": m["total_sessions"],
                    "share_pct": _safe_round(m["total_sessions"] / len(df) * 100, 1),
                    "orders": m["total_orders"],
                    "conversion_rate": m["conversion_rate"],
                    "bounce_rate": m["bounce_rate"],
                    "revenue": m["total_revenue"],
                    "revenue_per_session": m["revenue_per_session"],
                }
            )

    # Device distribution
    device_dist: List[Dict[str, Any]] = []
    if len(df) > 0:
        for device in VALID_DEVICES:
            sub = df[df["Device"] == device]
            if len(sub) == 0:
                continue
            m = _summary_metrics(sub)
            device_dist.append(
                {
                    "device": device,
                    "sessions": m["total_sessions"],
                    "share_pct": _safe_round(m["total_sessions"] / len(df) * 100, 1),
                    "orders": m["total_orders"],
                    "conversion_rate": m["conversion_rate"],
                    "bounce_rate": m["bounce_rate"],
                    "revenue": m["total_revenue"],
                    "revenue_per_session": m["revenue_per_session"],
                }
            )

    # Monthly revenue & conversion overview
    monthly_perf: List[Dict[str, Any]] = []
    if len(df) > 0:
        for month, g in df.groupby("SessionMonth"):
            m = _summary_metrics(g)
            monthly_perf.append(
                {
                    "month": str(month),
                    "label": COHORT_LABELS.get(str(month), str(month)),
                    "sessions": m["total_sessions"],
                    "orders": m["total_orders"],
                    "revenue": m["total_revenue"],
                    "conversion_rate": m["conversion_rate"],
                    "bounce_rate": m["bounce_rate"],
                    "revenue_per_session": m["revenue_per_session"],
                }
            )

    return {
        "kpis": kpis,
        "daily_trend": daily_trend,
        "offer_period": {
            "start": OFFER_START,
            "end": OFFER_END,
            "label": "Festive Offer Period",
            "offer_avg_daily_sessions": _safe_round(offer_avg, 1),
            "other_avg_daily_sessions": _safe_round(non_offer_avg, 1),
            "lift_pct": _safe_round(offer_lift_pct, 1),
            "offer_days_count": len(offer_days),
        },
        "source_distribution": source_dist,
        "device_distribution": device_dist,
        "monthly_performance": monthly_perf,
        "filters_applied": {
            "start_date": start_date or (sessions["SessionDate"].min() if len(sessions) else None),
            "end_date": end_date or (sessions["SessionDate"].max() if len(sessions) else None),
        },
    }


def get_traffic_sources(
    sessions: pd.DataFrame,
    start_date: Optional[str] = None,
    end_date: Optional[str] = None,
) -> Dict[str, Any]:
    df = filter_sessions_by_date(sessions, start_date, end_date)
    totals = _summary_metrics(df)

    sources_list: List[Dict[str, Any]] = []
    if len(df) > 0:
        present_sources = [s for s in VALID_SOURCES if s in df["TrafficSource"].unique()]
        extra = [s for s in sorted(df["TrafficSource"].unique()) if s not in present_sources]
        for source in present_sources + extra:
            sub = df[df["TrafficSource"] == source]
            m = _summary_metrics(sub)
            # Quality tier derived strictly relative to site average conversion & RPS
            if m["revenue_per_session"] >= totals["revenue_per_session"] * 1.1 and m["bounce_rate"] <= totals["bounce_rate"]:
                tier = "High Quality"
            elif m["revenue_per_session"] >= totals["revenue_per_session"]:
                tier = "High Value / High Bounce"
            elif m["conversion_rate"] >= totals["conversion_rate"] * 0.85:
                tier = "Volume Driver"
            else:
                tier = "Needs Review"

            lp_breakdown = []
            for lp, lg in sub.groupby("LandingPage"):
                lp_breakdown.append(
                    {
                        "page": str(lp),
                        "label": PAGE_LABELS.get(str(lp), str(lp)),
                        "sessions": int(len(lg)),
                        "share_pct": _safe_round(len(lg) / len(sub) * 100, 1),
                        "bounce_rate": _safe_round(lg["IsBounced"].mean() * 100, 1),
                        "conversion_rate": _safe_round(lg["IsConverted"].mean() * 100, 1),
                    }
                )
            lp_breakdown.sort(key=lambda x: x["sessions"], reverse=True)

            device_split = []
            for dev in VALID_DEVICES:
                dg = sub[sub["Device"] == dev]
                if len(dg) == 0:
                    continue
                device_split.append(
                    {
                        "device": dev,
                        "sessions": int(len(dg)),
                        "conversion_rate": _safe_round(dg["IsConverted"].mean() * 100, 2),
                        "bounce_rate": _safe_round(dg["IsBounced"].mean() * 100, 2),
                        "revenue": _safe_round(dg["OrderValueINR"].sum(), 0),
                    }
                )

            sources_list.append(
                {
                    "source": source,
                    "sessions": m["total_sessions"],
                    "share_of_sessions": _safe_round(m["total_sessions"] / totals["total_sessions"] * 100, 2),
                    "users": m["unique_users"],
                    "bounced_sessions": m["bounced_sessions"],
                    "bounce_rate": m["bounce_rate"],
                    "orders": m["total_orders"],
                    "share_of_orders": _safe_round(
                        m["total_orders"] / totals["total_orders"] * 100, 2
                    ) if totals["total_orders"] else 0.0,
                    "conversion_rate": m["conversion_rate"],
                    "revenue": m["total_revenue"],
                    "share_of_revenue": _safe_round(
                        m["total_revenue"] / totals["total_revenue"] * 100, 2
                    ) if totals["total_revenue"] else 0.0,
                    "revenue_per_session": m["revenue_per_session"],
                    "avg_session_duration": m["avg_session_duration"],
                    "engaged_session_duration": m["engaged_session_duration"],
                    "avg_pages_per_session": m["avg_pages_per_session"],
                    "avg_order_value": m["avg_order_value"],
                    "quality_tier": tier,
                    "landing_breakdown": lp_breakdown,
                    "device_split": device_split,
                }
            )

    sources_list.sort(key=lambda x: x["conversion_rate"], reverse=True)

    best_quality = max(sources_list, key=lambda x: x["revenue_per_session"])["source"] if sources_list else None
    highest_volume = max(sources_list, key=lambda x: x["sessions"])["source"] if sources_list else None
    lowest_quality = min(sources_list, key=lambda x: x["revenue_per_session"])["source"] if sources_list else None

    return {
        "sources": sources_list,
        "totals": totals,
        "highlights": {
            "best_quality_source": best_quality,
            "highest_volume_source": highest_volume,
            "lowest_quality_source": lowest_quality,
        },
        "filters_applied": {
            "start_date": start_date,
            "end_date": end_date,
        },
    }


def get_cohorts(
    sessions: pd.DataFrame,
    start_date: Optional[str] = None,
    end_date: Optional[str] = None,
) -> Dict[str, Any]:
    df = filter_sessions_by_date(sessions, start_date, end_date)
    cohort_rows: List[Dict[str, Any]] = []

    if len(df) > 0:
        for cohort in sorted(df["UserFirstMonth"].unique()):
            sub = df[df["UserFirstMonth"] == cohort]
            users = int(sub["UserID"].nunique())
            sess_count = int(len(sub))
            pageviews = int(sub["PagesViewed"].sum())
            orders = int(sub["IsConverted"].sum())
            bounced = int(sub["IsBounced"].sum())
            engaged_dur = float(sub.loc[sub["IsEngaged"], "SessionDurationSec"].mean()) if sub["IsEngaged"].any() else 0.0
            repeat_sessions = int(sess_count - users)

            # Monthly session activity for this cohort (for cohort matrix)
            activity = {}
            for m in sorted(df["SessionMonth"].unique()):
                mg = sub[sub["SessionMonth"] == m]
                activity[str(m)] = {
                    "sessions": int(len(mg)),
                    "users": int(mg["UserID"].nunique()),
                    "pageviews": int(mg["PagesViewed"].sum()),
                    "active_user_pct": _safe_round(mg["UserID"].nunique() / users * 100, 1) if users else 0.0,
                }

            cohort_rows.append(
                {
                    "cohort": str(cohort),
                    "label": COHORT_LABELS.get(str(cohort), str(cohort)),
                    "users": users,
                    "sessions": sess_count,
                    "repeat_sessions": max(0, repeat_sessions),
                    "pageviews": pageviews,
                    "pageviews_per_user": _safe_round(pageviews / users, 2) if users else 0.0,
                    "sessions_per_user": _safe_round(sess_count / users, 2) if users else 0.0,
                    "pages_per_session": _safe_round(pageviews / sess_count, 2) if sess_count else 0.0,
                    "bounce_rate": _safe_round(bounced / sess_count * 100, 2) if sess_count else 0.0,
                    "conversion_rate": _safe_round(orders / sess_count * 100, 2) if sess_count else 0.0,
                    "orders": orders,
                    "revenue": _safe_round(sub["OrderValueINR"].sum(), 0),
                    "avg_duration": _safe_round(sub["SessionDurationSec"].mean(), 1) if sess_count else 0.0,
                    "engaged_duration": _safe_round(engaged_dur, 1),
                    "activity_by_month": activity,
                    "is_latest_cohort": str(cohort) == "2026-11",
                }
            )

    # Session duration distribution (explicitly separating 0s bounces from engaged buckets)
    duration_buckets = [
        ("0s (Bounced)", -1, 0),
        ("1–60s", 1, 60),
        ("61–120s", 61, 120),
        ("121–180s", 121, 180),
        ("181–300s", 181, 300),
        ("301–480s", 301, 480),
        ("481s+", 481, 10_000_000),
    ]
    duration_dist: List[Dict[str, Any]] = []
    total_df = len(df)
    for label, lo, hi in duration_buckets:
        if lo == -1:
            cnt = int((df["SessionDurationSec"] == 0).sum())
            is_bounced_bucket = True
        else:
            cnt = int(((df["SessionDurationSec"] >= lo) & (df["SessionDurationSec"] <= hi)).sum())
            is_bounced_bucket = False
        duration_dist.append(
            {
                "bucket": label,
                "sessions": cnt,
                "share_pct": _safe_round(cnt / total_df * 100, 1) if total_df else 0.0,
                "is_bounced": is_bounced_bucket,
            }
        )

    # Bounce rate & engagement by device
    device_behaviour: List[Dict[str, Any]] = []
    for dev in VALID_DEVICES:
        dg = df[df["Device"] == dev]
        if len(dg) == 0:
            continue
        m = _summary_metrics(dg)
        device_behaviour.append(
            {
                "device": dev,
                "sessions": m["total_sessions"],
                "users": m["unique_users"],
                "bounced_sessions": m["bounced_sessions"],
                "bounce_rate": m["bounce_rate"],
                "conversion_rate": m["conversion_rate"],
                "avg_duration": m["avg_session_duration"],
                "engaged_duration": m["engaged_session_duration"],
                "pages_per_session": m["avg_pages_per_session"],
                "revenue_per_session": m["revenue_per_session"],
            }
        )

    # Landing page performance (sorted by bounce rate descending, matching Example B)
    landing_perf: List[Dict[str, Any]] = []
    if len(df) > 0:
        for lp, lg in df.groupby("LandingPage"):
            m = _summary_metrics(lg)
            top_src_series = lg["TrafficSource"].value_counts()
            top_source = str(top_src_series.index[0]) if len(top_src_series) else "N/A"
            top_source_share = _safe_round(top_src_series.iloc[0] / len(lg) * 100, 1) if len(top_src_series) else 0.0
            landing_perf.append(
                {
                    "page": str(lp),
                    "label": PAGE_LABELS.get(str(lp), str(lp)),
                    "sessions": m["total_sessions"],
                    "share_pct": _safe_round(m["total_sessions"] / total_df * 100, 1),
                    "bounce_rate": m["bounce_rate"],
                    "conversion_rate": m["conversion_rate"],
                    "avg_duration": m["avg_session_duration"],
                    "engaged_duration": m["engaged_session_duration"],
                    "pages_per_session": m["avg_pages_per_session"],
                    "orders": m["total_orders"],
                    "revenue": m["total_revenue"],
                    "top_source": top_source,
                    "top_source_share": top_source_share,
                    "source_mix": {str(k): int(v) for k, v in top_src_series.to_dict().items()},
                }
            )
        landing_perf.sort(key=lambda x: x["bounce_rate"], reverse=True)

    # Repeat vs single-session users summary
    sessions_per_user_counts = df.groupby("UserID")["SessionID"].count() if len(df) else pd.Series(dtype=int)
    repeat_users = int((sessions_per_user_counts > 1).sum())
    single_users = int((sessions_per_user_counts == 1).sum())

    return {
        "cohorts": cohort_rows,
        "cohort_totals": {
            "users": sum(r["users"] for r in cohort_rows),
            "sessions": sum(r["sessions"] for r in cohort_rows),
            "pageviews": sum(r["pageviews"] for r in cohort_rows),
            "pageviews_per_user": _safe_round(
                sum(r["pageviews"] for r in cohort_rows) / sum(r["users"] for r in cohort_rows), 2
            ) if sum(r["users"] for r in cohort_rows) else 0.0,
        },
        "repeat_summary": {
            "total_users": repeat_users + single_users,
            "single_visit_users": single_users,
            "repeat_visit_users": repeat_users,
            "repeat_user_pct": _safe_round(repeat_users / (repeat_users + single_users) * 100, 1) if (repeat_users + single_users) else 0.0,
        },
        "duration_distribution": duration_dist,
        "device_behaviour": device_behaviour,
        "landing_pages": landing_perf,
        "cohort_note": (
            "Users who first visited in November 2026 have had fewer weeks to return than "
            "September or October users. Lower pageviews and sessions per user for November "
            "reflect a shorter observation window rather than weaker visitor engagement."
        ),
        "filters_applied": {
            "start_date": start_date,
            "end_date": end_date,
        },
    }


def _compute_step_timings(steps_subset: pd.DataFrame) -> Dict[int, Dict[str, float]]:
    if len(steps_subset) == 0:
        return {}
    s_sorted = steps_subset.sort_values(["SessionID", "StepNumber"]).copy()
    s_sorted["prev_ts"] = s_sorted.groupby("SessionID")["Timestamp"].shift(1)
    s_sorted["delta_sec"] = (s_sorted["Timestamp"] - s_sorted["prev_ts"]).dt.total_seconds()
    timings: Dict[int, Dict[str, float]] = {}
    for step_num, g in s_sorted.groupby("StepNumber"):
        valid = g["delta_sec"].dropna()
        timings[int(step_num)] = {
            "avg_sec": _safe_round(valid.mean(), 1) if len(valid) else 0.0,
            "median_sec": _safe_round(valid.median(), 1) if len(valid) else 0.0,
        }
    return timings


def _build_funnel_steps(
    frame: pd.DataFrame,
    steps_subset: Optional[pd.DataFrame] = None,
) -> List[Dict[str, Any]]:
    start_count = int((frame["FurthestStep"] >= 1).sum())
    timings = _compute_step_timings(steps_subset) if steps_subset is not None else {}
    rows: List[Dict[str, Any]] = []
    prev_count: Optional[int] = None

    for k, name in enumerate(STEP_NAMES, start=1):
        reached = int((frame["FurthestStep"] >= k).sum())
        pct_of_start = (reached / start_count * 100) if start_count > 0 else 0.0
        if prev_count is None:
            step_conv = 100.0 if start_count > 0 else 0.0
            drop_off = 0.0
            dropped = 0
        else:
            step_conv = (reached / prev_count * 100) if prev_count > 0 else 0.0
            drop_off = 100.0 - step_conv if prev_count > 0 else 0.0
            dropped = max(0, prev_count - reached)

        t_info = timings.get(k, {"avg_sec": 0.0, "median_sec": 0.0})
        rows.append(
            {
                "step_number": k,
                "step_name": name,
                "page_path": STEP_PATHS[k],
                "sessions": reached,
                "pct_of_start": _safe_round(pct_of_start, 2),
                "step_conversion": _safe_round(step_conv, 2),
                "drop_off_pct": _safe_round(drop_off, 2),
                "dropped_sessions": dropped,
                "avg_time_from_prev_sec": t_info["avg_sec"],
                "median_time_from_prev_sec": t_info["median_sec"],
            }
        )
        prev_count = reached
    return rows


def get_funnel(
    sessions: pd.DataFrame,
    steps: pd.DataFrame,
    start_date: Optional[str] = None,
    end_date: Optional[str] = None,
    source: Optional[str] = None,
) -> Dict[str, Any]:
    df = filter_sessions_by_date(sessions, start_date, end_date)
    if source and source.lower() != "all":
        if source not in sessions["TrafficSource"].unique():
            raise ValueError(f"Unknown traffic source: '{source}'.")
        df = df[df["TrafficSource"] == source]

    valid_ids = set(df["SessionID"])
    steps_sub = steps[steps["SessionID"].isin(valid_ids)]

    funnel_rows = _build_funnel_steps(df, steps_sub)

    # Cross-check directly against zephyrlink_funnel_steps.csv
    steps_file_counts = [
        int(steps_sub.loc[steps_sub["StepNumber"] == k, "SessionID"].nunique()) for k in range(1, 7)
    ]
    session_counts = [r["sessions"] for r in funnel_rows]
    monotonic = all(session_counts[i] >= session_counts[i + 1] for i in range(5))
    exact_match = session_counts == steps_file_counts

    # Biggest drop after step 1 (Landing -> Plans is tracked too; compare steps 2..6)
    post_landing_steps = [r for r in funnel_rows if r["step_number"] >= 2]
    biggest_drop_overall = max(post_landing_steps, key=lambda x: x["drop_off_pct"]) if post_landing_steps else None
    post_plans_steps = [r for r in funnel_rows if r["step_number"] >= 3]
    biggest_drop_post_plans = max(post_plans_steps, key=lambda x: x["drop_off_pct"]) if post_plans_steps else None

    return {
        "steps": funnel_rows,
        "validation": {
            "sessions_file_counts": session_counts,
            "steps_file_counts": steps_file_counts,
            "exact_match": exact_match,
            "monotonic_non_increasing": monotonic,
            "step_records_checked": int(len(steps_sub)),
        },
        "biggest_drop": biggest_drop_overall,
        "biggest_drop_post_plans": biggest_drop_post_plans,
        "overall_conversion_rate": funnel_rows[-1]["pct_of_start"] if funnel_rows else 0.0,
        "filters_applied": {
            "start_date": start_date,
            "end_date": end_date,
            "source": source or "All",
        },
    }


def get_funnel_by_device(
    sessions: pd.DataFrame,
    steps: pd.DataFrame,
    start_date: Optional[str] = None,
    end_date: Optional[str] = None,
    source: Optional[str] = None,
) -> Dict[str, Any]:
    df = filter_sessions_by_date(sessions, start_date, end_date)
    if source and source.lower() != "all":
        if source not in sessions["TrafficSource"].unique():
            raise ValueError(f"Unknown traffic source: '{source}'.")
        df = df[df["TrafficSource"] == source]

    by_device: Dict[str, List[Dict[str, Any]]] = {}
    all_ids = set(df["SessionID"])
    by_device["All"] = _build_funnel_steps(df, steps[steps["SessionID"].isin(all_ids)])

    for dev in VALID_DEVICES:
        dg = df[df["Device"] == dev]
        d_ids = set(dg["SessionID"])
        by_device[dev] = _build_funnel_steps(dg, steps[steps["SessionID"].isin(d_ids)])

    # Side-by-side comparison table by step
    comparison: List[Dict[str, Any]] = []
    for idx, step_name in enumerate(STEP_NAMES):
        step_num = idx + 1
        row: Dict[str, Any] = {
            "step_number": step_num,
            "step_name": step_name,
            "page_path": STEP_PATHS[step_num],
        }
        for key in ["All", "Mobile", "Desktop", "Tablet"]:
            s_row = by_device[key][idx]
            row[f"{key.lower()}_sessions"] = s_row["sessions"]
            row[f"{key.lower()}_pct_of_start"] = s_row["pct_of_start"]
            row[f"{key.lower()}_step_conv"] = s_row["step_conversion"]
            row[f"{key.lower()}_drop_off"] = s_row["drop_off_pct"]
            row[f"{key.lower()}_dropped"] = s_row["dropped_sessions"]
        row["mobile_vs_desktop_gap"] = _safe_round(
            row["desktop_step_conv"] - row["mobile_step_conv"], 2
        )
        comparison.append(row)

    # Identify worst step + device combination (steps 2..6)
    worst_combo = None
    for dev in VALID_DEVICES:
        for s_row in by_device[dev][1:]:
            if worst_combo is None or s_row["drop_off_pct"] > worst_combo["drop_off_pct"]:
                worst_combo = {
                    "device": dev,
                    "step_number": s_row["step_number"],
                    "step_name": s_row["step_name"],
                    "prev_step_name": STEP_NAMES[s_row["step_number"] - 2],
                    "page_path": s_row["page_path"],
                    "drop_off_pct": s_row["drop_off_pct"],
                    "step_conversion": s_row["step_conversion"],
                    "dropped_sessions": s_row["dropped_sessions"],
                    "sessions_reached": s_row["sessions"],
                }

    # Device sum check at every step
    device_sum_valid = all(
        row["mobile_sessions"] + row["desktop_sessions"] + row["tablet_sessions"] == row["all_sessions"]
        for row in comparison
    )

    return {
        "by_device": by_device,
        "comparison": comparison,
        "worst_dropoff": worst_combo,
        "device_sum_valid": device_sum_valid,
        "filters_applied": {
            "start_date": start_date,
            "end_date": end_date,
            "source": source or "All",
        },
    }


def get_exit_pages(
    sessions: pd.DataFrame,
    start_date: Optional[str] = None,
    end_date: Optional[str] = None,
    device: Optional[str] = None,
    source: Optional[str] = None,
) -> Dict[str, Any]:
    df = filter_sessions_by_date(sessions, start_date, end_date)
    if device and device.lower() != "all":
        if device not in sessions["Device"].unique():
            raise ValueError(f"Unknown device: '{device}'.")
        df = df[df["Device"] == device]
    if source and source.lower() != "all":
        if source not in sessions["TrafficSource"].unique():
            raise ValueError(f"Unknown traffic source: '{source}'.")
        df = df[df["TrafficSource"] == source]

    total_sessions = int(len(df))
    converted_excluded = int(df["IsConverted"].sum())
    # Strictly exclude successful order confirmation exits
    non_conv = df[~df["IsConverted"]].copy()
    total_non_conv = int(len(non_conv))

    pages: List[Dict[str, Any]] = []
    if total_non_conv > 0:
        for page, g in non_conv.groupby("ExitPage"):
            cnt = int(len(g))
            dev_counts = {d: int((g["Device"] == d).sum()) for d in VALID_DEVICES}
            src_counts = {s: int((g["TrafficSource"] == s).sum()) for s in VALID_SOURCES}
            top_dev = max(dev_counts, key=dev_counts.get)
            top_src = max(src_counts, key=src_counts.get)
            pages.append(
                {
                    "exit_page": str(page),
                    "label": PAGE_LABELS.get(str(page), str(page)),
                    "sessions": cnt,
                    "pct_of_non_converted": _safe_round(cnt / total_non_conv * 100, 2),
                    "pct_of_all_sessions": _safe_round(cnt / total_sessions * 100, 2) if total_sessions else 0.0,
                    "funnel_step": EXIT_PAGE_STEP_MAP.get(str(page)),
                    "is_attention_page": str(page) in ATTENTION_EXIT_PAGES,
                    "avg_pages_viewed": _safe_round(g["PagesViewed"].mean(), 2),
                    "avg_duration_sec": _safe_round(g["SessionDurationSec"].mean(), 1),
                    "bounce_share_pct": _safe_round(g["IsBounced"].mean() * 100, 1),
                    "by_device": dev_counts,
                    "by_source": src_counts,
                    "top_device": top_dev,
                    "top_source": top_src,
                    "mobile_share_pct": _safe_round(dev_counts["Mobile"] / cnt * 100, 1) if cnt else 0.0,
                    "desktop_share_pct": _safe_round(dev_counts["Desktop"] / cnt * 100, 1) if cnt else 0.0,
                    "tablet_share_pct": _safe_round(dev_counts["Tablet"] / cnt * 100, 1) if cnt else 0.0,
                }
            )
        pages.sort(key=lambda x: x["sessions"], reverse=True)

    # Device-wise summary for exit analysis
    device_exit_summary = []
    for dev in VALID_DEVICES:
        dg = non_conv[non_conv["Device"] == dev]
        if len(dg) == 0:
            continue
        top_page_vc = dg["ExitPage"].value_counts()
        device_exit_summary.append(
            {
                "device": dev,
                "non_converted_sessions": int(len(dg)),
                "share_of_non_converted": _safe_round(len(dg) / total_non_conv * 100, 1) if total_non_conv else 0.0,
                "top_exit_page": str(top_page_vc.index[0]),
                "top_exit_count": int(top_page_vc.iloc[0]),
                "top_exit_pct": _safe_round(top_page_vc.iloc[0] / len(dg) * 100, 1),
            }
        )

    return {
        "total_sessions": total_sessions,
        "total_non_converted": total_non_conv,
        "converted_excluded": converted_excluded,
        "pages": pages,
        "device_summary": device_exit_summary,
        "attention_pages_order": ATTENTION_EXIT_PAGES,
        "note": (
            "Converted sessions exiting on /order/confirmed are strictly excluded from "
            "unsuccessful exit counts, as they represent completed orders."
        ),
        "filters_applied": {
            "start_date": start_date,
            "end_date": end_date,
            "device": device or "All",
            "source": source or "All",
        },
    }


def get_insights(
    sessions: pd.DataFrame,
    steps: pd.DataFrame,
    start_date: Optional[str] = None,
    end_date: Optional[str] = None,
) -> Dict[str, Any]:
    """Generate 3 key data-backed findings and 3 actionable recommendations dynamically."""
    overview = get_overview(sessions, start_date, end_date)
    sources_data = get_traffic_sources(sessions, start_date, end_date)
    funnel_dev = get_funnel_by_device(sessions, steps, start_date, end_date)
    exits = get_exit_pages(sessions, start_date, end_date)
    cohorts = get_cohorts(sessions, start_date, end_date)

    kpis = overview["kpis"]
    findings: List[Dict[str, Any]] = []
    recommendations: List[Dict[str, Any]] = []

    # Finding 1: Biggest Funnel Conversion Loss & Worst Device
    worst = funnel_dev.get("worst_dropoff")
    if worst:
        comp_row = funnel_dev["comparison"][worst["step_number"] - 1]
        desktop_conv = comp_row["desktop_step_conv"]
        mobile_conv = comp_row["mobile_step_conv"]
        all_drop = comp_row["all_drop_off"]
        all_dropped = comp_row["all_dropped"]
        gap_pp = _safe_round(desktop_conv - mobile_conv, 1)

        # Estimate recoverable orders if Mobile matched Desktop at this step (capped conservatively at 50% gap)
        mobile_steps = funnel_dev["by_device"]["Mobile"]
        prev_mobile_reached = mobile_steps[worst["step_number"] - 2]["sessions"]
        # Downstream conversion from this step to order on Mobile
        mobile_final = mobile_steps[-1]["sessions"]
        mobile_from_step_conv = (mobile_final / worst["sessions_reached"]) if worst["sessions_reached"] > 0 else 0.0
        extra_reached_full = max(0, int(round(prev_mobile_reached * (desktop_conv - mobile_conv) / 100)))
        est_orders_half_gap = int(round(extra_reached_full * 0.5 * mobile_from_step_conv))
        est_rev_half_gap = round(est_orders_half_gap * kpis["avg_order_value"], 0)

        findings.append(
            {
                "id": "finding-funnel-mobile",
                "title": f"{worst['device']} drops sharply between {worst['prev_step_name']} and {worst['step_name']}",
                "category": "Conversion Funnel",
                "severity": "Critical",
                "summary": (
                    f"Across all devices, {all_drop:.1f}% of sessions ({all_dropped:,}) drop between "
                    f"{worst['prev_step_name']} and {worst['step_name']}. On {worst['device']}, the loss reaches "
                    f"{worst['drop_off_pct']:.1f}% ({worst['dropped_sessions']:,} sessions lost; only "
                    f"{worst['step_conversion']:.1f}% advance), compared to {desktop_conv:.1f}% advancing on Desktop "
                    f"— a {abs(gap_pp):.1f} percentage-point gap."
                ),
                "supporting_metrics": [
                    {"label": f"{worst['device']} Drop-Off", "value": f"{worst['drop_off_pct']:.1f}%"},
                    {"label": "Desktop Step Conv.", "value": f"{desktop_conv:.1f}%"},
                    {"label": "Mobile vs Desktop Gap", "value": f"{abs(gap_pp):.1f} pp"},
                    {"label": "Sessions Lost (All)", "value": f"{all_dropped:,}"},
                ],
            }
        )

        recommendations.append(
            {
                "id": "rec-mobile-availability",
                "title": f"Redesign the {worst['prev_step_name']} flow for {worst['device']} visitors",
                "category": "UX & Conversion",
                "priority": "High",
                "finding_ref": "finding-funnel-mobile",
                "action": (
                    f"Simplify the PIN-code and address lookup on /check-availability for {worst['device']} screens: "
                    "add auto-detect location, sticky 'Select This Plan' CTAs right after positive coverage results, "
                    "and inline error recovery for unsupported PIN codes."
                ),
                "expected_impact": (
                    f"Closing just half of the {abs(gap_pp):.1f} pp {worst['device']}-to-Desktop gap at "
                    f"{worst['step_name']} could recover ~{est_orders_half_gap:,} orders "
                    f"(≈ ₹{est_rev_half_gap:,.0f} in first-payment revenue at ₹{kpis['avg_order_value']:,.0f} AOV)."
                ),
                "supporting_metrics": [
                    {"label": "Target Page", "value": "/check-availability"},
                    {"label": "Recoverable (50% gap)", "value": f"~{est_orders_half_gap:,} orders"},
                    {"label": "Est. Revenue Uplift", "value": f"₹{est_rev_half_gap:,.0f}"},
                ],
            }
        )

    # Finding 2: Traffic Source Quality Disparity (Social vs Direct/Ads)
    src_list = sources_data["sources"]
    if len(src_list) >= 2:
        top_src = max(src_list, key=lambda x: x["revenue_per_session"])
        low_src = min(src_list, key=lambda x: x["revenue_per_session"])
        ads_src = next((x for x in src_list if x["source"] == "Ads"), None)
        rps_ratio = _safe_round(top_src["revenue_per_session"] / low_src["revenue_per_session"], 1) if low_src["revenue_per_session"] > 0 else 0.0

        findings.append(
            {
                "id": "finding-source-quality",
                "title": f"{low_src['source']} underperforms {top_src['source']} by {rps_ratio}× in revenue per session",
                "category": "Traffic Acquisition",
                "severity": "High",
                "summary": (
                    f"{top_src['source']} delivers ₹{top_src['revenue_per_session']:.2f}/session "
                    f"({top_src['conversion_rate']:.2f}% conv., {top_src['bounce_rate']:.1f}% bounce across "
                    f"{top_src['sessions']:,} sessions), whereas {low_src['source']} generates only "
                    f"₹{low_src['revenue_per_session']:.2f}/session ({low_src['conversion_rate']:.2f}% conv., "
                    f"{low_src['bounce_rate']:.1f}% bounce across {low_src['sessions']:,} sessions)."
                    + (
                        f" Meanwhile, Ads converts strongly at {ads_src['conversion_rate']:.2f}% "
                        f"(₹{ads_src['revenue_per_session']:.2f}/session) despite a {ads_src['bounce_rate']:.1f}% bounce rate."
                        if ads_src else ""
                    )
                ),
                "supporting_metrics": [
                    {"label": f"{top_src['source']} RPS", "value": f"₹{top_src['revenue_per_session']:.2f}"},
                    {"label": f"{low_src['source']} RPS", "value": f"₹{low_src['revenue_per_session']:.2f}"},
                    {"label": f"{low_src['source']} Bounce", "value": f"{low_src['bounce_rate']:.1f}%"},
                    {"label": f"{low_src['source']} Sessions", "value": f"{low_src['sessions']:,}"},
                ],
            }
        )

        # Check where Social / Ads land
        offers_lp = next((lp for lp in cohorts["landing_pages"] if lp["page"] == "/offers"), None)
        blog_lp = next((lp for lp in cohorts["landing_pages"] if lp["page"] == "/blog/fibre-vs-cable"), None)
        recommendations.append(
            {
                "id": "rec-channel-landing",
                "title": f"Re-target {low_src['source']} campaigns and optimise /offers landing experience",
                "category": "Channel Strategy",
                "priority": "High",
                "finding_ref": "finding-source-quality",
                "action": (
                    f"Shift low-intent {low_src['source']} placements away from cold awareness posts toward "
                    "remarketing visitors who checked availability or viewed plans. On /offers "
                    + (f"(currently {offers_lp['bounce_rate']:.1f}% bounce across {offers_lp['sessions']:,} sessions), " if offers_lp else "")
                    + "place plan pricing and a one-tap PIN-code checker above the fold."
                    + (f" Add clear plan CTAs inside /blog/fibre-vs-cable ({blog_lp['bounce_rate']:.1f}% bounce)." if blog_lp else "")
                ),
                "expected_impact": (
                    f"Lifting {low_src['source']} conversion from {low_src['conversion_rate']:.2f}% toward the site "
                    f"average ({kpis['conversion_rate']:.2f}%) would add approximately "
                    f"{max(0, int(round(low_src['sessions'] * (kpis['conversion_rate'] - low_src['conversion_rate']) / 100))):,} "
                    f"orders without increasing ad spend."
                ),
                "supporting_metrics": [
                    {"label": "Lowest Channel", "value": f"{low_src['source']} ({low_src['conversion_rate']:.2f}%)"},
                    {"label": "Site Avg. Conv.", "value": f"{kpis['conversion_rate']:.2f}%"},
                    {"label": "/offers Bounce", "value": f"{offers_lp['bounce_rate']:.1f}%" if offers_lp else "N/A"},
                ],
            }
        )

    # Finding 3: Top Non-Converted Exit Concentration & Checkout Abandonment
    if exits["pages"]:
        top_exit = exits["pages"][0]
        second_exit = exits["pages"][1] if len(exits["pages"]) > 1 else None
        checkout_exit = next((p for p in exits["pages"] if p["exit_page"] == "/checkout"), None)
        combined_top2_pct = _safe_round(
            top_exit["pct_of_non_converted"] + (second_exit["pct_of_non_converted"] if second_exit else 0), 1
        )
        combined_top2_cnt = top_exit["sessions"] + (second_exit["sessions"] if second_exit else 0)

        findings.append(
            {
                "id": "finding-exit-concentration",
                "title": f"Over half of non-converted exits occur on just two pages: {top_exit['exit_page']} and {second_exit['exit_page'] if second_exit else ''}",
                "category": "Exit Analysis",
                "severity": "Medium",
                "summary": (
                    f"{top_exit['exit_page']} accounts for {top_exit['sessions']:,} unsuccessful exits "
                    f"({top_exit['pct_of_non_converted']:.1f}% of {exits['total_non_converted']:,} non-converted sessions)"
                    + (
                        f", and {second_exit['exit_page']} accounts for {second_exit['sessions']:,} "
                        f"({second_exit['pct_of_non_converted']:.1f}%) — {combined_top2_cnt:,} sessions ({combined_top2_pct:.1f}%) combined."
                        if second_exit else "."
                    )
                    + (
                        f" Additionally, {checkout_exit['sessions']:,} high-intent visitors abandon directly at /checkout."
                        if checkout_exit else ""
                    )
                ),
                "supporting_metrics": [
                    {"label": f"{top_exit['exit_page']} Exits", "value": f"{top_exit['sessions']:,} ({top_exit['pct_of_non_converted']:.1f}%)"},
                    {"label": f"{second_exit['exit_page']} Exits" if second_exit else "2nd Page", "value": f"{second_exit['sessions']:,} ({second_exit['pct_of_non_converted']:.1f}%)" if second_exit else "N/A"},
                    {"label": "Combined Share", "value": f"{combined_top2_pct:.1f}%"},
                    {"label": "/checkout Exits", "value": f"{checkout_exit['sessions']:,}" if checkout_exit else "0"},
                ],
            }
        )

        # Third recommendation focused on /checkout abandonment recovery & /plans clarity
        checkout_potential_rev = round(
            (checkout_exit["sessions"] * 0.15 * kpis["avg_order_value"]) if checkout_exit else 0, 0
        )
        recommendations.append(
            {
                "id": "rec-checkout-plans",
                "title": "Reduce late-stage /checkout abandonment and streamline /plans comparison",
                "category": "Revenue Recovery",
                "priority": "Medium",
                "finding_ref": "finding-exit-concentration",
                "action": (
                    "Simplify /checkout with upfront installation slot visibility, UPI/one-tap payment options, "
                    "and transparent first-bill totals before payment. On /plans, highlight the most popular plan "
                    "and embed an inline availability badge so visitors move cleanly forward instead of exiting."
                ),
                "expected_impact": (
                    f"Recovering 15% of the {checkout_exit['sessions']:,} abandoned /checkout sessions would yield "
                    f"~{int(round(checkout_exit['sessions'] * 0.15)):,} additional orders "
                    f"(≈ ₹{checkout_potential_rev:,.0f} in immediate revenue)."
                    if checkout_exit else
                    "Streamlining /plans and /checkout reduces late-funnel friction and improves overall order completion."
                ),
                "supporting_metrics": [
                    {"label": "/checkout Abandoned", "value": f"{checkout_exit['sessions']:,}" if checkout_exit else "0"},
                    {"label": "Avg. Order Value", "value": f"₹{kpis['avg_order_value']:,.0f}"},
                    {"label": "15% Recovery Value", "value": f"₹{checkout_potential_rev:,.0f}"},
                ],
            }
        )

    return {
        "findings": findings[:3],
        "recommendations": recommendations[:3],
        "limitations": [
            "Observation window covers three months only (1 Sep – 30 Nov 2026); early September has fewer returning visitors.",
            "Traffic source is attributed per visit (last touch of that session); a visitor may discover via Ads and convert later via Direct.",
            "November 2026 cohort users have had less time to return than September or October cohorts.",
            "Metrics use the Workora Task 3 guide definitions (not GA4 engaged-session bounce rate).",
        ],
        "kpis_snapshot": kpis,
        "filters_applied": {
            "start_date": start_date,
            "end_date": end_date,
        },
    }


def _apply_explorer_filters(
    sessions: pd.DataFrame,
    search: Optional[str] = None,
    source: Optional[str] = None,
    device: Optional[str] = None,
    converted: Optional[str] = None,
    bounced: Optional[str] = None,
    landing_page: Optional[str] = None,
    exit_page: Optional[str] = None,
    start_date: Optional[str] = None,
    end_date: Optional[str] = None,
) -> pd.DataFrame:
    df = filter_sessions_by_date(sessions, start_date, end_date)

    if source and source.lower() != "all":
        df = df[df["TrafficSource"].str.lower() == source.strip().lower()]
    if device and device.lower() != "all":
        df = df[df["Device"].str.lower() == device.strip().lower()]
    if converted and converted.lower() != "all":
        df = df[df["Converted"].str.lower() == converted.strip().lower()]
    if bounced and bounced.lower() != "all":
        df = df[df["Bounced"].str.lower() == bounced.strip().lower()]
    if landing_page and landing_page.lower() != "all":
        df = df[df["LandingPage"] == landing_page.strip()]
    if exit_page and exit_page.lower() != "all":
        df = df[df["ExitPage"] == exit_page.strip()]
    if search and search.strip():
        q = search.strip().lower()
        mask = (
            df["SessionID"].str.lower().str.contains(q, regex=False)
            | df["UserID"].str.lower().str.contains(q, regex=False)
            | df["TrafficSource"].str.lower().str.contains(q, regex=False)
            | df["Device"].str.lower().str.contains(q, regex=False)
            | df["LandingPage"].str.lower().str.contains(q, regex=False)
            | df["ExitPage"].str.lower().str.contains(q, regex=False)
        )
        df = df[mask]
    return df


DISPLAY_COLUMNS = [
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
    "UserFirstMonth",
]


def get_explorer_data(
    sessions: pd.DataFrame,
    search: Optional[str] = None,
    source: Optional[str] = None,
    device: Optional[str] = None,
    converted: Optional[str] = None,
    bounced: Optional[str] = None,
    landing_page: Optional[str] = None,
    exit_page: Optional[str] = None,
    start_date: Optional[str] = None,
    end_date: Optional[str] = None,
    sort_by: str = "SessionStart",
    sort_dir: str = "desc",
    page: int = 1,
    page_size: int = 25,
) -> Dict[str, Any]:
    df = _apply_explorer_filters(
        sessions,
        search=search,
        source=source,
        device=device,
        converted=converted,
        bounced=bounced,
        landing_page=landing_page,
        exit_page=exit_page,
        start_date=start_date,
        end_date=end_date,
    )

    if sort_by not in DISPLAY_COLUMNS:
        sort_by = "SessionStart"
    ascending = sort_dir.lower() == "asc"
    df_sorted = df.sort_values(by=sort_by, ascending=ascending, kind="mergesort")

    page = max(1, int(page))
    page_size = max(5, min(200, int(page_size)))
    total_filtered = int(len(df_sorted))
    total_pages = max(1, int(np.ceil(total_filtered / page_size))) if total_filtered else 1
    if page > total_pages:
        page = total_pages

    start_idx = (page - 1) * page_size
    end_idx = start_idx + page_size
    slice_df = df_sorted.iloc[start_idx:end_idx]

    records: List[Dict[str, Any]] = []
    for _, row in slice_df.iterrows():
        records.append(
            {
                "SessionID": str(row["SessionID"]),
                "UserID": str(row["UserID"]),
                "SessionStart": row["SessionStart"].strftime("%Y-%m-%d %H:%M"),
                "TrafficSource": str(row["TrafficSource"]),
                "Device": str(row["Device"]),
                "LandingPage": str(row["LandingPage"]),
                "PagesViewed": int(row["PagesViewed"]),
                "SessionDurationSec": int(row["SessionDurationSec"]),
                "Bounced": str(row["Bounced"]),
                "FurthestStep": int(row["FurthestStep"]),
                "FurthestStepName": STEP_NAMES[int(row["FurthestStep"]) - 1] if 1 <= int(row["FurthestStep"]) <= 6 else "Unknown",
                "ExitPage": str(row["ExitPage"]),
                "Converted": str(row["Converted"]),
                "OrderValueINR": int(row["OrderValueINR"]),
                "UserFirstMonth": str(row["UserFirstMonth"]),
            }
        )

    return {
        "records": records,
        "pagination": {
            "page": page,
            "page_size": page_size,
            "total_records": total_filtered,
            "total_pages": total_pages,
            "has_next": page < total_pages,
            "has_prev": page > 1,
        },
        "filtered_summary": _summary_metrics(df),
        "dataset_info": {
            "total_sessions": int(len(sessions)),
            "unique_users": int(sessions["UserID"].nunique()),
            "date_min": sessions["SessionDate"].min() if len(sessions) else None,
            "date_max": sessions["SessionDate"].max() if len(sessions) else None,
            "columns": [
                {"key": "SessionID", "label": "Session ID", "type": "string"},
                {"key": "UserID", "label": "User ID", "type": "string"},
                {"key": "SessionStart", "label": "Session Start", "type": "datetime"},
                {"key": "TrafficSource", "label": "Traffic Source", "type": "string"},
                {"key": "Device", "label": "Device", "type": "string"},
                {"key": "LandingPage", "label": "Landing Page", "type": "string"},
                {"key": "PagesViewed", "label": "Pages", "type": "number"},
                {"key": "SessionDurationSec", "label": "Duration (s)", "type": "number"},
                {"key": "Bounced", "label": "Bounced", "type": "string"},
                {"key": "FurthestStep", "label": "Furthest Step", "type": "number"},
                {"key": "ExitPage", "label": "Exit Page", "type": "string"},
                {"key": "Converted", "label": "Converted", "type": "string"},
                {"key": "OrderValueINR", "label": "Order Value (₹)", "type": "currency"},
                {"key": "UserFirstMonth", "label": "Cohort", "type": "string"},
            ],
            "filter_options": {
                "sources": VALID_SOURCES,
                "devices": VALID_DEVICES,
                "landing_pages": sorted(sessions["LandingPage"].unique().tolist()),
                "exit_pages": sorted(sessions["ExitPage"].unique().tolist()),
            },
        },
    }


def export_filtered_csv(
    sessions: pd.DataFrame,
    sort_by: str = "SessionStart",
    sort_dir: str = "desc",
    **filters: Optional[str],
) -> str:
    df = _apply_explorer_filters(sessions, **filters)
    if sort_by not in DISPLAY_COLUMNS:
        sort_by = "SessionStart"
    ascending = sort_dir.lower() == "asc"
    df_sorted = df.sort_values(by=sort_by, ascending=ascending, kind="mergesort").copy()
    df_sorted["SessionStart"] = df_sorted["SessionStart"].dt.strftime("%Y-%m-%d %H:%M:%S")
    return df_sorted[DISPLAY_COLUMNS].to_csv(index=False)
