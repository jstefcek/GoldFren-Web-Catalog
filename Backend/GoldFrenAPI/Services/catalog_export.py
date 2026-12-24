import csv
from tempfile import SpooledTemporaryFile

from django.http import FileResponse


def csv_cell(value):
    """Format a cell and protect text against interpretation as a spreadsheet formula."""
    if value is None:
        return ""
    if isinstance(value, (tuple, list)):
        value = ", ".join(str(item) for item in value)
    if isinstance(value, str) and (
        value.startswith(("\t", "\r", "\n")) or value.lstrip().startswith(("=", "+", "-", "@", "＝", "＋", "－", "＠"))
    ):
        return "'" + value
    return value


class CSVFile:
    """Write UTF-8 CSV rows to a binary file without building the CSV in memory."""

    def __init__(self, file):
        """Keep the output file used by the CSV writer."""
        self.file = file

    def write(self, text):
        """Encode and write the text supplied by csv.writer."""
        return self.file.write(text.encode("utf-8"))


def csv_download(filename, columns, rows):
    """Materialize the authorized rows before sending the download response."""
    file = SpooledTemporaryFile(max_size=1024 * 1024, mode="w+b")
    try:
        file.write(b"\xef\xbb\xbf")
        writer = csv.writer(CSVFile(file))
        writer.writerow(columns)
        for row in rows:
            writer.writerow(csv_cell(row[field]) for field in columns)
        file.seek(0)
        response = FileResponse(file, as_attachment=True, filename=f"{filename}.csv", content_type="text/csv; charset=utf-8")
        response["Cache-Control"] = "no-store"
        return response
    except Exception:
        file.close()
        raise
