type Failure = { code?: string; status?: number; message?: string };

export function authMessage(error: Failure) {
  if (error.status === 429 || error.code?.startsWith('over_')) {
    return 'Too many requests. Please wait before trying again.';
  }
  switch (error.code) {
    case 'email_address_not_authorized':
      return 'HealthKidz cannot send account emails to this address yet. Please try again when customer email delivery is available.';
    case 'invalid_credentials':
      return 'Check your email and password, or use Forgot password to recover your account.';
    case 'email_not_confirmed':
      return 'Confirm your email before signing in.';
    case 'same_password':
      return 'Choose a different password from your current one.';
    case 'weak_password':
      return error.message || 'Choose a stronger password.';
    case 'otp_expired':
      return 'This link has expired or was already used. Request a fresh email to continue.';
    case 'email_address_invalid':
      return 'Enter a valid email address.';
  }
  if (error.status >= 500) return 'HealthKidz could not complete this request. Please try again later.';
  return 'The request could not be completed. Check your connection and try again.';
}
