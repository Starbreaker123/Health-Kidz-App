import { test, expect, type Page } from '@playwright/test';

// The real Supabase JS client runs in the browser. Only the HTTP service is
// substituted, so these tests never create customer accounts or deliver mail.
const api = 'http://127.0.0.1:4184';
const email = 'parent@example.test';
const password = 'example-password';
const confirmed = {
  id: 'aaaaaaaa-aaaa-4aaa-8aaa-aaaaaaaaaaaa', email,
  email_confirmed_at: '2026-01-02T00:00:00Z', created_at: '2026-01-01T00:00:00Z',
  aud: 'authenticated', role: 'authenticated', app_metadata: {}, user_metadata: {},
};
const session = {
  user: confirmed, access_token: 'browser-test-access', refresh_token: 'browser-test-refresh',
  token_type: 'bearer', expires_in: 3600,
};
const button = (page: Page, name: string) => page.getByRole('button', { name, exact: true });
async function reply(page: Page, endpoint: string, json: object, status = 200) {
  await page.route(api + '/auth/v1/' + endpoint, route => route.fulfill({
    status, json, headers: { 'x-supabase-api-version': '2024-01-01', 'access-control-expose-headers': 'x-supabase-api-version' },
  }));
}
async function signup(page: Page) {
  await page.goto('/auth');
  await button(page, 'Create an account').click();
  await page.getByLabel('Full name').fill('Test Parent');
  await page.getByLabel('Email', { exact: true }).fill(email.toUpperCase());
  await page.getByLabel('Password', { exact: true }).fill(password);
  await button(page, 'Create an account').click();
}
async function login(page: Page) {
  await page.getByLabel('Email', { exact: true }).fill(email);
  await page.getByLabel('Password', { exact: true }).fill(password);
  await button(page, 'Sign in').click();
}
async function newPassword(page: Page, repeat = 'new-example-password') {
  await page.getByLabel('New password', { exact: true }).fill('new-example-password');
  await page.getByLabel('Repeat new password').fill(repeat);
  await button(page, 'Update password').click();
}
test.beforeEach(async ({ page }) => {
  await page.route(api + '/**', route => route.fulfill({ status: 500, json: { message: 'Unexpected API call' } }));
  await page.route(api + '/rest/v1/**', route => route.fulfill({ json: [] }));
  await reply(page, 'logout**', {});
});

