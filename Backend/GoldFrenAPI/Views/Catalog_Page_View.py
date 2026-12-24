import logging

from django.db import DatabaseError
from rest_framework.decorators import api_view, permission_classes, throttle_classes
from rest_framework.exceptions import MethodNotAllowed, NotAuthenticated, NotFound, PermissionDenied, ValidationError
from rest_framework.response import Response
from rest_framework.throttling import UserRateThrottle

from GoldFrenAPI.Authentication.Account_Queries import accounts_query
from GoldFrenAPI.Authentication.Auth_Permissions import (
    IsInternalUser, has_account_permission, has_catalog_access, include_unpublished,
)
from GoldFrenAPI.Repositories.discs import disc_detail, disc_query
from GoldFrenAPI.Repositories.products import product_query
from GoldFrenAPI.Repositories.vehicle_lists import fitments_query, manufacturers_query, vehicles_query
from GoldFrenAPI.Repositories.vehicles import PRODUCT_RELATIONS
from GoldFrenAPI.Serializers.catalog_page import (
    CatalogIDField, ExportSelectionSerializer, FitmentPageSerializer, ManufacturerPageSerializer,
    ProductPageSerializer, UserPageSerializer, VehiclePageSerializer,
)
from GoldFrenAPI.Services.catalog_export import csv_download
from GoldFrenAPI.utils.utils import change_category_label


logger = logging.getLogger(__name__)
VEHICLE_CATEGORY_CODES = {
    "motocykly": 1, "automobily": 2, "kola": 3, "letadla": 4, "prumysl": 5, "motokary": 6,
}
LISTINGS = {
    "vozidla": (VehiclePageSerializer, vehicles_query),
    "vyrobci": (ManufacturerPageSerializer, manufacturers_query),
    "sortiment": (FitmentPageSerializer, fitments_query),
    "users": (UserPageSerializer, accounts_query),
}


class CatalogExportThrottle(UserRateThrottle):
    """Limit the frequency of authenticated catalog export requests."""

    scope = "catalog_export"


def page_url(request, page, page_size):
    """Build a page URL with the original sort, search and filter parameters."""
    query = request.query_params.copy()
    query["page"] = page
    query["page_size"] = page_size
    return request.build_absolute_uri(f"?{query.urlencode()}")


def page_total(count, page, size):
    """Calculate how many pages match and reject a page past the end."""
    total_pages = (count + size - 1) // size
    if page > max(1, total_pages):
        raise ValidationError({"page": "Page is out of range."})
    return total_pages


def request_listing(request, resource, category, exporting, **route_filters):
    """Validate a versioned listing request and build its authorized matching query."""
    if category is not None and category not in PRODUCT_RELATIONS:
        raise NotFound("Product category not found.")
    if resource == "users":
        if not request.user.is_authenticated:
            raise NotAuthenticated()
        if not has_account_permission(request.user, "view"):
            raise PermissionDenied("Account records require view permission.")
        access = {"caller_id": request.user.pk}
    else:
        access = {"states": include_unpublished(request)}
        assigned = route_filters.pop("assigned", False)
        if assigned or route_filters.get("available"):
            if not request.user.is_authenticated:
                raise NotAuthenticated()
            if not has_catalog_access(request.user):
                raise PermissionDenied("Assignment management requires internal access.")

    query = request.query_params.dict()
    if exporting:
        query.pop("scope", None)
    if resource != "users":
        query.pop("states", None)

    # Keep familiar filter names when clients use the equivalent versioned routes.
    required_parameter = route_filters.pop("required_parameter", None)
    if route_filters.pop("product_parameter", False):
        required_parameter = (f"{PRODUCT_RELATIONS[category][1]}_id", "product_id")
    if required_parameter:
        parameter, target = required_parameter
        if target in query:
            raise ValidationError({parameter: "Supply only one filter for this record."})
        try:
            route_filters[target] = CatalogIDField().run_validation(query.pop(parameter, None))
        except ValidationError as error:
            raise ValidationError({parameter: error.detail}) from error
    for field in ("vehicle_id", "product_id"):
        if field in route_filters:
            try:
                route_filters[field] = CatalogIDField().run_validation(route_filters[field])
            except ValidationError as error:
                raise ValidationError({field: error.detail}) from error
    if resource in ("vozidla", "vyrobci") and "kategorie_kod" in query:
        category_value = query.pop("kategorie_kod")
        if "kategorie" in query:
            raise ValidationError({"kategorie": "Supply only one category filter."})
        query["kategorie"] = VEHICLE_CATEGORY_CODES.get(category_value, category_value)

    context = {"category": category}
    if resource == "products":
        serializer_class = ProductPageSerializer
        build_query = disc_query if category == "kotouce" else product_query
        if category != "kotouce":
            access["category"] = category
    else:
        serializer_class, build_query = LISTINGS[resource]
        if resource == "sortiment":
            access["category"] = category

    serializer = serializer_class(data=query, context=context)
    unknown = query.keys() - serializer.fields.keys()
    if unknown:
        raise ValidationError({"filters": f"Unknown parameters: {', '.join(sorted(unknown))}."})
    serializer.is_valid(raise_exception=True)
    filters = dict(serializer.validated_data)
    page = filters.pop("page")
    size = filters.pop("page_size")
    filters.update(route_filters)
    return page, size, build_query(**filters, **access)


