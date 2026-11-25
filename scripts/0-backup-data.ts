import fs from 'fs';
import path from 'path';
import { fileURLToPath } from 'url';

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);
const ROOT_DIR = path.resolve(__dirname, '..');

async function runBackup() {
  const timestamp = new Date().toISOString().replace(/[:.]/g, '-');
  const backupDir = path.join(ROOT_DIR, 'backups');
  if (!fs.existsSync(backupDir)) {
    fs.mkdirSync(backupDir, { recursive: true });
  }

  const filesToBackup = [
    'src/data/vocabDatabase.json',
    'src/data/existingVocab.json',
    'src/data/vocabularyData.ts',
    'src/data/academicLexiconEnrichment.ts',
    'src/data/awlOxford600Corpus.ts',
    'src/data/vstepPdfKnowledgeBankData.ts',
    'src/data/expandedPdfLibraryData.ts',
    'src/data/doubledWorkspaceData.ts',
    'src/data/challenge60Data.ts',
    '_audit/08_SUPABASE_IMPORT/03_vocabulary.json',
    '_audit/08_SUPABASE_IMPORT/04_grammar_structures.json',
    '_audit/08_SUPABASE_IMPORT/08_quiz_questions.json',
    'supabase/schema.sql'
  ];

  const backupPayload: {
    timestamp: string;
    createdAt: string;
    totalFiles: number;
    recordCounts: Record<string, number>;
    files: Record<string, { path: string; sizeBytes: number; content: any }>;
  } = {
    timestamp,
    createdAt: new Date().toISOString(),
    totalFiles: 0,
    recordCounts: {},
    files: {}
  };

  for (const relPath of filesToBackup) {
    const absPath = path.join(ROOT_DIR, relPath);
    if (!fs.existsSync(absPath)) continue;
    const raw = fs.readFileSync(absPath, 'utf-8');
    const stat = fs.statSync(absPath);

    let parsedContent: any = raw;
    if (relPath.endsWith('.json')) {
      try {
        parsedContent = JSON.parse(raw);
        if (Array.isArray(parsedContent)) {
          backupPayload.recordCounts[relPath] = parsedContent.length;
        }
      } catch {
        parsedContent = raw;
      }
    }

    backupPayload.files[relPath] = {
      path: relPath,
      sizeBytes: stat.size,
      content: parsedContent
    };
    backupPayload.totalFiles++;
  }

  const backupJsonPath = path.join(backupDir, `pre_sanitization_backup_${timestamp}.json`);
  fs.writeFileSync(backupJsonPath, JSON.stringify(backupPayload, null, 2), 'utf-8');

  const schemaSrcPath = path.join(ROOT_DIR, 'supabase/schema.sql');
  const backupSqlPath = path.join(backupDir, `pre_sanitization_backup_${timestamp}.sql`);
  if (fs.existsSync(schemaSrcPath)) {
    fs.copyFileSync(schemaSrcPath, backupSqlPath);
  }

  console.log('================================================================');
  console.log('✅ BACKUP COMPLETED SUCCESSFULLY');
  console.log('================================================================');
  console.log(`JSON Backup File : backups/pre_sanitization_backup_${timestamp}.json`);
  console.log(`SQL Backup File  : backups/pre_sanitization_backup_${timestamp}.sql`);
  console.log(`Total Files Saved: ${backupPayload.totalFiles}`);
  console.log('Record Counts in JSON sources:', backupPayload.recordCounts);
}

runBackup().catch((err) => {
  console.error('Backup failed:', err);
  process.exit(1);
});
