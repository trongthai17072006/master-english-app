#!/usr/bin/env python3
# -*- coding: utf-8 -*-
"""
LexiMaster IELTS - Modern Lexicon Generator: Pillars 1 & 2 (600 items)
Pillar 1: Digital Culture & Social Media (items 1 - 300)
Pillar 2: Psychology & Relationships (items 301 - 600)
"""

import os
import json
import re

BASE_DIR = os.path.dirname(os.path.dirname(os.path.abspath(__file__)))
OUT_DIR = os.path.join(BASE_DIR, "scripts", "modern_lexicon_modules")
os.makedirs(OUT_DIR, exist_ok=True)

print("Starting generation of Pillars 1 & 2 (600 items)...")
