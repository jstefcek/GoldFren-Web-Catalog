import hashlib
import json
import logging
import os

from django.core.cache import cache
from django.db import DatabaseError, IntegrityError
from django.http import JsonResponse
from rest_framework.decorators import api_view, permission_classes
from rest_framework.exceptions import PermissionDenied, ValidationError
from rest_framework.permissions import IsAuthenticated

from GoldFrenAPI.Authentication.Auth_Permissions import IsInternalUser, has_catalog_access
from GoldFrenAPI.Serializers.vehicles import VehicleAssignmentsField
from GoldFrenAPI.Views.Catalog_Write_View import write_catalog_record
from GoldFrenAPI.Services.catalog_cache import catalog_revision, vehicle_assignments_cache_key
from GoldFrenAPI.Services.Vozidla_Service import (
    get_vyrobce_by_kategorie,
    get_vozidlo_filtered,
    get_vozidlo_sortiment_all,
    get_vozidlo_by_category,
    update_vozidlo,
    create_vozidlo,
    update_vyrobce,
    create_vyrobce,
    update_vozidlo_sortiment,
    get_vozidlo_sortiment_by_type,
    get_vozidlo_available_sortiment
)

logger = logging.getLogger(__name__)

# Cache timeout settings
CACHE_TIMEOUT = int(os.getenv("DJANGO_CACHE_TIMEOUT", 86400))
VEHICLE_CATEGORIES = {
    "automobily": "Auto",
    "motocykly": "Motocykl",
    "motokary": "Motokáry",
    "kola": "Kolo",
    "letadla": "Letadlo",
    "prumysl": "Průmysl",
}


def vehicle_cache_key(scope, *filters):
    """Build a cache key from the visibility scope, catalog revision and filters."""
    filter_key = hashlib.sha256(json.dumps(filters).encode()).hexdigest()
    return f"catalog:{scope}:{catalog_revision()}:{filter_key}"


@api_view(['GET'])
def get_vyrobce_names(request):
    """Return manufacturers with full details available to catalog staff."""
    # Get the kategorie_kod from the request
    kategorie_kod = request.GET.get("kategorie_kod")
    all_params = request.GET.get("all_params", "false").lower() == "true"
    if all_params and not has_catalog_access(request.user):
        raise PermissionDenied("Manufacturer administration requires internal access.")
    
    # Set default kategorie_kod if not provided (Return all vyrobce)
    if not kategorie_kod:
        kategorie_kod = "All"

    # Fetch manufacturers directly using the requested detail level
    vyrobce_objects = get_vyrobce_by_kategorie(kategorie_kod, all_params=all_params, states=all_params)
    if vyrobce_objects:
        vyrobce_list = [v.to_dict() for v in vyrobce_objects]
        return JsonResponse(vyrobce_list, safe=False, status=200)
    return JsonResponse({"error": "Vyrobce not found"}, status=404)

@api_view(['GET'])
def get_vozidlo_filtered_view(request):
    """Find published vehicles that match the manufacturer and model filters."""
    # Get the parameters from the request
    kategorie_kod = request.GET.get("kategorie_kod")
    vyrobce_kod = request.GET.get("vyrobce")
    objem = request.GET.get("objem")
    model = request.GET.get("model")
    rok_vyroby = request.GET.get("rok_vyroby")

    # Validate the required parameters
    if not kategorie_kod or not vyrobce_kod:
        return JsonResponse({"error": "kategorie_kod and vyrobce_kod are required"}, status=400)

    # Check if there is a cached version of the vozidlo data
    cache_key = vehicle_cache_key(
        "published:vehicle-filter", kategorie_kod, vyrobce_kod, objem, model, rok_vyroby,
    )
    cached_data = cache.get(cache_key)
    if cached_data:
        return JsonResponse(cached_data, safe=False, status=200)

    # If not cached, fetch the vozidlo data from the database
    vozidla_objects = get_vozidlo_filtered(kategorie_kod, vyrobce_kod, objem, model, rok_vyroby)
    if vozidla_objects:
        vozidla_list = [v.to_dict() for v in vozidla_objects]
        cache.set(cache_key, vozidla_list, timeout=CACHE_TIMEOUT)
        return JsonResponse(vozidla_list, safe=False, status=200)
    return JsonResponse({"error": "Vozidlo not found"}, status=404)

@api_view(['GET'])
def get_vozidlo_sortiment_view(request):
    """Return published product assignments for a published vehicle."""
    # Get the vozidlo_kod from the request
    vozidlo_kod = request.GET.get("vozidlo_kod")
    if not vozidlo_kod:
        return JsonResponse({"error": "vozidlo_kod is required"}, status=400)

    try:
        vozidlo_id = int(vozidlo_kod)
    except ValueError:
        return JsonResponse({"error": "vozidlo_kod must be an integer"}, status=400)

    # Check if there is a cached version of the vozidlo sortiment data
    cache_key = vehicle_assignments_cache_key(vozidlo_id)
    cached_data = cache.get(cache_key)
    if cached_data:
        return JsonResponse(cached_data, safe=False, status=200)

    # If not cached, fetch the vozidlo sortiment data from the database
    data = get_vozidlo_sortiment_all(vozidlo_id)
    if not data:
        return JsonResponse({"message": "No sortiment data found for vozidlo"}, status=404)

    cache.set(cache_key, data, timeout=CACHE_TIMEOUT)
    return JsonResponse(data, safe=False, status=200)

