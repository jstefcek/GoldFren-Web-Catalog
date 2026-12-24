# Connector for MySQL database

# Importing required libraries
from django.db import connections

from goldfren.database import CATALOG_DB


# Function to open a cursor for the catalog database
def catalog_cursor():
    return connections[CATALOG_DB].cursor()


def fetch_records(cursor):
    columns = [column[0] for column in cursor.description]
    return tuple(dict(zip(columns, row)) for row in cursor.fetchall())
