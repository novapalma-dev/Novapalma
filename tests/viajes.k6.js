import { check, fail, sleep } from 'k6';
import exec from 'k6/execution';
import http from 'k6/http';

const api = 'https://novapalma-api-pruebas.onrender.com/api';
const mode = __ENV.PRUEBA_MODO || 'carga';
const profiles = {
  demo: [
    { target: 5, duration: '10s' },
    { target: 5, duration: '35s' },
    { target: 0, duration: '5s' },
  ],
  carga: [
    { target: 15, duration: '30s' },
    { target: 15, duration: '3m' },
    { target: 0, duration: '15s' },
  ],
  estres: [
    { target: 15, duration: '30s' },
    { target: 15, duration: '75s' },
    { target: 20, duration: '15s' },
    { target: 20, duration: '75s' },
    { target: 25, duration: '15s' },
    { target: 25, duration: '75s' },
    { target: 15, duration: '15s' },
    { target: 15, duration: '75s' },
    { target: 0, duration: '15s' },
  ],
  quiebre: [
    { target: 25, duration: '20s' },
    { target: 25, duration: '40s' },
    { target: 35, duration: '10s' },
    { target: 35, duration: '40s' },
    { target: 45, duration: '10s' },
    { target: 45, duration: '40s' },
    { target: 55, duration: '10s' },
    { target: 55, duration: '40s' },
    { target: 0, duration: '20s' },
  ],
};

if (!Object.hasOwn(profiles, mode)) throw new Error('Usa carga, estres, quiebre o demo en PRUEBA_MODO.');

const thresholds = {
  carga: {
    'http_req_duration{operacion:consulta}': ['p(95)<500'],
    'http_req_duration{operacion:registro}': ['p(95)<500'],
    'checks{operacion:consulta}': ['rate>0.99'],
    'checks{operacion:registro}': ['rate>0.99'],
  },
  quiebre: {
    'http_req_failed{scenario:viajes}': [
      { threshold: 'rate<0.05', abortOnFail: true, delayAbortEval: '30s' },
    ],
    'http_req_duration{scenario:viajes}': [
      { threshold: 'p(95)<1500', abortOnFail: true, delayAbortEval: '30s' },
    ],
    'checks{scenario:viajes}': [
      { threshold: 'rate>0.95', abortOnFail: true, delayAbortEval: '30s' },
    ],
  },
};

export const options = {
  maxRedirects: 0,
  setupTimeout: '2m',
  summaryTimeUnit: 'ms',
  summaryTrendStats: ['p(50)', 'p(95)', 'p(99)', 'count'],
  scenarios: {
    viajes: { executor: 'ramping-vus', startVUs: 0, stages: profiles[mode] },
  },
  thresholds: thresholds[mode] ?? {},
};

function request(method, path, operation, data, token) {
  return http.request(method, api + path, data ? JSON.stringify(data) : null, {
    headers: {
      'Content-Type': 'application/json',
      ...(token && { Cookie: `token=${token}` }),
    },
    tags: { operacion: operation },
    timeout: operation === 'preparacion' ? '90s' : '10s',
  });
}

export function setup() {
  if (!__ENV.PRUEBA_CLAVE) fail('Falta la contraseña del operador de pruebas.');
  const login = request('POST', '/auth/login', 'preparacion', {
    correo: 'operador.pruebas@example.com',
    password: __ENV.PRUEBA_CLAVE,
  });
  const token = login.cookies.token?.[0]?.value;
  if (login.status !== 200 || !token) fail(`Inicio de sesión: HTTP ${login.status}.`);

  const drivers = request('GET', '/conductores', 'preparacion', null, token);
  const vehicles = request('GET', '/vehiculos', 'preparacion', null, token);
  if (drivers.status !== 200 || vehicles.status !== 200) {
    fail(`Consulta de datos de prueba: HTTP ${drivers.status} / ${vehicles.status}.`);
  }
  const driver = drivers.json().find(item => item.cedula === '99000001');
  const vehicle = vehicles.json().find(item => item.placa === 'TST001');
  if (!driver || !vehicle) fail('Faltan el conductor o el vehículo de pruebas.');
  return {
    token, driverId: driver.id, vehicleId: vehicle.id,
    ticketBase: 1000000000 + Math.floor(Math.random() * 1000000000),
  };
}

function jsonOrNull(response) {
  try {
    return response.json();
  } catch {
    return null;
  }
}

export default function ({ token, driverId, vehicleId, ticketBase }) {
  const iteration = exec.scenario.iterationInTest;
  if (iteration % 5 === 4) {
    const ticket = ticketBase + iteration;
    const response = request('POST', '/viajes', 'registro', {
      ticket, driverId, vehicleId,
      fecha: new Date().toISOString(),
      origen: 'Pruebas de rendimiento',
      producto: 'FRUTO',
      tonelaje: 20,
      valorPago: 400000,
      porcentajeConductor: 20,
    }, token);
    check(response, { 'registro guarda el tiquete y el pago correctos': res => {
      const trip = res.status === 201 ? jsonOrNull(res) : null;
      return trip?.ticket === ticket && Number(trip.valorConductor) === 80000;
    } }, { operacion: 'registro' });
  } else {
    const response = request('GET', '/viajes?page=1&limit=15', 'consulta', null, token);
    check(response, { 'consulta devuelve una página de viajes': res => {
      const page = res.status === 200 ? jsonOrNull(res) : null;
      return Array.isArray(page?.data) && page.data.length <= 15 && Boolean(page.pagination);
    } }, { operacion: 'consulta' });
  }
  sleep(5 + Math.random() * 3);
}
