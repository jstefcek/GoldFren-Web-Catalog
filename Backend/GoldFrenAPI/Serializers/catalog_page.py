import json

from rest_framework import serializers

from GoldFrenAPI.Authentication.Account_Queries import ACCOUNT_GRID_FIELDS
from GoldFrenAPI.Repositories.catalog_page import ordering_fields
from GoldFrenAPI.Repositories.discs import DISC_RANGES
from GoldFrenAPI.Repositories.products import PRODUCT_RANGE_FILTERS
from GoldFrenAPI.Repositories.vehicle_lists import ADMIN_VEHICLE_FIELDS, COMPATIBILITY_GRID_FIELDS
from GoldFrenAPI.Repositories.vehicles import PRODUCT_RELATIONS


class CatalogIDField(serializers.IntegerField):
    """Validate a positive ID from the catalog schema."""

    def __init__(self, **kwargs):
        super().__init__(min_value=1, max_value=2**31 - 1, **kwargs)


class CatalogPageSerializer(serializers.Serializer):
    """Validate the parameters shared by versioned list and export requests."""

    page = serializers.IntegerField(min_value=1, max_value=2**31 - 1, default=1)
    page_size = serializers.IntegerField(min_value=1, max_value=100, default=25)
    search = serializers.CharField(max_length=255, allow_blank=True, default="")


class NewsPageSerializer(CatalogPageSerializer):
    """Filter the public news feed by catalog category and part number."""

    category = serializers.ChoiceField(choices=tuple(PRODUCT_RELATIONS), required=False)


class GridFiltersField(serializers.JSONField):
    """Validate grouped substring filters for a fixed set of fields."""

    def to_internal_value(self, data):
        filters = super().to_internal_value(data)
        if isinstance(filters, str):
            try:
                filters = json.loads(filters)
            except ValueError as error:
                raise serializers.ValidationError("Expected JSON column and term pairs.") from error
        grid_fields = self.context["grid_fields"]
        if not isinstance(filters, list) or len(filters) > (len(grid_fields) + 1) * 5:
            raise serializers.ValidationError("Too many column and term pairs.")
        for pair in filters:
            if (
                not isinstance(pair, list) or len(pair) != 2
                or not isinstance(pair[0], str) or pair[0] not in ("all", *grid_fields)
                or not isinstance(pair[1], str) or not 1 <= len(pair[1].strip()) <= 255
            ):
                raise serializers.ValidationError("Invalid grid column or filter term.")
        return [(column, term.strip()) for column, term in filters]


class ProductPageSerializer(CatalogPageSerializer):
    """Validate the filters supported by the requested product category."""

    cislo_dilu = serializers.CharField(max_length=255, required=False)
    kategorie = CatalogIDField(required=False)
    pozice = serializers.CharField(max_length=255, required=False)
    grid_filters = GridFiltersField(default=list)

    def get_fields(self):
        """Add fixed sort choices and the fields that apply to this product category."""
        fields = super().get_fields()
        category = self.context["category"]
        sort = self.context["grid_fields"]
        if category == "kotouce":
            ranges = DISC_RANGES
        else:
            ranges = PRODUCT_RANGE_FILTERS.get(category, {})
            sort = (*sort, "kod")
        fields["ordering"] = serializers.ChoiceField(choices=ordering_fields(sort), default="cislo_dilu")

        for name in ranges:
            for bound in ("min", "max"):
                fields[f"{name}_{bound}"] = serializers.DecimalField(
                    max_digits=10, decimal_places=2, min_value=0, required=False,
                )
        if category in ("adaptery", "desticky", "kotouce"):
            fields["typ"] = CatalogIDField(required=False)
        elif category == "prislusenstvi":
            fields["typ"] = serializers.CharField(max_length=255, required=False)
        if category in ("adaptery", "brzdice"):
            fields["typ_uchyceni"] = serializers.CharField(max_length=10, required=False)
        if category == "desticky":
            for name in ("material", "oem_cisla", "konkurence"):
                fields[name] = serializers.CharField(max_length=255, required=False)
        return fields

    def validate(self, data):
        """Reject contradictory measurement ranges before they reach the repository."""
        for field in data:
            if field.endswith("_min"):
                maximum = data.get(f"{field[:-4]}_max")
                if maximum is not None and data[field] > maximum:
                    raise serializers.ValidationError({field: "Minimum must be at most the maximum."})
        return data


class VehiclePageSerializer(CatalogPageSerializer):
    """Validate vehicle category, manufacturer and model search parameters."""

    ordering = serializers.ChoiceField(
        choices=ordering_fields(("vyrobce", "model", "objem", "rok_od", "kod")), default="vyrobce",
    )
    kategorie = CatalogIDField(required=False)
    vyrobce = CatalogIDField(required=False)
    subkategorie = CatalogIDField(required=False)
    objem = serializers.IntegerField(min_value=0, max_value=2**31 - 1, required=False)
    model = serializers.CharField(max_length=255, required=False)
    rok_vyroby = serializers.CharField(max_length=32, required=False)


class GridPageSerializer(CatalogPageSerializer):
    """Validate grouped substring filters for a fixed set of fields."""

    grid_filters = GridFiltersField(default=list)

    def get_fields(self):
        fields = super().get_fields()
        if "ordering" not in fields:
            fields["ordering"] = serializers.ChoiceField(
                choices=ordering_fields(self.context["grid_fields"]), default=self.context["default_ordering"],
            )
        return fields


class AdminVehiclePageSerializer(GridPageSerializer):
    """Validate dashboard sorting and grouped substring filters."""

    kategorie = CatalogIDField(required=True)
    ordering = serializers.ChoiceField(choices=ordering_fields(ADMIN_VEHICLE_FIELDS), default="vyrobce")


class ManufacturerPageSerializer(CatalogPageSerializer):
    """Validate manufacturer list parameters."""

    ordering = serializers.ChoiceField(choices=ordering_fields(("nazev", "kod")), default="nazev")
    kategorie = CatalogIDField(required=False)


FITMENT_ORDERING_FIELDS = ("cislo_dilu", "vyrobce", "model", "pozice", "vozidlo")


class FitmentPageSerializer(CatalogPageSerializer):
    """Validate the filters shared by both directions of vehicle fitment searches."""

    ordering = serializers.ChoiceField(
        choices=ordering_fields(FITMENT_ORDERING_FIELDS), default="cislo_dilu",
    )
    vyrobce = CatalogIDField(required=False)
    pozice = CatalogIDField(required=False)


class CompatibilityPageSerializer(FitmentPageSerializer):
    """Allow grid filters on the displayed vehicle and grouped position labels."""

    grid_filters = GridFiltersField(default=list)
    ordering = serializers.ChoiceField(
        choices=ordering_fields(dict.fromkeys((*FITMENT_ORDERING_FIELDS, *COMPATIBILITY_GRID_FIELDS))),
        default="cislo_dilu",
    )


class UserPageSerializer(GridPageSerializer):
    """Validate account search and sorting parameters."""

    ordering = serializers.ChoiceField(
        choices=ordering_fields((*ACCOUNT_GRID_FIELDS, "email")),
        default="username",
    )
    group = serializers.CharField(max_length=150, required=False)
    is_active = serializers.BooleanField(required=False)
    include_self = serializers.BooleanField(default=False)


class ExportSelectionSerializer(serializers.Serializer):
    """Validate the stable row IDs selected across pages."""

    row_ids = serializers.ListField(
        child=serializers.RegexField(r"\A[A-Za-z0-9:_-]+\Z", max_length=128),
        allow_empty=False,
        max_length=1000,
    )