for (const [scenario, response, status] of [
  ['new account', { ...confirmed, email_confirmed_at: null }, 200],
  ['masked duplicate', { ...confirmed, identities: [] }, 200],
  ['explicit duplicate', { code: 'user_already_exists', message: 'User already registered' }, 422],
] as const) {
  test('signup handles ' + scenario, async ({ page }) => {
    await reply(page, 'signup**', response, status);
    const request = page.waitForRequest(r => r.url().includes('/auth/v1/signup'));
    await signup(page);
    expect((await request).postDataJSON().email).toBe(email);
    await expect(page.getByText('Already have an account?', { exact: false })).toBeVisible();
    await expect(button(page, 'Back to sign in')).toBeVisible();
    await button(page, 'Forgot password?').click();
    await expect(page.getByLabel('Email')).toHaveValue(email);
  });
}
test('a sender rejection is visible and signup can be retried', async ({ page }) => {
  await reply(page, 'signup**', { code: 'email_address_not_authorized', message: 'Email address not authorized' }, 403);
  await signup(page);
  await expect(page.getByRole('alert')).toContainText('cannot send account emails');
  await expect(button(page, 'Create an account')).toBeEnabled();
  await expect(page.getByText('Check your email', { exact: true })).toHaveCount(0);
});
test('unconfirmed sign-in offers resend and handles the mail rate limit', async ({ page }) => {
  await reply(page, 'token**', { code: 'email_not_confirmed', message: 'Email not confirmed' }, 400);
  await reply(page, 'resend**', { code: 'over_email_send_rate_limit', message: 'Too many emails' }, 429);
  await page.goto('/auth');
  await login(page);
  await expect(page.getByRole('status')).toContainText('Confirm your email');
  await button(page, 'Resend confirmation').click();
  await expect(page.getByRole('alert')).toContainText('wait');
  await reply(page, 'resend**', {});
  await button(page, 'Resend confirmation').click();
  await expect(page.getByRole('status')).toContainText('requested');
});
test('wrong password stays on sign-in and offers recovery', async ({ page }) => {
  await reply(page, 'token**', { code: 'invalid_credentials', message: 'Invalid login credentials' }, 400);
  await page.goto('/auth');
  await login(page);
  await expect(page.getByRole('alert')).toContainText('Forgot password');
  await expect(page).toHaveURL(/\/auth$/);
});
for (const action of ['signup', 'login']) {
  test(action + ' discards a session returned for an unconfirmed user', async ({ page }) => {
    const data = { ...session, user: { ...confirmed, email_confirmed_at: null } };
    if (action === 'signup') {
      await reply(page, 'signup**', data);
      await signup(page);
    } else {
      await reply(page, 'token**', data);
      await page.goto('/auth');
      await login(page);
    }
    await expect(button(page, 'Resend confirmation')).toBeVisible();
    await page.goto('/meals');
    await expect(button(page, 'Sign in')).toBeVisible();
  });
}
test('a reset email delivery failure can be retried with the same address', async ({ page }) => {
  await reply(page, 'recover**', { message: 'Error sending recovery email' }, 500);
  await page.goto('/auth?mode=forgot');
  await page.getByLabel('Email').fill(email);
  await button(page, 'Send reset email').click();
  await expect(page.getByRole('alert')).toBeVisible();
  await expect(page.getByLabel('Email')).toHaveValue(email);
  await expect(button(page, 'Send reset email')).toBeEnabled();
});
test('confirmed sign-in restores the requested route, survives reload, then signs out', async ({ page }) => {
  await reply(page, 'token**', session);
  await page.goto('/children');
  await login(page);
  await expect(page).toHaveURL(/\/children$/);
  await page.reload();
  await button(page, 'Sign Out').click();
  await expect(page).toHaveURL(/\/auth$/);
  await page.goto('/children');
  await expect(button(page, 'Sign in')).toBeVisible();
});
test('opening and refreshing a confirmation link waits for an explicit click', async ({ page }) => {
  let count = 0;
  await page.route(api + '/auth/v1/verify', route => {
    count++;
    expect(route.request().postDataJSON()).toMatchObject({ type: 'email', token_hash: 'signup-fixture' });
    return route.fulfill({ json: session });
  });
  await page.goto('/verify?type=email&token_hash=signup-fixture');
  await expect(button(page, 'Confirm email')).toBeVisible();
  await page.reload();
  await expect(button(page, 'Confirm email')).toBeVisible();
  expect(count).toBe(0);
  await button(page, 'Confirm email').click();
  await expect(button(page, 'Continue to dashboard')).toBeVisible();
  expect(count).toBe(1);
  await expect(page).toHaveURL(/\/verify$/);
});
test('used confirmation link offers a fresh confirmation', async ({ page }) => {
  await reply(page, 'verify', { code: 'otp_expired', message: 'Link expired' }, 403);
  await page.goto('/verify?token_hash=used');
  await button(page, 'Confirm email').click();
  await page.getByRole('link', { name: 'Request another confirmation email' }).click();
  await expect(page.getByLabel('Email')).toBeVisible();
});
for (const account of ['existing', 'unknown']) {
  test('reset request for ' + account + ' address gives private receipt', async ({ page }) => {
    await reply(page, 'recover**', account === 'existing' ? {} : { code: 'user_not_found', message: 'User not found' }, account === 'existing' ? 200 : 404);
    await page.goto('/auth?mode=forgot');
    await page.getByLabel('Email').fill(email);
    await button(page, 'Send reset email').click();
    await expect(page.getByText('If an account exists', { exact: false })).toBeVisible();
  });
}
test('a reset validates both fields, redeems once, and lets the user retry a rejected password', async ({ page }) => {
  let verifications = 0;
  await page.route(api + '/auth/v1/verify', route => {
    verifications++;
    expect(route.request().postDataJSON()).toMatchObject({ type: 'recovery', token_hash: 'reset-fixture' });
    return route.fulfill({ json: session });
  });
  await reply(page, 'user**', { code: 'same_password', message: 'Must be different' }, 422);
  await page.goto('/reset-password#token_hash=reset-fixture');
  await newPassword(page, 'different');
  await expect(page.getByRole('alert')).toContainText('same new password');
  expect(verifications).toBe(0);
  await newPassword(page);
  await expect(page.getByRole('alert')).toContainText('different password');
  await reply(page, 'user**', confirmed);
  await newPassword(page);
  await expect(page.getByText('Password updated', { exact: true })).toBeVisible();
  expect(verifications).toBe(1);
  await page.getByRole('link', { name: 'Return to sign in' }).click();
  await expect(button(page, 'Sign in')).toBeVisible();
});
test('missing and expired reset links allow another request', async ({ page }) => {
  await page.goto('/reset-password');
  await expect(button(page, 'Update password')).toHaveCount(0);
  await reply(page, 'verify', { code: 'otp_expired', message: 'Link expired' }, 403);
  await page.goto('/reset-password#token_hash=used');
  await page.reload();
  await newPassword(page);
  await expect(page.getByRole('alert')).toContainText('request a new email', { ignoreCase: true });
  await page.getByRole('link', { name: 'Request another reset email' }).click();
  await expect(button(page, 'Send reset email')).toBeVisible();
});
test('recovery uses the email recipient’s session when another family is signed in', async ({ page }) => {
  await reply(page, 'token**', session);
  await page.goto('/auth');
  await login(page);
  await expect(button(page, 'Sign Out')).toBeVisible();
  const recipient = { ...confirmed, id: 'bbbbbbbb-bbbb-4bbb-8bbb-bbbbbbbbbbbb', email: 'recipient@example.test' };
  await reply(page, 'verify', { ...session, user: recipient, access_token: 'recipient-token' });
  await page.route(api + '/auth/v1/user**', route => {
    expect(route.request().headers().authorization).toBe('Bearer recipient-token');
    return route.fulfill({ json: recipient });
  });
  await page.goto('/reset-password#token_hash=recipient-fixture');
  await newPassword(page);
  await expect(page.getByText('Password updated', { exact: true })).toBeVisible();
  await page.goto('/children');
  await expect(button(page, 'Sign Out')).toBeVisible();
});
