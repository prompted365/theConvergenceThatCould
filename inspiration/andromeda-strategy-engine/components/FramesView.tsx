
import React from 'react';
import Card from './shared/Card';
import { MOCK_FRAMES } from '../constants';

const FramesView: React.FC = () => {
  return (
    <div className="space-y-6">
      <div>
        <h1 className="text-3xl font-bold text-white">Cognitive Frames</h1>
        <p className="mt-2 text-brand-light">How content speaks to the brain to drive specific responses.</p>
      </div>
      <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-6">
        {MOCK_FRAMES.map((frame) => (
          <Card key={frame.id} className="flex flex-col justify-between">
            <div>
              <div className="flex justify-between items-start">
                  <h3 className="text-xl font-bold text-brand-cyan">{frame.name}</h3>
                  <div className="text-right">
                    <p className="text-xs text-brand-light">Effectiveness</p>
                    <p className="font-semibold text-lg text-white">{(frame.effectiveness_score * 100).toFixed(0)}</p>
                  </div>
              </div>
              <p className="mt-2 text-brand-light">{frame.description}</p>
            </div>
             <div className="w-full bg-brand-primary rounded-full h-2.5 mt-4">
                <div className="bg-brand-cyan h-2.5 rounded-full" style={{ width: `${frame.effectiveness_score * 100}%` }}></div>
            </div>
          </Card>
        ))}
      </div>
    </div>
  );
};

export default FramesView;
