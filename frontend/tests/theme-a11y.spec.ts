import AxeBuilder from '@axe-core/playwright';
import { expect, test } from '@playwright/test';

async function scanWcag(page: import('@playwright/test').Page, label: string) {
  const results = await new AxeBuilder({ page })
    .withTags(['wcag2a', 'wcag2aa', 'wcag21a', 'wcag21aa', 'wcag22aa'])
    .analyze();
  expect(
    results.violations,
    `Accessibility violations on ${label}: ${JSON.stringify(results.violations, null, 2)}`,
  ).toEqual([]);
}

test.describe('Meridian Craft, Obsidian Atlas Dark Mode & WCAG 2.2 AA', () => {
  test('persists Light / Dark / System theme via cookie with zero localStorage or sessionStorage', async ({
    page,
  }) => {
    await page.goto('/');

    await page.getByRole('button', { name: /Color theme/i }).click();
    await page.getByRole('menuitemradio', { name: 'Dark' }).click();

    await expect
      .poll(() => page.evaluate(() => document.documentElement.classList.contains('dark')))
      .toBe(true);

    await page.reload();
    await expect
      .poll(() => page.evaluate(() => document.documentElement.classList.contains('dark')))
      .toBe(true);

    const storage = await page.evaluate(() => ({
      localLength: window.localStorage.length,
      sessionLength: window.sessionStorage.length,
      cookie: document.cookie,
    }));
    expect(storage.localLength).toBe(0);
    expect(storage.sessionLength).toBe(0);
    expect(storage.cookie).toContain('meridian-theme=dark');

    await page.getByRole('button', { name: /Color theme/i }).click();
    await expect(page.getByRole('menuitemradio', { name: 'Dark' })).toHaveAttribute(
      'aria-checked',
      'true',
    );
    await page.getByRole('menuitemradio', { name: 'Light' }).click();

    await expect
      .poll(() => page.evaluate(() => document.documentElement.classList.contains('dark')))
      .toBe(false);

    await page.reload();
    await expect
      .poll(() => page.evaluate(() => document.documentElement.classList.contains('dark')))
      .toBe(false);
  });

  test('renders /, QuickSearchBar, /login, and /register with zero overflow and working keyboard/popover controls', async ({
    page,
  }) => {
    const viewports = [
      { width: 320, height: 640 },
      { width: 375, height: 812 },
      { width: 390, height: 844 },
      { width: 667, height: 375 },
      { width: 768, height: 1024 },
      { width: 1280, height: 800 },
    ];

    for (const vp of viewports) {
      await page.setViewportSize(vp);
      await page.goto('/');
      await expect(page.locator('h1 >> visible=true')).toHaveCount(1);
      await expect(page.locator('#main-content')).toHaveAttribute('tabindex', '-1');

      const overflow = await page.evaluate(
        () => document.documentElement.scrollWidth - window.innerWidth,
      );
      expect(overflow, `Overflow on / at ${vp.width}px`).toBeLessThanOrEqual(0);

      const headerOverlap = await page.evaluate(() => {
        const brand = document.querySelector('header a[href="/"]');
        const rightCluster = document.querySelector('header > div > div:last-child');
        if (!brand || !rightCluster) return 'missing-header-elements';
        const brandRect = brand.getBoundingClientRect();
        const visibleControls = Array.from(rightCluster.querySelectorAll('a, button')).filter(
          (el) => {
            const r = el.getBoundingClientRect();
            return r.width > 0 && r.height > 0;
          },
        );
        for (const el of visibleControls) {
          const r = el.getBoundingClientRect();
          if (r.left < brandRect.right - 1) {
            return `overlap: brand right=${Math.round(brandRect.right)} vs control left=${Math.round(r.left)} (${el.textContent?.trim() || el.getAttribute('aria-label')})`;
          }
        }
        return null;
      });
      expect(headerOverlap, `Header overlap on / at ${vp.width}px`).toBeNull();

      const tabClip = await page.evaluate(() => {
        const tablist = document.querySelector('[role="tablist"]');
        if (!tablist) return 'missing-tablist';
        if (tablist.scrollWidth > tablist.clientWidth + 1) {
          return `tablist clipped: ${tablist.scrollWidth} > ${tablist.clientWidth}`;
        }
        for (const tab of Array.from(tablist.querySelectorAll('[role="tab"]'))) {
          if (tab.scrollWidth > tab.clientWidth + 1) {
            return `tab clipped (${tab.getAttribute('aria-label') ?? tab.textContent}): ${tab.scrollWidth} > ${tab.clientWidth}`;
          }
        }
        return null;
      });
      expect(tabClip, `Tablist clipping on / at ${vp.width}px`).toBeNull();

      for (const tabLabel of ['Flights', 'Hotels', 'Public Itineraries']) {
        await page.getByRole('tab', { name: tabLabel }).click();
        const tabOverflow = await page.evaluate(
          () => document.documentElement.scrollWidth - window.innerWidth,
        );
        expect(tabOverflow, `Overflow on / (${tabLabel}) at ${vp.width}px`).toBeLessThanOrEqual(0);

        const clipped = await page.evaluate(() => {
          const panels = Array.from(
            document.querySelectorAll('[role="tabpanel"][data-state="active"]'),
          );
          const panel = panels.find((el) => el.getBoundingClientRect().width > 0);
          if (!panel) return 'missing-panel';
          const btn = panel.querySelector('button[type="submit"]');
          if (!btn) return 'missing-submit';
          return btn.scrollWidth > btn.clientWidth + 1
            ? `submit clipped: ${btn.scrollWidth} > ${btn.clientWidth}`
            : null;
        });
        expect(clipped, `Submit clipped on ${tabLabel} at ${vp.width}px`).toBeNull();
      }

      for (const route of ['/login', '/register']) {
        await page.goto(route);
        await expect(page.locator('h1 >> visible=true')).toHaveCount(1);
        const routeOverflow = await page.evaluate(
          () => document.documentElement.scrollWidth - window.innerWidth,
        );
        expect(routeOverflow, `Overflow on ${route} at ${vp.width}px`).toBeLessThanOrEqual(0);
      }
    }

    // Open combobox at 390px and verify mobile search input font-size >= 16px (no iOS zoom)
    await page.setViewportSize({ width: 390, height: 844 });
    await page.goto('/');
    await page.locator('#home-flight-from').click();
    const comboSearchSize = await page.evaluate(() => {
      const input = document.querySelector('[cmdk-input]');
      return input ? parseFloat(getComputedStyle(input).fontSize) : 0;
    });
    expect(comboSearchSize).toBeGreaterThanOrEqual(16);
    await page.keyboard.press('Escape');

    // Mobile drawer initial focus lands on first navigation link ("Flights"), not Theme controls
    await page.setViewportSize({ width: 390, height: 844 });
    await page.goto('/');
    await page.getByRole('button', { name: 'Open menu' }).click();
    await expect(
      page.getByRole('navigation', { name: 'Mobile navigation' }).getByRole('link', { name: 'Flights' }),
    ).toBeFocused();
    await page.keyboard.press('Escape');

    // ThemeToggle keyboard Esc returns focus cleanly to trigger after exit animation
    await page.setViewportSize({ width: 1280, height: 800 });
    await page.goto('/');
    const themeTrigger = page.getByRole('button', { name: /Color theme/i });
    await themeTrigger.focus();
    await page.keyboard.press('Enter');
    await expect(page.getByRole('menu')).toBeVisible();
    await page.keyboard.press('Escape');
    await expect(page.getByRole('menu')).toBeHidden();
    await expect(themeTrigger).toBeFocused();

    // Verify above-the-fold primary CTA visibility on 1440x900
    await page.setViewportSize({ width: 1440, height: 900 });
    await page.goto('/');
    const searchFlightsBtn = page.getByRole('button', { name: 'Search flights' });
    await expect(searchFlightsBtn).toBeVisible();
    const searchBtnBox = await searchFlightsBtn.boundingBox();
    expect(searchBtnBox).not.toBeNull();
    expect((searchBtnBox?.y ?? 999) + (searchBtnBox?.height ?? 0)).toBeLessThanOrEqual(900);

    // Footer links meet WCAG 2.2 >= 24px target height
    await page.setViewportSize({ width: 1280, height: 800 });
    await page.goto('/');
    const footerHeights = await page.locator('footer a').evaluateAll((links) =>
      links.map((el) => ({
        text: el.textContent?.trim() ?? '',
        height: el.getBoundingClientRect().height,
      })),
    );
    expect(footerHeights.length).toBeGreaterThanOrEqual(5);
    for (const item of footerHeights) {
      expect(item.height, `Footer link "${item.text}" height < 24px`).toBeGreaterThanOrEqual(24);
    }

    // Verify QuickSearchBar airport swap, labeled date popover with disabled past dates, and stepper
    await expect(page.locator('#home-flight-from')).toContainText(/CAI\s*·/);
    await expect(page.locator('#home-flight-to')).toContainText(/JFK\s*·/);
    await page.getByRole('button', { name: 'Swap departure and arrival airports' }).click();
    await expect(page.locator('#home-flight-from')).toContainText(/JFK\s*·/);
    await expect(page.locator('#home-flight-to')).toContainText(/CAI\s*·/);

    await page.locator('#home-flight-date').click();
    await expect(page.getByRole('dialog', { name: 'Choose departure date' })).toBeVisible();

    const now = new Date();
    const yesterday = new Date(now.getFullYear(), now.getMonth(), now.getDate() - 1);
    const defaultDep = new Date(Date.now() + 14 * 86_400_000);
    if (
      yesterday.getFullYear() !== defaultDep.getFullYear() ||
      yesterday.getMonth() !== defaultDep.getMonth()
    ) {
      await page.getByRole('button', { name: /previous month/i }).click();
    }
    const yesterdayIso = [
      yesterday.getFullYear(),
      String(yesterday.getMonth() + 1).padStart(2, '0'),
      String(yesterday.getDate()).padStart(2, '0'),
    ].join('-');
    await expect(page.locator(`[data-day="${yesterdayIso}"] button`)).toBeDisabled();
    await page.keyboard.press('Escape');

    await expect(page.getByTestId('corridor-clock-cai-lhr')).toHaveText(/\d{2}:\d{2}\s*→\s*\d{2}:\d{2}/);
    await expect(page.getByTestId('workspace-preview')).toContainText('CAI → LHR');
    await page.getByRole('link', { name: /London to Tokyo/i }).focus();
    await expect(page.getByTestId('workspace-preview')).toContainText('LHR → HND');
    await expect(page.getByTestId('workspace-preview')).toContainText('Tokyo');
    await expect(page.getByTestId('workspace-preview')).toContainText('JPY');

    await page.getByRole('button', { name: 'Increase adults' }).click();
    await expect(page.locator('#home-flight-adults')).toContainText('2');

    const stepperBox = await page.getByRole('button', { name: 'Increase adults' }).boundingBox();
    expect(stepperBox?.width ?? 0).toBeGreaterThanOrEqual(32);
    expect(stepperBox?.height ?? 0).toBeGreaterThanOrEqual(32);

    await page.locator('#home-flight-from').click();
    await page.getByText('Clear selection').click();
    await expect(page.locator('#home-flight-from')).toContainText('Origin IATA');
  });

  test('associates validation errors via aria-describedby, names /register checkbox, and titles 404 routes', async ({
    page,
  }) => {
    await page.goto('/register');
    const consentBox = page.getByRole('checkbox', { name: /I agree to the Meridian Terms/i });
    await expect(consentBox).toBeVisible();
    const consentTarget = await consentBox.boundingBox();
    expect(consentTarget?.width ?? 0).toBeGreaterThanOrEqual(24);
    expect(consentTarget?.height ?? 0).toBeGreaterThanOrEqual(24);
    await page.getByRole('button', { name: 'Create account' }).click();

    await expect(page.locator('#register-name >> visible=true')).toHaveAttribute('aria-describedby', 'register-name-error');
    await expect(page.locator('#register-email >> visible=true')).toHaveAttribute('aria-describedby', 'register-email-error');
    await expect(page.locator('#register-password >> visible=true')).toHaveAttribute(
      'aria-describedby',
      'register-password-hint register-password-error',
    );
    await expect(page.locator('#register-consent >> visible=true')).toHaveAttribute(
      'aria-describedby',
      'register-consent-error',
    );
    await expect(page.locator('#register-consent-error >> visible=true')).toHaveText(
      'You must accept the terms and privacy policy.',
    );

    await page.goto('/login');
    await page.locator('#login-email >> visible=true').focus();
    await page.keyboard.press('Tab');
    await expect(page.locator('#login-password >> visible=true')).toBeFocused();
    await page.locator('#login-password >> visible=true').fill('SecretPass1');
    const toggleBtn = page.getByRole('button', { name: 'Show password' }).locator('visible=true');
    await toggleBtn.click();
    await expect(page.locator('#login-password >> visible=true')).toHaveAttribute('type', 'text');
    await expect(page.getByRole('button', { name: 'Hide password' }).locator('visible=true')).toHaveAttribute('aria-pressed', 'true');
    await page.getByRole('button', { name: 'Hide password' }).locator('visible=true').click();
    await expect(page.locator('#login-password >> visible=true')).toHaveAttribute('type', 'password');
    await page.locator('#login-password >> visible=true').fill('');
    await page.locator('#main-content').getByRole('button', { name: 'Sign in' }).locator('visible=true').click();
    await expect(page.locator('#login-email >> visible=true')).toHaveAttribute('aria-describedby', 'login-email-error');
    await expect(page.locator('#login-password >> visible=true')).toHaveAttribute(
      'aria-describedby',
      'login-password-error',
    );
    await expect(page.locator('#login-email-error >> visible=true')).toHaveText('Enter a valid email address.');

    await page.getByRole('button', { name: /Color theme/i }).click();
    await page.getByRole('menuitemradio', { name: 'Light' }).click();
    await page.emulateMedia({ reducedMotion: 'reduce' });
    await page.getByRole('button', { name: /Color theme/i }).click();
    const reducedOverlayAnim = await page.locator('[data-meridian-overlay][role="menu"]').evaluate(
      (el) => getComputedStyle(el).animationName,
    );
    expect(reducedOverlayAnim).toBe('meridian-fade-in');
    await page.keyboard.press('Escape');
    await page.emulateMedia({ reducedMotion: 'no-preference' });

    await page.goto('/nonexistent-route-check');
    await expect(page).toHaveTitle(/Page not found/);
  });

  test('passes WCAG 2.2 AA Axe scans on /, auth, verify, and 404 routes in both Light and Obsidian Atlas Dark themes', async ({
    page,
  }) => {
    for (const theme of ['Light', 'Dark'] as const) {
      await page.goto('/');
      await page.getByRole('button', { name: /Color theme/i }).click();
      await page.getByRole('menuitemradio', { name: theme }).click();
      await expect
        .poll(() => page.evaluate(() => document.documentElement.classList.contains('dark')))
        .toBe(theme === 'Dark');
      await page.waitForTimeout(220);
      await scanWcag(page, `/ (${theme})`);

      if (theme === 'Dark') {
        const exposedSvgs = await page.evaluate(
          () =>
            document.querySelectorAll(
              'header svg:not([aria-hidden="true"]), main svg:not([aria-hidden="true"]), footer svg:not([aria-hidden="true"])',
            ).length,
        );
        expect(exposedSvgs, 'Decorative SVGs on / must carry aria-hidden="true"').toBe(0);

        await page.setViewportSize({ width: 390, height: 844 });
        await page.getByRole('button', { name: 'Open menu' }).click();
        await page.waitForTimeout(220);
        const scrimRgb = await page.evaluate(() => {
          const overlays = Array.from(document.querySelectorAll('[data-meridian-overlay]'));
          const backdrop = overlays.find((el) => getComputedStyle(el).position === 'fixed' && el.className.includes('inset-0'));
          if (!backdrop) return null;
          const m = getComputedStyle(backdrop).backgroundColor.match(/\d+/g);
          return m ? m.slice(0, 3).map(Number) : null;
        });
        expect(scrimRgb).not.toBeNull();
        expect(Math.max(...(scrimRgb ?? [255]))).toBeLessThan(40);
        await page.keyboard.press('Escape');
        await page.setViewportSize({ width: 1280, height: 800 });
      }

      for (const route of ['/login', '/register']) {
        await page.goto(route);
        await expect(page.locator('h1 >> visible=true')).toHaveCount(1);
        await page.waitForTimeout(220);
        await scanWcag(page, `${route} (${theme})`);

        // Trigger validation errors and verify inline danger contrast also clears WCAG 2.2 AA
        const submitName = route === '/login' ? 'Sign in' : 'Create account';
        await page.locator('#main-content').getByRole('button', { name: submitName }).click();
        await page.waitForTimeout(100);
        await scanWcag(page, `${route} errors (${theme})`);
      }

      for (const extraRoute of [
        '/forgot-password',
        '/reset-password',
        '/verify-email',
        '/nonexistent-route-check',
      ]) {
        await page.goto(extraRoute);
        await expect(page.locator('h1 >> visible=true')).toHaveCount(1);
        await page.waitForTimeout(220);
        await scanWcag(page, `${extraRoute} (${theme})`);
      }
    }
  });
});