def listing_failed(error):
    """Log the database error type without returning SQL or account data."""
    logger.error("Catalog listing failed", extra={"error_type": type(error).__name__})
    return Response({"error": "Catalog listing unavailable."}, status=503)


@api_view(["GET"])
def get_catalog_page(request, resource, category=None, **route_filters):
    """Return one page of records from a versioned catalog or account listing."""
    try:
        page, size, listing = request_listing(request, resource, category, False, **route_filters)
        count, data = listing.page(page, size)
    except DatabaseError as error:
        return listing_failed(error)
    total_pages = page_total(count, page, size)
    response = Response({
        "data": data,
        "count": count,
        "page": page,
        "page_size": size,
        "total_pages": total_pages,
        "next": page_url(request, page + 1, size) if page < total_pages else None,
        "previous": page_url(request, page - 1, size) if page > 1 else None,
    })
    response["Cache-Control"] = "no-store"
    return response


@api_view(["GET"])
def get_disc_detail(request, record_id, variant=False):
    """Return full detail for a versioned brake-disc or variant ID."""
    states = include_unpublished(request)
    try:
        row = disc_detail(CatalogIDField().run_validation(record_id), variant=variant, states=states)
    except DatabaseError as error:
        return listing_failed(error)
    if row is None:
        raise NotFound("Brake disc not found.")
    if not has_catalog_access(request.user):
        row.pop("aktualizoval")
        row.pop("aktualizovano")

    # Keep display labels in the detail fields used by the product page.
    row["typ_kod"] = row["typ"]
    row["typ"] = row.pop("typ_nazev")
    row["kategorie_kod"] = row["kategorie"]
    row["kategorie"] = change_category_label(row.pop("kategorie_nazev"))
    row["publikovat"] = bool(row["publikovat"])
    response = Response(row)
    response["Cache-Control"] = "no-store"
    return response


@api_view(["GET", "POST"])
@permission_classes([IsInternalUser])
@throttle_classes([CatalogExportThrottle])
def export_catalog(request, resource, category=None, **route_filters):
    """Download the same authorized rows as the list in page, selection or full-result mode."""
    scope = request.query_params.get("scope", "page")
    if scope not in ("page", "selected", "all"):
        raise ValidationError({"scope": "Expected page, selected or all."})
    if (scope == "selected") != (request.method == "POST"):
        raise MethodNotAllowed(request.method, detail="Use POST for selected rows and GET for page or all rows.")

    try:
        page, size, listing = request_listing(request, resource, category, True, **route_filters)
        if scope == "page":
            count, rows = listing.page(page, size)
            page_total(count, page, size)
        elif scope == "selected":
            selection = ExportSelectionSerializer(data=request.data)
            selection.is_valid(raise_exception=True)
            rows = listing.export_rows(row_ids=tuple(dict.fromkeys(selection.validated_data["row_ids"])))
        else:
            rows = listing.export_rows()
        return csv_download(category or resource, listing.columns, rows)
    except DatabaseError as error:
        return listing_failed(error)
