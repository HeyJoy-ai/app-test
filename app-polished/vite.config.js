import { defineConfig } from 'vite';
import react from '@vitejs/plugin-react';

// /flow · /flowmap (끝 / 있든 없든)도 public/<폴더>/index.html 로. 개발 서버는 폴더 주소를 앱으로 넘기기 때문
const flowIndex = {
  name: 'flow-index',
  configureServer(server) {
    server.middlewares.use((req, _res, next) => {
      const m = /^\/(flow|flowmap)\/?(\?.*)?$/.exec(req.url);
      if (m) req.url = `/${m[1]}/index.html`;
      next();
    });
  },
};

export default defineConfig({ plugins: [react(), flowIndex], server: { host: true } });
