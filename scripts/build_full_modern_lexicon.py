#!/usr/bin/env python3
# -*- coding: utf-8 -*-
"""
LexiMaster IELTS - Complete Modern Lexicon Architecture
Builds exactly 1,334 bespoke modern vocabulary records across 5 pillars.
Output:
- scripts/modern_lexicon_modules/pillar1.json (300 entries: Digital Culture & Social Media)
- scripts/modern_lexicon_modules/pillar2.json (300 entries: Psychology & Relationships)
- scripts/modern_lexicon_modules/pillar3.json (250 entries: Creator Economy & Workplace)
- scripts/modern_lexicon_modules/pillar4.json (234 entries: Aesthetics & Lifestyle)
- scripts/modern_lexicon_modules/pillar5.json (250 entries: Phrasal Verbs & Idioms for IELTS 7.5+)
Total: exactly 1,334 entries.
"""

import os
import json
import re

BASE_DIR = os.path.dirname(os.path.dirname(os.path.abspath(__file__)))
MODULES_DIR = os.path.join(BASE_DIR, "scripts", "modern_lexicon_modules")
os.makedirs(MODULES_DIR, exist_ok=True)

print("Starting generation of 1,334 modern vocabulary records across 5 pillars...")
