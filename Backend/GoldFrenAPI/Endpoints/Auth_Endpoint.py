from django.urls import path
from GoldFrenAPI.Authentication.Auth_View import (
    Login_View, get_account_activity, get_dashboard_session, update_own_profile,
)

urlpatterns = [
    path("session/", get_dashboard_session, name="auth_session"),
    path("activity/", get_account_activity, name="auth_activity"),
    path("profile/", update_own_profile, name="auth_profile"),
    path("", Login_View.as_view(), name='auth_login'),
]
