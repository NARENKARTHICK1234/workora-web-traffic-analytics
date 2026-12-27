"""Flask REST API server for Zephyrlink Fibre Web Traffic Analytics."""

from __future__ import annotations

from flask import Flask, Response, jsonify, request
from flask_cors import CORS

import analytics
from data_loader import load_datasets

app = Flask(__name__)
CORS(app, resources={r"/api/*": {"origins": "*"}})


def _get_data(force_reload: bool = False):
    return load_datasets(force_reload=force_reload)


@app.errorhandler(ValueError)
def handle_value_error(err: ValueError):
    return jsonify({"error": str(err), "status": 400}), 400


@app.errorhandler(FileNotFoundError)
def handle_file_not_found(err: FileNotFoundError):
    return jsonify({"error": str(err), "status": 500}), 500


@app.errorhandler(404)
def handle_not_found(_err):
    return jsonify({"error": "Endpoint not found", "status": 404}), 404


@app.errorhandler(500)
def handle_internal_error(err):
    return jsonify({"error": "Internal server error", "detail": str(err), "status": 500}), 500


@app.route("/api/health", methods=["GET"])
def health():
    sessions, steps, validation = _get_data()
    return jsonify(
        {
            "status": "ok",
            "service": "Zephyrlink Fibre Web Traffic Analytics API",
            "sessions_loaded": len(sessions),
            "steps_loaded": len(steps),
            "validation_passed": validation["all_passed"],
        }
    )


@app.route("/api/metadata", methods=["GET"])
def metadata():
    sessions, steps, validation = _get_data()
    return jsonify(
        {
            "date_min": validation["date_min"],
            "date_max": validation["date_max"],
            "sources": analytics.VALID_SOURCES,
            "devices": analytics.VALID_DEVICES,
            "sessions_count": int(len(sessions)),
            "steps_count": int(len(steps)),
            "unique_users": int(sessions["UserID"].nunique()),
            "validation": validation,
        }
    )


@app.route("/api/refresh", methods=["POST"])
def refresh():
    sessions, steps, validation = _get_data(force_reload=True)
    return jsonify(
        {
            "status": "reloaded",
            "sessions_count": int(len(sessions)),
            "steps_count": int(len(steps)),
            "validation": validation,
        }
    )


@app.route("/api/overview", methods=["GET"])
def overview():
    sessions, _steps, validation = _get_data()
    start_date = request.args.get("start_date")
    end_date = request.args.get("end_date")
    data = analytics.get_overview(sessions, start_date=start_date, end_date=end_date)
    data["validation_summary"] = {
        "all_passed": validation["all_passed"],
        "checks_passed": validation["checks_passed"],
        "total_checks": validation["total_checks"],
    }
    return jsonify(data)


@app.route("/api/traffic-sources", methods=["GET"])
def traffic_sources():
    sessions, _steps, _validation = _get_data()
    start_date = request.args.get("start_date")
    end_date = request.args.get("end_date")
    return jsonify(analytics.get_traffic_sources(sessions, start_date=start_date, end_date=end_date))


@app.route("/api/cohorts", methods=["GET"])
def cohorts():
    sessions, _steps, _validation = _get_data()
    start_date = request.args.get("start_date")
    end_date = request.args.get("end_date")
    return jsonify(analytics.get_cohorts(sessions, start_date=start_date, end_date=end_date))


@app.route("/api/funnel", methods=["GET"])
def funnel():
    sessions, steps, _validation = _get_data()
    start_date = request.args.get("start_date")
    end_date = request.args.get("end_date")
    source = request.args.get("source")
    return jsonify(analytics.get_funnel(sessions, steps, start_date=start_date, end_date=end_date, source=source))


@app.route("/api/funnel/device", methods=["GET"])
def funnel_device():
    sessions, steps, _validation = _get_data()
    start_date = request.args.get("start_date")
    end_date = request.args.get("end_date")
    source = request.args.get("source")
    return jsonify(
        analytics.get_funnel_by_device(sessions, steps, start_date=start_date, end_date=end_date, source=source)
    )


@app.route("/api/exit-pages", methods=["GET"])
def exit_pages():
    sessions, _steps, _validation = _get_data()
    start_date = request.args.get("start_date")
    end_date = request.args.get("end_date")
    device = request.args.get("device")
    source = request.args.get("source")
    return jsonify(
        analytics.get_exit_pages(
            sessions, start_date=start_date, end_date=end_date, device=device, source=source
        )
    )


@app.route("/api/insights", methods=["GET"])
def insights():
    sessions, steps, _validation = _get_data()
    start_date = request.args.get("start_date")
    end_date = request.args.get("end_date")
    return jsonify(analytics.get_insights(sessions, steps, start_date=start_date, end_date=end_date))


@app.route("/api/data", methods=["GET"])
def explorer_data():
    sessions, _steps, _validation = _get_data()
    try:
        page = int(request.args.get("page", 1))
        page_size = int(request.args.get("page_size", 25))
    except ValueError as exc:
        raise ValueError("page and page_size must be valid integers.") from exc

    return jsonify(
        analytics.get_explorer_data(
            sessions,
            search=request.args.get("search"),
            source=request.args.get("source"),
            device=request.args.get("device"),
            converted=request.args.get("converted"),
            bounced=request.args.get("bounced"),
            landing_page=request.args.get("landing_page"),
            exit_page=request.args.get("exit_page"),
            start_date=request.args.get("start_date"),
            end_date=request.args.get("end_date"),
            sort_by=request.args.get("sort_by", "SessionStart"),
            sort_dir=request.args.get("sort_dir", "desc"),
            page=page,
            page_size=page_size,
        )
    )


@app.route("/api/data/export", methods=["GET"])
def export_data():
    sessions, _steps, _validation = _get_data()
    csv_text = analytics.export_filtered_csv(
        sessions,
        search=request.args.get("search"),
        source=request.args.get("source"),
        device=request.args.get("device"),
        converted=request.args.get("converted"),
        bounced=request.args.get("bounced"),
        landing_page=request.args.get("landing_page"),
        exit_page=request.args.get("exit_page"),
        start_date=request.args.get("start_date"),
        end_date=request.args.get("end_date"),
        sort_by=request.args.get("sort_by", "SessionStart"),
        sort_dir=request.args.get("sort_dir", "desc"),
    )
    return Response(
        csv_text,
        mimetype="text/csv",
        headers={"Content-Disposition": "attachment; filename=zephyrlink_filtered_sessions.csv"},
    )


if __name__ == "__main__":
    # Warm cache on startup so first request is instant
    _get_data()
    app.run(host="127.0.0.1", port=5000, debug=False)
