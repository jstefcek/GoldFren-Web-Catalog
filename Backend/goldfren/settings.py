"""
Django settings for GoldFren project.
"""
from dotenv import load_dotenv
import os
from pathlib import Path
from django.utils.translation import gettext_lazy as _

from .database import databases

# Load environment variables
load_dotenv()

# Build paths inside the project like this: BASE_DIR / 'subdir'.
BASE_DIR = Path(__file__).resolve().parent.parent

# SECURITY WARNING: keep the secret key used in production secret!
secret_key_file = os.getenv("DJANGO_SECRET_KEY_FILE")
SECRET_KEY = Path(secret_key_file).read_text().rstrip("\r\n") if secret_key_file else os.getenv("DJANGO_SECRET_KEY")

# SECURITY WARNING: don't run with debug turned on in production!
DEBUG = os.getenv("GOLDFREN_DEBUG", os.getenv("DEBUG", "False")).lower() == "true"

# SECURITY WARNING: update this when you have the production host
ALLOWED_HOSTS = [
    'localhost', 
    '127.0.0.1', 
    'localhost:8000',
    '127.0.0.1:8000',
    'goldfren_frontend',
    'goldfren_nginx',
    'catalog.goldfren.cz',
    'catalog.goldfren.com',
    'katalog.goldfren.cz',
]

# Application definition
INSTALLED_APPS = [
    'django.contrib.admin',
    'django.contrib.auth',
    'django.contrib.contenttypes',
    'django.contrib.sessions',
    'django.contrib.messages',
    'django.contrib.staticfiles',
    'rest_framework',
    'rest_framework_simplejwt',
    'corsheaders',
    'goldfren',
    'GoldFrenAPI',
    'Accounts',
    'Catalog',
]

# Middleware configuration
MIDDLEWARE = [
    'corsheaders.middleware.CorsMiddleware',
    'django.middleware.locale.LocaleMiddleware',
    'django.middleware.security.SecurityMiddleware',
    'django.contrib.sessions.middleware.SessionMiddleware',
    'django.middleware.common.CommonMiddleware',
    'django.middleware.csrf.CsrfViewMiddleware',
    'django.contrib.auth.middleware.AuthenticationMiddleware',
    'django.contrib.messages.middleware.MessageMiddleware',
    'django.middleware.clickjacking.XFrameOptionsMiddleware',
]

# URL configuration
ROOT_URLCONF = 'goldfren.urls'

# Template settings
TEMPLATES = [
    {
        'BACKEND': 'django.template.backends.django.DjangoTemplates',
        'DIRS': [BASE_DIR / 'templates'],
        'APP_DIRS': True,
        'OPTIONS': {
            'context_processors': [
                'django.template.context_processors.debug',
                'django.template.context_processors.request',
                'django.contrib.auth.context_processors.auth',
                'django.contrib.messages.context_processors.messages',
            ],
        },
    },
]

# File cache settings
CACHE_LOCATION = os.getenv("DJANGO_CACHE_LOCATION", "/tmp/django_cache")
CACHE_ENTRIES = int(os.getenv("DJANGO_CACHE_ENTRIES", "100000"))
CACHE_TIMEOUT = int(os.getenv("DJANGO_CACHE_TIMEOUT", str(60 * 60 * 24)))

# Cache configuration
CACHES = {
    'default': {
        'BACKEND': 'django.core.cache.backends.filebased.FileBasedCache',
        'LOCATION': CACHE_LOCATION,
        'TIMEOUT': CACHE_TIMEOUT,
        'OPTIONS': {
            'MAX_ENTRIES': CACHE_ENTRIES,
        },
    }
}

# WSGI application
WSGI_APPLICATION = 'goldfren.wsgi.application'

# Enable only when the backend is private and Nginx sets X-Real-IP from its connection.
GOLDFREN_TRUST_NGINX_IP = os.getenv("GOLDFREN_TRUST_NGINX_IP") == "1"

# Production-only Django security settings
if not DEBUG:
    # Cookie security
    SESSION_COOKIE_SECURE = True
    CSRF_COOKIE_SECURE = True
    
    # Trust nginx proxy headers
    SECURE_PROXY_SSL_HEADER = ('HTTP_X_FORWARDED_PROTO', 'https')

# Enhanced CORS settings
CORS_ALLOW_CREDENTIALS = True
CORS_ALLOW_ALL_ORIGINS = False

