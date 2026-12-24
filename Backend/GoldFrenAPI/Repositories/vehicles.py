from Components.MySQL import catalog_cursor


PRODUCT_RELATIONS = {
    "adaptery": ("d_adapter", "adapter"),
    "brzdice": ("d_brzdice", "brzdic"),
    "desticky": ("d_desticka", "desticka"),
    "hadicky": ("d_hadicka", "hadicka"),
    "kotouce": ("d_kotouce", "kotouc"),
    "prislusenstvi": ("d_prislusenstvi", "prislusenstvi"),
    "pumpy": ("d_pumpa", "pumpa"),
}

PUBLIC_VEHICLE_FILTER = """
    COALESCE(vehicle.publikovat, 1) = 1 AND COALESCE(manufacturer.publikovat, 1) = 1
"""
PUBLIC_VEHICLE_IDS = f"""
    SELECT vehicle.kod
    FROM d_vozidlo vehicle
    JOIN d_vyrobce manufacturer ON manufacturer.kod = vehicle.vyrobce
    WHERE {PUBLIC_VEHICLE_FILTER}
"""


def lock_vehicle(vehicle_id):
    """Lock the parent row while its product assignments are being updated."""
    with catalog_cursor() as cursor:
        cursor.execute("SELECT kod FROM d_vozidlo WHERE kod = %s FOR UPDATE", (vehicle_id,))
        return cursor.fetchone() is not None


def remove_assignments(vehicle_id, category, assignments):
    """Delete the specified product and position assignments for a vehicle."""
    _, product = PRODUCT_RELATIONS[category]
    with catalog_cursor() as cursor:
        cursor.executemany(
            f"DELETE FROM c_vozidlo_{product} WHERE vozidlo = %s AND {product} = %s AND pozice = %s",
            [(vehicle_id, item["kod"], item["pozice"]) for item in assignments],
        )


def add_assignments(vehicle_id, category, assignments, editor_id):
    """Insert product assignments with the ID of the staff member who made the change."""
    _, product = PRODUCT_RELATIONS[category]
    with catalog_cursor() as cursor:
        cursor.executemany(
            f"""INSERT INTO c_vozidlo_{product}
                (vozidlo, {product}, pozice, aktualizovano, aktualizoval)
                VALUES (%s, %s, %s, CURRENT_TIMESTAMP(), %s)""",
            [(vehicle_id, item["kod"], item["pozice"], editor_id) for item in assignments],
        )
