import sqlite3

from database.db import initialize_database
from config.settings import get_settings


# Initialize database
initialize_database()

# Connect to database
database_path = get_settings().database_file
connection = sqlite3.connect(database_path)

# Check available tables
cursor = connection.cursor()

cursor.execute("""
    SELECT name
    FROM sqlite_master
    WHERE type = 'table'
""")

tables = cursor.fetchall()

print("\n========== DATABASE TABLES ==========")

for table in tables:
    print(table[0])

# Inspect execution table columns
cursor.execute("PRAGMA table_info(executions)")

columns = cursor.fetchall()

print("\n========== EXECUTION TABLE COLUMNS ==========")

for column in columns:
    print(column[1], "-", column[2])

connection.close()

print("\nDATABASE TEST COMPLETED!")