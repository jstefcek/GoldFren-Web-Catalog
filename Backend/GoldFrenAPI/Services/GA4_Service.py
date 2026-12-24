# Business logic for the Google Analytics Service
# ------------------------------------------------------------------

# Libraries
# ------------------------------------------------------------------
from datetime import datetime, timedelta
from zoneinfo import ZoneInfo
from Components.GA4 import connect
from google.analytics.data_v1beta import BetaAnalyticsDataClient
from google.analytics.data_v1beta.types import BatchRunReportsRequest, DateRange, Dimension, Metric, RunReportRequest, FilterExpression, FilterExpressionList, Filter, OrderBy
from GoldFrenAPI.utils.ga4_utils import prepare_request


def web_report_dates(end, days):
    """Return the inclusive start and end dates for the given number of days."""
    return (end - timedelta(days=days - 1)).isoformat(), end.isoformat()


def comparison_date_ranges(end, days):
    """Return two adjacent periods of the same length, ending on the report day."""
    return {
        "current": web_report_dates(end, days),
        "previous": web_report_dates(end - timedelta(days=days), days),
    }


def get_home_page_metrics() -> dict:
    """Return dashboard page views and active users by country with their comparison data."""
    client, property_id, timezone = connect()
    now = datetime.now(ZoneInfo(timezone))
    today = now.date()
    yesterday = today - timedelta(days=1)
    day_before = yesterday - timedelta(days=1)
    month_start = today.replace(day=1)
    last_month_end = month_start - timedelta(days=1)
    last_month_start = last_month_end.replace(day=1)
    earlier_month_end = last_month_start - timedelta(days=1)
    days = {"today": (today, today), "yesterday": (yesterday, yesterday), "day_before": (day_before, day_before)}
    months = {
        "this_month": (month_start, today),
        "last_month": (last_month_start, last_month_end),
        "earlier_month": (earlier_month_end.replace(day=1), earlier_month_end),
    }
    periods = {
        name: (start.isoformat(), end.isoformat())
        for name, (start, end) in (days | months).items()
    }
    country_periods = comparison_date_ranges(today, 30)

    # Batch the daily, monthly and country reports to reuse the same reporting date.
    page_views_requests = [
        RunReportRequest(
            date_ranges=[
                DateRange(name=name, start_date=periods[name][0], end_date=periods[name][1])
                for name in group
            ],
            metrics=[Metric(name="screenPageViews")],
        )
        for group in (days, months)
    ]
    country_requests = [
        RunReportRequest(
            date_ranges=[DateRange(start_date=start, end_date=end)],
            dimensions=[Dimension(name="country")],
            metrics=[Metric(name="activeUsers")],
            order_bys=[OrderBy(metric=OrderBy.MetricOrderBy(metric_name="activeUsers"), desc=True)],
        )
        for start, end in country_periods.values()
    ]
    daily, monthly, current_countries, previous_countries = client.batch_run_reports(BatchRunReportsRequest(
        property=f"properties/{property_id}",
        requests=page_views_requests + country_requests,
    )).reports

    page_views = {}
    for group, report in ((days, daily), (months, monthly)):
        if not report.metadata.subject_to_thresholding:
            page_views.update(dict.fromkeys(group, 0))
        page_views.update({
            row.dimension_values[0].value: int(row.metric_values[0].value)
            for row in report.rows
        })

    previous_users = {
        row.dimension_values[0].value: int(row.metric_values[0].value)
        for row in previous_countries.rows
    }
    missing_users = None if previous_countries.metadata.subject_to_thresholding else 0
    return {
        **page_views,
        "periods": periods,
        "countries": [
            {
                "country": row.dimension_values[0].value,
                "activeUsers": int(row.metric_values[0].value),
                "previousActiveUsers": previous_users.get(row.dimension_values[0].value, missing_users),
            }
            for row in current_countries.rows
        ],
        "country_periods": country_periods,
        "generated_at": now.isoformat(),
    }


