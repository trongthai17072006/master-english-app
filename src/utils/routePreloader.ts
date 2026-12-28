const preloadedKeys = new Set<string>();

function prewarmVocabDatabase(): void {
  runOnce('data:vocab-db', () =>
    import('../data/vocabularyData').then((m) => m.ensureVocabDatabaseLoaded())
  );
}

function runOnce(key: string, loader: () => Promise<unknown>): void {
  if (preloadedKeys.has(key)) return;
  preloadedKeys.add(key);
  void loader().catch(() => {
    preloadedKeys.delete(key);
  });
}

/**
 * Preloads the lazy chunk (and backing dataset when needed) on pointer hover / focus
 * so clicking any navigation item switches screens in < 8ms with zero skeleton flash.
 */
export function preloadAppViewChunk(view: 'home' | 'workspace' | 'analytics' | 'profile' | 'tutor' | 'auth'): void {
  switch (view) {
    case 'workspace':
      runOnce('view:workspace', () => import('../components/WarmLightWorkspace'));
      break;
    case 'analytics':
      runOnce('view:analytics', () => import('../components/DarkSaaSAnalytics'));
      break;
    case 'profile':
      runOnce('view:profile', () => import('../components/UserProfileDrawer'));
      break;
    case 'tutor':
      runOnce('view:tutor', () => import('../components/LiveAiTutorModal'));
      break;
    case 'auth':
      runOnce('view:auth', () => import('../components/EditorialAuthModal'));
      break;
    default:
      break;
  }
}

export function preloadWorkspaceModeChunk(mode: string): void {
  preloadAppViewChunk('workspace');
  switch (mode) {
    case 'speed':
      runOnce('mode:speed', () => import('../components/SpeedQuiz'));
      prewarmVocabDatabase();
      break;
    case 'flashcards':
      runOnce('mode:flashcards', () => import('../components/FlashcardsMode'));
      prewarmVocabDatabase();
      break;
    case 'collocations':
      runOnce('mode:collocations', () => import('../components/CollocationsQuiz'));
      prewarmVocabDatabase();
      break;
    case 'distinctions':
      runOnce('mode:distinctions', () => import('../components/DistinctionsQuiz'));
      break;
    case 'context':
      runOnce('mode:context', () => import('../components/ContextQuiz'));
      break;
    case 'matching':
    case 'node-matching':
      runOnce('mode:matching', () => import('../components/InteractiveNodeMatching'));
      prewarmVocabDatabase();
      break;
    case 'mistakes':
      runOnce('mode:mistakes', () => import('../components/MistakeBank'));
      break;
    case 'structures':
    case 'structure':
    case 'example-library':
      runOnce('mode:structures', () => import('../components/ExpandedExamplesLibrary'));
      break;
    case 'directory':
      runOnce('mode:directory', () => import('../components/VocabDirectory'));
      prewarmVocabDatabase();
      break;
    case 'challenge-60':
      runOnce('mode:challenge-60', () => import('../components/challenge/IeltsChallengePage'));
      break;
    case 'translation-desk':
      runOnce('mode:translation-desk', () => import('../pages/TranslationDeskPage'));
      break;
    default:
      break;
  }
}
