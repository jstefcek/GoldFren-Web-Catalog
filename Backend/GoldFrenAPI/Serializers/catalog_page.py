from rest_framework import serializers

from GoldFrenAPI.Repositories.catalog_page import ordering_fields
from GoldFrenAPI.Repositories.discs import DISC_ORDERING, DISC_RANGES
from GoldFrenAPI.Repositories.products import PRODUCT_RANGE_FILTERS


class CatalogIDField(serializers.IntegerField):
    """Validate a positive ID from the catalog schema."""

    def __init__(self, **kwargs):
        super().__init__(min_value=1, max_value=2**31 - 1, **kwargs)


class CatalogPageSerializer(serializers.Serializer):
    """Validate the parameters shared by versioned list and export requests."""

    page = serializers.IntegerField(min_value=1, max_value=2**31 - 1, default=1)
    page_size = serializers.IntegerField(min_value=1, max_value=100, default=25)
    search = serializers.CharField(max_length=255, allow_blank=True, default="")


class ProductPageSerializer(CatalogPageSerializer):
    """Validate the filters supported by the requested product category."""

    kategorie = CatalogIDField(required=False)
    pozice = serializers.CharField(max_length=255, required=False)

    def get_fields(self):
        """Add fixed sort choices and the fields that apply to this product category."""
        fields = super().get_fields()
        category = self.context["category"]
        sort = ["cislo_dilu", "kod"]
        if category == "kotouce":
            fields["ordering"] = serializers.ChoiceField(choices=DISC_ORDERING, default="cislo_dilu")
            ranges = DISC_RANGES
        else:
            ranges = PRODUCT_RANGE_FILTERS.get(category, {})
            sort.extend("roztec_brzdic" if name == "roztec" else name for name in ranges)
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


class ManufacturerPageSerializer(CatalogPageSerializer):
    """Validate manufacturer list parameters."""

    ordering = serializers.ChoiceField(choices=ordering_fields(("nazev", "kod")), default="nazev")
    kategorie = CatalogIDField(required=False)


class FitmentPageSerializer(CatalogPageSerializer):
    """Validate the filters shared by both directions of vehicle fitment searches."""

    ordering = serializers.ChoiceField(
        choices=ordering_fields(("cislo_dilu", "vyrobce", "model", "pozice", "vozidlo")), default="cislo_dilu",
    )
    vyrobce = CatalogIDField(required=False)
    pozice = CatalogIDField(required=False)


class UserPageSerializer(CatalogPageSerializer):
    """Validate account search and sorting parameters."""

    ordering = serializers.ChoiceField(
        choices=ordering_fields(("username", "last_name", "email", "date_joined", "last_login")),
        default="username",
    )
    group = serializers.CharField(max_length=150, required=False)
    is_active = serializers.BooleanField(required=False)


class ExportSelectionSerializer(serializers.Serializer):
    """Validate the stable row IDs selected across pages."""

    row_ids = serializers.ListField(
        child=serializers.RegexField(r"\A[A-Za-z0-9:_-]+\Z", max_length=128),
        allow_empty=False,
        max_length=1000,
    )