def get_top_searched_manufacturers(limit: int = 10, days: int = 30) -> dict:
    """Return the most searched manufacturers and their previous-period search counts."""
    client, property_id, timezone = connect()
    now = datetime.now(ZoneInfo(timezone))
    periods = comparison_date_ranges(now.date(), days)
    dimension = "customEvent:vyrobce"
    search_events = FilterExpression(filter=Filter(
        field_name="eventName",
        string_filter=Filter.StringFilter(value="vehicle_search"),
    ))
    start, end = periods["current"]
    request = RunReportRequest(
        property=f"properties/{property_id}",
        date_ranges=[DateRange(start_date=start, end_date=end)],
        dimensions=[Dimension(name=dimension)],
        metrics=[Metric(name="eventCount")],
        dimension_filter=search_events,
        order_bys=[OrderBy(metric=OrderBy.MetricOrderBy(metric_name="eventCount"), desc=True)],
        limit=limit,
    )
    report = client.run_report(request)
    current = {
        row.dimension_values[0].value: int(row.metric_values[0].value)
        for row in report.rows
    }
    previous = {}
    if current:
        # Keep the current ranking and compare the same brands, wherever they ranked before.
        start, end = periods["previous"]
        previous_report = client.run_report(RunReportRequest(
            property=request.property,
            date_ranges=[DateRange(start_date=start, end_date=end)],
            dimensions=request.dimensions,
            metrics=request.metrics,
            dimension_filter=FilterExpression(and_group=FilterExpressionList(
                expressions=[
                    search_events,
                    FilterExpression(filter=Filter(
                        field_name=dimension, in_list_filter=Filter.InListFilter(values=list(current), case_sensitive=True),
                    )),
                ],
            )),
        ))
        missing_searches = None if previous_report.metadata.subject_to_thresholding else 0
        previous = dict.fromkeys(current, missing_searches)
        previous.update({
            row.dimension_values[0].value: int(row.metric_values[0].value)
            for row in previous_report.rows
        })

    return {
        "manufacturers": {name.strip(): count for name, count in current.items()},
        "previous_manufacturers": {name.strip(): count for name, count in previous.items()},
        "periods": periods,
        "generated_at": now.isoformat(),
    }


def get_sessions_manual_source(days: int) -> dict:
    """
    Return sessions by manual source for the last X days from GA4.
    By default, it returns data for the last 30 days but can be adjusted via the 'days' parameter.
    """
    # Connect to GA4
    CLIENT: BetaAnalyticsDataClient
    GA4_PROPERTY_ID: str
    GA4_TIMEZONE: str
    CLIENT, GA4_PROPERTY_ID, GA4_TIMEZONE = connect()
    
    # Current time localized to GA4 timezone
    now_tz = datetime.now(ZoneInfo(GA4_TIMEZONE))
    
    # Calculate date ranges based on GA4 timezone
    start_date, end_date = web_report_dates(now_tz.date(), days)
    
    # Prepare GA4 request
    req = prepare_request(property_id=GA4_PROPERTY_ID, 
                          dimension_name="sessionManualSource",
                          metrics_name=["sessions", "engagementRate"],
                          order_by_metric="sessions",
                          start_date=start_date,
                          end_date=end_date,
                          limit=10,
                          desc=True)
    
    # Run report
    res = CLIENT.run_report(req)
    
    # Extract response data
    result = {
        "sessions": []
    }
    for row in res.rows:
        # Extract values
        sessions_name_str = row.dimension_values[0].value or ""
        sessions_raw = row.metric_values[0].value or "0"
        engagement_rate_raw = row.metric_values[1].value or "0"
        
        # Safely convert values
        sessions = int(float(sessions_raw)) if sessions_raw else 0
        engagement_rate = round(float(engagement_rate_raw) * 100.0, 2) if engagement_rate_raw else 0
            
        # Rename not set value to direct
        if sessions_name_str == "(not set)":
            sessions_name_str = "Direct"

        # Append to result list
        result["sessions"].append({
            "name": sessions_name_str,
            "sessions": sessions,
            "engagementRate": engagement_rate,
        })
        
    # Add generated timestamp info
    result["generated_at"] = now_tz
    
    # Return data    
    return result

