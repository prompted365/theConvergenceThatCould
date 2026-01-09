
import React from 'react';
import Card from './shared/Card';
import { MOCK_CLUSTERS, MOCK_FRAMES, MOCK_INFLUENCERS } from '../constants';

const MetricCard: React.FC<{ title: string; value: string; change?: string; changeType?: 'increase' | 'decrease' }> = ({ title, value, change, changeType }) => (
  <Card className="flex flex-col">
    <h4 className="text-sm font-medium text-brand-light">{title}</h4>
    <p className="mt-1 text-3xl font-semibold text-brand-text">{value}</p>
    {change && (
      <p className={`mt-1 text-sm ${changeType === 'increase' ? 'text-green-400' : 'text-red-400'}`}>
        {change} vs last period
      </p>
    )}
  </Card>
);

const DashboardView: React.FC = () => {
  return (
    <div className="space-y-8">
      <div>
        <h1 className="text-3xl font-bold text-white">Dashboard</h1>
        <p className="mt-2 text-brand-light">High-level overview of the Andromeda Strategy Engine.</p>
      </div>

      <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-4 gap-6">
        <MetricCard title="Total Bookings" value="1,428" change="+12.5%" changeType="increase" />
        <MetricCard title="Cost Per Booking" value="$212.50" change="-8.2%" changeType="decrease" />
        <MetricCard title="Total Spend" value="$303.3k" change="+3.1%" changeType="increase" />
        <MetricCard title="Top Performing Frame" value="Curiosity" />
      </div>

      <div className="grid grid-cols-1 lg:grid-cols-3 gap-8">
        <Card className="lg:col-span-2" title="Top 3 Proposed Opportunities">
          <ul className="divide-y divide-brand-accent">
            {MOCK_INFLUENCERS.slice(0,3).map(inf => (
              <li key={inf.id} className="py-4 flex items-center justify-between">
                <div>
                  <p className="font-medium text-brand-text">{inf.influencer_name} ({inf.tier})</p>
                  <p className="text-sm text-brand-light">{inf.recommended_action}</p>
                </div>
                <span className={`px-3 py-1 text-xs font-semibold rounded-full ${
                  inf.urgency_level === 'High' ? 'bg-red-500/20 text-red-300' :
                  inf.urgency_level === 'Medium' ? 'bg-yellow-500/20 text-yellow-300' :
                  'bg-blue-500/20 text-blue-300'
                }`}>
                  {inf.urgency_level} Urgency
                </span>
              </li>
            ))}
          </ul>
        </Card>

        <Card title="Top 3 Audience Clusters">
           <ul className="space-y-4">
            {MOCK_CLUSTERS.slice(0,3).map(cluster => (
              <li key={cluster.cluster_id} className="p-3 bg-brand-primary rounded-md border border-brand-accent">
                <p className="font-semibold text-brand-text">{cluster.name}</p>
                <p className="text-sm text-brand-light truncate">{cluster.description}</p>
              </li>
            ))}
           </ul>
        </Card>
      </div>

      <Card title="System Status">
        <div className="flex justify-between items-center">
            <div>
                <p className="font-medium">Last Data Sync</p>
                <p className="text-sm text-brand-light">Sync completed successfully.</p>
            </div>
            <div className="flex items-center space-x-2">
                <div className="h-3 w-3 rounded-full bg-green-500 animate-pulse"></div>
                <span className="text-green-400 font-semibold">OK</span>
                <span className="text-sm text-brand-light">2 minutes ago</span>
            </div>
        </div>
         <div className="flex justify-between items-center mt-4 pt-4 border-t border-brand-accent">
            <div>
                <p className="font-medium">Genspark Worker</p>
                <p className="text-sm text-brand-light">Last influencer report received.</p>
            </div>
            <div className="flex items-center space-x-2">
                <div className="h-3 w-3 rounded-full bg-green-500"></div>
                <span className="text-green-400 font-semibold">OK</span>
                <span className="text-sm text-brand-light">1 hour ago</span>
            </div>
        </div>
      </Card>
    </div>
  );
};

export default DashboardView;
