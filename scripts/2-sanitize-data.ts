#!/usr/bin/env bun
/**
 * LexiMaster IELTS - Step 3 Complete Sanitization Pipeline
 * Executes:
 * 1. Deterministic data sanitation on vocabDatabase.json (IPA, POS, Collocations, Examples)
 * 2. Supabase import datasets re-export with correct POS mapping & SHA256 checksums
 * 3. Validation gate execution to verify zero errors across all 7 audited indicators
 */

import { execSync } from 'child_process';
import path from 'path';
import { fileURLToPath } from 'url';
import fs from 'fs';
import { runAudit } from './1-audit-data.ts';


const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);
const ROOT_DIR = path.resolve(__dirname, '..');

console.log('================================================================');
console.log('🚀 LEXIMASTER IELTS: EXECUTING STEP 3 SANITIZATION PIPELINE');
console.log('================================================================\n');

try {
  // Step 3.1 & 3.2: Execute Python Sanitizer on vocabDatabase.json
  console.log('⏳ [1/3] Running Python Data Sanitizer (scripts/sanitize_data.py)...');
  const pythonCmd = 'python3 ' + path.join(ROOT_DIR, 'scripts', 'sanitize_data.py');
  const pythonOutput = execSync(pythonCmd, { cwd: ROOT_DIR, encoding: 'utf8' });
  console.log(pythonOutput.trim());
  console.log('✅ Python Data Sanitizer completed successfully.\n');

  // Step 3.3: Re-export Supabase Data to keep 03_vocabulary.json/csv in sync
  console.log('⏳ [2/3] Re-exporting Supabase Import Datasets & computing Checksums...');
  const exportScript = path.join(ROOT_DIR, '_audit', '08_SUPABASE_IMPORT', 'scripts', 'export_supabase_data.mjs');
  const exportOutput = execSync(`bun run ${exportScript}`, { cwd: ROOT_DIR, encoding: 'utf8' });
  console.log(exportOutput.trim());
  console.log('✅ Supabase Export & Checksum generation completed successfully.\n');

  // Step 3.4: Run Final Audit Gate
  console.log('⏳ [3/3] Running Final Audit Gate (scripts/1-audit-data.ts)...');
  const audit = runAudit();

  console.log('\n================================================================');
  console.log('📊 FINAL AUDIT VERIFICATION METRICS');
  console.log('================================================================');
  console.log(`1. Runtime template sentences:             ${audit.runtime_template_sentences} (Target: 0)`);
  console.log(`2. Dataset template sentences:             ${audit.dataset_template_sentences} (Target: 0)`);
  console.log(`3. Parenthesized Vietnamese translations:  ${audit.parenthesized_vietnamese_translations} (Target: 0)`);
  console.log(`4. Trash/formulaic collocations:           ${audit.trash_collocations} (Target: 0)`);
  console.log(`5. Verb POS mismatches:                    ${audit.verb_pos_mismatches} (Target: 0)`);
  console.log(`6. Supabase forced noun POS:               ${audit.supabase_forced_noun_pos} (Target: 0)`);
  console.log(`7. IPA repeated strings:                   ${audit.ipa_repeat_errors} (Target: 0)`);
  console.log('================================================================\n');

  const totalErrors =
    audit.runtime_template_sentences +
    audit.dataset_template_sentences +
    audit.parenthesized_vietnamese_translations +
    audit.trash_collocations +
    audit.verb_pos_mismatches +
    audit.supabase_forced_noun_pos +
    audit.ipa_repeat_errors;

  if (totalErrors === 0) {
    console.log('🎉 100% CLEAN: All audit categories passed with 0 errors!');
    process.exit(0);
  } else {
    console.error(`❌ Verification failed: ${totalErrors} residual errors detected.`);
    process.exit(1);
  }
} catch (err) {
  console.error('❌ Pipeline failed with error:', err);
  process.exit(1);
}
