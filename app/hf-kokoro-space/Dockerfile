FROM node:22-slim

RUN apt-get update \
  && apt-get install -y --no-install-recommends ca-certificates \
  && rm -rf /var/lib/apt/lists/*

WORKDIR /app

COPY package.json ./
RUN npm install --omit=dev

# Prevent OpenMP/ONNX thread thrashing inside Render's 0.1 vCPU cgroup quota
ENV HF_HOME=/app/hf-cache
ENV XDG_CACHE_HOME=/app/hf-cache
ENV OMP_NUM_THREADS=1
ENV ORT_NUM_THREADS=1
ENV OPENBLAS_NUM_THREADS=1
ENV MKL_NUM_THREADS=1
ENV OMP_WAIT_POLICY=PASSIVE
ENV NODE_OPTIONS=--max-old-space-size=320
ENV PORT=7860

RUN mkdir -p /app/hf-cache \
  && node --input-type=module -e "import { KokoroTTS } from 'kokoro-js'; await KokoroTTS.from_pretrained('onnx-community/Kokoro-82M-v1.0-ONNX', { dtype: 'q8', device: 'cpu' }); console.log('Kokoro q8 cached');" \
  && chmod -R a+rwX /app/hf-cache

COPY server.mjs ./

EXPOSE 7860

CMD ["node", "server.mjs"]
