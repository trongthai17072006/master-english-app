#!/usr/bin/env python3
# -*- coding: utf-8 -*-
"""
LexiMaster IELTS - Step 3.6 Complete Modern Lexicon Generator
Generates 1,334 bespoke modern vocabulary entries across 5 pillars.
Output:
- scripts/modern_lexicon_modules/pillar1.json (300 items: Digital Culture & Social Media)
- scripts/modern_lexicon_modules/pillar2.json (300 items: Psychology & Relationships)
- scripts/modern_lexicon_modules/pillar3.json (250 items: Creator Economy & Workplace)
- scripts/modern_lexicon_modules/pillar4.json (234 items: Aesthetics & Lifestyle)
- scripts/modern_lexicon_modules/pillar5.json (250 items: Phrasal Verbs & Idioms for IELTS 7.5+)
Total: exactly 1,334 items.
"""

import os
import json
import re

BASE_DIR = os.path.dirname(os.path.dirname(os.path.abspath(__file__)))
MODULES_DIR = os.path.join(BASE_DIR, "scripts", "modern_lexicon_modules")
os.makedirs(MODULES_DIR, exist_ok=True)

print("Starting generation of 1,334 modern vocabulary records across 5 pillars...")