@api_view(['GET'])
def get_vozidlo_by_category_view(request):
    """Return the vehicles in a category using the caller's catalog visibility."""
    category = VEHICLE_CATEGORIES.get(request.GET.get("kategorie_kod"))
    if not category:
        return JsonResponse({"error": "Valid kategorie_kod is required"}, status=400)

    # Keep administrative data in a separate cache entry
    states = has_catalog_access(request.user)
    scope = "internal:vehicle-category" if states else "published:vehicle-category"
    cache_key = vehicle_cache_key(scope, category)
    cached_data = cache.get(cache_key)
    if cached_data is not None:
        return JsonResponse(cached_data, safe=False, status=200)

    vehicles = get_vozidlo_by_category(category, states=states)
    if not vehicles:
        return JsonResponse({"error": "Vozidla not found"}, status=404)

    data = [vehicle.to_dict().copy() for vehicle in vehicles]
    if not states:
        for record in data:
            for field in ("aktualizoval", "aktualizovano", "poznamka"):
                record.pop(field, None)
    cache.set(cache_key, data, timeout=CACHE_TIMEOUT)
    return JsonResponse(data, safe=False, status=200)


@api_view(['GET'])
@permission_classes([IsInternalUser])
def get_vozidlo_sortiment_type_view(request, vozidlo_id, sortiment_type):
    """List existing assignments of one product type for catalog staff."""
    # Check if parameters are provided
    if not vozidlo_id or not sortiment_type:
        return JsonResponse({"error": "vozidlo_id and sortiment_type are required"}, status=400)

    # Get vozidlo sortiment by type
    vozidlo_sortiment = get_vozidlo_sortiment_by_type(vozidlo_id=vozidlo_id, sortiment_type=sortiment_type)
    if vozidlo_sortiment:
        return JsonResponse(vozidlo_sortiment, safe=False, status=200)
    return JsonResponse({"error": "Vozidlo sortiment not found"}, status=404)

@api_view(['GET'])
@permission_classes([IsInternalUser])
def get_vozidlo_available_sortiment_view(request, vozidlo_id, sortiment_type):
    """List eligible assignments of one product type for catalog staff."""
    # Check if parameters are provided
    if not vozidlo_id or not sortiment_type:
        return JsonResponse({"error": "vozidlo_id and sortiment_type are required"}, status=400)

    # Get vozidlo sortiment by type
    vozidlo_sortiment = get_vozidlo_available_sortiment(vozidlo_id=vozidlo_id, sortiment_type=sortiment_type)
    if vozidlo_sortiment:
        return JsonResponse(vozidlo_sortiment, safe=False, status=200)
    return JsonResponse({"error": "Vozidlo sortiment not found"}, status=404)

@api_view(["PUT"])
@permission_classes([IsAuthenticated, IsInternalUser])
def update_vozidlo_view(request, vozidlo_id):
    """Update a vehicle and record the authenticated editor."""
    return write_catalog_record(request, update_vozidlo, "Vozidlo", "vozidla", product_id=vozidlo_id)


@api_view(["PUT"])
@permission_classes([IsAuthenticated, IsInternalUser])
def update_vyrobce_view(request, vyrobce_kod):
    """Update the manufacturer as the authenticated editor."""
    return write_catalog_record(request, update_vyrobce, "Vyrobce", "vyrobce", product_id=vyrobce_kod)


@api_view(['PUT'])
@permission_classes([IsAuthenticated, IsInternalUser])
def update_vozidlo_sortiment_view(request, vozidlo_id):
    """Validate and save the complete set of vehicle assignment changes."""
    try:
        changes = VehicleAssignmentsField().run_validation(request.data)
    except ValidationError as error:
        return JsonResponse({"error": error.detail}, status=400)

    try:
        updated = update_vozidlo_sortiment(vozidlo_id, changes, request.user.pk)
    except IntegrityError:
        return JsonResponse({"error": "Conflicting or invalid vehicle assignment"}, status=409)
    except DatabaseError as error:
        logger.error(
            "Vehicle assignment update failed",
            extra={"vehicle_id": vozidlo_id, "error_type": type(error).__name__},
        )
        return JsonResponse({"error": "Failed to update vozidlo sortiment"}, status=500)

    if not updated:
        return JsonResponse({"error": "Vozidlo not found"}, status=404)
    return JsonResponse({"message": "Vozidlo sortiment updated successfully"}, status=200)


@api_view(["POST"])
@permission_classes([IsAuthenticated, IsInternalUser])
def create_vozidlo_view(request):
    """Create a catalog vehicle and return its generated ID."""
    return write_catalog_record(request, create_vozidlo, "Vozidlo", "vozidla", id_field="vozidlo_id")


@api_view(["POST"])
@permission_classes([IsAuthenticated, IsInternalUser])
def create_vyrobce_view(request):
    """Create a catalog manufacturer and return its generated ID."""
    return write_catalog_record(request, create_vyrobce, "Vyrobce", "vyrobce", id_field="vyrobce_id")
