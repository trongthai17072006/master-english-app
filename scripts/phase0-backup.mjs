import fs from 'fs';
import path from 'path';
import crypto from 'crypto';
import { fileURLToPath } from 'url';

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);
const ROOT_DIR = path.resolve(__dirname, '..');

const timestamp = new Date().toISOString().replace(/[:.]/g, '-');
const backupDir = path.join(ROOT_DIR, 'backup', timestamp);
fs.mkdirSync(backupDir, { recursive: true });

function sha256File(filePath) {
  const buf = fs.readFileSync(filePath);
  return crypto.createHash('sha256').update(buf).digest('hex');
}

function copyDirRecursive(srcDir, destDir, manifestFiles = []) {
  fs.mkdirSync(destDir, { recursive: true });
  for (const entry of fs.readdirSync(srcDir, { withFileTypes: true })) {
    const srcPath = path.join(srcDir, entry.name);
    const destPath = path.join(destDir, entry.name);
    if (entry.isDirectory()) {
      copyDirRecursive(srcPath, destPath, manifestFiles);
    } else if (entry.isFile()) {
      fs.copyFileSync(srcPath, destPath);
      const relPath = path.relative(ROOT_DIR, srcPath);
      const stat = fs.statSync(srcPath);
      manifestFiles.push({
        path: relPath,
        backupPath: path.relative(ROOT_DIR, destPath),
        sizeBytes: stat.size,
        sha256: sha256File(destPath),
      });
    }
  }
  return manifestFiles;
}

const manifestFiles = copyDirRecursive(
  path.join(ROOT_DIR, 'src', 'data'),
  path.join(backupDir, 'src', 'data')
);

// Also backup _audit/08_SUPABASE_IMPORT/03_vocabulary.json if present
const supaVocabPath = path.join(ROOT_DIR, '_audit', '08_SUPABASE_IMPORT', '03_vocabulary.json');
if (fs.existsSync(supaVocabPath)) {
  const destSupa = path.join(backupDir, '_audit', '08_SUPABASE_IMPORT', '03_vocabulary.json');
  fs.mkdirSync(path.dirname(destSupa), { recursive: true });
  fs.copyFileSync(supaVocabPath, destSupa);
  manifestFiles.push({
    path: path.relative(ROOT_DIR, supaVocabPath),
    backupPath: path.relative(ROOT_DIR, destSupa),
    sizeBytes: fs.statSync(supaVocabPath).size,
    sha256: sha256File(destSupa),
  });
}

// Record baseline counts, ID sets, and headword sets
const vocabDbRaw = JSON.parse(fs.readFileSync(path.join(ROOT_DIR, 'src', 'data', 'vocabDatabase.json'), 'utf8'));
const existingVocabRaw = JSON.parse(fs.readFileSync(path.join(ROOT_DIR, 'src', 'data', 'existingVocab.json'), 'utf8'));

const vocabDbIds = vocabDbRaw.map((r) => r.id);
const vocabDbHeadwords = vocabDbRaw.map((r) => String(r.word || '').trim().toLowerCase());

const baselineSummary = {
  timestamp,
  backupDir: path.relative(ROOT_DIR, backupDir),
  filesBackedUp: manifestFiles.length,
  files: manifestFiles,
  datasets: {
    vocabDatabaseJson: {
      path: 'src/data/vocabDatabase.json',
      sha256: sha256File(path.join(ROOT_DIR, 'src', 'data', 'vocabDatabase.json')),
      totalRecords: vocabDbRaw.length,
      uniqueIdsCount: new Set(vocabDbIds).size,
      uniqueHeadwordsCount: new Set(vocabDbHeadwords).size,
      idsSha256: crypto.createHash('sha256').update(JSON.stringify(vocabDbIds)).digest('hex'),
      headwordsSha256: crypto.createHash('sha256').update(JSON.stringify(vocabDbHeadwords)).digest('hex'),
    },
    existingVocabJson: {
      path: 'src/data/existingVocab.json',
      sha256: sha256File(path.join(ROOT_DIR, 'src', 'data', 'existingVocab.json')),
      totalRecords: existingVocabRaw.length,
      uniqueIdsCount: new Set(existingVocabRaw.map((r) => r.id)).size,
      uniqueHeadwordsCount: new Set(existingVocabRaw.map((r) => String(r.word || '').trim().toLowerCase())).size,
    },
  },
  idsList: vocabDbIds,
  headwordsList: vocabDbHeadwords,
};

fs.writeFileSync(
  path.join(backupDir, 'baseline-manifest.json'),
  JSON.stringify(baselineSummary, null, 2),
  'utf8'
);
fs.writeFileSync(
  path.join(ROOT_DIR, 'backup', 'latest-baseline.json'),
  JSON.stringify(
    {
      timestamp: baselineSummary.timestamp,
      backupDir: baselineSummary.backupDir,
      filesBackedUp: baselineSummary.filesBackedUp,
      files: baselineSummary.files,
      datasets: baselineSummary.datasets,
    },
    null,
    2
  ),
  'utf8'
);

console.log(`PHASE 0 BACKUP COMPLETE: ${backupDir}`);
console.log(`Files backed up: ${manifestFiles.length}`);
console.log(`vocabDatabase.json: ${vocabDbRaw.length} records, ${new Set(vocabDbIds).size} unique IDs, ${new Set(vocabDbHeadwords).size} unique headwords`);
console.log(`existingVocab.json: ${existingVocabRaw.length} records`);
