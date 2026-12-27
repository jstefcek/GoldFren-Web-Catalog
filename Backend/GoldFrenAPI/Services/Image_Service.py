import os
from contextlib import nullcontext
from io import BytesIO
from pathlib import Path
from tempfile import NamedTemporaryFile
from xml.etree import ElementTree

from django.conf import settings
from django.core.cache import cache
from django.db import transaction
from PIL import Image, ImageOps

from Components.MySQL import catalog_cursor
from GoldFrenAPI.Repositories.vehicles import PRODUCT_RELATIONS
from GoldFrenAPI.Services.catalog_audit import catalog_snapshot, record_catalog_event
from goldfren.database import CATALOG_DB


MAX_UPLOAD_BYTES = 10 * 1024 * 1024
MAX_IMAGE_PIXELS = 24_000_000
IMAGE_FORMATS = {".png": "PNG", ".jpg": "JPEG", ".jpeg": "JPEG"}
THUMBNAIL_SIZE = 160  # The grid displays 80 CSS pixels, including on high-density screens.
SVG_NAMESPACE = "{http://www.w3.org/2000/svg}"
STATIC_SVG_ELEMENTS = frozenset("""
    svg g defs style title desc metadata path line polyline polygon rect circle ellipse
    clipPath mask linearGradient radialGradient stop pattern symbol use text tspan
""".split())
ElementTree.register_namespace("", SVG_NAMESPACE[1:-1])


class InvalidUpload(ValueError):
    """The uploaded file or its requested catalog destination is invalid."""


def catalog_thumbnail(category, media_type, filename, *, card=False):
    """Cache one small grid preview per revision of a public catalog raster."""
    root = Path(settings.MEDIA_ROOT).resolve()
    source = root / category / media_type / filename
    image_format = IMAGE_FORMATS.get(source.suffix.lower())
    if not image_format or source.resolve() != source:
        raise FileNotFoundError
    stat = source.stat()
    size = 640 if card else THUMBNAIL_SIZE
    key = f"thumbnail:{size}:{category}:{media_type}:{filename}:{stat.st_mtime_ns}:{stat.st_size}"

    def render():
        with Image.open(source, formats=[image_format]) as image:
            if image.width * image.height > MAX_IMAGE_PIXELS:
                raise ValueError("Image dimensions are too large.")
            image.thumbnail((size, size), Image.Resampling.LANCZOS)
            preview = ImageOps.exif_transpose(image)
            output = BytesIO()
            preview.save(output, format="WEBP", quality=85)
            return output.getvalue()

    return cache.get_or_set(key, render, timeout=7 * 24 * 60 * 60)


class StaticSvgTreeBuilder(ElementTree.TreeBuilder):
    """Parse SVG drawings without accepting declared document types."""

    def doctype(self, name, pubid, system):
        """Reject DTDs before the parser reads any declared entities."""
        raise InvalidUpload("SVG document type declarations are unsupported.")


def write_svg(upload, output):
    """Validate a static SVG drawing and write it without processing instructions."""
    try:
        parser = ElementTree.XMLParser(target=StaticSvgTreeBuilder())
        tree = ElementTree.parse(upload, parser=parser)
    except ElementTree.ParseError as error:
        raise InvalidUpload("Invalid SVG file.") from error

    if tree.getroot().tag != SVG_NAMESPACE + "svg":
        raise InvalidUpload("Expected an SVG document.")

    for element in tree.iter():
        if not element.tag.startswith(SVG_NAMESPACE) or element.tag[len(SVG_NAMESPACE):] not in STATIC_SVG_ELEMENTS:
            raise InvalidUpload("Unsupported SVG element.")
        for attribute, value in element.attrib.items():
            name = attribute.rsplit("}", 1)[-1].lower()
            if name.startswith("on") or name == "base" or (name == "href" and not value.startswith("#")):
                raise InvalidUpload("Unsupported SVG attribute.")

    tree.write(output, encoding="utf-8", xml_declaration=True)


def write_raster(upload, output, image_format):
    """Decode and optimize a PNG or JPEG with a bounded pixel count."""
    try:
        with Image.open(upload, formats=[image_format]) as image:
            if image.width * image.height > MAX_IMAGE_PIXELS:
                raise InvalidUpload("Image dimensions are too large.")
            image = ImageOps.exif_transpose(image)
    except (OSError, Image.DecompressionBombError) as error:
        raise InvalidUpload("Invalid image file.") from error

    if image_format == "JPEG":
        image.convert("RGB").save(output, format=image_format, optimize=True, quality=75)
    else:
        image.save(output, format=image_format, optimize=True)


def save_image_file(sortiment, upload, file_type, component_id, *, editor_id=None):
    """Validate the catalog component and save its media to a predictable path."""
    product = PRODUCT_RELATIONS.get(sortiment)
    if product is None or file_type not in {"image", "vector"}:
        raise InvalidUpload("Invalid product category or media type.")
    if not isinstance(component_id, str) or not component_id.isascii() or not component_id.isdecimal():
        raise InvalidUpload("Invalid component ID.")
    if len(component_id) > 10 or not 1 <= int(component_id) <= 2**31 - 1:
        raise InvalidUpload("Invalid component ID.")
    component_id = int(component_id)
    if not 0 < upload.size <= MAX_UPLOAD_BYTES:
        raise InvalidUpload("File must be between 1 byte and 10 MiB.")

    extension = Path(upload.name).suffix.lower()
    is_svg = extension == ".svg" and file_type == "vector"
    if not is_svg and extension not in IMAGE_FORMATS:
        raise InvalidUpload("Unsupported file extension.")

    table, _ = product
    with catalog_cursor() as cursor:
        cursor.execute(f"SELECT 1 FROM {table} WHERE kod = %s", (component_id,))
        if cursor.fetchone() is None:
            raise InvalidUpload("Component does not exist.")

    root = Path(settings.MEDIA_ROOT).resolve()
    directory = root / sortiment / file_type
    if directory.resolve() != directory:
        raise InvalidUpload("Invalid media directory.")
    directory.mkdir(parents=True, exist_ok=True)
    name = f"{component_id}{extension}"

    # Preserve the old file until the new upload has been validated and written.
    temporary_path = None
    try:
        with NamedTemporaryFile(dir=directory, prefix=".upload-", delete=False) as output:
            temporary_path = Path(output.name)
            if is_svg:
                write_svg(upload, output)
            else:
                write_raster(upload, output, IMAGE_FORMATS[extension])
        temporary_path.chmod(0o644)
        audit_transaction = transaction.atomic(using=CATALOG_DB) if editor_id is not None else nullcontext()
        with audit_transaction:
            if editor_id is not None:
                record = catalog_snapshot(sortiment, component_id, lock=True)
                if not record:
                    raise InvalidUpload("Component does not exist.")
                record_catalog_event(editor_id, "media_uploaded", sortiment, component_id, record,
                                     {"media_type": file_type, "filename": name})
            os.replace(temporary_path, directory / name)
    finally:
        if temporary_path is not None:
            temporary_path.unlink(missing_ok=True)

    return f"{settings.MEDIA_URL}{sortiment}/{file_type}/{name}"
