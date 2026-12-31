#!/bin/sh
set -eu
mkdir -p public-site
cp matches.js public-site/
cp index.html app.html privacy.html terms.html style.css LICENSE app.js model.js import.js render.js state.js storage.js photos.js timeline.js cash-view.js \
  cash-dark.png cash-light.png commute-dark.png commute-light.png compact-dark.png compact-light.png \
  importer-dark.png importer-light.png overview-dark.png overview-light.png \
  plan-dark.png plan-light.png shortlist-dark.png shortlist-light.png public-site/
cp scenario.js public-site/
cp ocr.js worker.min.js tesseract-core-lstm.wasm.js eng.traineddata OCR-NOTICES.txt public-site/
cp compare.js public-site/
cp setup.js public-site/
