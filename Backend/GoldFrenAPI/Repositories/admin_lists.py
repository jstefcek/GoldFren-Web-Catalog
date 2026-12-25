from Components.MySQL import catalog_cursor, fetch_records
from GoldFrenAPI.Repositories.catalog_page import CatalogQuery, grid_query, order_by
from GoldFrenAPI.Repositories.discs import disc_query
from GoldFrenAPI.Repositories.products import PRODUCT_GRID_FIELDS, product_query
from GoldFrenAPI.Repositories.vehicle_lists import manufacturers_query
from GoldFrenAPI.Repositories.vehicles import PRODUCT_RELATIONS, PUBLIC_VEHICLE_IDS


MANUFACTURER_GRID_FIELDS = ("kategorie_nazev", "nazev", "aktualizovano", "publikovat")
REPORT_FIELDS = {
    "adaptery": ("prumer", "typ_uchyceni", "roztec_brzdic AS roztec_brzdice"),
    "brzdice": ("obrazek", "vektor", "typ_uchyceni", "pocet_pistku",
                "(SELECT item.popis FROM d_brzdice item WHERE item.kod = fitment.kod) AS popis"),
    "desticky": ("material", "material AS material_text", "oem_cisla"),
    "kotouce": (
        "typ", "vnejsi_prumer", "roztecny_prumer", "vnitrni_prumer", "tloustka",
        """(SELECT MIN(variant.varianta_kod) FROM c_kotouc_varianta variant
            JOIN d_kotouce disc ON disc.kod = variant.kotouc
            WHERE disc.kod = fitment.kod
              AND CONCAT(disc.cislo_dilu, '-', variant.varianta) = fitment.cislo_dilu) AS varianta_kod""",
    ),
    "hadicky": ("poznamka",),
    "pumpy": ("obrazek", "vektor", "prumer", "poznamka"),
    "prislusenstvi": ("obrazek", "vektor", "typ_prislusenstvi AS typ",
                     "(SELECT item.popis FROM d_prislusenstvi item WHERE item.kod = fitment.kod) AS popis",
                     "(SELECT item.poznamka FROM d_prislusenstvi item WHERE item.kod = fitment.kod) AS poznamka"),
}


def admin_products_query(*, category, ordering, search, grid_filters):
    """Build the internal product grid without loading audit or material detail for every row."""
    if category == "kotouce":
        listing = disc_query(ordering="cislo_dilu", states=True, search=search)
    else:
        listing = product_query(category, ordering="cislo_dilu", states=True, search=search)
    fields = ("cislo_dilu", "obrazek", "vektor", "publikovat", *PRODUCT_GRID_FIELDS[category])
    return grid_query(listing, fields, grid_filters, ordering=order_by(ordering))


def admin_manufacturers_query(*, ordering, search, grid_filters):
    """Include update timestamps for the authenticated manufacturer grid."""
    listing = manufacturers_query(states=True, ordering="nazev", search=search, include_updated_at=True)
    return grid_query(listing, MANUFACTURER_GRID_FIELDS, grid_filters, ordering=order_by(ordering))


def manufacturer_report_query(*, category, vyrobce, ordering, search, grid_filters):
    """Page the published manufacturer report with grouped positions and its existing measurements."""
    _, product = PRODUCT_RELATIONS[category]
    fields = ("kod", "cislo_dilu", "vozidlo", "oznaceni_vozidla", "pozice", *REPORT_FIELDS[category])
    columns = tuple(field.split(" AS ")[-1] for field in fields)
    sql = f"""
        SELECT CONCAT('report:', vozidlo, ':', kod, ':', SHA2(COALESCE(cislo_dilu, ''), 256)) AS row_id, {', '.join(fields)}
        FROM v_vozidlo_{product} fitment
        WHERE publikovat = 1 AND vozidlo IN ({PUBLIC_VEHICLE_IDS} AND vehicle.vyrobce = %s)
    """
    filters = [*grid_filters, ("all", search)] if search else grid_filters
    listing = CatalogQuery(sql, (vyrobce,), ("row_id", *columns), "")
    return grid_query(listing, columns[1:], filters, ordering=order_by(ordering))


def admin_product_detail(category, record_id):
    """Return one editable base product with numeric codes and original field values."""
    table, _ = PRODUCT_RELATIONS[category]
    fields = "product.*"
    join = ""
    if category == "adaptery":
        fields += ", attachment.typ_uchyceni, attachment.roztec_brzdic"
        join = "LEFT JOIN d_adapter_attachment attachment ON attachment.adapter_kod = product.kod"
    with catalog_cursor() as cursor:
        cursor.execute(f"SELECT {fields} FROM {table} product {join} WHERE product.kod = %s", (record_id,))
        rows = fetch_records(cursor)
    if not rows:
        return None
    row = rows[0]
    row["publikovat"] = bool(row["publikovat"])
    row["is_new"] = bool(row["is_new"])
    return row
