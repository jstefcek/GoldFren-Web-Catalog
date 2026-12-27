from GoldFrenAPI.Repositories.catalog_page import CatalogQuery, order_by
from GoldFrenAPI.Repositories.vehicles import PRODUCT_RELATIONS, PUBLIC_VEHICLE_IDS


PRODUCT_COLUMNS = ("kod", "cislo_dilu", "kategorie", "obrazek", "vektor", "publikovat")
COMPETITOR_COLUMNS = (
    "konkurence_sbs", "konkurence_ebc", "konkurence_ferodo", "konkurence_a2z",
    "konkurence_rapco", "konkurence_grove", "konkurence_cleveland", "konkurence_matco",
)
PRODUCT_EXTRA_COLUMNS = {
    "adaptery": ("typ", "prumer", "typ_uchyceni", "roztec_brzdic"),
    "brzdice": ("typ_uchyceni", "pocet_pistku", "popis"),
    "desticky": ("typ", "material", "oem_cisla", "obchodni_nazev", *COMPETITOR_COLUMNS),
    "hadicky": ("poznamka",),
    "prislusenstvi": ("typ", "popis", "poznamka"),
    "pumpy": ("prumer", "poznamka"),
}
PRODUCT_RANGE_FILTERS = {
    "adaptery": {"prumer": "product.prumer", "roztec": "attachment.roztec_brzdic"},
    "brzdice": {"pocet_pistku": "product.pocet_pistku"},
    "pumpy": {"prumer": "product.prumer"},
}
DISC_GRID_MEASUREMENTS = ("typ_nazev", "od", "hd", "id", "thk")
PRODUCT_GRID_FIELDS = {
    "adaptery": PRODUCT_EXTRA_COLUMNS["adaptery"],
    "brzdice": PRODUCT_EXTRA_COLUMNS["brzdice"],
    "desticky": ("material", "oem_cisla", *COMPETITOR_COLUMNS),
    "kotouce": (*DISC_GRID_MEASUREMENTS, "konkurence_braking", "konkurence_ngbrakes", "poznamka"),
    "hadicky": PRODUCT_EXTRA_COLUMNS["hadicky"],
    "pumpy": PRODUCT_EXTRA_COLUMNS["pumpy"],
    "prislusenstvi": PRODUCT_EXTRA_COLUMNS["prislusenstvi"],
}


def public_product_grid_fields(category, fitments_only):
    """Use the fields displayed by the product listing or fitment search grid."""
    if category == "kotouce" and fitments_only:
        return ("cislo_dilu", "vektor", *DISC_GRID_MEASUREMENTS, "pozice")
    fields = ("cislo_dilu", "obrazek", "vektor", *PRODUCT_GRID_FIELDS[category])
    return (*fields, "pozice") if fitments_only else fields


def news_query(*, category=None, search):
    """Return one card per published base product marked as New."""
    categories = (category,) if category else PRODUCT_RELATIONS
    selects = []
    params = []
    for name in categories:
        table, _ = PRODUCT_RELATIONS[name]
        text_filter = "AND LOCATE(%s, cislo_dilu) > 0" if search else ""
        selects.append(f"""
            SELECT CONCAT(%s, ':', kod) AS row_id, %s AS category,
                   kod, cislo_dilu, obrazek, vektor
            FROM {table}
            WHERE is_new = 1 AND publikovat = 1 {text_filter}
        """)
        params.extend((name, name))
        if search:
            params.append(search)
    # The audit event is written in the same transaction as the flag. Later
    # description or publication edits must not move a product to the top.
    products = " UNION ALL ".join(selects)
    sql = f"""
        SELECT products.*, featured.featured_at
        FROM ({products}) products
        LEFT JOIN (
            SELECT resource, record_id, MAX(occurred_at) AS featured_at
            FROM catalog_audit_event
            WHERE JSON_UNQUOTE(JSON_EXTRACT(details, '$.changes.is_new.after')) IN ('1', 'true')
              AND action IN ('created', 'updated')
            GROUP BY resource, record_id
        ) featured ON featured.resource = products.category AND featured.record_id = products.kod
    """
    return CatalogQuery(
        sql, tuple(params),
        ("row_id", "category", "kod", "cislo_dilu", "obrazek", "vektor", "featured_at"),
        "featured_at DESC, category ASC, cislo_dilu ASC, kod ASC",
    )


def matching_fitments(product, product_id_sql, states, position):
    """Build the fitment source and visibility filters used by product searches."""
    conditions = [f"link.{product} = {product_id_sql}"]
    if not states:
        conditions.append(f"link.vozidlo IN ({PUBLIC_VEHICLE_IDS})")
    if position:
        conditions.append("position.nazev_eng = %s")
    where = " AND ".join(conditions)
    return f"""
        FROM c_vozidlo_{product} link
        JOIN c_pozice position ON position.kod = link.pozice
        WHERE {where}
    """, (position,) if position else ()


def add_fitment_filter(conditions, params, product, product_id_sql, states, position):
    """Require a matching fitment, scoped to visible vehicles for public reads."""
    source, values = matching_fitments(product, product_id_sql, states, position)
    conditions.append(f"EXISTS (SELECT 1 {source})")
    params.extend(values)


def fitment_positions(product, product_id_sql, states, position):
    """Return display labels from the same authorized fitments that matched the search."""
    source, params = matching_fitments(product, product_id_sql, states, position)
    return f"""(SELECT GROUP_CONCAT(DISTINCT position.nazev_eng
                      ORDER BY position.nazev_eng SEPARATOR ', ') {source})""", params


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
    if "cislo_dilu" in filters:
        conditions.append("LOCATE(%s, product.cislo_dilu) > 0")
        params.append(filters["cislo_dilu"])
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
    if fitments_only:
        labels, values = fitment_positions(product, "product.kod", states, position)
        fields += f", {labels} AS pozice"
        columns += ("pozice",)
        params[1:1] = values
    where = " AND ".join(conditions)
    sql = f"""
        SELECT CONCAT(%s, product.kod) AS row_id, {fields}
        FROM {table} product {join}
        WHERE {where}
    """
    return CatalogQuery(sql, tuple(params), ("row_id", *columns), order_by(ordering, "kod ASC"))
