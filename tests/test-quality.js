import assert from 'node:assert/strict';
import { writeFile } from 'node:fs/promises';
import { parseArgs } from 'node:util';
import { Builder, By, Key, until } from 'selenium-webdriver';
import chrome from 'selenium-webdriver/chrome.js';

const baseUrl = 'http://localhost:5173';
const timeout = 10000;
const apiPaths = ['/api/auth/login', '/api/viajes', '/api/conductores'];

async function waitForApiResponses(driver) {
  const responses = new Map();
  const pending = new Map();

  await driver.wait(async () => {
    for (const { message } of await driver.manage().logs().get('performance')) {
      const { method, params } = JSON.parse(message).message;
      if (method === 'Network.responseReceived' && ['XHR', 'Fetch'].includes(params.type)) {
        const { pathname, search } = new URL(params.response.url);
        if (search || !apiPaths.includes(pathname)) continue;

        assert.equal(params.response.status, 200, `Respuesta HTTP ${params.response.status} en ${pathname}`);
        pending.set(params.requestId, pathname);
      }

      if (method === 'Network.loadingFinished' && pending.has(params.requestId)) {
        responses.set(pending.get(params.requestId), params.requestId);
        pending.delete(params.requestId);
      }
    }

    return apiPaths.every(path => responses.has(path));
  }, timeout, () => `Faltan respuestas de la API: ${apiPaths.filter(path => !responses.has(path)).join(', ')}`);

  return responses;
}

async function checkDashboard(driver, requestId) {
  const { body, base64Encoded } = await driver.sendAndGetDevToolsCommand(
    'Network.getResponseBody', { requestId }
  );
  const trips = JSON.parse(base64Encoded ? Buffer.from(body, 'base64').toString('utf8') : body);
  assert.ok(Array.isArray(trips), 'La respuesta de viajes debe ser una lista.');

  const tons = trips.reduce((total, trip) => total + Number(trip.tonelaje), 0);
  const billing = trips.reduce((total, trip) => total + Number(trip.valorPago), 0);
  assert.ok(Number.isFinite(tons) && Number.isFinite(billing), 'La API devolvió valores inválidos para los indicadores.');

  const expected = await driver.executeScript((tons, count, billing) => ({
    'total tonelaje': `${tons.toLocaleString(undefined, { maximumFractionDigits: 1 })} Ton`,
    'viajes completados': String(count),
    'eficiencia de carga': `${(count ? tons / count : 0).toFixed(1)} Ton/viaje`,
    'valor total flete': `$${billing.toLocaleString()}`
  }), tons, trips.length, billing);

  const loading = By.xpath("//*[text()='Cargando ranking...']");
  await driver.wait(async () => (await driver.findElements(loading)).length === 0,
    timeout, 'El panel sigue cargando las métricas.');
  const cards = await driver.findElements(By.css('.kpi-card'));
  assert.equal(cards.length, Object.keys(expected).length, 'Número incorrecto de indicadores del panel.');

  const seen = new Set();
  for (const card of cards) {
    assert.ok(await card.isDisplayed(), 'Hay un indicador oculto.');
    const label = (await card.findElement(By.css('.text-uppercase')).getText()).toLowerCase();
    const value = await card.findElement(By.css('h3')).getText();
    assert.ok(Object.hasOwn(expected, label) && !seen.has(label), `Indicador inesperado o duplicado: ${label}`);
    assert.equal(value, expected[label], `El indicador «${label}» no coincide con la respuesta de viajes.`);
    seen.add(label);
  }
}

async function runQualityTest() {
  const { values } = parseArgs({ options: {
    headed: { type: 'boolean' },
    screenshot: { type: 'string' }
  } });
  const { ADMIN_EMAIL = 'admin@novapalma.com', ADMIN_PASSWORD } = process.env;
  assert.ok(ADMIN_PASSWORD, 'Configura ADMIN_PASSWORD con la contraseña de la cuenta de pruebas.');

  const options = new chrome.Options()
    .addArguments('--disable-dev-shm-usage', '--window-size=1440,1000')
    .setLoggingPrefs({ performance: 'ALL' });
  if (!values.headed) options.addArguments('--headless');

  const driver = await new Builder().forBrowser('chrome').setChromeOptions(options).build();
  try {
    await driver.manage().setTimeouts({ pageLoad: 20000 });
    await driver.sendDevToolsCommand('Network.enable');
    console.log(`Abriendo Novapalma en Chrome ${values.headed ? 'visible' : 'sin ventana'}.`);

    await driver.get(`${baseUrl}/login`);
    const email = await driver.wait(until.elementLocated(By.css('input[type="email"]')), timeout);
    await driver.wait(until.elementIsVisible(email), timeout);
    await email.sendKeys(ADMIN_EMAIL);
    await driver.findElement(By.css('input[type="password"]')).sendKeys(ADMIN_PASSWORD, Key.ENTER);

    await driver.wait(async () => {
      const error = await driver.findElements(By.css('.alert-danger'));
      if (error.length) throw new Error(`Inicio de sesión rechazado: ${await error[0].getText()}`);
      const { origin, pathname } = new URL(await driver.getCurrentUrl());
      return origin === baseUrl && pathname === '/';
    }, timeout, 'El inicio de sesión no llevó al panel principal.');

    const cookie = await driver.manage().getCookie('token');
    assert.ok(cookie?.httpOnly, 'La cookie de sesión token debe estar presente y ser HttpOnly.');
    console.log('Inicio de sesión, redirección al panel y cookie HttpOnly verificados.');

    const responses = await waitForApiResponses(driver);
    await checkDashboard(driver, responses.get('/api/viajes'));
    console.log('La API respondió con HTTP 200 y los cuatro indicadores coinciden con los datos de viajes.');

    if (values.screenshot) {
      await writeFile(values.screenshot, await driver.takeScreenshot(), 'base64');
      console.log(`Captura del panel guardada en ${values.screenshot}`);
    }
  } finally {
    await driver.quit();
  }
}

runQualityTest().catch(error => {
  console.error(`Falló la prueba E2E: ${error.message}`);
  process.exitCode = 1;
});
