# Preparacion y operacion de produccion

Esta guia permite desplegar el artefacto en una VM Ubuntu con PM2, Nginx y
HTTPS. Requiere una cuenta de Oracle Cloud, una VM creada, una IP pública
reservada y un dominio que controle quien despliega.

## Requisitos

- Node.js 24 LTS (ver `.nvmrc`).
- npm y Git.
- Para ejecutar E2E cloud: Docker compatible, Rancher Desktop o Docker Engine
  y la CLI `npx supabase`.
- Las variables publicas de Supabase si se habilita el modo cloud.

## Instalacion desde un checkout limpio

```bash
git clone https://github.com/jsayanes/HorariosDocentes.git
cd HorariosDocentes
cp .env.example .env.local
npm ci
npm run lint
npm run typecheck
npm run test:run
npm run build
```

Para validar la aplicacion con los flujos cloud, primero inicie y reinicie la
base local:

```bash
npx supabase start
npx supabase db reset
# Copie URL y clave anon de `npx supabase status` a .env.local
npx playwright install --with-deps chromium firefox webkit
npm run test:e2e
```

## Artefacto standalone

`next.config.ts` define `output: "standalone"`. Despues de `npm run build`,
Next genera `.next/standalone/server.js`. Antes de iniciarlo, copie los
recursos que Next no incorpora automaticamente:

```bash
mkdir -p .next/standalone/public .next/standalone/.next
if [ -d public ]; then cp -a public/. .next/standalone/public/; fi
cp -a .next/static .next/standalone/.next/
HOSTNAME=127.0.0.1 PORT=3000 node .next/standalone/server.js
```

Compruebe en otra terminal:

```bash
curl -I http://127.0.0.1:3000
```

En Windows, use el equivalente de PowerShell para crear y copiar directorios.
No cambie el script `dev`: para desarrollo de LAN sigue usando
`next dev --hostname 0.0.0.0` y puede abrirse desde la IP privada del equipo.

Ejemplo equivalente en PowerShell:

```powershell
New-Item -ItemType Directory -Force .next/standalone/public, .next/standalone/.next
if (Test-Path public) { Copy-Item public/* .next/standalone/public -Recurse -Force }
Copy-Item .next/static .next/standalone/.next -Recurse -Force
$env:HOSTNAME = "127.0.0.1"
$env:PORT = "3000"
node .next/standalone/server.js
```

## Preparar la VM Ubuntu

En Oracle Cloud cree una instancia Always Free, asóciele una IP pública
reservada y abra únicamente TCP 22 desde IPs administrativas, y TCP 80/443
desde Internet. Cree un registro DNS `A` para el dominio hacia esa IP antes de
pedir el certificado.

En la VM instale las dependencias:

```bash
sudo apt update
sudo apt full-upgrade -y
sudo apt install -y ca-certificates curl git nginx ufw build-essential
curl -fsSL https://deb.nodesource.com/setup_24.x -o /tmp/nodesource_setup.sh
sudo -E bash /tmp/nodesource_setup.sh
sudo apt install -y nodejs
sudo npm install -g pm2
node --version
pm2 --version
```

Use una cuenta sin privilegios administrativos para el proceso:

```bash
sudo adduser --disabled-password --gecos "" deploy
sudo mkdir -p /var/www/planificador-docente
sudo chown -R deploy:deploy /var/www/planificador-docente
sudo -u deploy git clone https://github.com/jsayanes/HorariosDocentes.git /var/www/planificador-docente
```

## Variables de producción

En `/var/www/planificador-docente/.env.production` guarde solamente las
variables públicas requeridas por el modo cloud y protéjalo:

```bash
sudo -u deploy touch /var/www/planificador-docente/.env.production
sudo chmod 600 /var/www/planificador-docente/.env.production
```

Nunca agregue `SUPABASE_SERVICE_ROLE_KEY` al archivo, a PM2 ni al bundle.

## PM2

`ecosystem.config.cjs` define el proceso de produccion con escucha interna en
`127.0.0.1:3000`, pensado para que Nginx sea el unico punto publico. Ajuste el
`cwd` al directorio real del servidor antes de usarlo. Luego:

```bash
pm2 start ecosystem.config.cjs
pm2 status
pm2 logs planificador-docente --lines 200
```

Integre PM2 con systemd una sola vez y compruebe el reinicio:

```bash
sudo -u deploy pm2 save
sudo env PATH=$PATH pm2 startup systemd -u deploy --hp /home/deploy
sudo systemctl enable pm2-deploy
sudo systemctl restart pm2-deploy
sudo systemctl status pm2-deploy --no-pager
```

## Nginx, firewall y HTTPS

Reemplace `__PLANIFICADOR_DOMAIN__` en
`ops/nginx/planificador-docente.conf` por el dominio real y habilite el sitio:

```bash
sudo cp ops/nginx/planificador-docente.conf /etc/nginx/sites-available/planificador-docente
sudo ln -s /etc/nginx/sites-available/planificador-docente /etc/nginx/sites-enabled/planificador-docente
sudo rm -f /etc/nginx/sites-enabled/default
sudo nginx -t
sudo systemctl enable nginx
sudo systemctl reload nginx

sudo ufw allow OpenSSH
sudo ufw allow "Nginx Full"
sudo ufw enable

sudo apt install -y certbot python3-certbot-nginx
sudo certbot --nginx -d your-domain.example
sudo certbot renew --dry-run
```

Nginx debe ser el único servicio expuesto. No abra el puerto 3000 en UFW ni en
las reglas de red de Oracle.

## Actualizacion y recuperacion

1. Revise que el checkout este limpio y haga una copia de las variables del
   host fuera del repositorio.
2. Actualice con `git pull --ff-only`, ejecute `npm ci` y la puerta de calidad.
3. Solo despues de que las validaciones y el build pasen, recopie el artefacto
   standalone y reinicie el proceso con `pm2 restart planificador-docente`.
4. Si una validacion falla, no reinicie el proceso anterior; use `pm2 logs` y
   los logs del proxy para diagnosticarlo.

El script `ops/deploy.sh` automatiza esa actualización y preserva la versión
anterior si una puerta de calidad falla antes de reiniciar PM2. Ejecútelo como
`deploy` después de revisar el diff. Active E2E en la VM solo si también
dispone allí de Supabase de pruebas: `RUN_E2E=1 ./ops/deploy.sh`.

## Verificación posterior

```bash
sudo nginx -t
sudo systemctl status nginx --no-pager
sudo systemctl status pm2-deploy --no-pager
sudo -u deploy pm2 status
curl -I http://127.0.0.1:3000
curl -I https://your-domain.example
```