def get_language_sessions(limit: int = 10, days: int = 30) -> dict:
    """
    Return sessions by language for the last X days from GA4 with X limit of results.
    By default, it returns data for the last 30 days but can be adjusted via the 'days' parameter
    and limit the results via the 'limit' parameter with default value of 10.
    """
    # Connect to GA4
    CLIENT: BetaAnalyticsDataClient
    GA4_PROPERTY_ID: str
    GA4_TIMEZONE: str
    CLIENT, GA4_PROPERTY_ID, GA4_TIMEZONE = connect()
    
    # Current time localized to GA4 timezone
    now_tz = datetime.now(ZoneInfo(GA4_TIMEZONE))
    
    # Calculate date ranges based on GA4 timezone
    start_date, end_date = web_report_dates(now_tz.date(), days)
    
    # Prepare GA4 request
    req = prepare_request(property_id=GA4_PROPERTY_ID, 
                          dimension_name="language",
                          metrics_name=["screenPageViews", "ActiveUsers"],
                          order_by_metric="screenPageViews",
                          start_date=start_date,
                          end_date=end_date,
                          limit=limit,
                          desc=True)
    
    # Run report
    res = CLIENT.run_report(req)
    
    # Extract response data
    result = {
        "languages": []
    }
    for row in res.rows:
        # Extract values
        language = (row.dimension_values[0].value or "").strip()
        screen_page_views_raw = row.metric_values[0].value or "0"
        active_users_raw = row.metric_values[1].value or "0"
        
        # Safely convert values
        screen_page_views = int(float(screen_page_views_raw)) if screen_page_views_raw else 0
        active_users = int(float(active_users_raw)) if active_users_raw else 0

        # Add to languages dictionary
        result["languages"].append({
            "name": language,
            "screenPageViews": screen_page_views,
            "activeUsers": active_users,
        })
        
    # Add generated timestamp info
    result["generated_at"] = now_tz
    
    # Return data    
    return result

def get_top_view_pages(limit: int = 10, days: int = 30) -> dict:
    """
    Return top viewed pages for the last X days from GA4 with X limit of results.
    By default, it returns data for the last 30 days but can be adjusted via the 'days' parameter
    and limit the results via the 'limit' parameter with default value of 10.
    """
    # Connect to GA4
    CLIENT: BetaAnalyticsDataClient
    GA4_PROPERTY_ID: str
    GA4_TIMEZONE: str
    CLIENT, GA4_PROPERTY_ID, GA4_TIMEZONE = connect()
    
    # Current time localized to GA4 timezone
    now_tz = datetime.now(ZoneInfo(GA4_TIMEZONE))
    
    # Calculate date ranges based on GA4 timezone
    start_date, end_date = web_report_dates(now_tz.date(), days)
    
    # Prepare GA4 request
    req = prepare_request(property_id=GA4_PROPERTY_ID, 
                          dimension_name="pagePath",
                          metrics_name=["screenPageViews", "activeUsers", "averageSessionDuration"],
                          order_by_metric="screenPageViews",
                          start_date=start_date,
                          end_date=end_date,
                          limit=limit,
                          desc=True)
    
    # Run report
    res = CLIENT.run_report(req)
    
    # Extract response data
    result = {
        "pages": []
    }
    for row in res.rows:
        # Extract values
        page_path = (row.dimension_values[0].value or "").strip()
        screen_page_views_raw = row.metric_values[0].value or "0"
        active_users_raw = row.metric_values[1].value or "0"
        average_session_duration_raw = row.metric_values[2].value or "0"
        
        # Safely convert values
        screen_page_views = int(float(screen_page_views_raw)) if screen_page_views_raw else 0
        active_users = int(float(active_users_raw)) if active_users_raw else 0
        average_session_duration = round(float(average_session_duration_raw), 2) if average_session_duration_raw else 0
            
        # Replace / to home page
        if page_path == "/":
            page_path = "Home Page"
            
        # Renamed old php index page name
        if page_path == "/index.php":
            continue

        # Add to pages dictionary
        result["pages"].append({
            "name": page_path,
            "screenPageViews": screen_page_views,
            "activeUsers": active_users,
            "averageSessionDuration": average_session_duration,
        })
        
    # Add generated timestamp info
    result["generated_at"] = now_tz
    
    # Return data    
    return result

