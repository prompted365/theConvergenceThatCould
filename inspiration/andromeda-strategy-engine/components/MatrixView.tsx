
import React from 'react';
import Card from './shared/Card';
import { MOCK_CLUSTERS, MOCK_FRAMES, MOCK_MATRIX_DATA } from '../constants';

const getCellData = (clusterId: string, frameId: string) => {
  return MOCK_MATRIX_DATA.find(d => d.cluster_id === clusterId && d.frame_id === frameId);
};

const getCoverageColor = (level: 'high' | 'medium' | 'low' | 'none') => {
  switch (level) {
    case 'high': return 'bg-brand-purple/70';
    case 'medium': return 'bg-brand-purple/50';
    case 'low': return 'bg-brand-purple/30';
    default: return 'bg-brand-primary/50';
  }
};

const getPerformanceIcon = (mark: 'strong' | 'average' | 'weak' | 'none') => {
  switch (mark) {
    case 'strong': return <span className="text-green-400">▲</span>;
    case 'average': return <span className="text-yellow-400">●</span>;
    case 'weak': return <span className="text-red-400">▼</span>;
    default: return null;
  }
};

const MatrixView: React.FC = () => {
  return (
    <div className="space-y-6">
      <div>
        <h1 className="text-3xl font-bold text-white">Communication Matrix</h1>
        <p className="mt-2 text-brand-light">Coverage of which clusters are being served by which frames.</p>
      </div>
      <Card>
        <div className="overflow-x-auto">
          <table className="min-w-full border-collapse">
            <thead>
              <tr>
                <th className="sticky left-0 bg-brand-secondary p-4 text-left text-sm font-semibold text-brand-text border-b border-r border-brand-accent">Cluster</th>
                {MOCK_FRAMES.map(frame => (
                  <th key={frame.id} className="p-4 text-center text-sm font-semibold text-brand-text border-b border-brand-accent whitespace-nowrap">{frame.name}</th>
                ))}
              </tr>
            </thead>
            <tbody className="divide-y divide-brand-accent/50">
              {MOCK_CLUSTERS.map(cluster => (
                <tr key={cluster.cluster_id}>
                  <td className="sticky left-0 bg-brand-secondary p-4 text-sm font-medium text-brand-light border-r border-brand-accent whitespace-nowrap">{cluster.name}</td>
                  {MOCK_FRAMES.map(frame => {
                    const data = getCellData(cluster.cluster_id, frame.id);
                    return (
                      <td key={`${cluster.cluster_id}-${frame.id}`} className={`p-4 text-center transition-colors duration-300 ${getCoverageColor(data?.coverage_level || 'none')}`}>
                        {data ? (
                          <div className="flex flex-col items-center justify-center h-full">
                            <span className="text-lg">{getPerformanceIcon(data.performance_mark)}</span>
                            <span className="text-xs capitalize text-brand-text/80">{data.coverage_level}</span>
                          </div>
                        ) : (
                          <span className="text-brand-accent">-</span>
                        )}
                      </td>
                    );
                  })}
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </Card>
    </div>
  );
};

export default MatrixView;
