#!/usr/bin/env python3
# -*- coding: utf-8 -*-
"""
LexiMaster IELTS - Step 3.6 Pillar Generation Engine
Builds the 5 distinct pillars of modern English with bespoke register bridges,
CEFR levels, IPAs, authentic collocations, and dual example sentences.
"""

import os
import json

BASE_DIR = os.path.dirname(os.path.dirname(os.path.abspath(__file__)))
MODULES_DIR = os.path.join(BASE_DIR, "scripts", "modern_lexicon_modules")
os.makedirs(MODULES_DIR, exist_ok=True)

print("Pillar Generation Engine ready.")
