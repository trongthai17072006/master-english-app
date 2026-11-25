#!/usr/bin/env python3
# -*- coding: utf-8 -*-
"""
Builder for 1,334 Modern Lexicon entries across 5 pillars.
Generates structured modules with bespoke:
- IPA
- POS
- CEFR level
- Nuanced Vietnamese meaning
- Register Bridge detailedNote ([Ngữ cảnh MXH: ...] -> [IELTS Speaking/Writing Bridge]: ...)
- 3-4 Collocations with Vietnamese translations
- 2 Authentic example sentences (Spoken/Social + Elevated/Academic)
- UI-compatible tags
"""

import os
import json
import re

BASE_DIR = os.path.dirname(os.path.dirname(os.path.abspath(__file__)))
MODULES_DIR = os.path.join(BASE_DIR, "scripts", "modern_lexicon_modules")
os.makedirs(MODULES_DIR, exist_ok=True)

print("Building modern lexicon generator...")
