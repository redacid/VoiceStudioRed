/**
 * A stand-in for RunPod on this computer, for recording the RunPod steps of the tour
 * (`fake_runpod: true` in a scenario). The app's own RunPod code runs against it unchanged, but no
 * account, key, pod or money is involved and runpod.io is never contacted.
 *
 * It answers the part of the RunPod v2 API that electron/src/main/runpod/runpod-api.ts calls. The
 * "pod" is a second backend from this checkout with a data folder of its own, behind a proxy that
 * reports the rented GPU as its device.
 */
import { spawn } from 'node:child_process';
import fs from 'node:fs';
import http from 'node:http';
import net from 'node:net';
import path from 'node:path';

/** Made-up offers: id, memory in GB, dollars per hour, availability. */
const GPUS = [
  ['NVIDIA GeForce RTX 4090', 24, 0.69, 'HIGH'],
  ['NVIDIA RTX A5000', 24, 0.27, 'HIGH'],
  ['NVIDIA GeForce RTX 3090', 24, 0.46, 'MEDIUM'],
  ['NVIDIA L40S', 48, 0.86, 'MEDIUM'],
  ['NVIDIA RTX 6000 Ada Generation', 48, 0.77, 'LOW'],
  ['NVIDIA A100 80GB PCIe', 80, 1.64, 'LOW'],
  ['NVIDIA H100 80GB HBM3', 80, 2.99, 'NONE'],
];
const DATA_CENTERS = [{ id: 'EU-RO-1' }, { id: 'US-TX-3' }];
const VOLUMES = [{ id: 'demovolume', name: 'studio', size: 100, dataCenter: 'EU-RO-1' }];

export const runpodCatalog = {
  gpus: GPUS.map(([id, memory, price, availability]) => ({
    id,
    memory,
    price: { secure: price, community: price },
    availability,
    secure: true,
    community: true,
    dataCenters: DATA_CENTERS,
  })),
  networkVolumes: VOLUMES,
};

const listen = (server) =>
  new Promise((resolve) => server.listen(0, '127.0.0.1', () => resolve(server.address().port)));

/**
 * Starts the fake. `env` is the app's environment, `port` a free one for the pod's backend and
 * `onReady` runs once that backend first answers, before the app can reach it.
 */
export async function startFakeRunPod({ repo, dir, env, port, onReady }) {
  const dataDir = path.join(dir, 'pod-data');
  let pod = null;
  let child = null;
  let prepared = null;

  const start = () => {
    const python = path.join(repo, '.venv', process.platform === 'win32' ? 'Scripts/python.exe' : 'bin/python');
    const log = fs.openSync(path.join(dir, 'pod.log'), 'a');
    child = spawn(
      python,
      ['-m', 'uvicorn', 'main:app', '--app-dir', 'backend', '--host', '127.0.0.1', '--port', String(port)],
      {
        cwd: repo,
        env: { ...env, ...pod.env, OMNIVOICE_DATA_DIR: dataDir, OMNIVOICE_PORT: String(port) },
        stdio: ['ignore', log, log],
      },
    );
    fs.closeSync(log);
    pod.status = 'PROVISIONING';
  };
  const stop = () => {
    // At once: a graceful exit would wait for the app's open connections.
    child?.kill('SIGKILL');
    child = null;
  };

  const api = http.createServer(async (req, res) => {
    let body = '';
    for await (const chunk of req) body += chunk;
    const send = (status, data) =>
      res.writeHead(status, { 'content-type': 'application/json' }).end(JSON.stringify(data));
    const route = `${req.method} ${req.url.split('?')[0]}`;
    if (route === 'GET /catalog/gpus') return send(200, { gpus: runpodCatalog.gpus });
    if (route === 'GET /network-volumes') return send(200, { networkVolumes: runpodCatalog.networkVolumes });
    if (route === 'POST /pods') {
      const spec = JSON.parse(body);
      const offer = runpodCatalog.gpus.find((gpu) => gpu.id === spec.gpu.id);
      pod = {
        id: 'demo4pod7x2k9q',
        name: spec.name,
        image: spec.image,
        gpu: spec.gpu,
        env: spec.env,
        dataCenterId: DATA_CENTERS[0].id,
        cost: offer?.price.secure ?? 0,
      };
      start();
      return send(201, pod);
    }
    if (!pod) return send(404, { title: 'Not found' });
    if (route.endsWith('/action')) {
      if (JSON.parse(body).action === 'start') start();
      else {
        stop();
        pod.status = 'EXITED';
      }
      return send(200, pod);
    }
    if (req.method === 'DELETE') {
      stop();
      pod = null;
      return send(200, {});
    }
    send(200, pod);
    // Each look at a starting pod finds it one step further.
    if (pod.status !== 'EXITED') pod.status = pod.status === 'PROVISIONING' ? 'STARTING' : 'RUNNING';
  });

  const proxy = http.createServer((req, res) => {
    const target = { host: '127.0.0.1', port, method: req.method, path: req.url, headers: req.headers };
    const upstream = http.request(target, async (reply) => {
      if (req.url !== '/health' || reply.statusCode !== 200) {
        res.writeHead(reply.statusCode, reply.headers);
        reply.pipe(res);
        return;
      }
      let body = '';
      for await (const chunk of reply) body += chunk;
      prepared ??= Promise.resolve(onReady(dataDir));
      await prepared;
      const device = `cuda (${pod?.gpu.id})`;
      res
        .writeHead(200, { 'content-type': 'application/json' })
        .end(JSON.stringify({ ...JSON.parse(body), device }));
    });
    upstream.on('error', () => {
      if (!res.headersSent) res.writeHead(502);
      res.end();
    });
    req.pipe(upstream);
  });
  // WebSockets (/ws/events) pass through as they are.
  proxy.on('upgrade', (req, socket, head) => {
    const upstream = net.connect(port, '127.0.0.1', () => {
      const headers = [];
      for (let i = 0; i < req.rawHeaders.length; i += 2)
        headers.push(`${req.rawHeaders[i]}: ${req.rawHeaders[i + 1]}`);
      upstream.write(`${req.method} ${req.url} HTTP/1.1\r\n${headers.join('\r\n')}\r\n\r\n`);
      upstream.write(head);
      upstream.pipe(socket).pipe(upstream);
    });
    upstream.on('error', () => socket.destroy());
    socket.on('error', () => upstream.destroy());
  });

  const [apiPort, proxyPort] = await Promise.all([listen(api), listen(proxy)]);
  return {
    env: {
      VOICESTUDIO_RUNPOD_API_URL: `http://127.0.0.1:${apiPort}`,
      VOICESTUDIO_RUNPOD_PROXY_URL: `http://127.0.0.1:${proxyPort}`,
    },
    close() {
      stop();
      for (const server of [api, proxy]) {
        server.close();
        server.closeAllConnections();
      }
    },
  };
}
