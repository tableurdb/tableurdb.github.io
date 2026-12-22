#!/bin/sh
# Gathers what is published in _site/, and nothing else.
set -eu
rm -rf _site
mkdir _site
cp index.html 404.html styles.css icon.svg favicon.ico apple-touch-icon.png LICENSE _site/
cp -R fonts images _site/
touch _site/.nojekyll
