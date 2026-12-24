import json
from pathlib import Path, PurePosixPath

from django.conf import settings
from django.core.management.base import BaseCommand, CommandError

from Catalog.snapshots import file_digest
from Components.MySQL import catalog_cursor

PRODUCT_VIEWS = {
    "adaptery": "v_adapter_detail",
    "brzdice": "v_brzdice_detail",
    "desticky": "v_desticka_detail",
    "hadicky": "v_hadicky_detail",
    "kotouce": "v_kotouc_detail",
    "prislusenstvi": "v_prislusenstvi_detail",
    "pumpy": "v_pumpy_detail",
}


def inventory(root):
    if not root.is_dir():
        raise CommandError(f"Media directory does not exist: {root}")
    files = {}
    for path in root.rglob("*"):
        if path.is_symlink() or not (path.is_dir() or path.is_file()):
            raise CommandError(f"Media entries must be regular files or directories: {path.relative_to(root)}")
        if path.is_file():
            files[path.relative_to(root).as_posix()] = file_digest(path)
    return files


def references():
    paths, invalid = set(), set()
    with catalog_cursor() as cursor:
        for directory, view in PRODUCT_VIEWS.items():
            cursor.execute(f"SELECT DISTINCT obrazek, vektor FROM `{view}`")
            for row in cursor.fetchall():
                for kind, filename in zip(("image", "vector"), row):
                    if filename is None or filename == "":
                        continue
                    filename = str(filename)
                    relative = PurePosixPath(filename)
                    if relative.is_absolute() or ".." in relative.parts or relative.name in ("", ".") or "\\" in filename:
                        invalid.add(f"{directory}/{kind}/{filename}")
                        continue
                    paths.add((PurePosixPath(directory, kind) / relative).as_posix())
    return paths, invalid


class Command(BaseCommand):
    help = "Check copied media against catalog paths and an optional extracted source archive."
    requires_system_checks = []

    def add_arguments(self, parser):
        parser.add_argument("--target", type=Path, default=Path(settings.MEDIA_ROOT))
        parser.add_argument("--source", type=Path, help="Verified source media extracted into a directory.")
        parser.add_argument("--details", action="store_true", help="Include paths in the report. Redirect to protected storage.")

    def handle(self, *args, **options):
        target = inventory(options["target"])
        paths, invalid = references()
        missing_references = paths - target.keys()
        report = {
            "files": len(target),
            "catalog_references": len(paths),
            "missing_catalog_files": len(missing_references),
            "invalid_catalog_paths": len(invalid),
        }
        problems = {"missing_catalog_files": missing_references, "invalid_catalog_paths": invalid}
        if options["source"]:
            source = inventory(options["source"])
            report["source_files"] = len(source)
            problems.update(
                missing_from_copy=source.keys() - target.keys(),
                extra_in_copy=target.keys() - source.keys(),
                changed_in_copy={path for path in source.keys() & target.keys() if source[path] != target[path]},
            )
            report.update((key, len(values)) for key, values in problems.items())
        if options["details"]:
            report["paths"] = {key: sorted(values) for key, values in problems.items()}
        self.stdout.write(json.dumps(report, indent=2, ensure_ascii=False))
        if any(problems.values()):
            raise CommandError("Media checks found differences. Review them before cutover.")
