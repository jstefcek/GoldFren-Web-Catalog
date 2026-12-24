from Components.MySQL import catalog_cursor, fetch_records
from GoldFrenAPI.Repositories.catalog_page import CatalogQuery, order_by
from GoldFrenAPI.Repositories.products import add_fitment_filter, add_range_filters, fitment_positions


DISC_ORDERING = ("cislo_dilu", "-cislo_dilu", "od", "-od", "thk", "-thk")
DISC_COLUMNS = (
    "row_id", "kod", "varianta_kod", "cislo_dilu", "kategorie", "typ",
    "obrazek", "vektor", "od", "hd", "id", "thk", "publikovat",
    "typ_nazev", "konkurence_braking", "konkurence_ngbrakes", "poznamka",
)
DISC_RANGES = {
    "vnejsi_prumer": "discs.od",
    "roztecny_prumer": "discs.hd",
    "vnitrni_prumer": "discs.id",
    "tloustka": "discs.thk",
}

# The base disc and each variant have their own row in the catalog listing.
DISC_LIST_QUERY = """
    SELECT CONCAT('disc:', disc.kod) AS row_id, disc.kod, NULL AS varianta_kod,
           disc.cislo_dilu, disc.kategorie, disc.typ, disc.obrazek, disc.vektor,
           disc.od, disc.hd, disc.id, disc.thk, disc.publikovat
    FROM d_kotouce disc
    UNION ALL
    SELECT CONCAT('variant:', variant.varianta_kod), disc.kod, variant.varianta_kod,
           CONCAT(disc.cislo_dilu, '-', variant.varianta), disc.kategorie, disc.typ, disc.obrazek,
           COALESCE(CONCAT(NULLIF(variant.obrazek, ''), '.svg'), disc.vektor),
           disc.od, disc.hd, disc.id, disc.thk,
           CASE WHEN COALESCE(variant.publikovat, 1) = 1 THEN disc.publikovat ELSE 0 END
    FROM c_kotouc_varianta variant
    JOIN d_kotouce disc ON disc.kod = variant.kotouc
"""


def disc_query(*, ordering, states, search, fitments_only=False, **filters):
    """Build the matching disc and variant rows for both paging and exports."""
    publication = "discs.publikovat IN (0, 1)" if states else "discs.publikovat = 1"
    conditions = [publication]
    params = []
    if search:
        conditions.append("LOCATE(%s, discs.cislo_dilu) > 0")
        params.append(search)
    if "cislo_dilu" in filters:
        conditions.append("LOCATE(%s, discs.cislo_dilu) > 0")
        params.append(filters["cislo_dilu"])
    for field in ("kategorie", "typ"):
        if field in filters:
            conditions.append(f"discs.{field} = %s")
            params.append(filters[field])
    add_range_filters(conditions, params, DISC_RANGES, filters)
    position = filters.get("pozice")
    if fitments_only or position:
        add_fitment_filter(conditions, params, "kotouc", "discs.kod", states, position)

    columns = DISC_COLUMNS
    positions = ""
    if fitments_only:
        labels, values = fitment_positions("kotouc", "discs.kod", states, position)
        positions = f", {labels} AS pozice"
        columns += ("pozice",)
        params[:0] = values
    where = " AND ".join(conditions)
    sql = f"""
        SELECT discs.*, kind.nazev AS typ_nazev, product.konkurence_braking,
               product.konkurence_ngbrakes, product.poznamka{positions}
        FROM ({DISC_LIST_QUERY}) AS discs
        JOIN d_kotouce product ON product.kod = discs.kod
        LEFT JOIN c_kotouc_typ kind ON kind.kod = discs.typ
        WHERE {where}
    """
    return CatalogQuery(sql, tuple(params), columns, order_by(ordering, "kod ASC, varianta_kod ASC"))


def disc_detail(record_id, *, variant, states):
    """Fetch full details for exactly one base disc or variant."""
    identity = "listing.varianta_kod = %s" if variant else "listing.kod = %s AND listing.varianta_kod IS NULL"
    visibility = "listing.publikovat IN (0, 1)" if states else "listing.publikovat = 1"
    with catalog_cursor() as cursor:
        cursor.execute(f"""
            SELECT listing.*, assortment.nazev AS sortiment, category.nazev AS kategorie_nazev, kind.nazev AS typ_nazev,
                   product.konkurence_braking, product.konkurence_ngbrakes, product.poznamka,
                   product.aktualizoval, product.aktualizovano
            FROM ({DISC_LIST_QUERY}) listing
            JOIN d_kotouce product ON product.kod = listing.kod
            LEFT JOIN c_sortiment assortment ON assortment.kod = product.sortiment
            LEFT JOIN c_kategorie category ON category.kod = listing.kategorie
            LEFT JOIN c_kotouc_typ kind ON kind.kod = listing.typ
            WHERE {identity} AND {visibility}
        """, (record_id,))
        rows = fetch_records(cursor)
    return rows[0] if rows else None
