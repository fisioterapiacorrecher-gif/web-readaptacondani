#!/usr/bin/env bash
# Prepara una sesión nueva para editar reels. Uso: bash reels-kit/scripts/preparar.sh
set -e
pip install -q numpy scipy pillow opencv-python-headless sherpa-onnx fonttools skia-python 2>&1 | grep -v WARN || true
M=$HOME/models/sherpa-onnx-whisper-large-v3
if [ ! -f "$M/large-v3-encoder.int8.onnx" ]; then
  mkdir -p $HOME/models && cd $HOME/models
  # GitHub está permitido; huggingface (CDN) suele estar bloqueado en este entorno
  curl -sS -L https://github.com/k2-fsa/sherpa-onnx/releases/download/asr-models/sherpa-onnx-whisper-large-v3.tar.bz2 | tar xjf - --wildcards '*int8*' '*tokens*'
fi
if [ ! -d "$HOME/models/sherpa-onnx-nemo-parakeet-tdt-0.6b-v3-int8" ]; then   # palabras con tiempos (palabras.py)
  cd $HOME/models && curl -sS -L https://github.com/k2-fsa/sherpa-onnx/releases/download/asr-models/sherpa-onnx-nemo-parakeet-tdt-0.6b-v3-int8.tar.bz2 | tar xjf -
fi
python3 -c "import skia" 2>/dev/null || (apt-get update -q; apt-get install -y -q libegl1 libgl1) >/dev/null 2>&1 || true   # skia (animaciones con sk.py)
ls -la $M
which ffmpeg ffprobe