# CORS settings
CORS_ALLOWED_ORIGINS = [
    "http://localhost:3000",
    "http://catalog.goldfren.cz",
    "https://catalog.goldfren.cz",
    "http://katalog.goldfren.cz",
    "https://katalog.goldfren.cz",
    "http://catalog.goldfren.com",
    "https://catalog.goldfren.com",
    "http://185.80.30.44",
    "https://185.80.30.44",
]

# CSRF trusted origins
CSRF_TRUSTED_ORIGINS = [
    "http://catalog.goldfren.cz",
    "https://catalog.goldfren.cz",
    "http://katalog.goldfren.cz",
    "https://katalog.goldfren.cz",
    "http://catalog.goldfren.com",
    "https://catalog.goldfren.com",
    "http://185.80.30.44",
    "https://185.80.30.44",
]

# Django REST framework settings
REST_FRAMEWORK = {
    'DEFAULT_PAGINATION_CLASS': 'rest_framework.pagination.LimitOffsetPagination',
    'PAGE_SIZE': 25,
    'DEFAULT_AUTHENTICATION_CLASSES': (
        'rest_framework_simplejwt.authentication.JWTAuthentication',
    ),
    'DEFAULT_THROTTLE_CLASSES': (
        'rest_framework.throttling.AnonRateThrottle',
        'rest_framework.throttling.ScopedRateThrottle',
    ),
    'DEFAULT_THROTTLE_RATES': {
        'anon': '60/min',
        'user': '120/min',
        'login': '10/min',
        'account_write': '20/min',
        'catalog_export': '12/min',
    },
}

# Invalidate access tokens when the account password has changed.
SIMPLE_JWT = {
    'CHECK_REVOKE_TOKEN': True,
}

# Database
DATABASES = databases()
DATABASE_ROUTERS = ["goldfren.database.DatabaseRouter"]

# Password validation
AUTH_PASSWORD_VALIDATORS = [
    {
        'NAME': 'django.contrib.auth.password_validation.UserAttributeSimilarityValidator',
    },
    {
        'NAME': 'django.contrib.auth.password_validation.MinimumLengthValidator',
    },
    {
        'NAME': 'django.contrib.auth.password_validation.CommonPasswordValidator',
    },
    {
        'NAME': 'django.contrib.auth.password_validation.NumericPasswordValidator',
    },
]


# Internationalization
# https://docs.djangoproject.com/en/5.1/topics/i18n/

LANGUAGE_CODE = 'cs'
TIME_ZONE = 'Europe/Prague'

# Enables Django’s translation system
USE_I18N = True
USE_L10N = True

# Enables time zone support
USE_TZ = True

# Define available languages
LANGUAGES = [
    ('cs', _('Czech')),   # Default
    ('en', _('English')),
]

# Where to look for translations
LOCALE_PATHS = [
    BASE_DIR / 'goldfren' / 'localizations',
]

# Static files (CSS, JavaScript, Images)
STATIC_URL = '/static/'
STATIC_ROOT = os.path.join(BASE_DIR, 'static')
STATICFILES_DIRS = [BASE_DIR / "staticfiles"] if (BASE_DIR / "staticfiles").is_dir() else []

# Default primary key field type
DEFAULT_AUTO_FIELD = 'django.db.models.BigAutoField'

# Media files
MEDIA_URL = '/GoldFren_Media/'
MEDIA_ROOT = os.path.join(BASE_DIR, 'GoldFren_Media')

LOGGING = {
    "version": 1,
    "disable_existing_loggers": False,

    "formatters": {
        "verbose": {
            "format": "[{asctime}] {levelname} {name}: {message}",
            "style": "{",
            "datefmt": "%Y-%m-%d %H:%M:%S",
        },
    },

    "handlers": {
        "console": {
            "class": "logging.StreamHandler",
            "formatter": "verbose",
        },
    },

    "loggers": {
        "django": {
            "handlers": ["console"],
            "level": "INFO",
            "propagate": False,
        },
        "django.request": {
            "level": "ERROR",
        },
        "django.db.backends": {
            "level": "ERROR",
        },
    },

    "root": {
        "handlers": ["console"],
        "level": "INFO",
    },
}

if log_file := os.getenv("GOLDFREN_LOG_FILE"):
    LOGGING["handlers"]["file"] = {
        "class": "logging.handlers.WatchedFileHandler",
        "filename": log_file,
        "encoding": "utf-8",
        "formatter": "verbose",
    }
    LOGGING["loggers"]["django"]["handlers"].append("file")
    LOGGING["root"]["handlers"].append("file")
