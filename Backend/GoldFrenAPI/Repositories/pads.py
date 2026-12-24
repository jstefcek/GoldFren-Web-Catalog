from Components.MySQL import catalog_cursor, fetch_records
from GoldFrenAPI.Repositories.vehicles import PUBLIC_VEHICLE_FILTER
from GoldFrenAPI.utils.utils import prepare_sql_filters


PAD_ASSIGNMENTS = """
    c_vozidlo_desticka assignment
    JOIN c_pozice position ON position.kod = assignment.pozice
    JOIN d_vozidlo vehicle ON vehicle.kod = assignment.vozidlo
    JOIN d_vyrobce manufacturer ON manufacturer.kod = vehicle.vyrobce
    JOIN c_subkategorie subcategory ON subcategory.kod = vehicle.subkategorie
    JOIN c_kategorie category ON category.kod = subcategory.kategorie
"""
PAD_FIELDS = """
    pad.kod, pad.cislo_dilu, pad.obrazek, pad.vektor, pad.material,
    pad.konkurence_sbs, pad.konkurence_ebc, pad.konkurence_ferodo, pad.konkurence_a2z,
    pad.konkurence_rapco, pad.konkurence_grove, pad.konkurence_cleveland, pad.konkurence_matco,
    pad.oem_cisla
"""


def get_pad_search(filters, states, limit, page):
    """Fetch matching pads and aggregate fitment positions only for the selected products."""
    visibility = "1 = 1" if states else PUBLIC_VEHICLE_FILTER
    publication = "pad.publikovat IN (0, 1)" if states else "pad.publikovat = 1"
    conditions, params = prepare_sql_filters(filters, [publication], [])

    # Check for matching fitments using the product key without grouping the relationship view.
    conditions.append(f"""
        EXISTS (SELECT 1 FROM {PAD_ASSIGNMENTS}
                WHERE assignment.desticka = pad.kod AND {visibility})
    """)
    matching_pads = "FROM v_desticka_detail pad WHERE " + " AND ".join(conditions)
    params = tuple(params)

    with catalog_cursor() as cursor:
        if limit:
            cursor.execute(f"SELECT COUNT(*) {matching_pads}", params)
            count = cursor.fetchone()[0]
            offset = (page - 1) * limit
            if offset >= count:
                return count, ()
            page_limit = "LIMIT %s OFFSET %s"
            params = (*params, limit, offset)
        else:
            page_limit = ""

        # Preserve the vehicle position labels returned by the existing search.
        cursor.execute(f"""
            WITH selected_pads AS (
                SELECT {PAD_FIELDS}
                {matching_pads}
                ORDER BY pad.cislo_dilu ASC, pad.kod ASC
                {page_limit}
            ), vehicle_positions AS (
                SELECT assignment.desticka, assignment.vozidlo,
                       GROUP_CONCAT(DISTINCT position.nazev_eng ORDER BY position.nazev_eng SEPARATOR ', ') AS pozice
                FROM selected_pads pad
                JOIN ({PAD_ASSIGNMENTS}) ON assignment.desticka = pad.kod
                WHERE {visibility}
                GROUP BY assignment.desticka, assignment.vozidlo
            ), pad_positions AS (
                SELECT desticka, GROUP_CONCAT(DISTINCT pozice ORDER BY pozice SEPARATOR ', ') AS pozice
                FROM vehicle_positions GROUP BY desticka
            )
            SELECT pad.*, positions.pozice
            FROM selected_pads pad
            JOIN pad_positions positions ON positions.desticka = pad.kod
            ORDER BY pad.cislo_dilu ASC, pad.kod ASC
        """, params)
        records = fetch_records(cursor)
    return count if limit else len(records), records
