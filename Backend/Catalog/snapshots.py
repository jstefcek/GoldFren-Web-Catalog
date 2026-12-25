"""Data-only catalog snapshots in primary-key order."""
from datetime import date, datetime
from decimal import Decimal
import hashlib
import json

from Catalog.schema import key_columns, table_columns

BATCH_SIZE = 1000


def encode_value(value):
    if isinstance(value, datetime):
        return value.isoformat(sep=" ")
    if isinstance(value, (date, Decimal)):
        return str(value)
    raise TypeError(f"Unsupported catalog column type: {type(value).__name__}")


def encode_row(row):
    return (json.dumps(row, ensure_ascii=False, default=encode_value, separators=(",", ":")) + "\n").encode()


def file_digest(path):
    with path.open("rb") as stream:
        return hashlib.file_digest(stream, "sha256").hexdigest()


def next_id(cursor, table):
    cursor.execute(
        """
        SELECT CASE WHEN EXISTS (
            SELECT 1 FROM information_schema.COLUMNS c
            WHERE c.TABLE_SCHEMA = t.TABLE_SCHEMA AND c.TABLE_NAME = t.TABLE_NAME
              AND c.EXTRA LIKE '%%auto_increment%%'
        ) THEN t.AUTO_INCREMENT END
        FROM information_schema.TABLES t
        WHERE t.TABLE_SCHEMA = DATABASE() AND t.TABLE_NAME = %s
        """,
        (table,),
    )
    return cursor.fetchone()[0]


def rows(cursor, table, columns, keys):
    """Stream key ranges without relying on mysqlclient's buffered full-table results."""
    selection = ", ".join(f"`{column}`" for column in columns)
    order = ", ".join(f"`{key}`" for key in keys)
    key_indexes = [columns.index(key) for key in keys]
    markers = ", ".join(["%s"] * len(keys))
    where = f" WHERE ({order}) > ({markers})" if len(keys) > 1 else f" WHERE {order} > %s"
    base = f"SELECT {selection} FROM `{table}`"
    suffix = f" ORDER BY {order} LIMIT {BATCH_SIZE}"
    cursor.execute(base + suffix)
    while batch := cursor.fetchall():
        yield from batch
        if len(batch) < BATCH_SIZE:
            return
        cursor.execute(base + where + suffix, tuple(batch[-1][index] for index in key_indexes))


def table_snapshot(cursor, table, output=None, *, columns=None):
    if columns is None:
        columns = table_columns(cursor, table)
    keys = key_columns(cursor, table)
    if not keys:
        raise ValueError(f"{table} has no primary key.")
    digest = hashlib.sha256()
    count = 0
    for row in rows(cursor, table, columns, keys):
        data = encode_row(row)
        digest.update(data)
        if output is not None:
            output.write(data)
        count += 1
    return {
        "columns": columns, "keys": keys, "count": count,
        "sha256": digest.hexdigest(), "next_id": next_id(cursor, table),
    }
