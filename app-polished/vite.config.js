import { defineConfig } from 'vite';
import react from '@vitejs/plugin-react';

// /flow 와 /flow/ 도 화면 흐름도(public/flow/index.html)로. 개발 서버는 폴더 주소를 앱으로 넘기기 때문
const flowIndex = {
  name: 'flow-index',
  configureServer(server) {
    server.middlewares.use((req, _res, next) => {
      if (/^\/flow\/?(\?.*)?$/.test(req.url)) req.url = '/flow/index.html';
      next();
    });
  },
};

export default defineConfig({ plugins: [react(), flowIndex], server: { host: true } });
