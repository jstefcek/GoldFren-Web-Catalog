from Components.MySQL import catalog_cursor, fetch_records
from GoldFrenAPI.Repositories.catalog_page import CatalogQuery, order_by
from GoldFrenAPI.Repositories.vehicles import PRODUCT_RELATIONS, PUBLIC_VEHICLE_FILTER
from GoldFrenAPI.utils.utils import change_category_label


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
    "publikovat", "kategorie_nazev", "subkategorie_nazev", "oznaceni_vozidla", "objem", "rok_od", "rok_do",
)
COMPATIBILITY_GRID_FIELDS = (
    "vyrobce", "kategorie_nazev", "subkategorie_nazev", "oznaceni_vozidla", "objem", "rok_od", "rok_do", "pozice_nazev",
)


ADMIN_VEHICLE_FIELDS = {
    "kod": "vehicle.kod",
    "subkategorie": "subcategory.nazev",
    "vyrobce": "manufacturer.nazev",
    "model": VEHICLE_MODEL,
    "rok_od": "vehicle.rok_od",
    "rok_do": "COALESCE(vehicle.rok_do, YEAR(CURDATE()))",
    "publikovat": "COALESCE(vehicle.publikovat, 1)",
}
ADMIN_VEHICLE_SOURCE = """
    FROM d_vozidlo vehicle
    JOIN d_vyrobce manufacturer ON manufacturer.kod = vehicle.vyrobce
    LEFT JOIN c_subkategorie subcategory ON subcategory.kod = vehicle.subkategorie
"""


def admin_vehicles_query(*, kategorie, ordering, search, grid_filters):
    """Page editable vehicles using the fields displayed in the dashboard grid."""
    conditions = ["manufacturer.kategorie = %s"]
    params = [kategorie]
    if search:
        conditions.append(f"LOCATE(%s, CONCAT_WS(' ', manufacturer.nazev, {VEHICLE_MODEL})) > 0")
        params.append(search)

    # Match any term within a column group and require every column group to match.
    groups = {}
    for column, term in grid_filters:
        groups.setdefault(column, []).append(term)
    expressions = {**ADMIN_VEHICLE_FIELDS, "publikovat": "IF(COALESCE(vehicle.publikovat, 1), 'true', 'false')"}
    for column, terms in groups.items():
        fields = expressions.values() if column == "all" else (expressions[column],)
        predicates = []
        for field in fields:
            for term in terms:
                predicates.append(f"LOCATE(%s, CAST({field} AS CHAR)) > 0")
                params.append(term)
        conditions.append("(" + " OR ".join(predicates) + ")")

    fields = ", ".join(f"{expression} AS {name}" for name, expression in ADMIN_VEHICLE_FIELDS.items())
    where = " AND ".join(conditions)
    sql = f"""
        SELECT CONCAT('vozidlo:', vehicle.kod) AS row_id, {fields}
        {ADMIN_VEHICLE_SOURCE}
        WHERE {where}
    """
    return CatalogQuery(sql, tuple(params), ("row_id", *ADMIN_VEHICLE_FIELDS), order_by(ordering, "kod ASC"))


def admin_vehicle_detail(vehicle_id):
    """Return the raw vehicle fields needed by the full-record editor."""
    with catalog_cursor() as cursor:
        cursor.execute(f"""
            SELECT vehicle.kod, manufacturer.kategorie, vehicle.subkategorie,
                   vehicle.vyrobce, manufacturer.nazev AS vyrobce_label,
                   CONCAT_WS(' ', manufacturer.nazev, {VEHICLE_MODEL}) AS nazev_modelu,
                   vehicle.typ, vehicle.oznaceni, vehicle.rok_od, vehicle.rok_do,
                   vehicle.vykon, vehicle.objem, vehicle.poznamka, vehicle.aktualizovano,
                   COALESCE(vehicle.publikovat, 1) AS publikovat
            {ADMIN_VEHICLE_SOURCE}
            WHERE vehicle.kod = %s
        """, (vehicle_id,))
        rows = fetch_records(cursor)
    if not rows:
        return None
    row = rows[0]
    row["publikovat"] = bool(row["publikovat"])
    return row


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


