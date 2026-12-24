from rest_framework import serializers

from GoldFrenAPI.Repositories.vehicles import PRODUCT_RELATIONS


class AssignmentSerializer(serializers.Serializer):
    """Validate the product ID and position ID for one assignment."""

    kod = serializers.IntegerField(min_value=1, max_value=2**31 - 1)
    pozice = serializers.IntegerField(min_value=1, max_value=2**31 - 1)


class AssignmentOperationsSerializer(serializers.Serializer):
    """Validate the changes for a single product category."""

    INS = AssignmentSerializer(many=True, required=False)
    DEL = AssignmentSerializer(many=True, required=False)

    def to_internal_value(self, data):
        """Reject unknown operations before parsing the assignment rows."""
        if isinstance(data, dict) and data.keys() - self.fields.keys():
            raise serializers.ValidationError("Only INS and DEL operations are supported.")
        return super().to_internal_value(data)


class VehicleAssignmentsField(serializers.DictField):
    """Validate all product assignment changes for one vehicle."""

    child = AssignmentOperationsSerializer()

    def to_internal_value(self, data):
        """Check that every submitted category maps to an assignment table."""
        if isinstance(data, dict):
            # The editor's ID always comes from authentication.
            data = {category: changes for category, changes in data.items() if category != "aktualizoval"}
            if data.keys() - PRODUCT_RELATIONS.keys():
                raise serializers.ValidationError("Unknown product category.")
        return super().to_internal_value(data)

    def run_validation(self, data=serializers.empty):
        """Require at least one assignment change for the vehicle."""
        operations = super().run_validation(data)
        if not any(items for group in operations.values() for items in group.values()):
            raise serializers.ValidationError("At least one assignment change is required.")
        return operations
