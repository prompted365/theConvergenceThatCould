import http from 'node:http';
import { WebSocketServer } from 'ws';
import { v4 as uuid } from 'uuid';
import { readFileSync, existsSync } from 'node:fs';

const PORT = process.env.PORT || 3002;
const PATH = process.env.MCP_PATH || '/mcp';
const API_KEY = process.env.MCP_API_KEY || '';

const server = http.createServer((req, res) => {
  if (req.url === '/health') return res.writeHead(200).end('ok');
  res.writeHead(404).end('not found');
});

const wss = new WebSocketServer({ noServer: true });

server.on('upgrade', (req, socket, head) => {
  const url = new URL(req.url, `http://${req.headers.host}`);
  const key = req.headers['x-mcp-key'] || url.searchParams.get('key') || '';
  if (API_KEY && key !== API_KEY) {
    socket.write('HTTP/1.1 401 Unauthorized\r\n\r\n'); socket.destroy(); return;
  }
  if (url.pathname !== PATH) {
    socket.write('HTTP/1.1 404 Not Found\r\n\r\n'); socket.destroy(); return;
  }
  wss.handleUpgrade(req, socket, head, (ws) => wss.emit('connection', ws, req));
});

function send(ws, obj){ if (ws.readyState === 1) ws.send(JSON.stringify(obj)); }
function result(ws, id, payload){ send(ws, { jsonrpc:'2.0', id, result: payload }); }
function error(ws, id, code, message){ send(ws, { jsonrpc:'2.0', id, error: { code, message } }); }
function event(ws, type, payload){ send(ws, { jsonrpc:'2.0', method:'event', params:{ type, ...payload } }); }

const tools = [
  { name: 'qoq.index', description: 'Return the QoQ manifest (optionally refresh by running analyzer).' },
  { name: 'qoq.status', description: 'Return manifest status.' },
  { name: 'qoq.locate', description: 'Search symbols by substring.' },
  { name: 'covenant.evaluate', description: 'Evaluate covenant against manifest.' }
];

function loadManifest(){
  const p = 'qoq.manifest.json';
  if (!existsSync(p)) return { version:'0', repo:{}, tree:[], symbols:[], flows:[], status:{generatedAt:null} };
  return JSON.parse(readFileSync(p, 'utf8'));
}

wss.on('connection', (ws) => {
  ws.id = uuid();
  ws.isAlive = true;
  ws.on('pong', () => ws.isAlive = true);

  ws.on('message', async (buf) => {
    let m; try { m = JSON.parse(buf.toString()); } catch { return error(ws, null, 'invalid_json','Message must be JSON'); }

    if (m.method === 'initialize') return result(ws, m.id, { protocol:'mcp', version:'1.0', tools });

    if (m.method === 'tools/call') {
      const { name, arguments: args = {} } = m.params || {};
      if (!name) return error(ws, m.id, 'bad_request', 'Missing tool name');

      try {
        if (name === 'qoq.index') {
          if (args.refresh) {
            // Optionally run analyzer via child_process here
          }
          return result(ws, m.id, loadManifest());
        }
        if (name === 'qoq.status') {
          const man = loadManifest(); return result(ws, m.id, man.status || {});
        }
        if (name === 'qoq.locate') {
          const q = (args.query || '').toLowerCase();
          const man = loadManifest();
          const hits = man.symbols.filter(s => (s.export || '').toLowerCase().includes(q) || (s.file || '').toLowerCase().includes(q));
          return result(ws, m.id, { hits });
        }
        if (name === 'covenant.evaluate') {
          const man = loadManifest();
          return result(ws, m.id, { ok:true, target: args.target || null, counts: { files: man.tree.length, symbols: man.symbols.length, flows: man.flows.length } });
        }
        return error(ws, m.id, 'not_found', `Unknown tool: ${name}`);
      } catch (e) {
        return error(ws, m.id, 'tool_error', e?.message || 'Tool failed');
      }
    }

    if ('id' in m) return error(ws, m.id, 'method_not_found', `Unknown method: ${m.method}`);
  });
});

const interval = setInterval(() => {
  for (const ws of wss.clients) { if (!ws.isAlive) ws.terminate(); ws.isAlive = false; ws.ping(); }
}, 15000);

server.listen(PORT, () => console.log(`[mcp-gateway] ws://localhost:${PORT}${PATH}`));
