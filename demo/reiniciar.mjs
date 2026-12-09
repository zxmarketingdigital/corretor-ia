// Recomeça a demonstração: copia demo/inicio/ para demo/dados/ (apaga o que lá estiver).
import { cpSync, rmSync } from 'node:fs';
import { fileURLToPath } from 'node:url';
import { dirname, join } from 'node:path';
const aqui = dirname(fileURLToPath(import.meta.url));
rmSync(join(aqui, 'dados'), { recursive: true, force: true });
cpSync(join(aqui, 'inicio'), join(aqui, 'dados'), { recursive: true });
console.log(JSON.stringify({ ok: true, dados_dir: join(aqui, 'dados') }));
