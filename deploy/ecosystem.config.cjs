// pm2: mantiene vivo el backend y lo levanta al reiniciar el servidor.
// En el servidor: cd /root/plastifiesta/backend && pm2 start ../deploy/ecosystem.config.cjs && pm2 save
module.exports = {
  apps: [
    {
      name: 'plastifiesta-api',
      cwd: '/root/plastifiesta/backend',
      script: 'dist/main.js',
      node_args: '--max-old-space-size=192',
      max_memory_restart: '250M',
      autorestart: true,
      env: { NODE_ENV: 'production', TZ: 'UTC' },
    },
  ],
};