def manufacturers_query(*, states, ordering, search, kategorie=None, include_updated_at=False, record_id=None):
    """Build a paginated manufacturer list filtered by category and publication."""
    conditions = ["1 = 1" if states else "COALESCE(manufacturer.publikovat, 1) = 1"]
    params = []
    if record_id is not None:
        conditions.append("manufacturer.kod = %s")
        params.append(record_id)
    if kategorie is not None:
        conditions.append("manufacturer.kategorie = %s")
        params.append(kategorie)
    if search:
        conditions.append("LOCATE(%s, manufacturer.nazev) > 0")
        params.append(search)
    where = " AND ".join(conditions)
    updated = ", manufacturer.aktualizovano" if include_updated_at else ""
    category_label = "category.nazev"
    if include_updated_at:
        # Match the existing dashboard category labels in filtering and sorting.
        names = ("Auto", "Motocykl", "Kolo", "Letadlo")
        cases = " WHEN %s THEN %s" * len(names)
        category_label = f"CASE category.nazev{cases} ELSE category.nazev END"
        params[:0] = [value for name in names for value in (name, change_category_label(name))]
    sql = f"""
        SELECT CONCAT('vyrobce:', manufacturer.kod) AS row_id, manufacturer.kod,
               manufacturer.kategorie, {category_label} AS kategorie_nazev, manufacturer.nazev,
               COALESCE(manufacturer.publikovat, 1) = 1 AS publikovat{updated}
        FROM d_vyrobce manufacturer
        LEFT JOIN c_kategorie category ON category.kod = manufacturer.kategorie
        WHERE {where}
    """
    columns = (*MANUFACTURER_COLUMNS, "aktualizovano") if include_updated_at else MANUFACTURER_COLUMNS
    return CatalogQuery(sql, tuple(params), columns, order_by(ordering, "kod ASC"))


def fitments_query(*, category=None, vehicle_id=None, product_id=None, available=False, group_positions=False, assignment_board=False,
                   states, ordering, search, vyrobce=None, pozice=None):
    """Build one row per vehicle, product and position for the selected relationship."""
    statements = []
    params = []
    categories = (category,) if category else PRODUCT_RELATIONS
    for key in categories:
        table, product = PRODUCT_RELATIONS[key]
        conditions = ["product.publikovat IN (0, 1)" if states else "product.publikovat = 1"]
        if not states and not assignment_board:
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
            if assignment_board:
                conditions.append("position.sortiment = product.sortiment")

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
        year_to = "COALESCE(vehicle.rok_do, YEAR(CURDATE()))" if key == "desticky" else "vehicle.rok_do"
        where = " AND ".join(conditions)
        statements.append(f"""
            SELECT CONCAT('fitment:', %s, ':', vehicle.kod, ':', product.kod, ':', position.kod) AS row_id,
                   %s AS sortiment, vehicle.kod AS vozidlo, manufacturer.nazev AS vyrobce,
                   {VEHICLE_MODEL} AS model, product.kod, product.cislo_dilu,
                   position.kod AS pozice, position.nazev_eng AS pozice_nazev,
                   (product.publikovat = 1 AND {PUBLIC_VEHICLE_FILTER}) AS publikovat,
                   category.nazev AS kategorie_nazev, vehicle_subcategory.nazev AS subkategorie_nazev,
                   CONCAT_WS(' ', manufacturer.nazev, {VEHICLE_MODEL}) AS oznaceni_vozidla,
                   vehicle.objem, vehicle.rok_od, {year_to} AS rok_do
            FROM {source}
            JOIN d_vyrobce manufacturer ON manufacturer.kod = vehicle.vyrobce
            LEFT JOIN c_subkategorie vehicle_subcategory ON vehicle_subcategory.kod = vehicle.subkategorie
            LEFT JOIN c_kategorie category ON category.kod = vehicle_subcategory.kategorie
            WHERE {where}
        """)
        params.extend(category_params)
    sql = " UNION ALL ".join(statements)
    if group_positions:
        # Keep one compatibility row per vehicle and combine its matching position labels.
        fields = ", ".join(field for field in FITMENT_COLUMNS if field not in ("row_id", "pozice", "pozice_nazev"))
        sql = f"""
            SELECT CONCAT('compatibility:', sortiment, ':', kod, ':', vozidlo) AS row_id,
                   MIN(pozice) AS pozice,
                   GROUP_CONCAT(DISTINCT pozice_nazev ORDER BY pozice_nazev SEPARATOR ', ') AS pozice_nazev,
                   {fields}
            FROM ({sql}) AS fitments
            GROUP BY {fields}
        """
    return CatalogQuery(sql, tuple(params), FITMENT_COLUMNS, order_by(ordering))
