FROM node:22-slim

# Install ffmpeg for lightweight 64kbps mono MP3 encoding (7x smaller than WAV on mobile)
RUN apt-get update \
  && apt-get install -y --no-install-recommends ffmpeg ca-certificates \
  && rm -rf /var/lib/apt/lists/*

WORKDIR /app

COPY package.json ./
RUN npm install --omit=dev

# Hugging Face Spaces runs as non-root UID 1000; store model & clip caches in writable dirs
ENV HF_HOME=/app/hf-cache
ENV XDG_CACHE_HOME=/app/hf-cache
ENV NODE_OPTIONS=--max-old-space-size=320
ENV PORT=7860

RUN mkdir -p /app/hf-cache /tmp/tts-cache \
  && node -e "import('kokoro-js').then(async ({ KokoroTTS }) => { const tts = await KokoroTTS.from_pretrained('onnx-community/Kokoro-82M-v1.0-ONNX', { dtype: 'q8', device: 'cpu' }); await tts.generate('Hi.', { voice: 'af_heart', speed: 0.88 }); console.log('Model & af_heart voice pre-warmed!'); })" \
  && chmod -R a+rwX /app/hf-cache /tmp/tts-cache

COPY server.mjs ./

EXPOSE 7860

CMD ["node", "server.mjs"]
