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
            if (id.includes('node_modules')) {
              if (
                id.includes('/react/') ||
                id.includes('/react-dom/') ||
                id.includes('/scheduler/')
              ) {
                return 'vendor-react';
              }
              if (id.includes('recharts') || id.includes('d3-')) return 'vendor-charts';
              if (id.includes('@supabase')) return 'vendor-supabase';
              if (id.includes('firebase') || id.includes('@firebase')) return 'vendor-firebase';
              if (id.includes('motion') || id.includes('framer-motion')) return 'vendor-motion';
              if (id.includes('lucide-react')) return 'vendor-icons';
              return 'vendor';
            }
            if (
              id.includes('vocabDatabase.json') ||
              id.includes('existingVocab.json') ||
              id.includes('vocabularyData') ||
              id.includes('academicLexiconEnrichment')
            ) {
              return 'data-vocab-db';
            }
            if (
              id.includes('src/data/curriculum/') ||
              id.includes('vstepPdfKnowledgeBankData') ||
              id.includes('challenge60Data')
            ) {
              return 'data-curriculum';
            }
            if (id.includes('rubyTypingAudioB64')) {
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

