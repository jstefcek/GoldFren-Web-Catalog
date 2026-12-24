from GoldFrenAPI.Repositories.catalog_page import CatalogQuery, order_by
from GoldFrenAPI.Repositories.vehicles import PRODUCT_RELATIONS, PUBLIC_VEHICLE_FILTER


VEHICLE_MODEL = """
    TRIM(COALESCE(CONCAT(vehicle.typ, ' ',
        IF(vehicle.objem IS NULL, '', CONCAT(vehicle.objem, ' ')),
        COALESCE(vehicle.oznaceni, '')), vehicle.oznaceni))
"""
VEHICLE_YEARS = "COALESCE(CONCAT(vehicle.rok_od, ' - ', COALESCE(vehicle.rok_do, YEAR(CURDATE()))), 'Not specified')"
VEHICLE_COLUMNS = (
    "row_id", "kod", "kategorie", "kategorie_nazev", "subkategorie", "vyrobce_kod",
    "vyrobce", "model", "typ", "oznaceni", "objem", "rok_od", "rok_do", "rok_vyroby", "vykon", "publikovat",
)
MANUFACTURER_COLUMNS = ("row_id", "kod", "kategorie", "kategorie_nazev", "nazev", "publikovat")
FITMENT_COLUMNS = (
    "row_id", "sortiment", "vozidlo", "vyrobce", "model", "kod", "cislo_dilu", "pozice", "pozice_nazev",
    "publikovat",
)


def vehicles_query(*, states, ordering, search, **filters):
    """Build the vehicle category and manufacturer search from the catalog tables."""
    conditions = ["1 = 1" if states else PUBLIC_VEHICLE_FILTER]
    params = []
    for field, column in (
        ("kategorie", "manufacturer.kategorie"), ("vyrobce", "vehicle.vyrobce"),
        ("subkategorie", "vehicle.subkategorie"), ("objem", "vehicle.objem"),
        ("model", VEHICLE_MODEL), ("rok_vyroby", VEHICLE_YEARS),
    ):
        if field in filters:
            conditions.append(f"{column} = %s")
            params.append(filters[field])
    if search:
        conditions.append(f"LOCATE(%s, CONCAT_WS(' ', manufacturer.nazev, {VEHICLE_MODEL})) > 0")
        params.append(search)
    where = " AND ".join(conditions)
    sql = f"""
        SELECT CONCAT('vozidlo:', vehicle.kod) AS row_id, vehicle.kod,
               manufacturer.kategorie, category.nazev AS kategorie_nazev,
               vehicle.subkategorie, vehicle.vyrobce AS vyrobce_kod, manufacturer.nazev AS vyrobce,
               {VEHICLE_MODEL} AS model, vehicle.typ, vehicle.oznaceni, vehicle.objem, vehicle.rok_od,
               COALESCE(vehicle.rok_do, YEAR(CURDATE())) AS rok_do, {VEHICLE_YEARS} AS rok_vyroby,
               vehicle.vykon, ({PUBLIC_VEHICLE_FILTER}) AS publikovat
        FROM d_vozidlo vehicle
        JOIN d_vyrobce manufacturer ON manufacturer.kod = vehicle.vyrobce
        LEFT JOIN c_kategorie category ON category.kod = manufacturer.kategorie
        WHERE {where}
    """
    return CatalogQuery(sql, tuple(params), VEHICLE_COLUMNS, order_by(ordering, "kod ASC"))


def manufacturers_query(*, states, ordering, search, kategorie=None):
    """Build a paginated manufacturer list filtered by category and publication."""
    conditions = ["1 = 1" if states else "COALESCE(manufacturer.publikovat, 1) = 1"]
    params = []
    if kategorie is not None:
        conditions.append("manufacturer.kategorie = %s")
        params.append(kategorie)
    if search:
        conditions.append("LOCATE(%s, manufacturer.nazev) > 0")
        params.append(search)
    where = " AND ".join(conditions)
    sql = f"""
        SELECT CONCAT('vyrobce:', manufacturer.kod) AS row_id, manufacturer.kod,
               manufacturer.kategorie, category.nazev AS kategorie_nazev, manufacturer.nazev,
               COALESCE(manufacturer.publikovat, 1) = 1 AS publikovat
        FROM d_vyrobce manufacturer
        LEFT JOIN c_kategorie category ON category.kod = manufacturer.kategorie
        WHERE {where}
    """
    return CatalogQuery(sql, tuple(params), MANUFACTURER_COLUMNS, order_by(ordering, "kod ASC"))


def fitments_query(*, category=None, vehicle_id=None, product_id=None, available=False,
                   states, ordering, search, vyrobce=None, pozice=None):
    """Build one row per vehicle, product and position for the selected relationship."""
    statements = []
    params = []
    categories = (category,) if category else PRODUCT_RELATIONS
    for key in categories:
        table, product = PRODUCT_RELATIONS[key]
        conditions = ["product.publikovat IN (0, 1)" if states else "product.publikovat = 1"]
        if not states:
            conditions.append(PUBLIC_VEHICLE_FILTER)
        category_params = [key, key]

        if available:
            source = f"""
                {table} product
                JOIN c_pozice position ON position.sortiment = product.sortiment
                JOIN d_vozidlo vehicle ON vehicle.kod = %s
                JOIN c_subkategorie subcategory ON subcategory.kod = vehicle.subkategorie
            """
            category_params.append(vehicle_id)
            conditions.extend((
                "(product.kategorie IS NULL OR product.kategorie = subcategory.kategorie)",
                f"""NOT EXISTS (SELECT 1 FROM c_vozidlo_{product} assignment
                                WHERE assignment.vozidlo = vehicle.kod AND assignment.{product} = product.kod
                                  AND assignment.pozice = position.kod)""",
            ))
        else:
            source = f"""
                c_vozidlo_{product} assignment
                JOIN {table} product ON product.kod = assignment.{product}
                JOIN c_pozice position ON position.kod = assignment.pozice
                JOIN d_vozidlo vehicle ON vehicle.kod = assignment.vozidlo
            """
            if vehicle_id is not None:
                conditions.append("assignment.vozidlo = %s")
                category_params.append(vehicle_id)

        for column, value in (("product.kod", product_id), ("vehicle.vyrobce", vyrobce), ("position.kod", pozice)):
            if value is not None:
                conditions.append(f"{column} = %s")
                category_params.append(value)
        if search:
            conditions.append(f"""
                LOCATE(%s, CONCAT_WS(' ', product.cislo_dilu, manufacturer.nazev,
                                     {VEHICLE_MODEL}, position.nazev_eng)) > 0
            """)
            category_params.append(search)
        where = " AND ".join(conditions)
        statements.append(f"""
            SELECT CONCAT('fitment:', %s, ':', vehicle.kod, ':', product.kod, ':', position.kod) AS row_id,
                   %s AS sortiment, vehicle.kod AS vozidlo, manufacturer.nazev AS vyrobce,
                   {VEHICLE_MODEL} AS model, product.kod, product.cislo_dilu,
                   position.kod AS pozice, position.nazev_eng AS pozice_nazev,
                   (product.publikovat = 1 AND {PUBLIC_VEHICLE_FILTER}) AS publikovat
            FROM {source}
            JOIN d_vyrobce manufacturer ON manufacturer.kod = vehicle.vyrobce
            WHERE {where}
        """)
        params.extend(category_params)
    return CatalogQuery(" UNION ALL ".join(statements), tuple(params), FITMENT_COLUMNS, order_by(ordering))
