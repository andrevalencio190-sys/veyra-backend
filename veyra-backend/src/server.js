import { createServer } from 'node:http';
import { createApp } from './app.js';

const port = Number(process.env.PORT || 3000);
if (!process.env.AUTH_SECRET) console.warn('AVISO: defina AUTH_SECRET forte em produção.');
const server = createServer(createApp({ dataFile: process.env.DATA_FILE || './data.json' }));
server.listen(port, () => console.log(`Veyra backend ouvindo em http://localhost:${port}`));
