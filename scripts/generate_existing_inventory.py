#!/usr/bin/env python3
# -*- coding: utf-8 -*-
"""
LexiMaster IELTS - Step 3.6 Global Duplicate Guard: Baseline Inventory Scanner
Scans all existing baseline data sources and generates:
_audit/09_EXPANSION_DUPLICATE_GUARD/01_existing_inventory.csv
"""

import os
import csv
import json
import hashlib
import re

BASE_DIR = os.path.dirname(os.path.dirname(os.path.abspath(__file__)))
AUDIT_DIR = os.path.join(BASE_DIR, "_audit", "09_EXPANSION_DUPLICATE_GUARD")
os.makedirs(AUDIT_DIR, exist_ok=True)

INVENTORY_CSV = os.path.join(AUDIT_DIR, "01_existing_inventory.csv")

def normalize_text(text):
    if not text:
        return ""
    # Normalize whitespace, lower, strip punctuation
    t = re.sub(r"[^\w\s-]", " ", text.lower())
    t = re.sub(r"\s+", " ", t).strip()
    return t

def make_hash(norm_text):
    return hashlib.sha256(norm_text.encode("utf-8")).hexdigest()[:16]

records = []

# 1. Scan src/data/vocabDatabase.json
vocab_db_path = os.path.join(BASE_DIR, "src", "data", "vocabDatabase.json")
if os.path.exists(vocab_db_path):
    with open(vocab_db_path, "r", encoding="utf-8") as f:
        data = json.load(f)
        for item in data:
            rec_id = item.get("id", "")
            w = item.get("word", "").strip()
            if w:
                norm = normalize_text(w)
                records.append({
                    "source_file": "src/data/vocabDatabase.json",
                    "source_table": "vocab_database",
                    "record_id": rec_id,
                    "field_name": "word",
                    "raw_expression": w,
                    "normalized_expression": norm,
                    "expression_type": "headword",
                    "normalized_hash": make_hash(norm)
                })
            # Scan collocations
            for c in item.get("collocations") or []:
                c_clean = re.sub(r"\(.*?\)", "", c).strip()
                if c_clean:
                    norm_c = normalize_text(c_clean)
                    records.append({
                        "source_file": "src/data/vocabDatabase.json",
                        "source_table": "vocab_database",
                        "record_id": rec_id,
                        "field_name": "collocation",
                        "raw_expression": c_clean,
                        "normalized_expression": norm_c,
                        "expression_type": "collocation",
                        "normalized_hash": make_hash(norm_c)
                    })
            # Scan exampleEn
            ex_en = item.get("exampleEn", "").strip()
            if ex_en:
                norm_ex = normalize_text(ex_en)
                records.append({
                    "source_file": "src/data/vocabDatabase.json",
                    "source_table": "vocab_database",
                    "record_id": rec_id,
                    "field_name": "exampleEn",
                    "raw_expression": ex_en,
                    "normalized_expression": norm_ex,
                    "expression_type": "example",
                    "normalized_hash": make_hash(norm_ex)
                })

# 2. Scan existingVocab.json
existing_path = os.path.join(BASE_DIR, "src", "data", "existingVocab.json")
if os.path.exists(existing_path):
    with open(existing_path, "r", encoding="utf-8") as f:
        data = json.load(f)
        for item in data:
            rec_id = item.get("id", "")
            w = item.get("word", "").strip()
            if w:
                norm = normalize_text(w)
                records.append({
                    "source_file": "src/data/existingVocab.json",
                    "source_table": "existing_vocab",
                    "record_id": rec_id,
                    "field_name": "word",
                    "raw_expression": w,
                    "normalized_expression": norm,
                    "expression_type": "headword",
                    "normalized_hash": make_hash(norm)
                })

# 3. Scan vstepPdfKnowledgeBankData.ts
vstep_ts_path = os.path.join(BASE_DIR, "src", "data", "vstepPdfKnowledgeBankData.ts")
if os.path.exists(vstep_ts_path):
    with open(vstep_ts_path, "r", encoding="utf-8") as f:
        content = f.read()
    # Extract word strings from VSTEP_PDF_VOCAB_BANK
    matches = re.findall(r"word:\s*['\"]([^'\"]+)['\"]", content)
    for idx, m in enumerate(matches):
        norm = normalize_text(m)
        records.append({
            "source_file": "src/data/vstepPdfKnowledgeBankData.ts",
            "source_table": "vstep_pdf_vocab_bank",
            "record_id": f"vstep_pdf_v_{idx+1}",
            "field_name": "word",
            "raw_expression": m,
            "normalized_expression": norm,
            "expression_type": "headword",
            "normalized_hash": make_hash(norm)
        })

# 4. Scan _audit/08_SUPABASE_IMPORT/03_vocabulary.json
supa_vocab_path = os.path.join(BASE_DIR, "_audit", "08_SUPABASE_IMPORT", "03_vocabulary.json")
if os.path.exists(supa_vocab_path):
    with open(supa_vocab_path, "r", encoding="utf-8") as f:
        data = json.load(f)
        for item in data:
            rec_id = item.get("id", "")
            w = item.get("word", "").strip()
            if w:
                norm = normalize_text(w)
                records.append({
                    "source_file": "_audit/08_SUPABASE_IMPORT/03_vocabulary.json",
                    "source_table": "supabase_vocabulary",
                    "record_id": rec_id,
                    "field_name": "word",
                    "raw_expression": w,
                    "normalized_expression": norm,
                    "expression_type": "headword",
                    "normalized_hash": make_hash(norm)
                })

# Write to CSV
with open(INVENTORY_CSV, "w", encoding="utf-8", newline="") as f:
    writer = csv.DictWriter(f, fieldnames=[
        "source_file", "source_table", "record_id", "field_name",
        "raw_expression", "normalized_expression", "expression_type", "normalized_hash"
    ])
    writer.writeheader()
    writer.writerows(records)

print(f"Baseline Inventory Generated: {len(records)} entries scanned.")
print(f"Saved to: {INVENTORY_CSV}")
