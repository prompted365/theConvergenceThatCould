
import React, { useState } from 'react';
import Card from './shared/Card';
import { MOCK_CLUSTERS } from '../constants';
import type { AudienceCluster } from '../types';

const ClustersView: React.FC = () => {
  const [selectedCluster, setSelectedCluster] = useState<AudienceCluster | null>(MOCK_CLUSTERS[0]);

  return (
    <div className="space-y-6">
      <div>
        <h1 className="text-3xl font-bold text-white">Audience Clusters</h1>
        <p className="mt-2 text-brand-light">Groupings of people based on behavior and response patterns.</p>
      </div>
      <div className="grid grid-cols-1 lg:grid-cols-3 gap-6">
        <div className="lg:col-span-1">
          <Card title="Clusters List">
            <ul className="space-y-2">
              {MOCK_CLUSTERS.map((cluster) => (
                <li key={cluster.cluster_id}>
                  <button
                    onClick={() => setSelectedCluster(cluster)}
                    className={`w-full text-left p-3 rounded-md transition-colors duration-200 ${
                      selectedCluster?.cluster_id === cluster.cluster_id
                        ? 'bg-brand-accent text-white shadow-lg'
                        : 'bg-brand-primary hover:bg-brand-accent/50'
                    }`}
                  >
                    <p className="font-semibold">{cluster.name}</p>
                    <span className={`text-xs px-2 py-0.5 rounded-full ${cluster.status === 'active' ? 'bg-green-500/20 text-green-300' : 'bg-yellow-500/20 text-yellow-300'}`}>
                      {cluster.status}
                    </span>
                  </button>
                </li>
              ))}
            </ul>
          </Card>
        </div>
        <div className="lg:col-span-2">
          {selectedCluster ? (
            <Card title={`Details: ${selectedCluster.name}`}>
              <div className="space-y-4">
                <p className="text-brand-light">{selectedCluster.description}</p>
                <div>
                  <h4 className="font-semibold text-brand-text mb-2">Key Signals</h4>
                  <div className="text-sm space-y-2 p-3 bg-brand-primary rounded-md border border-brand-accent">
                    <p><span className="font-medium text-brand-light">Ages:</span> {selectedCluster.key_signals.age_ranges.join(', ')}</p>
                    <p><span className="font-medium text-brand-light">Platforms:</span> {selectedCluster.key_signals.platform_mix.join(', ')}</p>
                    <p><span className="font-medium text-brand-light">Path:</span> {selectedCluster.key_signals.typical_path.join(', ')}</p>
                  </div>
                </div>
                 <div>
                  <h4 className="font-semibold text-brand-text mb-2">Cognitive Frame Affinity</h4>
                  <div className="flex space-x-4">
                    <div className="flex-1 p-3 bg-green-900/50 rounded-md border border-green-500/50">
                      <h5 className="font-medium text-green-300">Dominant Frames</h5>
                      <ul className="list-disc list-inside mt-1 text-sm text-green-200">
                        {selectedCluster.dominant_frames.map(f => <li key={f}>{f.replace(/_/g, ' ')}</li>)}
                      </ul>
                    </div>
                    {selectedCluster.contraindicated_frames.length > 0 && (
                      <div className="flex-1 p-3 bg-red-900/50 rounded-md border border-red-500/50">
                        <h5 className="font-medium text-red-300">Contraindicated Frames</h5>
                        <ul className="list-disc list-inside mt-1 text-sm text-red-200">
                          {selectedCluster.contraindicated_frames.map(f => <li key={f}>{f.replace(/_/g, ' ')}</li>)}
                        </ul>
                      </div>
                    )}
                  </div>
                </div>
              </div>
            </Card>
          ) : (
            <Card>
              <p className="text-center text-brand-light">Select a cluster to see details.</p>
            </Card>
          )}
        </div>
      </div>
    </div>
  );
};

export default ClustersView;
