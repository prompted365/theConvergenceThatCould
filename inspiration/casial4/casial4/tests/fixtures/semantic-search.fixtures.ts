/**
 * Deterministic test fixtures for semantic search tests
 */

export const testEmbeddings = {
  dimensions2048: new Array(2048).fill(0).map((_, i) => Math.sin(i / 100)),
  dimensions1024: new Array(1024).fill(0).map((_, i) => Math.sin(i / 100)),
  dimensions512: new Array(512).fill(0).map((_, i) => Math.sin(i / 100)),
  dimensions4096: new Array(4096).fill(0).map((_, i) => Math.sin(i / 100)),
};

export const testDocuments = [
  {
    id: 'doc-001',
    score: 0.95,
    payload: {
      content: 'Introduction to Machine Learning: Machine learning is a subset of artificial intelligence that focuses on the development of algorithms and statistical models that enable computer systems to improve their performance on a specific task through experience.',
      filePath: '/Users/test/Obsidian/AI/machine-learning-intro.md',
      heading: 'Introduction',
      metadata: {
        category: 'technical',
        topic: 'machine-learning',
        date: '2024-01-15',
        author: 'AI Research Team'
      }
    }
  },
  {
    id: 'doc-002',
    score: 0.87,
    payload: {
      content: 'Deep Learning Fundamentals: Deep learning is a specialized form of machine learning that uses neural networks with multiple layers to progressively extract higher-level features from raw input.',
      filePath: '/Users/test/Obsidian/AI/deep-learning.md',
      heading: 'Fundamentals',
      blockId: 'dl-basics',
      metadata: {
        category: 'technical',
        topic: 'deep-learning',
        date: '2024-01-20',
        author: 'Neural Networks Lab'
      }
    }
  },
  {
    id: 'doc-003',
    score: 0.82,
    payload: {
      content: 'Natural Language Processing Overview: NLP combines computational linguistics with machine learning and deep learning models to process and analyze large amounts of natural language data.',
      filePath: '/Users/test/Obsidian/AI/nlp-overview.md',
      metadata: {
        category: 'technical',
        topic: 'nlp',
        date: '2024-02-01',
        author: 'Language Processing Group'
      }
    }
  },
  {
    id: 'doc-004',
    score: 0.75,
    payload: {
      content: 'Computer Vision Applications: Computer vision is an interdisciplinary field that deals with how computers can gain high-level understanding from digital images or videos.',
      filePath: '/Users/test/Obsidian/Research/computer-vision.md',
      metadata: {
        category: 'technical',
        topic: 'computer-vision',
        date: '2024-02-10',
        author: 'Vision Research Team'
      }
    }
  },
  {
    id: 'doc-005',
    score: 0.70,
    payload: {
      content: 'Reinforcement Learning in Robotics: Reinforcement learning enables robots to learn optimal behaviors through trial and error interactions with their environment.',
      filePath: '/Users/test/Obsidian/Research/rl-robotics.md',
      blockId: 'rl-intro',
      metadata: {
        category: 'research',
        topic: 'reinforcement-learning',
        date: '2024-02-15',
        author: 'Robotics Lab'
      }
    }
  }
];

export const testQueries = {
  machinelearning: {
    query: 'What is machine learning and how does it work?',
    expectedResults: 3, // Should match ML, DL, and NLP documents
    minScore: 0.7
  },
  deeplearning: {
    query: 'Explain deep learning neural networks',
    expectedResults: 2, // Should match DL and ML documents
    minScore: 0.8
  },
  nlp: {
    query: 'Natural language processing techniques',
    expectedResults: 1, // Should primarily match NLP document
    minScore: 0.8
  },
  robotics: {
    query: 'How do robots learn from their environment?',
    expectedResults: 2, // Should match RL and CV documents
    minScore: 0.7
  },
  nonexistent: {
    query: 'Quantum blockchain cryptocurrency mining',
    expectedResults: 0, // Should not match any documents
    minScore: 0.7
  }
};

export const mockQdrantResponses = {
  success: (documents = testDocuments.slice(0, 2)) => documents,
  empty: () => [],
  error: () => {
    throw new Error('Qdrant connection failed');
  },
  filtered: (filter: any) => {
    return testDocuments.filter(doc => {
      if (!filter.must) return true;
      return filter.must.every((condition: any) => {
        const value = (doc.payload.metadata as any)[condition.key];
        return value === condition.match.value;
      });
    });
  }
};

export const mockOllamaResponses = {
  embedding: (dimensions: number) => ({
    data: {
      embedding: testEmbeddings[`dimensions${dimensions}` as keyof typeof testEmbeddings]
    }
  }),
  error: () => {
    throw new Error('Ollama connection refused');
  },
  wrongDimensions: (requested: number, actual: number) => ({
    data: {
      embedding: new Array(actual).fill(0.1)
    }
  })
};

// Helper to create consistent mock implementations
export function createMockQdrantClient() {
  return {
    search: jest.fn(),
    upsert: jest.fn(),
    getCollection: jest.fn(),
    createCollection: jest.fn(),
    deleteCollection: jest.fn()
  };
}

export function createMockAxios() {
  return {
    post: jest.fn(),
    get: jest.fn(),
    put: jest.fn(),
    delete: jest.fn()
  };
}

// Timing helpers for deterministic performance tests
export const performanceFixtures = {
  embeddingTime: {
    fast: 50,
    normal: 150,
    slow: 500
  },
  searchTime: {
    fast: 30,
    normal: 100,
    slow: 300
  },
  totalLatency: {
    fast: 100,
    normal: 300,
    slow: 1000
  }
};

// Cost calculation fixtures
export const costFixtures = {
  embeddingCostPerCall: 0.00001,
  searchCostPerCall: 0.000005,
  totalCostPerRequest: 0.000015,
  targetCost: 0.001
};