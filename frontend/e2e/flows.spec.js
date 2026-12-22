import { test, expect } from '@playwright/test';

async function login(page, email) {
  await page.goto('/login');
  await page.getByLabel('Email').fill(email);
  await page.getByLabel('Parolă').fill('parola123');
  await page.getByRole('button', { name: 'Intră în cont' }).click();
}

test('student: caută cursul, se înscrie, îl vede la "Înscrierile mele" și anulează', async ({ page }) => {
  await login(page, 'student1@test.ro');
  await expect(page.getByRole('heading', { name: 'Cursuri opționale' })).toBeVisible();

  await page.getByPlaceholder('Caută după titlu sau profesor').fill('un singur loc');
  await page.getByRole('button', { name: 'Caută' }).click();
  const course = page.getByTestId('course').filter({ hasText: 'Curs cu un singur loc' });
  await expect(course).toHaveCount(1);

  await course.getByRole('button', { name: 'Înscrie-te' }).click();
  await expect(page.getByText('Curs cu un singur loc: Înscris')).toBeVisible();
  await expect(course.getByText('Locuri: 1 / 1')).toBeVisible();

  await page.getByRole('link', { name: 'Înscrierile mele' }).click();
  const row = page.getByTestId('enrollment').filter({ hasText: 'Curs cu un singur loc' });
  await expect(row.getByText('Înscris')).toBeVisible();

  page.on('dialog', (d) => d.accept());
  await row.getByRole('button', { name: 'Anulează' }).click();
  await expect(row.getByText('Anulat')).toBeVisible();
});

test('student 2 intră pe lista de așteptare când cursul e plin', async ({ page }) => {
  // student3 ocupa locul prin API
  const res = await page.request.post('/api/auth/login', { data: { email: 'student3@test.ro', password: 'parola123' } });
  const { token } = await res.json();
  const list = await page.request.get('/api/courses?search=un singur loc', { headers: { Authorization: `Bearer ${token}` } });
  const courseId = (await list.json()).items[0].id;
  await page.request.post(`/api/courses/${courseId}/enroll`, { headers: { Authorization: `Bearer ${token}` } });

  await login(page, 'student2@test.ro');
  await page.getByPlaceholder('Caută după titlu sau profesor').fill('un singur loc');
  await page.getByRole('button', { name: 'Caută' }).click();
  await page.getByRole('button', { name: 'Intră pe lista de așteptare' }).click();
  await expect(page.getByText('Curs cu un singur loc: Listă de așteptare')).toBeVisible();
});

test('admin: vede raportul și adaugă un curs; studentul nu vede pagina de admin', async ({ page }) => {
  await login(page, 'admin@test.ro');
  await expect(page.getByRole('heading', { name: 'Administrare cursuri' })).toBeVisible();

  await page.getByLabel('Titlu').fill('Curs adăugat din E2E');
  await page.getByLabel('Profesor').fill('Prof E2E');
  await page.getByLabel('Capacitate').fill('15');
  await page.getByLabel('Început înscrieri').fill('2026-01-01');
  await page.getByLabel('Sfârșit înscrieri').fill('2030-01-01');
  await page.getByRole('button', { name: 'Adaugă' }).click();
  await expect(page.getByRole('cell', { name: 'Curs adăugat din E2E' })).toBeVisible();

  await page.getByRole('button', { name: 'Ieșire' }).click();
  await login(page, 'student1@test.ro');
  await page.goto('/admin');
  await expect(page).toHaveURL(/\/courses/);
});

test('student: deschide pagina de detalii a unui curs', async ({ page }) => {
  await login(page, 'student4@test.ro');
  await page.getByPlaceholder('Caută după titlu sau profesor').fill('Baze de date 1');
  await page.getByRole('button', { name: 'Caută' }).click();
  await page.getByRole('link', { name: 'Baze de date 1' }).click();
  await expect(page).toHaveURL(/\/courses\/\d+/);
  await expect(page.getByRole('heading', { name: 'Baze de date 1' })).toBeVisible();
  await expect(page.getByText('Nu ești înscris')).toBeVisible();
  await page.getByRole('button', { name: 'Înscrie-te' }).click();
  await expect(page.locator('.badge.ACTIVE')).toBeVisible();
});

