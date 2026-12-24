from dataclasses import dataclass

from Components.MySQL import catalog_cursor, fetch_records


def ordering_fields(fields):
    """Build the public ascending and descending choices for a fixed set of fields."""
    return tuple(value for field in fields for value in (field, f"-{field}"))


def order_by(value, tie_breaker="row_id ASC"):
    """Build a SQL order clause from a field already validated by the listing serializer."""
    field = value.removeprefix("-")
    direction = "DESC" if value.startswith("-") else "ASC"
    return f"{field} {direction}, {tie_breaker}"


def group_grid_filters(filters):
    """Keep terms within a column alternatives to one another."""
    grouped = {}
    for column, term in filters:
        grouped.setdefault(column, []).append(term)
    return grouped


def catalog_rows(rows):
    """Convert publication flags to the boolean representation used by the API."""
    for row in rows:
        if "publikovat" in row:
            row["publikovat"] = bool(row["publikovat"])
        yield row


@dataclass(frozen=True)
class CatalogQuery:
    """Hold the SQL and parameters shared by a catalog list and its exports."""

    sql: str
    params: tuple
    columns: tuple
    ordering: str

    def page(self, number, size):
        """Read a page and its filtered total from one database statement."""
        with catalog_cursor() as cursor:
            cursor.execute(f"""
                WITH matching AS ({self.sql}), selected AS (
                    SELECT * FROM matching ORDER BY {self.ordering} LIMIT %s OFFSET %s
                )
                SELECT selected.*, totals.total_count
                FROM (SELECT COUNT(*) AS total_count FROM matching) totals
                LEFT JOIN selected ON TRUE
                ORDER BY {self.ordering}
            """, (*self.params, size, (number - 1) * size))
            rows = fetch_records(cursor)
        count = rows[0]["total_count"]
        if rows[0]["row_id"] is None:
            return count, ()
        for row in rows:
            row.pop("total_count")
        return count, tuple(catalog_rows(rows))

    def export_rows(self, row_ids=None):
        """Read matching rows in export order, optionally limited to a validated selection."""
        sql = f"SELECT * FROM ({self.sql}) AS matching"
        params = self.params
        if row_ids is not None:
            sql += " WHERE row_id IN (" + ", ".join(["%s"] * len(row_ids)) + ")"
            params = (*params, *row_ids)
        sql += f" ORDER BY {self.ordering}"

        with catalog_cursor() as cursor:
            cursor.execute(sql, params)
            columns = tuple(column[0] for column in cursor.description)
            while batch := cursor.fetchmany(500):
                yield from catalog_rows(dict(zip(columns, row)) for row in batch)
