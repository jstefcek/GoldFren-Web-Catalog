"""
URL configuration for GoldFren project.
"""
from django.contrib import admin
from django.urls import include, path

from GoldFrenAPI.Views.Sitemap_View import catalog_sitemap

from .views import ready

urlpatterns = [
    path('readyz/', ready),
    path('sitemap.xml', catalog_sitemap),
    path('django-admin/', admin.site.urls),
    path('api/goldfren/v2/', include('GoldFrenAPI.Endpoints.Catalog_Page_Endpoint')),
    path('api/goldfren/internal/', include('GoldFrenAPI.urls')),
]
