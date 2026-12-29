
import { defineConfig } from 'vite';
import react from '@vitejs/plugin-react';
import { fileURLToPath } from 'node:url';
import { resolve } from 'node:path';

const root = fileURLToPath(new URL('.', import.meta.url));

export default defineConfig({
  plugins: [
  react(),
  {
    name: 'clean-page-urls',
    configureServer(server) {
      server.middlewares.use((req, res, next) => {
        const pages = {
          '/dashboard': '/dashboard.html',
          '/projects': '/projects.html',
          '/employees': '/employees.html',
          '/tasks': '/tasks.html'
        };

        const url = req.url.split('?')[0];

        if (pages[url]) {
          req.url = req.url.replace(url, pages[url]);
        }

        next();
      });
    }
  }
],

  server: {
    host: '0.0.0.0',
    proxy: {
      '/api': 'http://127.0.0.1:8000'
    }
  },

  build: {
    rollupOptions: {
      input: {
        login: resolve(root, 'index.html'),
        dashboard: resolve(root, 'dashboard.html'),
        projects: resolve(root, 'projects.html'),
        employees: resolve(root, 'employees.html'),
        tasks: resolve(root, 'tasks.html')
      }
    }
  }
});

