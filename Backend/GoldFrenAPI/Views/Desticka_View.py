# Brzdice RestAPI view definiton

# Imports
import logging

from django.db import DatabaseError
from rest_framework.decorators import api_view, permission_classes
from rest_framework.permissions import IsAuthenticated
from GoldFrenAPI.Authentication.Auth_Permissions import IsInternalUser, include_unpublished
from django.http import JsonResponse
from GoldFrenAPI.Views.Catalog_Write_View import publish_product, write_catalog_record
from GoldFrenAPI.utils.utils import (
    catalog_product_data,
    get_pagination,
    get_total_count,
    get_pagination_urls,
    get_total_count_with_params                     
)
from GoldFrenAPI.Services.Desticka_Service import (
    get_desticky as get_all_desticky,
    get_desticka,
    update_desticka,
    create_desticka,
    desticka_publication,
    get_filtered_desticky,
    get_vozidla_for_desticka
)

logger = logging.getLogger(__name__)


# Function to get all desticky
@api_view(['GET'])
def get_desticky(request):
    """
    This function will return all desticky with optional pagination.
    """
    try:
        # Get pagination parameters from request
        limit, page = get_pagination(request)
        
        # Try to get state parameter from request
        states = include_unpublished(request)
    
        # If limit is set to 0 return all destickas
        if limit == 0:
            desticky_objects = get_all_desticky(states=states)
            if desticky_objects:
                desticky = catalog_product_data(request, desticky_objects)
                return JsonResponse({
                    "count": len(desticky),
                    "data": desticky
                }, status=200)
            
        # Get destickas count
        total_desticky = get_total_count("d_desticka", states=states)
        
        # If limit is set to a number, return paginated destickas
        desticky_objects = get_all_desticky(limit=limit, page=page, states=states)
        desticky = catalog_product_data(request, desticky_objects)
        
        # Construct next and previous page URLs
        next_url, prev_url = get_pagination_urls(request, limit, page, total_desticky)
        return JsonResponse({
            "count": total_desticky,
            "next": next_url,
            "previous": prev_url,
            "data": desticky
        }, status=200)
    
    # Handle pagination errors
    except ValueError:
        return JsonResponse({"error": "Invalid pagination parameters. Limit and offset must be integers."}, status=400)

# Function to get a single desticka by ID
@api_view(['GET'])
def get_desticka_by_id(request, desticka_id):
    """
    This function returns a single desticka by ID.
    """
    desticka = get_desticka(desticka_id, states=include_unpublished(request))
    if desticka:
        return JsonResponse(catalog_product_data(request, [desticka])[0], status=200)
    return JsonResponse({"error": "Desticka not found"}, status=404)

# Function to return desticky that match specific parameters
@api_view(['GET'])
def get_filtered_desticky_view(request):
    """
    This function returns desticky that match specific parameters.
    """
    try:    
        # Get parameters from request
        konkurence_value = request.GET.get("konkurence", None)
        material = request.GET.get("material", None)
        oem_cisla = request.GET.get("oem_cisla", None)
        
        # Store params to dict
        filters = {
            "konkurence": {"search_in_columns": "konkurence_a2z, konkurence_cleveland, konkurence_ebc, konkurence_ferodo, konkurence_grove, konkurence_matco, konkurence_rapco, konkurence_sbs",
                       "search_value": konkurence_value if konkurence_value else None},
            "material": [material] if material else None,
            "oem_cisla": [oem_cisla] if oem_cisla else None
        }
        
        # Get pagination parameters from request 
        limit, page = get_pagination(request)
        
        # Try to get state parameter from request
        states = include_unpublished(request)
    
        # Fetch the count and page from the same product search
        count, data = get_filtered_desticky(limit=limit, page=page, states=states, filters=filters)
        if limit == 0:
            return JsonResponse({"count": count, "data": data}, status=200)

        next_url, previous_url = get_pagination_urls(request, limit, page, count)
        return JsonResponse({
            "count": count,
            "next": next_url,
            "previous": previous_url,
            "data": data,
        }, status=200)

    except DatabaseError as error:
        logger.error("Catalog brake pad search failed", extra={"error_type": type(error).__name__})
        return JsonResponse({"error": "Failed to fetch brake pads"}, status=503)

    # Handle pagination errors
    except ValueError:
        return JsonResponse({"error": "Invalid pagination parameters. Limit and offset must be integers."}, status=400)
    
# Function to get vozidla for a specific desticka
@api_view(['GET'])
def get_vozidla_for_desticka_view(request):
    """
    This function returns vozidla for a specific desticka.
    """
    states = include_unpublished(request)
    try:
        # Get parameters from request
        desticka_id = request.GET.get("desticka_id", None)
        
        # Get pagination parameters from request
        limit, page = get_pagination(request)
        
        # If limit is set to 0 return all desticka
        if limit == 0:
            vozidla_objects = get_vozidla_for_desticka(states=states, desticka_id=desticka_id)
            vozidla = [vozidlo.to_dict() for vozidlo in vozidla_objects]
            return JsonResponse({
                "count": len(vozidla),
                "data": vozidla
            }, status=200)
        
        # Get vozidla for the desticka
        vozidla_objects = get_vozidla_for_desticka(limit=limit, page=page, states=states, desticka_id=desticka_id)
        if vozidla_objects:
            vozidla = [vozidlo.to_dict() for vozidlo in vozidla_objects]
        
            # Get filtered destickas count
            total_destickas = get_total_count_with_params("SELECT * FROM v_vozidlo_desticka",
                                                        states=states, filters={"kod": desticka_id}, vehicle_relationships=True)
            
            # Construct next and previous page URLs
            next_url, prev_url = get_pagination_urls(request, limit, page, total_destickas)
            
            return JsonResponse({
                "count": total_destickas,
                "next": next_url,
                "previous": prev_url,
                "data": vozidla
            }, status=200)
            
        return JsonResponse({"error": "No vozidla found for this desticka"}, status=404)
    
    except ValueError:
        return JsonResponse({"error": "Invalid pagination parameters."}, status=400)

# Function to update an desticka 
@api_view(["PUT"])
@permission_classes([IsAuthenticated, IsInternalUser])
def update_desticka_view(request, desticka_id):
    """Update an existing desticka as an internal catalog user."""
    return write_catalog_record(request, update_desticka, "Desticka", "desticky", product_id=desticka_id)


@api_view(["POST"])
@permission_classes([IsAuthenticated, IsInternalUser])
def create_desticka_view(request):
    """Create a new desticka as an internal catalog user."""
    return write_catalog_record(request, create_desticka, "Desticka", "desticky", id_field="desticka_id")


@api_view(["PATCH"])
@permission_classes([IsAuthenticated, IsInternalUser])
def desticka_publication_view(request, desticka_id):
    """Change the publication state of the selected desticka."""
    return publish_product(request, desticka_publication, "Desticka", "desticky", desticka_id)
