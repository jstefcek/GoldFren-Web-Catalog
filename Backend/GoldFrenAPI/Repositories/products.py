from GoldFrenAPI.Repositories.catalog_page import CatalogQuery, order_by
from GoldFrenAPI.Repositories.vehicles import PRODUCT_RELATIONS, PUBLIC_VEHICLE_IDS


PRODUCT_COLUMNS = ("kod", "cislo_dilu", "kategorie", "obrazek", "vektor", "publikovat")
PRODUCT_EXTRA_COLUMNS = {
    "adaptery": ("typ", "prumer", "typ_uchyceni", "roztec_brzdic"),
    "brzdice": ("typ_uchyceni", "pocet_pistku"),
    "desticky": ("typ", "material", "oem_cisla", "obchodni_nazev"),
    "hadicky": (),
    "prislusenstvi": ("typ",),
    "pumpy": ("prumer",),
}
PRODUCT_RANGE_FILTERS = {
    "adaptery": {"prumer": "product.prumer", "roztec": "attachment.roztec_brzdic"},
    "brzdice": {"pocet_pistku": "product.pocet_pistku"},
    "pumpy": {"prumer": "product.prumer"},
}
COMPETITOR_COLUMNS = (
    "konkurence_sbs", "konkurence_ebc", "konkurence_ferodo", "konkurence_a2z",
    "konkurence_rapco", "konkurence_grove", "konkurence_cleveland", "konkurence_matco",
)


def add_fitment_filter(conditions, params, product, product_id_sql, states, position):
    """Require a matching fitment, scoped to visible vehicles for public reads."""
    fitment = [f"link.{product} = {product_id_sql}"]
    if not states:
        fitment.append(f"link.vozidlo IN ({PUBLIC_VEHICLE_IDS})")
    if position:
        fitment.append("position.nazev_eng = %s")
        params.append(position)
    where = " AND ".join(fitment)
    conditions.append(f"""
        EXISTS (SELECT 1 FROM c_vozidlo_{product} link
                JOIN c_pozice position ON position.kod = link.pozice
                WHERE {where})
    """)


def add_range_filters(conditions, params, columns, filters):
    """Apply one-sided or two-sided numeric bounds to the selected columns."""
    for name, column in columns.items():
        minimum, maximum = filters.get(f"{name}_min"), filters.get(f"{name}_max")
        if minimum is not None:
            conditions.append(f"{column} >= %s")
            params.append(minimum)
        if maximum is not None:
            conditions.append(f"{column} <= %s")
            params.append(maximum)


def product_query(category, *, states, ordering, search, fitments_only=False, **filters):
    """Build a lightweight product search with one row per matching product."""
    table, product = PRODUCT_RELATIONS[category]
    columns = PRODUCT_COLUMNS + PRODUCT_EXTRA_COLUMNS[category]
    attachment_columns = {"typ_uchyceni", "roztec_brzdic"} if category == "adaptery" else set()
    fields = ", ".join(
        f"{'attachment' if field in attachment_columns else 'product'}.{field}" for field in columns
    )
    join = ""
    if category == "adaptery":
        join = "LEFT JOIN d_adapter_attachment attachment ON attachment.adapter_kod = product.kod"

    params = [f"{category}:"]
    conditions = ["product.publikovat IN (0, 1)" if states else "product.publikovat = 1"]
    if search:
        if category == "desticky":
            conditions.append("LOCATE(%s, CONCAT_WS(' ', product.cislo_dilu, product.obchodni_nazev)) > 0")
        else:
            conditions.append("LOCATE(%s, product.cislo_dilu) > 0")
        params.append(search)
    for field in ("kategorie", "typ"):
        if field in filters:
            conditions.append(f"product.{field} = %s")
            params.append(filters[field])
    if "typ_uchyceni" in filters:
        table_alias = "attachment" if category == "adaptery" else "product"
        conditions.append(f"{table_alias}.typ_uchyceni = %s")
        params.append(filters["typ_uchyceni"])
    for field in ("material", "oem_cisla"):
        if field in filters:
            conditions.append(f"FIND_IN_SET(REPLACE(%s, ' ', ''), REPLACE(product.{field}, ' ', '')) > 0")
            params.append(filters[field])
    if "konkurence" in filters:
        competitor_fields = ", ".join(f"product.{field}" for field in COMPETITOR_COLUMNS)
        conditions.append(f"%s IN ({competitor_fields})")
        params.append(filters["konkurence"])

    add_range_filters(conditions, params, PRODUCT_RANGE_FILTERS.get(category, {}), filters)
    position = filters.get("pozice")
    if fitments_only or position:
        add_fitment_filter(conditions, params, product, "product.kod", states, position)
    where = " AND ".join(conditions)
    sql = f"""
        SELECT CONCAT(%s, product.kod) AS row_id, {fields}
        FROM {table} product {join}
        WHERE {where}
    """
    return CatalogQuery(sql, tuple(params), ("row_id", *columns), order_by(ordering, "kod ASC"))
