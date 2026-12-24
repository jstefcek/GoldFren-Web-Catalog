import logging
import os

from django.core.cache import cache
from django.http import JsonResponse
from rest_framework import serializers
from rest_framework.decorators import api_view, permission_classes

from GoldFrenAPI.Authentication.Auth_Permissions import IsInternalUser
from GoldFrenAPI.Services.GA4_Service import (
    get_device_engagment,
    get_engagment_quality,
    get_home_page_metrics,
    get_language_sessions,
    get_sessions_manual_source,
    get_top_searched_manufacturers,
    get_top_view_pages,
    get_traffic_over_time,
    get_web_stats_summary,
)


logger = logging.getLogger(__name__)
CACHE_TIMEOUT_HOME = int(os.getenv("GA4_CACHE_TIMEOUT", 3600))
CACHE_TIMEOUT_METRICS = int(os.getenv("GA4_CACHE_TIMEOUT_METRICS", 300))


class ReportPeriodSerializer(serializers.Serializer):
    """Validate the reporting interval before sending a request to Google Analytics."""

    days = serializers.IntegerField(min_value=1, max_value=366, default=30)


class ReportLimitSerializer(ReportPeriodSerializer):
    """Validate the result limit for ranked analytics reports."""

    limit = serializers.IntegerField(min_value=1, max_value=100, default=10)


def report_response(fetch, key, *, request=None, serializer_class=None):
    """Return a cached analytics report or fetch it with validated parameters."""
    params = {}
    if serializer_class:
        serializer = serializer_class(data=request.query_params)
        serializer.is_valid(raise_exception=True)
        params = serializer.validated_data
    timeout = CACHE_TIMEOUT_METRICS if serializer_class else CACHE_TIMEOUT_HOME
    cache_key = key.format(**params)

    try:
        # Reuse the report until the cached period expires.
        report = cache.get(cache_key)
        if report is None:
            report = fetch(**params)
            cache.set(cache_key, report, timeout)
    except Exception as error:
        logger.error("Analytics report failed", extra={"report": key, "error_type": type(error).__name__})
        return JsonResponse({"error": "Analytics report unavailable."}, status=503)
    return JsonResponse(report, safe=False)


@api_view(["GET"])
@permission_classes([IsInternalUser])
def get_home_page_metrics_view(request):
    """Return the metrics displayed on the main dashboard."""
    return report_response(get_home_page_metrics, "home_page_metrics_comparison")


@api_view(["GET"])
@permission_classes([IsInternalUser])
def get_top_searched_manufacturers_view(request):
    """Return the most searched manufacturers for the dashboard."""
    return report_response(get_top_searched_manufacturers, "top_searched_manufacturers_comparison")


@api_view(["GET"])
@permission_classes([IsInternalUser])
def get_sessions_manual_source_view(request):
    """Return sessions grouped by manual traffic source for the requested period."""
    return report_response(
        get_sessions_manual_source, "website_sessions_manual_source_days_{days}",
        request=request, serializer_class=ReportPeriodSerializer,
    )


@api_view(["GET"])
@permission_classes([IsInternalUser])
def get_language_sessions_view(request):
    """Return the most common session languages for the requested period."""
    return report_response(
        get_language_sessions, "website_language_sessions_limit_{limit}_days_{days}",
        request=request, serializer_class=ReportLimitSerializer,
    )


@api_view(["GET"])
@permission_classes([IsInternalUser])
def get_top_view_pages_view(request):
    """Return the most viewed pages for the requested period."""
    return report_response(
        get_top_view_pages, "website_top_view_pages_limit_{limit}_days_{days}",
        request=request, serializer_class=ReportLimitSerializer,
    )


@api_view(["GET"])
@permission_classes([IsInternalUser])
def get_web_stats_summary_view(request):
    """Return the summary statistics for the requested period."""
    return report_response(
        get_web_stats_summary, "website_web_stats_summary_comparison_days_{days}",
        request=request, serializer_class=ReportPeriodSerializer,
    )


@api_view(["GET"])
@permission_classes([IsInternalUser])
def get_traffic_over_time_view(request):
    """Return the traffic series for the requested period."""
    return report_response(
        get_traffic_over_time, "website_traffic_over_time_days_{days}",
        request=request, serializer_class=ReportPeriodSerializer,
    )


@api_view(["GET"])
@permission_classes([IsInternalUser])
def get_engagment_quality_view(request):
    """Return the engagement quality metrics for the requested period."""
    return report_response(
        get_engagment_quality, "website_engagment_quality_days_{days}",
        request=request, serializer_class=ReportPeriodSerializer,
    )


@api_view(["GET"])
@permission_classes([IsInternalUser])
def get_device_engagment_view(request):
    """Return engagement grouped by device for the requested period."""
    return report_response(
        get_device_engagment, "website_device_engagment_days_{days}",
        request=request, serializer_class=ReportPeriodSerializer,
    )
