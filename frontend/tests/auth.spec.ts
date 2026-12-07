import { expect, test, type APIRequestContext, type Page } from '@playwright/test';

/**
 * P1 Auth, Session, Lockout, Return-to-Action, Deactivation & Responsive Suite
 * (ACC-01, ACC-02, ACC-04, ACC-05, ACC-06, ACC-07, ACC-07a, ACC-08, ACC-09,
 *  ACC-10, ACC-12, ACC-18, ACC-19, GEN-02, GEN-16, GEN-17).
 *
 * Requires the backend on BACKEND_INTERNAL_URL (default http://localhost:3000) and
 * the Next.js frontend on PLAYWRIGHT_BASE_URL (default http://localhost:3001).
 * Optional ACC-07a live admin-reset test runs when SEED_ADMIN_EMAIL and
 * SEED_ADMIN_PASSWORD are set in the environment.
 */

const BACKEND_URL = (process.env.BACKEND_INTERNAL_URL ?? 'http://localhost:3000').replace(/\/$/, '');
const ADMIN_EMAIL = process.env.SEED_ADMIN_EMAIL ?? '';
const ADMIN_PASSWORD = process.env.SEED_ADMIN_PASSWORD ?? '';

interface RegisteredUser {
  id: string;
  email: string;
  password: string;
  name: string;
}

function uniqueEmail(prefix: string): string {
  const suffix = `${Date.now()}-${Math.random().toString(36).slice(2, 8)}`;
  return `${prefix}-${suffix}@example.com`;
}

async function ensureBackendHealthy(request: APIRequestContext): Promise<void> {
  const res = await request.get(`${BACKEND_URL}/api/health`);
  expect(res.ok(), `Backend health check failed at ${BACKEND_URL}/api/health`).toBeTruthy();
}

async function registerViaApi(
  request: APIRequestContext,
  options?: { prefix?: string; name?: string; password?: string },
): Promise<RegisteredUser> {
  const email = uniqueEmail(options?.prefix ?? 'auth-spec');
  const password = options?.password ?? 'AuthSpec123';
  const name = options?.name ?? 'Nour Test';

  const res = await request.post(`${BACKEND_URL}/api/auth/register`, {
    data: { name, email, password, consentAccepted: true },
  });
  expect(res.status(), await res.text()).toBe(201);
  const body = (await res.json()) as { id: string };
  return { id: body.id, email, password, name };
}

async function loginInBrowser(page: Page, email: string, password: string): Promise<void> {
  await page.locator('#login-email >> visible=true').fill(email);
  await page.locator('#login-password >> visible=true').fill(password);
  await page.getByRole('button', { name: 'Sign in' }).click();
}

async function logoutInBrowser(page: Page, userName: string): Promise<void> {
  await page.getByRole('button', { name: `Account menu for ${userName}` }).click();
  await page.getByRole('menuitem', { name: 'Sign out' }).click();
  await expect(page).toHaveURL(/\/login$/);
}

