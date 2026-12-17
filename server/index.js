import http from 'node:http';
import { SERVER_HOST, SERVER_PORT } from './config.js';
import { routeApiRequest } from './routes/projectsHandler.js';

export function createAppServer() {
  return http.createServer(async (req, res) => {
    if ((req.url || '').startsWith('/api')) {
      await routeApiRequest(req, res);
      return;
    }

    res.writeHead(404, { 'Content-Type': 'application/json; charset=utf-8' });
    res.end(JSON.stringify({ error: 'Rota não encontrada.' }));
  });
}

// Start listening only when executed directly
const isDirectExecution =
  process.argv[1] &&
  import.meta.url.endsWith(process.argv[1].replace(/\\/g, '/').split('/').pop());

if (isDirectExecution) {
  const server = createAppServer();
  server.listen(SERVER_PORT, SERVER_HOST, () => {
    console.log(
      `Tech Era Studio API ativa em http://${SERVER_HOST}:${SERVER_PORT}`
    );
  });
}
