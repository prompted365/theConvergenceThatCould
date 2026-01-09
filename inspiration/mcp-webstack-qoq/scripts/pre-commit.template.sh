#!/usr/bin/env bash
# QoQ pre-commit (template). Copy to .git/hooks/pre-commit and chmod +x.
if [ -t 1 ]; then
  read -p "Update QoQ manifest before commit? [Y/n] " ans
  if [[ "$ans" == "n" || "$ans" == "N" ]]; then exit 0; fi
fi
python3 scripts/qoq_emit.py || { echo "QoQ emit failed"; exit 1; }
git add qoq.manifest.json
