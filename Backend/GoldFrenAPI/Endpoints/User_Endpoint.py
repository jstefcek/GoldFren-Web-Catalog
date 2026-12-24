from django.urls import path
from GoldFrenAPI.Authentication.Auth_View import get_users
from GoldFrenAPI.Authentication.Auth_View import (
    Register_User,
    UserDetailView,
    change_user_password
)

urlpatterns = [
    path("", get_users, name='get_users_list'),
    path('register/', Register_User, name='register_user'),
    path('register', Register_User),
    path('<int:user_id>/', UserDetailView.as_view(), name='user_detail'),
    path('<int:user_id>', UserDetailView.as_view()),
    path('change_password/', change_user_password, name='change_user_password'),
]