import logging

from django.db import DatabaseError
from django.http import Http404, HttpResponse
from django.views.decorators.cache import cache_control
from django.views.decorators.http import require_safe
from PIL import Image
from rest_framework.parsers import MultiPartParser
from rest_framework.response import Response
from rest_framework.views import APIView

from GoldFrenAPI.Authentication.Auth_Permissions import IsInternalUser
from GoldFrenAPI.Services.Image_Service import InvalidUpload, catalog_thumbnail, save_image_file


logger = logging.getLogger(__name__)


@require_safe
@cache_control(public=True, max_age=300)
def get_catalog_thumbnail(request, category, media_type, filename):
    """Serve the grid preview independently of the paginated JSON request."""
    try:
        preview = catalog_thumbnail(category, media_type, filename, card=request.GET.get("size") == "card")
    except (OSError, ValueError, Image.DecompressionBombError) as error:
        raise Http404 from error
    return HttpResponse(preview, content_type="image/webp")


class ImageUploadView(APIView):
    """Allow catalog staff to upload a photo or drawing for an existing product."""

    permission_classes = [IsInternalUser]
    parser_classes = [MultiPartParser]

    def post(self, request):
        """Validate the multipart upload and return the URL of the saved media."""
        sortiment = request.data.get("sortiment")
        file_type = request.data.get("file_type")
        component_id = request.data.get("component_id")
        upload = request.FILES.get("file_object")
        if not all((sortiment, file_type, component_id, upload)):
            return Response({"error": "Missing fields"}, status=400)

        try:
            image_url = save_image_file(sortiment, upload, file_type, component_id, editor_id=request.user.pk)
        except InvalidUpload as error:
            return Response({"error": str(error)}, status=400)
        except (DatabaseError, OSError) as error:
            logger.error("Catalog media upload failed", extra={"error_type": type(error).__name__})
            return Response({"error": "Failed to save media"}, status=500)

        return Response({"url": request.build_absolute_uri(image_url), "image_url_path": image_url})
