module.exports = {
  apps: [
    {
      name: "planificador-docente",
      cwd: "/var/www/planificador-docente/.next/standalone",
      script: "server.js",
      instances: 1,
      exec_mode: "fork",
      autorestart: true,
      min_uptime: "10s",
      max_restarts: 10,
      env: {
        NODE_ENV: "production",
        HOSTNAME: "127.0.0.1",
        PORT: "3000",
      },
      time: true,
      max_memory_restart: "700M",
    },
  ],
};