def get_web_stats_summary(days: int) -> dict:
    """Return aggregate website metrics for the selected and preceding periods."""
    client, property_id, timezone = connect()
    now = datetime.now(ZoneInfo(timezone))
    periods = comparison_date_ranges(now.date(), days)

    # Let GA4 calculate distinct users, rates and averages over each full period.
    fields = {
        "activeUsers": lambda value: int(float(value)),
        "sessions": lambda value: int(float(value)),
        "screenPageViews": lambda value: int(float(value)),
        "engagementRate": lambda value: round(float(value) * 100, 2),
        "averageSessionDuration": lambda value: round(float(value), 2),
        "newUsers": lambda value: int(float(value)),
    }
    report = client.run_report(RunReportRequest(
        property=f"properties/{property_id}",
        date_ranges=[
            DateRange(name=name, start_date=start, end_date=end)
            for name, (start, end) in periods.items()
        ],
        metrics=[Metric(name=field) for field in fields],
    ))
    values = {}
    for row in report.rows:
        period = row.dimension_values[0].value
        values[period] = {
            key: convert(metric.value or "0")
            for (key, convert), metric in zip(fields.items(), row.metric_values, strict=True)
        }

    return {
        **values.get("current", dict.fromkeys(fields, 0)),
        "previous": values.get("previous"),
        "periods": periods,
        "generated_at": now.isoformat(),
    }


def get_traffic_over_time(days: int) -> dict:
    """
    Return traffic over time from GA4 for the last X days.
    """
    # Connect to GA4
    CLIENT: BetaAnalyticsDataClient
    GA4_PROPERTY_ID: str
    GA4_TIMEZONE: str
    CLIENT, GA4_PROPERTY_ID, GA4_TIMEZONE = connect()
    
    # Current time localized to GA4 timezone
    now_tz = datetime.now(ZoneInfo(GA4_TIMEZONE))
    
    # Calculate date ranges based on GA4 timezone
    start_date, end_date = web_report_dates(now_tz.date(), days)
    
    # Prepare GA4 request
    req = prepare_request(property_id=GA4_PROPERTY_ID, 
                          dimension_name="date",
                          metrics_name=["activeUsers", "sessions", "screenPageViews"],
                          start_date=start_date,
                          end_date=end_date,
                          order_by_dimension=True,
                          desc=False)
    
    # Run report
    res = CLIENT.run_report(req)
    
    # Extract response data
    result = {
        "traffic_over_time": []
    }
    for row in res.rows:
        # Extract values
        date_str = row.dimension_values[0].value or ""
        active_users_raw = row.metric_values[0].value or "0"
        sessions_raw = row.metric_values[1].value or "0"
        screen_page_views_raw = row.metric_values[2].value or "0"
        
        # Safely convert values
        active_users = int(float(active_users_raw)) if active_users_raw else 0
        sessions = int(float(sessions_raw)) if sessions_raw else 0
        screen_page_views = int(float(screen_page_views_raw)) if screen_page_views_raw else 0
        date_formatted = datetime.strptime(date_str, "%Y%m%d").strftime("%Y-%m-%d") if date_str else date_str

        # Append to result list
        result["traffic_over_time"].append({
            "date": date_formatted,
            "activeUsers": active_users,
            "sessions": sessions,
            "screenPageViews": screen_page_views,
        })
        
    # Add generated timestamp info
    result["generated_at"] = now_tz
    
    # Return data    
    return result

