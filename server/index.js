import http from 'node:http';
import { SERVER_HOST, SERVER_PORT } from './config.js';
import { routeApiRequest } from './routes/projectsHandler.js';
import { routeAdminRequest } from './routes/adminHandler.js';
import { bootstrapAdmin } from './services/adminStorage.js';
import { applySchema, isDatabaseConfigured } from './services/postgres.js';

export function createAppServer() {
  return http.createServer(async (req, res) => {
    if ((req.url || '').startsWith('/api')) {
      const handled = await routeAdminRequest(req, res).catch((err) => {
        if (err?.statusCode) {
          res.writeHead(err.statusCode, {
            'Content-Type': 'application/json; charset=utf-8',
            'X-Content-Type-Options': 'nosniff',
          });
          res.end(JSON.stringify({ error: err.message, code: err.code || 'API_ERROR' }));
          return true;
        }
        console.error('[Tech Era Studio API] Erro administrativo:', err?.name || 'Error');
        res.writeHead(500, { 'Content-Type': 'application/json; charset=utf-8' });
        res.end(JSON.stringify({ error: 'Ocorreu um erro interno ao processar a solicitação.', code: 'INTERNAL_ERROR' }));
        return true;
      });
      if (!handled && !res.writableEnded) await routeApiRequest(req, res);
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
  if (process.env.NODE_ENV === 'production' && !isDatabaseConfigured()) {
    throw new Error('DATABASE_URL é obrigatório em produção; o fallback JSON foi desativado.');
  }
  if (isDatabaseConfigured()) await applySchema();
  await bootstrapAdmin();
  const server = createAppServer();
  server.listen(SERVER_PORT, SERVER_HOST, () => {
    console.log(
      `Tech Era Studio API ativa em http://${SERVER_HOST}:${SERVER_PORT}`
    );
  });
}
