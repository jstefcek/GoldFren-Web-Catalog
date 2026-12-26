# Adapter RestAPI view definiton

# Imports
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
from GoldFrenAPI.Services.Prislusenstvi_Service import (
    get_prislusenstvi as get_all_prislusenstvi,
    get_one_prislusenstvi,
    update_prislusenstvi,
    create_prislusenstvi,
    prislusenstvi_publication,
    get_filtered_prislusenstvi,
    get_vozidla_for_prislusenstvi
)

# Function to get all prislusenstvi
@api_view(['GET'])
def get_prislusenstvi(request):
    """
    This function will return all prislusenstvi from the database with optional pagination.
    """
    try:
        # Get pagination parameters from request
        limit, page = get_pagination(request)
        
        # Try to get state parameter from request
        states = include_unpublished(request)
    
        # If limit is set to 0 return all prislusenstvi
        if limit == 0:
            prislusenstvi_objects = get_all_prislusenstvi(states=states)
            if prislusenstvi_objects:
                prislusenstvi = catalog_product_data(request, prislusenstvi_objects)
                return JsonResponse({
                    "count": len(prislusenstvi),
                    "data": prislusenstvi
                }, status=200)
        
        # Get prislusenstvi count
        total_prislusenstvi = get_total_count("d_prislusenstvi", states=states)
        
        # If limit is set to a number, return paginated prislusenstvi
        prislusenstvi_objects = get_all_prislusenstvi(limit=limit, page=page, states=states)
        prislusenstvi = catalog_product_data(request, prislusenstvi_objects)
        
        # Construct next and previous page URLs
        next_url, prev_url = get_pagination_urls(request, limit, page, total_prislusenstvi)
        
        return JsonResponse({
            "count": total_prislusenstvi,
            "next": next_url,
            "previous": prev_url,
            "data": prislusenstvi
        }, status=200)

    # Handle pagination errors
    except ValueError:
        return JsonResponse({"error": "Invalid pagination parameters. Limit and offset must be integers."}, status=400)

# Function to get a single prislusenstvi by ID
@api_view(['GET'])
def get_prislusenstvi_by_id(request, prislusenstvi_id):
    """
    This function returns a single prislusenstvi by ID.
    """
    prislusenstvi = get_one_prislusenstvi(prislusenstvi_id, states=include_unpublished(request))
    if prislusenstvi:
        return JsonResponse(catalog_product_data(request, [prislusenstvi])[0], status=200)
    return JsonResponse({"error": "Prislusenstvi not found"}, status=404)

# Function to return prislusenstvi that match specific parameters
@api_view(['GET'])
def get_filtered_prislusenstvi_view(request):
    """
    This function returns prislusenstvi that match specific parameters.
    """
    try:    
        # Get parameters from request
        typ = request.GET.get("typ", None)
        
        # Store params to dict
        filters = {
            "typ": typ
        }
        
        # Get pagination parameters from request 
        limit, page = get_pagination(request)
        
        # Try to get state parameter from request
        states = include_unpublished(request)
    
        # If limit is set to 0 return all prislusenstvi
        if limit == 0:
            prislusenstvi_objects = get_filtered_prislusenstvi(states=states, filters=filters)
            if prislusenstvi_objects:
                all_prislusenstvi = [prislusenstvi for prislusenstvi in prislusenstvi_objects]
                return JsonResponse({
                    "count": len(all_prislusenstvi),
                    "data": all_prislusenstvi
                }, status=200)
        
        # If limit is set to a number, return paginated prislusenstvi
        prislusenstvi_objects = get_filtered_prislusenstvi(limit=limit, page=page, states=states, filters=filters)
        if prislusenstvi_objects:
            all_prislusenstvi = [prislusenstvi for prislusenstvi in prislusenstvi_objects]
            
            # Count the same catalog products returned by the filtered detail view
            total_prislusenstvi = get_total_count_with_params(
                "SELECT kod FROM v_prislusenstvi_detail", states=states, filters=filters,
            )

            # Construct next and previous page URLs
            next_url, prev_url = get_pagination_urls(request, limit, page, total_prislusenstvi)
            return JsonResponse({
                "count": total_prislusenstvi,
                "next": next_url,
                "previous": prev_url,
                "data": all_prislusenstvi
            }, status=200)
        else:
            return JsonResponse({"error": "No prislusenstvi has been found.."}, status=404)

    # Handle pagination errors
    except ValueError:
        return JsonResponse({"error": "Invalid pagination parameters. Limit and offset must be integers."}, status=400)

# Function to get vozidla for a specific prislusenstvi
@api_view(['GET'])
def get_vozidla_for_prislusenstvi_view(request):
    """
    This function returns vozidla for a specific prislusenstvi.
    """
    states = include_unpublished(request)
    try:
        # Get parameters from request
        prislusenstvi_id = request.GET.get("prislusenstvi_id", None)
        if not prislusenstvi_id:
            return JsonResponse({"error": "Missing prislusenstvi_id parameter"}, status=400)
        
        # Get pagination parameters from request
        limit, page = get_pagination(request)
        
        # If limit is set to 0 return all prislusenstvi
        if limit == 0:
            vozidla_objects = get_vozidla_for_prislusenstvi(states=states, prislusenstvi_id=prislusenstvi_id)
            if vozidla_objects:
                vozidla = [vozidlo.to_dict() for vozidlo in vozidla_objects]
                return JsonResponse({
                    "count": len(vozidla),
                    "data": vozidla
                }, status=200)
        
        # Get vozidla for the prislusenstvi
        vozidla_objects = get_vozidla_for_prislusenstvi(limit=limit, page=page, states=states, prislusenstvi_id=prislusenstvi_id)
        if vozidla_objects:
            vozidla = [vozidlo.to_dict() for vozidlo in vozidla_objects]
        
            # Get filtered prislusenstvi count
            total_kotouce = get_total_count_with_params("SELECT * FROM v_vozidlo_prislusenstvi",
                                                        states=states, filters={"kod": prislusenstvi_id}, vehicle_relationships=True)
            
            # Construct next and previous page URLs
            next_url, prev_url = get_pagination_urls(request, limit, page, total_kotouce)
            return JsonResponse({
                "count": total_kotouce,
                "next": next_url,
                "previous": prev_url,
                "data": vozidla
            }, status=200)
            
        return JsonResponse({"error": "No vozidla found for this prislusenstvi"}, status=404)
    
    except ValueError:
        return JsonResponse({"error": "Invalid pagination parameters."}, status=400)

# Function to update an prislusenstvi
@api_view(["PUT"])
@permission_classes([IsAuthenticated, IsInternalUser])
def update_prislusenstvi_view(request, prislusenstvi_id):
    """Update an existing prislusenstvi as an internal catalog user."""
    return write_catalog_record(request, update_prislusenstvi, "Prislusenstvi", "prislusenstvi", product_id=prislusenstvi_id)


@api_view(["POST"])
@permission_classes([IsAuthenticated, IsInternalUser])
def create_prislusenstvi_view(request):
    """Create a new prislusenstvi as an internal catalog user."""
    return write_catalog_record(request, create_prislusenstvi, "Prislusenstvi", "prislusenstvi", id_field="prislusenstvi_id")


@api_view(["PATCH"])
@permission_classes([IsAuthenticated, IsInternalUser])
def prislusenstvi_publication_view(request, prislusenstvi_id):
    """Change the publication state of the selected prislusenstvi."""
    return publish_product(request, prislusenstvi_publication, "Prislusenstvi", "prislusenstvi", prislusenstvi_id)
