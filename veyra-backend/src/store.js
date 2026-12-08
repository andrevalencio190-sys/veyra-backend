import { existsSync, mkdirSync, readFileSync, renameSync, writeFileSync } from 'node:fs';
import { dirname } from 'node:path';

// Banco simples em arquivo JSON para o piloto.
// Para escala real, migrar para PostgreSQL (ex.: Supabase/Neon) mantendo as rotas.
export class JsonStore {
  constructor(file) {
    this.file = file;
    this.data = { users: [], orders: [] };
    if (file && existsSync(file)) {
      this.data = JSON.parse(readFileSync(file, 'utf8'));
    }
  }
  save() {
    if (!this.file) return; // modo memória (testes)
    mkdirSync(dirname(this.file), { recursive: true });
    const tmp = `${this.file}.tmp`;
    writeFileSync(tmp, JSON.stringify(this.data, null, 2));
    renameSync(tmp, this.file);
  }
}
