// Creates .env with a random SESSION_SECRET and admin password. Never overwrites an existing .env.
import { randomBytes } from 'node:crypto';
import { existsSync, readFileSync, writeFileSync } from 'node:fs';

if (existsSync('.env')) {
  console.log('Plik .env już istnieje — nic nie zmieniono.');
  process.exit(0);
}
const password = randomBytes(12).toString('base64url');
const env = readFileSync('.env.example', 'utf-8')
  .replace(/^DOMAIN=.*$/m, 'DOMAIN=localhost')
  .replace(/^APP_PASSWORD=.*$/m, `APP_PASSWORD=${password}`)
  .replace(/^SESSION_SECRET=.*$/m, `SESSION_SECRET=${randomBytes(32).toString('hex')}`);
writeFileSync('.env', env, { mode: 0o600 });
console.log(`Utworzono .env\n  login: admin\n  hasło: ${password}\nZmienisz je w pliku .env (APP_PASSWORD).`);
