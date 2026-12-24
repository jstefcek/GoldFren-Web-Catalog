# Service utility functions for the GoldFrenAPI

# Imports
import logging

from django.db import DatabaseError

from Components.MySQL import catalog_cursor, fetch_records

logger = logging.getLogger(__name__)


def set_publication_state(sql_table: str, publikovat: int, item_id: int):
    """
    Function to change the publication state of an item in the database.
    """
    return execute_update(
        f"UPDATE {sql_table} SET publikovat = %s WHERE kod = %s",
        (publikovat, item_id),
    )


def get_all_items(sql_view: str, limit: int = None, page: int = None, states: bool = False):
    """
    Function to get all items from the database.
    """
    publication = "Publikovat in (0,1)" if states else "Publikovat = 1"
    return get_records(f"SELECT * FROM {sql_view} WHERE {publication}", limit=limit, page=page)


def get_item_by_id(sql_view: str, item_id: int):
    """
    Function to get a single item by ID.
    """
    try:
        with catalog_cursor() as cursor:
            cursor.execute(f"SELECT * FROM {sql_view} WHERE kod = %s AND Publikovat = 1", (item_id,))
            record = cursor.fetchone()
            return dict(zip((column[0] for column in cursor.description), record)) if record else None
    except DatabaseError:
        logger.error("Catalog detail query failed.")


def execute_update(sql_query: str, params: tuple):
    """
    Function to execute an update query.
    """
    try:
        with catalog_cursor() as cursor:
            cursor.execute(sql_query, params)
            return True
    except DatabaseError:
        logger.error("Catalog update failed.")


def insert_record(sql_query: str, params: tuple, return_id: bool = False):
    """
    Function to insert a record into the database.
    """
    try:
        with catalog_cursor() as cursor:
            cursor.execute(sql_query, params)
            if return_id:
                return cursor.lastrowid
    except DatabaseError:
        logger.error("Catalog insert failed.")


def get_filtered_records(sql_query: str, params: list):
    """
    Function to get filtered records from the database.
    """
    return get_records(sql_query, params)


def get_records(sql_query: str, params: list = None, limit: int = None, page: int = None):
    """
    Executes a fully provided SQL query with optional pagination (LIMIT/OFFSET).

    Args:
        sql_query (str): SQL query.
        params (list, optional): SQL parameters.
        limit (int, optional): Number of records to fetch.
        page (int, optional): Page number for pagination (starts from 1).

    Returns:
        tuple: Result records as dictionaries, or None if the query failed.
    """
    if limit is not None and page is not None:
        sql_query += " LIMIT %s OFFSET %s"
        params = (*tuple(params or ()), limit, max(0, page - 1) * limit)
    try:
        with catalog_cursor() as cursor:
            cursor.execute(sql_query, params or None)
            return fetch_records(cursor)
    except DatabaseError:
        logger.error("Catalog query failed.")
