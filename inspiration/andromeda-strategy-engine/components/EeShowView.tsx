import React from 'react';
import Card from './shared/Card';
import { MOCK_EESHOW } from '../constants';

interface EeShowViewProps {
  showNotification: (message: string) => void;
}

const EeShowView: React.FC<EeShowViewProps> = ({ showNotification }) => {
  return (
    <div className="space-y-6">
      <div>
        <h1 className="text-3xl font-bold text-white">Everything’s Energy Show</h1>
        <p className="mt-2 text-brand-light">Performance summary and strategic insights from the ee.show podcast.</p>
      </div>
      <Card>
        <ul className="divide-y divide-brand-accent">
          {MOCK_EESHOW.map((episode) => (
            <li key={episode.episode_id} className="p-4 flex flex-col md:flex-row md:items-center md:justify-between hover:bg-brand-primary/50 transition-colors duration-200 rounded-md">
              <div className="flex-1">
                <p className="text-sm text-brand-light">{episode.episode_id.toUpperCase()} - {episode.release_date}</p>
                <p className="text-lg font-semibold text-brand-text">{episode.title}</p>
                <div className="flex flex-wrap gap-2 mt-2">
                  <span className="text-xs font-medium mr-2 px-2.5 py-0.5 rounded bg-brand-purple/20 text-brand-purple">
                    Frame: {episode.cognitive_frame_label.replace(/_/g, ' ')}
                  </span>
                  {episode.key_themes.map(theme => (
                    <span key={theme} className="text-xs font-medium mr-2 px-2.5 py-0.5 rounded bg-brand-accent/50 text-brand-light">
                      {theme}
                    </span>
                  ))}
                </div>
              </div>
              <div className="flex items-center mt-4 md:mt-0 space-x-4">
                <div className="text-center">
                  <p className="text-xs text-brand-light">Performance</p>
                  <span className={`px-3 py-1 text-sm font-semibold rounded-full ${
                    episode.performance === 'HIGH' ? 'bg-green-500/20 text-green-300' :
                    episode.performance === 'MEDIUM' ? 'bg-yellow-500/20 text-yellow-300' :
                    'bg-red-500/20 text-red-300'
                  }`}>
                    {episode.performance}
                  </span>
                </div>
                <button 
                  onClick={() => showNotification(`Creative brief generation started for "${episode.title}".`)}
                  className="bg-brand-cyan text-brand-primary font-bold py-2 px-4 rounded-md hover:bg-opacity-80 transition-all duration-200 shadow-lg"
                >
                  Generate Derivative Content
                </button>
              </div>
            </li>
          ))}
        </ul>
      </Card>
    </div>
  );
};

export default EeShowView;