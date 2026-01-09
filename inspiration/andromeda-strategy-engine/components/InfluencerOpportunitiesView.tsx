import React, { useState } from 'react';
import Card from './shared/Card';
import { MOCK_INFLUENCERS } from '../constants';
import type { InfluencerOpportunity } from '../types';

type Status = InfluencerOpportunity['status'];

const getStatusColor = (status: Status) => {
  switch (status) {
    case 'pending': return 'bg-blue-500/20 text-blue-300';
    case 'accepted': return 'bg-purple-500/20 text-purple-300';
    case 'in-progress': return 'bg-yellow-500/20 text-yellow-300';
    case 'completed': return 'bg-green-500/20 text-green-300';
    case 'rejected': return 'bg-red-500/20 text-red-300';
  }
};

const statuses: Status[] = ['pending', 'accepted', 'in-progress', 'completed', 'rejected'];

const InfluencerOpportunitiesView: React.FC = () => {
  const [opportunities, setOpportunities] = useState<InfluencerOpportunity[]>(MOCK_INFLUENCERS);

  const handleStatusUpdate = (id: string, newStatus: Status) => {
    setOpportunities(prev => prev.map(op => op.id === id ? { ...op, status: newStatus } : op));
  };

  return (
    <div className="space-y-6">
      <div>
        <h1 className="text-3xl font-bold text-white">Influencer Opportunities</h1>
        <p className="mt-2 text-brand-light">Prioritized influencer opportunities and outreach recommendations.</p>
      </div>
      <Card>
        <div className="overflow-x-auto">
          <table className="min-w-full divide-y divide-brand-accent">
            <thead className="bg-brand-secondary/50">
              <tr>
                {['Rank', 'Influencer', 'Tier', 'Score', 'Urgency', 'Recommended Action', 'Status'].map(h => (
                  <th key={h} className="px-6 py-3 text-left text-xs font-medium text-brand-light uppercase tracking-wider">{h}</th>
                ))}
              </tr>
            </thead>
            <tbody className="bg-brand-secondary divide-y divide-brand-accent">
              {opportunities.map((op) => (
                <tr key={op.id}>
                  <td className="px-6 py-4 whitespace-nowrap text-sm font-bold text-brand-text">{op.rank}</td>
                  <td className="px-6 py-4 whitespace-nowrap text-sm font-medium text-brand-text">{op.influencer_name}</td>
                  <td className="px-6 py-4 whitespace-nowrap text-sm text-brand-light">{op.tier}</td>
                  <td className="px-6 py-4 whitespace-nowrap text-sm font-semibold text-brand-cyan">{op.opportunity_score}</td>
                  <td className="px-6 py-4 whitespace-nowrap">
                    <span className={`px-2 inline-flex text-xs leading-5 font-semibold rounded-full ${
                      op.urgency_level === 'High' ? 'bg-red-500/30 text-red-200' :
                      op.urgency_level === 'Medium' ? 'bg-yellow-500/30 text-yellow-200' :
                      'bg-blue-500/30 text-blue-200'
                    }`}>
                      {op.urgency_level}
                    </span>
                  </td>
                  <td className="px-6 py-4 text-sm text-brand-light max-w-sm truncate">{op.recommended_action}</td>
                  <td className="px-6 py-4 whitespace-nowrap text-center">
                    <div className="relative inline-block">
                      <select
                        value={op.status}
                        onChange={(e) => handleStatusUpdate(op.id, e.target.value as Status)}
                        className={`appearance-none pl-3 pr-8 py-1 text-xs leading-5 font-semibold rounded-full border-0 focus:outline-none focus:ring-2 focus:ring-brand-purple/50 cursor-pointer ${getStatusColor(op.status)}`}
                      >
                        {statuses.map(s => (
                          <option key={s} value={s} className="bg-brand-secondary font-semibold">
                            {s.replace('-', ' ').split(' ').map(w => w.charAt(0).toUpperCase() + w.slice(1)).join(' ')}
                          </option>
                        ))}
                      </select>
                      <div className="pointer-events-none absolute inset-y-0 right-0 flex items-center px-2 text-current">
                        <svg className="fill-current h-4 w-4" xmlns="http://www.w3.org/2000/svg" viewBox="0 0 20 20"><path d="M9.293 12.95l.707.707L15.657 8l-1.414-1.414L10 10.828 5.757 6.586 4.343 8z"/></svg>
                      </div>
                    </div>
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </Card>
    </div>
  );
};

export default InfluencerOpportunitiesView;