export function canEditAccount(viewer, account) {
  return Boolean(viewer?.canChangeUsers && (viewer.raw.user.isSuperuser || !account.is_staff));
}

export function canToggleAccountStatus(viewer, account) {
  return canEditAccount(viewer, account) && viewer.raw.user.id !== account.id
    && (viewer.raw.user.isSuperuser || !account.is_valid);
}

export function accountName(user) {
  return [user.first_name, user.last_name].filter(Boolean).join(" ") || user.username;
}
