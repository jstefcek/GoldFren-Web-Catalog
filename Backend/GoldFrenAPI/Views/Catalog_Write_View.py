from collections.abc import Mapping
import logging

from django.db import DatabaseError, transaction
from django.http import JsonResponse
from rest_framework import serializers
from rest_framework.exceptions import ValidationError

from GoldFrenAPI.Services.catalog_audit import catalog_snapshot, field_changes, record_catalog_event
from goldfren.database import CATALOG_DB


logger = logging.getLogger(__name__)


def catalog_write_data(request):
    """Read an object payload and record the authenticated editor."""
    if not isinstance(request.data, Mapping):
        raise ValidationError({"data": "Expected an object."})
    data = request.data.dict() if hasattr(request.data, "dict") else dict(request.data)
    data["aktualizoval"] = request.user.pk
    return data


def write_catalog_record(request, action, label, resource, *, product_id=None, id_field=None):
    """Run the existing product operation with common request and response handling."""
    data = catalog_write_data(request)
    for field in ("publikovat", "is_new"):
        if field in data:
            try:
                data[field] = serializers.BooleanField().run_validation(data[field])
            except ValidationError as error:
                raise ValidationError({field: error.detail}) from error
    try:
        with transaction.atomic(using=CATALOG_DB):
            creating = product_id is None
            before = {} if creating else catalog_snapshot(resource, product_id, lock=True)
            result = action(data) if creating else action(product_id, data)
            if result:
                record_id = result if creating else product_id
                after = catalog_snapshot(resource, record_id)
                record_catalog_event(
                    request.user.pk, "created" if creating else "updated", resource, record_id, after,
                    {"changes": field_changes(before, after)},
                )
    except DatabaseError as error:
        logger.error("Catalog write failed", extra={"error_type": type(error).__name__})
        return JsonResponse({"error": "Failed to save catalog record."}, status=500)
    except KeyError as error:
        raise ValidationError({"data": f"Missing required field {error.args[0]}."}) from error
    except TypeError as error:
        raise ValidationError({"data": "Invalid catalog field values."}) from error

    if result is None:
        return JsonResponse({"error": "Failed to save catalog record."}, status=500)
    if result is False:
        return JsonResponse({"error": "Catalog record not found."}, status=404)
    if product_id is None:
        return JsonResponse({"message": f"{label} created successfully", "id": result, id_field: result}, status=201)
    return JsonResponse({"message": f"{label} updated successfully"})


def publish_product(request, action, label, resource, product_id):
    """Validate the publication flag and apply it as the authenticated editor."""
    try:
        published = serializers.BooleanField().run_validation(request.query_params.get("pbl"))
    except ValidationError as error:
        raise ValidationError({"pbl": "Expected a publication value of true or false."}) from error
    try:
        with transaction.atomic(using=CATALOG_DB):
            before = catalog_snapshot(resource, product_id, lock=True)
            result = action(product_id, published, request.user.pk)
            if result:
                after = catalog_snapshot(resource, product_id)
                record_catalog_event(
                    request.user.pk, "published" if published else "unpublished", resource, product_id, after,
                    {"changes": field_changes({"publikovat": before.get("publikovat")}, {"publikovat": after.get("publikovat")})},
                )
    except DatabaseError as error:
        logger.error("Catalog publication failed", extra={"error_type": type(error).__name__})
        return JsonResponse({"error": "Failed to update publication state."}, status=500)
    if result is None:
        return JsonResponse({"error": "Failed to update publication state."}, status=500)
    if result is False:
        return JsonResponse({"error": "Catalog record not found."}, status=404)
    return JsonResponse({"message": f"{label} kod - {product_id} - publication state updated successfully"})
