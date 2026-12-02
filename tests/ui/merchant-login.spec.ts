import { test, expect } from '../../fixtures';

test.describe('Merchant Portal - login', { tag: ['@ui', '@merchant'] }, () => {
  test('MP-UI-001 admin can log in and land on the merchant list', { tag: ['@sanity', '@regression'] }, async ({ merchantLogin, env, page }) => {
    await merchantLogin.open();
    await merchantLogin.login(env.merchantAdmin);
    await expect(page.getByRole('heading', { name: 'Merchants' })).toBeVisible();
  });

  test('MP-UI-002 invalid password shows an error and no session is created', { tag: '@regression' }, async ({ merchantLogin, env, page }) => {
    await merchantLogin.open();
    const message = await merchantLogin.loginExpectingError({ username: env.merchantAdmin.username, password: 'wrong-password' });
    expect(message).toContain('Invalid username or password');
    await expect(page).toHaveURL(/\/login/);
  });
});

test.describe('Staff Portal - login', { tag: ['@ui', '@staff'] }, () => {
  test('SP-UI-001 staff user can log in and see the orders page', { tag: ['@sanity', '@regression'] }, async ({ staffLogin, env, page }) => {
    await staffLogin.open();
    await staffLogin.login(env.staffUser);
    await expect(page.getByRole('button', { name: 'New order' })).toBeVisible();
  });
});
