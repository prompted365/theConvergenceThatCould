"""
Entry point for running ner_engine as a module.

Usage:
    python -m ner_engine input.csv output_dir/
    python -m ner_engine.cli input.csv output_dir/
"""

from ner_engine.cli import main
import sys

if __name__ == '__main__':
    sys.exit(main())
