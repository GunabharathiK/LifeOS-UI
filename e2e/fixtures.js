// Test-only account. It exists only in the throwaway end-to-end database.
export const OWNER = { name: 'Asha Rao', email: 'owner@example.com', password: 'e2e-test-password' };
export const key = (offset = 0) => new Date(Date.now() + 5.5 * 3600_000 + offset * 86_400_000).toISOString().slice(0, 10);
export const headers = { 'X-Requested-With': 'mlo' };
export async function call(page, method, url, data) {
  const res = await page.request[method](`/api${url}`, { headers, data });
  if (!res.ok()) throw new Error(`${method} ${url}: ${res.status()} ${await res.text()}`);
  return res.status() === 204 ? null : res.json();
}
export const shot = (page, name) => (process.env.SHOTS ? page.screenshot({ path: `${process.env.SHOTS}/${name}.png` }) : null);
