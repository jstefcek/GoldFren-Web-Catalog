from django.urls import include, re_path

from GoldFrenAPI.Authentication.Auth_View import get_audit_log
from GoldFrenAPI.urls import urlpatterns as operation_patterns
from GoldFrenAPI.Views.Catalog_Page_View import (
    export_catalog, get_admin_manufacturer, get_admin_product, get_admin_vehicle, get_catalog_page, get_disc_detail,
)
from GoldFrenAPI.Views.Catalog_Write_View import set_product_news
from GoldFrenAPI.Views.Image_View import get_catalog_thumbnail
from GoldFrenAPI.Views.Vozidla_View import get_vozidlo_filtered_view, get_vozidlo_sortiment_view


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
    re_path(rf"^thumbnails/{PRODUCT}/(?P<media_type>image|vector)/(?P<filename>[\w-][\w.-]*)$",
            get_catalog_thumbnail, name="v2_catalog_thumbnail"),
    *listing_routes("users", "v2_users", "users"),
    re_path(r"^audit/?$", get_audit_log, name="v2_audit_log"),
    re_path(r"^novinky/?$", get_catalog_page, {"resource": "news"}, name="v2_product_news"),
    re_path(r"^vozidla/options/?$", get_vozidlo_filtered_view, name="v2_vehicle_options"),
    re_path(r"^vozidla/sortiment/summary/?$", get_vozidlo_sortiment_view, name="v2_vehicle_catalog_summary"),
    *listing_routes("vozidla/admin", "v2_admin_vehicles", "admin_vehicles"),
    re_path(rf"^vozidla/admin/{VEHICLE_ID}/?$", get_admin_vehicle, name="v2_admin_vehicle"),
    *listing_routes("vozidla", "v2_vehicles", "vozidla"),
    *listing_routes("vozidla/kategorie", "v2_vehicle_category", "vozidla"),
    *listing_routes("vozidla/filter", "v2_vehicle_search", "vozidla"),
    *listing_routes("vozidla/vyrobce", "v2_manufacturers", "vyrobci"),
    *listing_routes("vozidla/vyrobce/admin", "v2_admin_manufacturers", "admin_manufacturers"),
    re_path(r"^vozidla/vyrobce/admin/(?P<manufacturer_id>[0-9]+)/?$", get_admin_manufacturer, name="v2_admin_manufacturer"),
    *listing_routes("sortiment", "v2_manufacturer_fitments", "sortiment", required_parameter=("vyrobce_kod", "vyrobce")),
    *listing_routes(f"sortiment/{PRODUCT}", "v2_manufacturer_report", "manufacturer_report", required_parameter=("vyrobce_kod", "vyrobce")),
    *listing_routes("vozidla/sortiment", "v2_vehicle_fitments", "sortiment", required_parameter=("vozidlo_kod", "vehicle_id")),
    *listing_routes(f"vozidla/{VEHICLE_ID}/sortiment/{PRODUCT}", "v2_vehicle_product_fitments", "sortiment"),
    *listing_routes(f"vozidla/sortiment/assaigned/{VEHICLE_ID}/type/{PRODUCT}", "v2_assigned_fitments", "sortiment", assigned=True),
    *listing_routes(f"vozidla/sortiment/available/{VEHICLE_ID}/type/{PRODUCT}", "v2_available_fitments", "sortiment", available=True),
    *listing_routes(f"{PRODUCT}/{PRODUCT_ID}/vozidla", "v2_product_vehicle_fitments", "sortiment"),
    re_path(rf"^{PRODUCT}/{PRODUCT_ID}/compatibility/?$", get_catalog_page,
            {"resource": "sortiment", "group_positions": True}, name="v2_product_compatibility"),
    *listing_routes(f"{PRODUCT}/vozidla", "v2_product_fitments", "sortiment", product_parameter=True),
    *listing_routes(f"{PRODUCT}/filter", "v2_product_search", "products", fitments_only=True),
    re_path(rf"^{PRODUCT}/admin/{PRODUCT_ID}/news/?$", set_product_news, name="v2_set_product_news"),
    *listing_routes(f"{PRODUCT}/admin", "v2_admin_products", "admin_products"),
    re_path(rf"^{PRODUCT}/admin/{PRODUCT_ID}/?$", get_admin_product, name="v2_admin_product"),
    *listing_routes(PRODUCT, "v2_products", "products"),
    re_path(r"^kotouce/(?P<record_id>[0-9]+)/?$", get_disc_detail, name="v2_disc_detail"),
    re_path(r"^kotouce/variants/(?P<record_id>[0-9]+)/?$", get_disc_detail, {"variant": True}, name="v2_disc_variant_detail"),
    re_path(r"^", include((operation_patterns, "v2_operations"))),
]
