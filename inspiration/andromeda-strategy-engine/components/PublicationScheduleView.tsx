
import React, { useState, useMemo } from 'react';
import Card from './shared/Card';
import { MOCK_SCHEDULE } from '../constants';
import type { PublicationSchedule } from '../types';

type Status = PublicationSchedule['status'];

const getStatusColor = (status: Status) => {
  switch (status) {
    case 'proposed': return 'bg-blue-500/20 text-blue-300';
    case 'approved': return 'bg-teal-500/20 text-teal-300';
    case 'published': return 'bg-green-500/20 text-green-300';
    case 'rejected': return 'bg-red-500/20 text-red-300';
    default: return 'bg-gray-500/20 text-gray-300';
  }
};

const PublicationScheduleView: React.FC = () => {
  const [schedule, setSchedule] = useState<PublicationSchedule[]>(MOCK_SCHEDULE);
  const [statusFilter, setStatusFilter] = useState<Status | 'all'>('all');

  const filteredSchedule = useMemo(() => {
    if (statusFilter === 'all') return schedule;
    return schedule.filter(item => item.status === statusFilter);
  }, [schedule, statusFilter]);

  const handleStatusChange = (id: string, newStatus: 'approved' | 'rejected') => {
    setSchedule(prev => prev.map(item => item.id === id ? { ...item, status: newStatus } : item));
  };
  
  const statuses: (Status | 'all')[] = ['all', 'proposed', 'approved', 'scheduled', 'published', 'rejected'];

  return (
    <div className="space-y-6">
      <div>
        <h1 className="text-3xl font-bold text-white">Publication Schedule</h1>
        <p className="mt-2 text-brand-light">Planned content and advertisements from the Andromeda schema.</p>
      </div>
       <Card>
        <div className="flex items-center space-x-2 mb-4">
            <label htmlFor="status-filter" className="text-sm font-medium text-brand-light">Filter by status:</label>
            <select
                id="status-filter"
                value={statusFilter}
                onChange={(e) => setStatusFilter(e.target.value as Status | 'all')}
                className="bg-brand-primary border border-brand-accent text-brand-text text-sm rounded-lg focus:ring-brand-purple focus:border-brand-purple block p-2"
            >
                {statuses.map(s => <option key={s} value={s}>{s.charAt(0).toUpperCase() + s.slice(1)}</option>)}
            </select>
        </div>
        <div className="overflow-x-auto">
          <table className="min-w-full divide-y divide-brand-accent">
            <thead className="bg-brand-secondary/50">
              <tr>
                {['Date', 'Platform', 'Type', 'Hook', 'Frame', 'Clusters', 'Status', 'Actions'].map(header => (
                  <th key={header} scope="col" className="px-6 py-3 text-left text-xs font-medium text-brand-light uppercase tracking-wider">{header}</th>
                ))}
              </tr>
            </thead>
            <tbody className="bg-brand-secondary divide-y divide-brand-accent">
              {filteredSchedule.map((item) => (
                <tr key={item.id}>
                  <td className="px-6 py-4 whitespace-nowrap text-sm text-brand-text">{item.meta_date}</td>
                  <td className="px-6 py-4 whitespace-nowrap text-sm text-brand-text">{item.meta_platform}</td>
                  <td className="px-6 py-4 whitespace-nowrap text-sm text-brand-light">{item.meta_type}</td>
                  <td className="px-6 py-4 text-sm text-brand-text max-w-xs truncate">{item.human_hook}</td>
                  <td className="px-6 py-4 whitespace-nowrap text-sm text-brand-light">{item.cognitive_frame_label.replace(/_/g, ' ')}</td>
                  <td className="px-6 py-4 text-sm text-brand-light">{item.audience_cluster_ids.length}</td>
                  <td className="px-6 py-4 whitespace-nowrap">
                    <span className={`px-2 inline-flex text-xs leading-5 font-semibold rounded-full ${getStatusColor(item.status)}`}>
                      {item.status}
                    </span>
                  </td>
                  <td className="px-6 py-4 whitespace-nowrap text-sm font-medium">
                    {item.status === 'proposed' && (
                      <div className="flex space-x-2">
                        <button onClick={() => handleStatusChange(item.id, 'approved')} className="text-green-400 hover:text-green-300 transition">Approve</button>
                        <button onClick={() => handleStatusChange(item.id, 'rejected')} className="text-red-400 hover:text-red-300 transition">Reject</button>
                      </div>
                    )}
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

export default PublicationScheduleView;
