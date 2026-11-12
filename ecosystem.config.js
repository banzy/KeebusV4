module.exports = {
  apps: [
    {
      name: 'server',
      script: 'server.js',
      cwd: '/home/ubuntu/v4',
      interpreter: 'node',
      env: {
        NODE_ENV: 'production',
        KEEBUS_API_PORT: 3000
      },
      instances: 1,
      exec_mode: 'fork',
      watch: false,
      kill_timeout: 10000,
      max_memory_restart: '500M',
      error_file: './logs/server-error.log',
      out_file: './logs/server-out.log',
      log_date_format: 'YYYY-MM-DD HH:mm:ss Z'
    },
    {
      name: 'dbwriterAWS',
      script: 'dbwriterAWS.js',
      cwd: '/home/ubuntu/v4',
      interpreter: 'node',
      env: {
        NODE_ENV: 'production',
        DBWRITER_PORT: 50651
      },
      instances: 1,
      exec_mode: 'fork',
      watch: false,
      max_memory_restart: '500M',
      error_file: './logs/dbwriter-error.log',
      out_file: './logs/dbwriter-out.log',
      log_date_format: 'YYYY-MM-DD HH:mm:ss Z'
    }
  ]
};