test.describe('M2 P1 Auth & Security Flows', () => {
  test.beforeAll(async ({ request }) => {
    await ensureBackendHealthy(request);
  });

  test('ACC-01/06/09/18/19/GEN-02: register validation, SSR reload session, profile update, user role standing, zero browser storage, logout', async ({
    page,
  }) => {
    const email = uniqueEmail('reg-e2e');
    await page.goto('/register');

    await page.getByRole('button', { name: 'Create account' }).click();
    await expect(page.getByText('Name is required.')).toBeVisible();
    await expect(page.getByText('Enter a valid email address.')).toBeVisible();
    await expect(page.getByText('You must accept the terms and privacy policy.')).toBeVisible();

    await page.locator('#register-name >> visible=true').fill('Nour Hassan');
    await page.locator('#register-email >> visible=true').fill(email);
    await page.locator('#register-password >> visible=true').fill('Meridian123');
    await page.locator('#register-consent >> visible=true').click();
    await page.getByRole('button', { name: 'Create account' }).click();

    await expect(page).toHaveURL(/\/profile$/);
    await expect(page.getByRole('heading', { name: 'Account & Preferences' })).toBeVisible();
    await expect(page.getByText(/^user$/i)).toBeVisible();

    const registeredMe = (await page.evaluate(() =>
      fetch('/api/auth/me').then((res) => res.json()),
    )) as { role?: string };
    expect(registeredMe.role).toBe('user');

    // ACC-19: zero tokens or auth keys in JS-accessible browser storage
    const storageSnapshot = await page.evaluate(() => ({
      localLength: window.localStorage.length,
      sessionLength: window.sessionStorage.length,
      cookies: document.cookie,
    }));
    expect(storageSnapshot.localLength).toBe(0);
    expect(storageSnapshot.sessionLength).toBe(0);
    expect(storageSnapshot.cookies).not.toMatch(/(^|;\s*)(access|refresh)=/);

    // SSR cookie forwarding keeps the session after full reload
    await page.reload();
    await expect(page).toHaveURL(/\/profile$/);
    await expect(page.locator('#prof-name >> visible=true')).toHaveValue('Nour Hassan');

    // ACC-09: edit name and phone, persist across SSR reload
    await page.locator('#prof-name >> visible=true').fill('Nour El-Din');
    await page.locator('#prof-phone >> visible=true').fill('+201001234567');
    const patchPromise = page.waitForResponse(
      (res) => res.url().includes('/api/users/me') && res.request().method() === 'PATCH',
    );
    await page.getByRole('button', { name: 'Save changes' }).click();
    const patchRes = await patchPromise;
    expect(patchRes.status()).toBe(200);

    await page.reload();
    await expect(page.locator('#prof-name >> visible=true')).toHaveValue('Nour El-Din');
    await expect(page.locator('#prof-phone >> visible=true')).toHaveValue('+201001234567');

    // ACC-06: logout clears cookies and subsequent protected visit redirects to login?next=
    await logoutInBrowser(page, 'Nour El-Din');
    await page.goto('/profile');
    await expect(page).toHaveURL(/\/login\?next=%2Fprofile/);
  });

  test('ACC-10: guest redirect preserves ?next= query params and blocks open redirects', async ({
    page,
    request,
  }) => {
    const user = await registerViaApi(request, { prefix: 'acc10' });

    await page.goto('/profile');
    await expect(page).toHaveURL(/\/login\?next=%2Fprofile/);

    await page.goto('/login?next=%2Fprofile%3Ftab%3Dcurrency');
    await page.getByRole('link', { name: 'Create an account', exact: true }).click();
    await expect(page).toHaveURL(/\/register\?next=%2Fprofile%3Ftab%3Dcurrency$/);
    await page.locator('#main-content a', { hasText: 'Sign in' }).locator('visible=true').click();
    await expect(page).toHaveURL(/\/login\?next=%2Fprofile%3Ftab%3Dcurrency$/);

    await loginInBrowser(page, user.email, user.password);
    await expect(page).toHaveURL(/\/profile\?tab=currency$/);

    await logoutInBrowser(page, user.name);

    await page.goto('/login?next=//evil.example/steal');
    await loginInBrowser(page, user.email, user.password);
    await expect(page).toHaveURL(/^http:\/\/localhost:3001\/$/);
  });

  test('ACC-05: 5 consecutive failed logins trigger 15-minute ACCOUNT_LOCKED banner', async ({
    page,
    request,
  }) => {
    const user = await registerViaApi(request, {
      prefix: 'lockout',
      password: 'CorrectPass1',
    });

    await page.goto('/login');
    await page.locator('#login-email >> visible=true').fill(user.email);

    for (let attempt = 1; attempt <= 4; attempt += 1) {
      await page.locator('#login-password >> visible=true').fill(`WrongPass${attempt}`);
      const resPromise = page.waitForResponse(
        (res) => res.url().includes('/api/auth/login') && res.request().method() === 'POST',
      );
      await page.getByRole('button', { name: 'Sign in' }).click();
      const res = await resPromise;
      expect(res.status()).toBe(401);
      await expect(page.getByText('Sign in failed')).toBeVisible();
    }

    await page.locator('#login-password >> visible=true').fill('WrongPass5');
    const lockResPromise = page.waitForResponse(
      (res) => res.url().includes('/api/auth/login') && res.request().method() === 'POST',
    );
    await page.getByRole('button', { name: 'Sign in' }).click();
    const lockRes = await lockResPromise;
    expect(lockRes.status()).toBe(403);
    await expect(page.getByText('Account temporarily locked')).toBeVisible();

    // Even the correct password remains blocked while locked
    await page.locator('#login-password >> visible=true').fill(user.password);
    await page.getByRole('button', { name: 'Sign in' }).click();
    await expect(page.getByText('Account temporarily locked')).toBeVisible();
  });

  test('ACC-08: change-password updates credentials and revokes the old password', async ({
    page,
    request,
  }) => {
    const user = await registerViaApi(request, {
      prefix: 'chgpass',
      password: 'OldPass123',
    });

    await page.goto('/login');
    await loginInBrowser(page, user.email, user.password);
    await expect(page).toHaveURL(/^http:\/\/localhost:3001\/$/);

    await page.goto('/change-password');
    await page.locator('#cp-current >> visible=true').fill(user.password);
    await page.locator('#cp-new >> visible=true').fill('NewPass456');
    await page.locator('#cp-confirm >> visible=true').fill('NewPass456');
    await page.getByRole('button', { name: 'Save new password' }).click();

    await expect(page).toHaveURL(/\/profile$/);
    await logoutInBrowser(page, user.name);

    await loginInBrowser(page, user.email, user.password);
    await expect(page.getByText('Sign in failed')).toBeVisible();

    await loginInBrowser(page, user.email, 'NewPass456');
    await expect(page).toHaveURL(/^http:\/\/localhost:3001\/$/);
  });

  test('ACC-12: deactivation checks active-booking 409 guard without clearing session, then deactivates', async ({
    page,
    request,
  }) => {
    const user = await registerViaApi(request, { prefix: 'deact' });

    await page.goto('/login?next=%2Fprofile');
    await loginInBrowser(page, user.email, user.password);
    await expect(page).toHaveURL(/\/profile$/);

    // Intercept one DELETE /api/users/me to verify the 409 active-booking UI guard
    let mockedConflict = false;
    await page.route('**/api/users/me', async (route) => {
      if (route.request().method() === 'DELETE' && !mockedConflict) {
        mockedConflict = true;
        await route.fulfill({
          status: 409,
          contentType: 'application/json',
          body: JSON.stringify({
            statusCode: 409,
            error: 'ACCOUNT_HAS_ACTIVE_BOOKINGS',
            message: 'Cancel or complete your upcoming bookings before deactivating the account.',
            details: [],
          }),
        });
        return;
      }
      await route.continue();
    });

    await page.getByRole('button', { name: 'Deactivate my account' }).click();
    await page.getByRole('button', { name: 'Yes, deactivate account' }).click();
    await expect(page.getByText('Cannot deactivate yet')).toBeVisible();
    await expect(
      page.getByText('Cancel or complete your upcoming bookings before deactivating the account.'),
    ).toBeVisible();

    // Session must remain intact after 409
    await page.reload();
    await expect(page).toHaveURL(/\/profile$/);

    // Real backend deactivation
    await page.unroute('**/api/users/me');
    await page.getByRole('button', { name: 'Deactivate my account' }).click();
    await page.getByRole('button', { name: 'Yes, deactivate account' }).click();
    await expect(page).toHaveURL(/^http:\/\/localhost:3001\/$/);

    await page.goto('/login');
    await loginInBrowser(page, user.email, user.password);
    await expect(page.getByText('Sign in failed')).toBeVisible();
  });

  test('ACC-07a: admin temporary password forces /change-password until updated', async ({
    page,
    request,
  }) => {
    test.skip(
      !ADMIN_EMAIL || !ADMIN_PASSWORD,
      'Set SEED_ADMIN_EMAIL and SEED_ADMIN_PASSWORD to run live ACC-07a admin reset test',
    );

    const target = await registerViaApi(request, { prefix: 'acc07a' });
    const adminLoginRes = await request.post(`${BACKEND_URL}/api/auth/login`, {
      data: { email: ADMIN_EMAIL, password: ADMIN_PASSWORD },
    });
    expect(adminLoginRes.status(), await adminLoginRes.text()).toBe(200);

    const resetRes = await request.post(
      `${BACKEND_URL}/api/admin/users/${encodeURIComponent(target.id)}/reset-password`,
    );
    expect(resetRes.status(), await resetRes.text()).toBe(200);
    const { temporaryPassword } = (await resetRes.json()) as { temporaryPassword: string };

    await page.goto('/login');
    await loginInBrowser(page, target.email, temporaryPassword);
    await expect(page).toHaveURL(/\/change-password$/);
    await expect(page.getByText('Temporary password active')).toBeVisible();

    // Navigating to another protected route is blocked back to /change-password
    await page.goto('/profile');
    await expect(page).toHaveURL(/\/change-password$/);

    await page.locator('#cp-current >> visible=true').fill(temporaryPassword);
    await page.locator('#cp-new >> visible=true').fill('FinalPass99');
    await page.locator('#cp-confirm >> visible=true').fill('FinalPass99');
    await page.getByRole('button', { name: 'Save new password' }).click();

    await expect(page).toHaveURL(/\/profile$/);
    await expect(page.getByRole('heading', { name: 'Account & Preferences' })).toBeVisible();
  });

  test('ACC-07: forgot-password is non-enumerating and reset-password validates input and rejects invalid tokens', async ({
    page,
    request,
  }) => {
    const existing = await registerViaApi(request, { prefix: 'acc07' });

    await page.goto('/forgot-password');
    await page.locator('#fp-email >> visible=true').fill('not-an-email');
    await page.getByRole('button', { name: 'Send reset link' }).click();
    await expect(page.getByText('Enter a valid email address.')).toBeVisible();

    // Nonexistent email returns 200 and generic inbox notice
    await page.locator('#fp-email >> visible=true').fill(uniqueEmail('missing-acc07'));
    const missingResPromise = page.waitForResponse(
      (res) => res.url().includes('/api/auth/forgot-password') && res.request().method() === 'POST',
    );
    await page.getByRole('button', { name: 'Send reset link' }).click();
    const missingRes = await missingResPromise;
    expect(missingRes.status()).toBe(200);
    await expect(page.getByText('Check your inbox')).toBeVisible();

    // Existing email returns identical 200 and generic inbox notice
    await page.goto('/forgot-password');
    await page.locator('#fp-email >> visible=true').fill(existing.email);
    const existingResPromise = page.waitForResponse(
      (res) => res.url().includes('/api/auth/forgot-password') && res.request().method() === 'POST',
    );
    await page.getByRole('button', { name: 'Send reset link' }).click();
    const existingRes = await existingResPromise;
    expect(existingRes.status()).toBe(200);
    await expect(page.getByText('Check your inbox')).toBeVisible();

    // /reset-password without token prompts for manual token and validates fields
    await page.goto('/reset-password');
    await expect(page.getByText('Reset token required')).toBeVisible();
    await expect(page.locator('#rp-token >> visible=true')).toBeVisible();

    await page.getByRole('button', { name: 'Update password' }).click();
    await expect(page.getByText('Enter a valid reset token.')).toBeVisible();
    await expect(page.getByText('Password must be at least 8 characters.')).toBeVisible();
    await expect(page.getByText('Confirm your new password.')).toBeVisible();

    await page.locator('#rp-token >> visible=true').fill('invalid-token-123456');
    await page.locator('#rp-new >> visible=true').fill('ResetPass123');
    await page.locator('#rp-confirm >> visible=true').fill('ResetPass123');
    const manualResPromise = page.waitForResponse(
      (res) => res.url().includes('/api/auth/reset-password') && res.request().method() === 'POST',
    );
    await page.getByRole('button', { name: 'Update password' }).click();
    const manualRes = await manualResPromise;
    expect(manualRes.status()).toBe(400);
    await expect(page.getByText('Could not reset password')).toBeVisible();

    // /reset-password?token=... hides token input and rejects invalid token
    await page.goto('/reset-password?token=invalid-token-1234567890');
    await expect(page.locator('#rp-token')).toHaveCount(0);
    await page.locator('#rp-new >> visible=true').fill('ResetPass123');
    await page.locator('#rp-confirm >> visible=true').fill('ResetPass123');
    const queryResPromise = page.waitForResponse(
      (res) => res.url().includes('/api/auth/reset-password') && res.request().method() === 'POST',
    );
    await page.getByRole('button', { name: 'Update password' }).click();
    const queryRes = await queryResPromise;
    expect(queryRes.status()).toBe(400);
    await expect(page.getByText('Could not reset password')).toBeVisible();
  });

  test('ACC-02: verify-email handles missing/invalid tokens and resend verification works on /verify-email and /profile', async ({
    page,
    request,
  }) => {
    const user = await registerViaApi(request, { prefix: 'acc02' });

    await page.goto('/verify-email');
    await expect(page.locator('h1 >> visible=true')).toHaveText(/Verification link needed/);

    await page.getByRole('button', { name: 'Resend link' }).click();
    await expect(
      page.getByText('Enter the email address associated with your account.'),
    ).toBeVisible();

    await page.locator('#verify-resend-email >> visible=true').fill(user.email);
    const resendResPromise = page.waitForResponse(
      (res) =>
        res.url().includes('/api/auth/resend-verification') && res.request().method() === 'POST',
    );
    await page.getByRole('button', { name: 'Resend link' }).click();
    const resendRes = await resendResPromise;
    expect(resendRes.status()).toBe(200);
    await expect(page.getByRole('button', { name: 'Link sent' })).toBeDisabled();

    await page.goto('/verify-email?token=invalid-token-1234567890');
    await expect(page.locator('h1 >> visible=true')).toHaveText(/Verification link needed/);

    await page.goto('/login?next=%2Fprofile');
    await loginInBrowser(page, user.email, user.password);
    await expect(page).toHaveURL(/\/profile$/);

    const me = (await page.evaluate(() =>
      fetch('/api/auth/me').then((res) => res.json()),
    )) as { emailVerifiedAt?: string | null };

    if (!me.emailVerifiedAt) {
      await expect(page.getByText('Verify your email before booking')).toBeVisible();
      const profileResendPromise = page.waitForResponse(
        (res) =>
          res.url().includes('/api/auth/resend-verification') && res.request().method() === 'POST',
      );
      await page.getByRole('button', { name: 'Resend verification link' }).click();
      const profileResend = await profileResendPromise;
      expect(profileResend.status()).toBe(200);
      await expect(page.getByRole('button', { name: 'Verification link sent' })).toBeDisabled();
    }
  });

  test('GEN-16/17: P1 Gate A routes render at 390px, 768px, and 1280px with h1 landmarks and zero horizontal overflow', async ({
    page,
    request,
  }) => {
    const viewports = [
      { width: 390, height: 844 },
      { width: 768, height: 1024 },
      { width: 1280, height: 800 },
    ];
    const guestRoutes = [
      '/',
      '/login',
      '/register',
      '/forgot-password',
      '/reset-password',
      '/verify-email',
    ];

    for (const vp of viewports) {
      await page.setViewportSize(vp);
      for (const route of guestRoutes) {
        await page.goto(route);
        await page.getByRole('link', { name: 'Create account' }).first().waitFor();
        await expect(page.locator('h1 >> visible=true')).toHaveCount(1);
        const overflow = await page.evaluate(
          () => document.documentElement.scrollWidth - window.innerWidth,
        );
        expect(overflow, `Horizontal overflow on ${route} at ${vp.width}px`).toBeLessThanOrEqual(0);

        if (route === '/') {
          for (const tabLabel of ['Flights', 'Hotels', 'Public Itineraries']) {
            await page.getByRole('tab', { name: tabLabel }).click();
            const tabOverflow = await page.evaluate(
              () => document.documentElement.scrollWidth - window.innerWidth,
            );
            expect(
              tabOverflow,
              `Horizontal overflow on / (${tabLabel}) at ${vp.width}px`,
            ).toBeLessThanOrEqual(0);

            const clipped = await page.evaluate(() => {
              const panels = Array.from(
                document.querySelectorAll('[role="tabpanel"][data-state="active"]'),
              );
              const panel = panels.find((el) => el.getBoundingClientRect().width > 0);
              if (!panel) return 'missing-panel';
              const btn = panel.querySelector('button[type="submit"]');
              if (!btn) return 'missing-submit';
              return btn.scrollWidth > btn.clientWidth + 1
                ? `submit clipped: scrollWidth=${btn.scrollWidth} clientWidth=${btn.clientWidth}`
                : null;
            });
            expect(clipped, `Button clip on / (${tabLabel}) at ${vp.width}px`).toBeNull();
          }
        }
      }
    }

    const user = await registerViaApi(request, { prefix: 'resp' });
    await page.setViewportSize({ width: 1280, height: 800 });
    await page.goto('/login');
    await loginInBrowser(page, user.email, user.password);
    await expect(page).toHaveURL(/^http:\/\/localhost:3001\/$/);

    for (const vp of viewports) {
      await page.setViewportSize(vp);
      for (const route of ['/profile', '/change-password']) {
        await page.goto(route);
        await page.getByRole('button', { name: /Account menu for/i }).first().waitFor();
        await expect(page.locator('h1 >> visible=true')).toHaveCount(1);
        const overflow = await page.evaluate(
          () => document.documentElement.scrollWidth - window.innerWidth,
        );
        expect(overflow, `Horizontal overflow on ${route} at ${vp.width}px`).toBeLessThanOrEqual(0);
      }
    }
  });
});
