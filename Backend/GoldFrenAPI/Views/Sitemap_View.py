from xml.etree.ElementTree import Element, SubElement, tostring

from django.core.cache import cache
from django.http import HttpResponse
from django.views.decorators.cache import cache_control
from django.views.decorators.http import require_safe

from Components.MySQL import catalog_cursor
from GoldFrenAPI.Repositories.discs import DISC_LIST_QUERY
from GoldFrenAPI.Repositories.vehicles import PRODUCT_RELATIONS


CATALOG_ORIGIN = "https://catalog.goldfren.cz"
SITEMAP_MAX_AGE = 300


def build_sitemap():
    paths = ["/", "/sortiment", "/novinky", "/contact", "/cookies"]
    with catalog_cursor() as cursor:
        for category, (table, _) in PRODUCT_RELATIONS.items():
            paths.append(f"/{category}")
            cursor.execute(f"SELECT kod FROM {table} WHERE publikovat = 1 ORDER BY kod")
            paths.extend(f"/{category}/{product_id}" for (product_id,) in cursor.fetchall())
        cursor.execute(f"""
            SELECT varianta_kod
            FROM ({DISC_LIST_QUERY}) AS discs
            WHERE publikovat = 1 AND varianta_kod IS NOT NULL
            ORDER BY varianta_kod
        """)
        paths.extend(f"/kotouce/variants/{variant_id}" for (variant_id,) in cursor.fetchall())

    sitemap = Element("urlset", xmlns="http://www.sitemaps.org/schemas/sitemap/0.9")
    for path in paths:
        SubElement(SubElement(sitemap, "url"), "loc").text = CATALOG_ORIGIN + path
    return tostring(sitemap, encoding="utf-8", xml_declaration=True)


@require_safe
@cache_control(public=True, max_age=SITEMAP_MAX_AGE)
def catalog_sitemap(request):
    """List the canonical public pages and published products."""
    xml = cache.get_or_set("seo:catalog-sitemap", build_sitemap, timeout=SITEMAP_MAX_AGE)
    return HttpResponse(xml, content_type="application/xml; charset=utf-8")
