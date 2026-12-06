import tailwindcss from '@tailwindcss/vite';
import react from '@vitejs/plugin-react';
import {fileURLToPath} from 'url';
import path from 'path';
import {defineConfig} from 'vite';

const __dirname = path.dirname(fileURLToPath(import.meta.url));

export default defineConfig(() => {
  return {
    plugins: [react(), tailwindcss()],
    resolve: {
      alias: {
        '@': path.resolve(__dirname, '.'),
      },
    },
    optimizeDeps: {
      include: [
        'react',
        'react-dom',
        'react-dom/client',
        'lucide-react',
        'motion/react',
        'recharts',
        'canvas-confetti',
        '@supabase/supabase-js',
        'firebase/app',
        'firebase/auth',
      ],
    },
    build: {
      sourcemap: false,
      reportCompressedSize: false,
      chunkSizeWarningLimit: 1200,
      rollupOptions: {
        output: {
          manualChunks(id) {
            const normId = id.replace(/\\/g, '/');
            if (normId.includes('/node_modules/')) {
              if (
                normId.includes('/react/') ||
                normId.includes('/react-dom/') ||
                normId.includes('/scheduler/')
              ) {
                return 'vendor-react';
              }
              if (
                normId.includes('/recharts/') ||
                normId.includes('/d3-') ||
                normId.includes('/victory-vendor/')
              ) {
                return 'vendor-charts';
              }
              if (normId.includes('/@supabase/')) return 'vendor-supabase';
              if (normId.includes('/firebase/') || normId.includes('/@firebase/')) {
                return 'vendor-firebase';
              }
              if (
                normId.includes('/motion/') ||
                normId.includes('/framer-motion/') ||
                normId.includes('/motion-dom/') ||
                normId.includes('/motion-utils/')
              ) {
                return 'vendor-motion';
              }
              if (normId.includes('/lucide-react/')) return 'vendor-icons';
              return 'vendor';
            }
            // Isolate 5.6 MB vocabDatabase.json strictly into its own lazy async chunk
            if (normId.includes('/src/data/vocabDatabase.json')) {
              return 'vocab-database';
            }
            if (
              normId.includes('/src/data/vocabularyData') ||
              normId.includes('/src/data/academicLexiconEnrichment')
            ) {
              return 'data-lexicon-seed';
            }
            if (
              normId.includes('/src/data/curriculum/') ||
              normId.includes('vstepPdfKnowledgeBankData') ||
              normId.includes('challenge60Data')
            ) {
              return 'data-curriculum';
            }
            if (normId.includes('rubyTypingAudioB64')) {
              return 'data-audio';
            }
          },
        },
      },
    },
    server: {
      // HMR is controlled via DISABLE_HMR env var.
      // File watching is disabled when DISABLE_HMR=true to prevent flickering.
      hmr: process.env.DISABLE_HMR !== 'true',
      watch: process.env.DISABLE_HMR === 'true' ? null : {},
    },
  };
});

