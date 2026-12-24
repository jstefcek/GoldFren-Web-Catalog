# Utils function used trhoughout the project

# Imports
import logging
import os

from django.db import DatabaseError

from Components.MySQL import catalog_cursor
from GoldFrenAPI.Authentication.Auth_Permissions import has_catalog_access
from GoldFrenAPI.Repositories.vehicles import PUBLIC_VEHICLE_IDS

logger = logging.getLogger(__name__)

PAGINATION_DEFAULT_LIMIT = os.getenv("PAGINATION_DEFAULT_PAGE_SIZE", 25)

def catalog_product_data(request, products):
    """Serialize product records with audit fields available to internal users."""
    internal = has_catalog_access(request.user)
    records = [product.to_dict().copy() for product in products]
    if not internal:
        for record in records:
            record.pop("aktualizoval", None)
            record.pop("aktualizovano", None)
    return records


def get_pagination(request):
    """
    This function returns pagination parameters from the request.
    """
    # Get limit and page from request
    req_limit = request.GET.get('limit')
    req_page = request.GET.get('page', 1)
    
    # Validate and convert parameters
    limit = int(req_limit) if req_limit is not None else int(PAGINATION_DEFAULT_LIMIT)
    page = int(req_page) if req_page is not None else 1
    
    # Ensure positive values
    limit = max(0, limit)
    page = max(1, page)
    return limit, page

def get_total_count(sql_table: str, states: bool) -> int:
    """
    This function returns the total count of records in the specified SQL table.
    """
    try:
        # Execute SQL query to get the count
        with catalog_cursor() as cursor:
            # Prepare SQL query
            query = f"SELECT COUNT(*) as pocet FROM {sql_table}"
            query += " WHERE Publikovat in (0,1)" if states else " WHERE Publikovat = 1"
            
            # Execute query and fetch result
            cursor.execute(query)
            result = cursor.fetchone()
            return result[0] if result else 0
    
    except DatabaseError:
        logger.error("Catalog count query failed.")
        return 0
    
def get_total_count_with_params(
    query: str, states: bool, filters: dict = None, *, vehicle_relationships: bool = False,
) -> int:
    """
    Returns the total count of records in the specified SQL table with dynamic filters.
    """
    try:
        # Execute SQL query to get the count
        with catalog_cursor() as cursor:
            filter_condition = []
            parameters = []

            # Apply publication filter 
            filter_condition.append("publikovat in (0,1)" if states else "Publikovat = 1")
            if vehicle_relationships and not states:
                filter_condition.append(f"vozidlo IN ({PUBLIC_VEHICLE_IDS})")
            filter_condition, parameters = prepare_sql_filters(filters=filters, filter_condition=filter_condition, params=parameters)

            # Append filters to base query
            if filter_condition:
                query += " WHERE " + " AND ".join(filter_condition)
            
            # Wrap query and return count
            count_query = f"SELECT COUNT(*) as pocet FROM ({query}) AS sub"
            
            # Execute query with parameters if any
            cursor.execute(count_query, parameters)
            result = cursor.fetchone()
            return result[0] if result else 0
    
    except DatabaseError:
        logger.error("Filtered catalog count query failed.")
        return 0

def get_pagination_urls(request, limit: int, page: int, total_count: int):
    """
    This function constructs the next and previous page URLs for pagination.
    """
    query = request.GET.copy()
    query["limit"] = limit

    def page_url(number):
        """Build a link to the requested page with the current filters."""
        query["page"] = number
        return request.build_absolute_uri(f"?{query.urlencode()}")

    next_url = page_url(page + 1) if limit and page * limit < total_count else None
    prev_url = page_url(page - 1) if limit and page > 1 else None
    return next_url, prev_url


def prepare_sql_filters(filters: dict, filter_condition: list, params: list):
    """
    This function prepare sql filters based on type of instance
    """
    # Check for filters and return 
    if filters:
        for column, value in filters.items():
            # Check for tuple and then set it for minimum and maximum value
            if isinstance(value, tuple) and len(value) == 2:
                if value[0] is not None and value[1] is not None:
                    filter_condition.append(f"{column} BETWEEN %s AND %s")
                    params.extend(value)
                    
            # Check for list value and then add find is set 
            if isinstance(value, list) and len(value) > 0:
                for col_value in value:
                    filter_condition.append(f"FIND_IN_SET(REPLACE(%s, ' ', ''), REPLACE({column}, ' ', '')) > 0")
                    params.append(col_value)
                    
            # Find in multiple columns
            if isinstance(value, dict) and value["search_value"] is not None:
                filter_condition.append(f"%s IN ({value['search_in_columns']})")
                params.append(value["search_value"])
            
            # Just add column condition and param 
            else:
                if value is not None and not isinstance(value, dict) and not isinstance(value, list) and not isinstance(value, tuple):
                    filter_condition.append(f"{column} = %s")
                    params.append(value)
       
    # Return filter condition and params  
    return filter_condition, params

def change_category_label(kategorie: str):
    """Change category label to label inside DB"""
    if kategorie == "Auto":
        return "Automobily"
    elif kategorie == "Motocykl":
        return "Motocykly"
    elif kategorie == "Kolo":
        return "Jízdní kola"
    elif kategorie == "Letadlo":
        return "Letadla"
    elif kategorie in ("Motokáry", "Průmysl"):
        return kategorie
