from django.db import DatabaseError
from django.http import HttpResponse
from django.views.decorators.cache import never_cache
from django.views.decorators.http import require_safe

from .database import check_runtime_databases


@require_safe
@never_cache
def ready(request):
    """Check that the application can serve requests using both database aliases."""
    try:
        check_runtime_databases()
    except DatabaseError:
        return HttpResponse(status=503)
    return HttpResponse(status=204)