def get_engagment_quality(days: int) -> dict:
    """
    Return Engagement Quality metrics from GA4.
    """
    # Connect to GA4
    CLIENT: BetaAnalyticsDataClient
    GA4_PROPERTY_ID: str
    GA4_TIMEZONE: str
    CLIENT, GA4_PROPERTY_ID, GA4_TIMEZONE = connect()
    
    # Current time localized to GA4 timezone
    now_tz = datetime.now(ZoneInfo(GA4_TIMEZONE))
    
    # Calculate date ranges based on GA4 timezone
    start_date, end_date = web_report_dates(now_tz.date(), days)
    
    # Prepare GA4 request
    req = prepare_request(property_id=GA4_PROPERTY_ID, 
                          dimension_name="date",
                          metrics_name=["engagementRate", "averageSessionDuration"],
                          start_date=start_date,
                          end_date=end_date,
                          order_by_dimension=True,
                          desc=False)
    
    # Run report
    res = CLIENT.run_report(req)
    
    # Extract response data
    result = {
        "engagment_quality": []
    }
    for row in res.rows:
        # Extract values
        date_str = row.dimension_values[0].value or ""
        engagement_rate_raw = row.metric_values[0].value or "0"
        average_session_duration_raw = row.metric_values[1].value or "0"
        
        # Safely convert values
        engagement_rate = round(float(engagement_rate_raw) * 100.0, 2) if engagement_rate_raw else 0.0
        average_session_duration = round(float(average_session_duration_raw), 2) if average_session_duration_raw else 0.0
        date_formatted = datetime.strptime(date_str, "%Y%m%d").strftime("%Y-%m-%d") if date_str else date_str

        # Append to result list
        result["engagment_quality"].append({
            "date": date_formatted,
            "engagementRate": engagement_rate,
            "averageSessionDuration": average_session_duration,
        })
        
    # Add generated timestamp info
    result["generated_at"] = now_tz
    
    # Return data    
    return result

def get_device_engagment(days: int) -> dict:
    """
    Return device engagement metrics from GA4.
    """
    # Connect to GA4
    CLIENT: BetaAnalyticsDataClient
    GA4_PROPERTY_ID: str
    GA4_TIMEZONE: str
    CLIENT, GA4_PROPERTY_ID, GA4_TIMEZONE = connect()
    
    # Current time localized to GA4 timezone
    now_tz = datetime.now(ZoneInfo(GA4_TIMEZONE))
    
    # Calculate date ranges based on GA4 timezone
    start_date, end_date = web_report_dates(now_tz.date(), days)
    
    # Prepare GA4 request
    req = prepare_request(property_id=GA4_PROPERTY_ID, 
                          dimension_name="deviceCategory",
                          metrics_name=["sessions", "engagementRate", "averageSessionDuration"],
                          order_by_metric="sessions",
                          start_date=start_date,
                          end_date=end_date,
                          desc=True)
    
    # Run report
    res = CLIENT.run_report(req)
    
    # Extract response data
    result = {
        "device_engagement": [],
        "generated_at": now_tz.isoformat(),
    }
    for row in res.rows or []:
        # Extract values
        device_category = row.dimension_values[0].value or "unknown"
        sessions_raw = row.metric_values[0].value or "0"
        engagement_rate_raw = row.metric_values[1].value or "0"
        avg_session_duration_raw = row.metric_values[2].value or "0"

        # Safely convert values
        sessions = int(float(sessions_raw)) if sessions_raw else 0
        engagement_rate_pct = round(float(engagement_rate_raw) * 100.0, 2) if engagement_rate_raw else 0.0
        avg_session_duration_sec = round(float(avg_session_duration_raw), 2) if avg_session_duration_raw else 0.0

        # Append to result list
        result["device_engagement"].append({
            "deviceCategory": device_category,
            "sessions": sessions,
            "engagementRate": engagement_rate_pct,
            "averageSessionDuration": avg_session_duration_sec,
        })

    # Return data
    return result