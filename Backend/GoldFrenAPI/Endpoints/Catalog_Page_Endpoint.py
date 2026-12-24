from django.urls import include, re_path

from GoldFrenAPI.urls import urlpatterns as operation_patterns
from GoldFrenAPI.Views.Catalog_Page_View import export_catalog, get_catalog_page, get_disc_detail


def listing_routes(prefix, name, resource, **filters):
    """Register a list and an export using equivalent filters and route parameters."""
    options = {"resource": resource, **filters}
    return [
        re_path(rf"^{prefix}/?$", get_catalog_page, options, name=name),
        re_path(rf"^{prefix}/export/?$", export_catalog, options, name=f"{name}_export"),
    ]


PRODUCT = r"(?P<category>adaptery|brzdice|desticky|hadicky|kotouce|prislusenstvi|pumpy)"
PRODUCT_ID = r"(?P<product_id>[0-9]+)"
VEHICLE_ID = r"(?P<vehicle_id>[0-9]+)"

# Lists use versioned queries before the shared detail, write, authentication and metrics operations.
urlpatterns = [
    *listing_routes("users", "v2_users", "users"),
    *listing_routes("vozidla", "v2_vehicles", "vozidla"),
    *listing_routes("vozidla/kategorie", "v2_vehicle_category", "vozidla"),
    *listing_routes("vozidla/filter", "v2_vehicle_search", "vozidla"),
    *listing_routes("vozidla/vyrobce", "v2_manufacturers", "vyrobci"),
    *listing_routes("sortiment", "v2_manufacturer_fitments", "sortiment", required_parameter=("vyrobce_kod", "vyrobce")),
    *listing_routes("vozidla/sortiment", "v2_vehicle_fitments", "sortiment", required_parameter=("vozidlo_kod", "vehicle_id")),
    *listing_routes(f"vozidla/{VEHICLE_ID}/sortiment/{PRODUCT}", "v2_vehicle_product_fitments", "sortiment"),
    *listing_routes(f"vozidla/sortiment/assaigned/{VEHICLE_ID}/type/{PRODUCT}", "v2_assigned_fitments", "sortiment", assigned=True),
    *listing_routes(f"vozidla/sortiment/available/{VEHICLE_ID}/type/{PRODUCT}", "v2_available_fitments", "sortiment", available=True),
    *listing_routes(f"{PRODUCT}/{PRODUCT_ID}/vozidla", "v2_product_vehicle_fitments", "sortiment"),
    *listing_routes(f"{PRODUCT}/vozidla", "v2_product_fitments", "sortiment", product_parameter=True),
    *listing_routes(f"{PRODUCT}/filter", "v2_product_search", "products", fitments_only=True),
    *listing_routes(PRODUCT, "v2_products", "products"),
    re_path(r"^kotouce/(?P<record_id>[0-9]+)/?$", get_disc_detail, name="v2_disc_detail"),
    re_path(r"^kotouce/variants/(?P<record_id>[0-9]+)/?$", get_disc_detail, {"variant": True}, name="v2_disc_variant_detail"),
    re_path(r"^", include((operation_patterns, "v2_operations"))),
]
