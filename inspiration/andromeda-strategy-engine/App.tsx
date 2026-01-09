import React, { useState, useCallback, useEffect } from 'react';
import type { ViewType } from './types';
import { NAV_ITEMS } from './constants';
import DashboardView from './components/DashboardView';
import ClustersView from './components/ClustersView';
import FramesView from './components/FramesView';
import MatrixView from './components/MatrixView';
import PublicationScheduleView from './components/PublicationScheduleView';
import InfluencerOpportunitiesView from './components/InfluencerOpportunitiesView';
import EeShowView from './components/EeShowView';

// Placeholder for Settings view
const SettingsView: React.FC = () => <div className="p-8"><h1 className="text-3xl font-bold">Settings</h1><p className="mt-4 text-brand-light">System configuration and user management will be available here.</p></div>;

const IconLogo: React.FC<{ className?: string }> = ({ className }) => (
  <svg className={className} viewBox="0 0 100 100" fill="none" xmlns="http://www.w3.org/2000/svg">
    <path d="M50 0L61.226 19.351L80.9017 22.447L70.4509 38.826L73.1023 58.674L55.8779 52.174L40.4509 64.674L35.8779 46.174L20 35.326L38.774 28.826L50 0Z" fill="#9B5DE5"/>
    <path d="M50 100L38.774 80.649L19.0983 77.553L29.5491 61.174L26.8977 41.326L44.1221 47.826L59.5491 35.326L64.1221 53.826L80 64.674L61.226 71.174L50 100Z" fill="#00F5D4"/>
  </svg>
);


const App: React.FC = () => {
  const [activeView, setActiveView] = useState<ViewType>('Dashboard');
  const [isMobileMenuOpen, setIsMobileMenuOpen] = useState(false);
  const [notification, setNotification] = useState<string | null>(null);

  useEffect(() => {
    if (notification) {
      const timer = setTimeout(() => {
        setNotification(null);
      }, 3000);
      return () => clearTimeout(timer);
    }
  }, [notification]);

  const showNotification = useCallback((message: string) => {
    setNotification(message);
  }, []);
  
  const handleNavClick = (view: ViewType) => {
    setActiveView(view);
    setIsMobileMenuOpen(false);
  };

  const renderView = useCallback(() => {
    switch (activeView) {
      case 'Dashboard':
        return <DashboardView />;
      case 'Clusters':
        return <ClustersView />;
      case 'Frames':
        return <FramesView />;
      case 'Matrix':
        return <MatrixView />;
      case 'Publication':
        return <PublicationScheduleView />;
      case 'Influencers':
        return <InfluencerOpportunitiesView />;
      case 'ee.show':
        return <EeShowView showNotification={showNotification} />;
      case 'Settings':
        return <SettingsView />;
      default:
        return <DashboardView />;
    }
  }, [activeView, showNotification]);

  return (
    <div className="min-h-screen flex flex-col bg-brand-primary">
       {notification && (
        <div className="fixed top-5 right-5 bg-brand-cyan text-brand-primary font-bold py-2 px-4 rounded-md shadow-lg z-[100] animate-fade-in-down">
          {notification}
        </div>
      )}
      <header className="bg-brand-secondary border-b border-brand-accent shadow-lg sticky top-0 z-50">
        <div className="container mx-auto px-4 sm:px-6 lg:px-8">
          <div className="flex items-center justify-between h-16">
            <div className="flex items-center">
              <IconLogo className="h-8 w-8 mr-3" />
              <h1 className="text-xl font-bold text-brand-text tracking-wider">Andromeda Strategy Engine</h1>
            </div>
            <nav className="hidden md:flex space-x-1">
              {NAV_ITEMS.map((item) => (
                <button
                  key={item.name}
                  onClick={() => handleNavClick(item.name)}
                  className={`px-3 py-2 rounded-md text-sm font-medium transition-colors duration-200 ${
                    activeView === item.name
                      ? 'bg-brand-accent text-white'
                      : 'text-brand-light hover:bg-brand-accent/50 hover:text-white'
                  }`}
                >
                  {item.name}
                </button>
              ))}
            </nav>
            <div className="md:hidden">
              <button
                onClick={() => setIsMobileMenuOpen(!isMobileMenuOpen)}
                className="inline-flex items-center justify-center p-2 rounded-md text-brand-light hover:text-white hover:bg-brand-accent focus:outline-none focus:ring-2 focus:ring-inset focus:ring-white"
                aria-expanded={isMobileMenuOpen}
              >
                <span className="sr-only">Open main menu</span>
                <svg className="h-6 w-6" stroke="currentColor" fill="none" viewBox="0 0 24 24">
                    <path strokeLinecap="round" strokeLinejoin="round" strokeWidth="2" d={!isMobileMenuOpen ? "M4 6h16M4 12h16M4 18h16" : "M6 18L18 6M6 6l12 12"} />
                </svg>
              </button>
            </div>
          </div>
        </div>
      </header>
       {isMobileMenuOpen && (
        <div className="md:hidden bg-brand-secondary border-b border-brand-accent">
            <div className="px-2 pt-2 pb-3 space-y-1 sm:px-3">
                {NAV_ITEMS.map((item) => (
                    <button
                        key={item.name}
                        onClick={() => handleNavClick(item.name)}
                        className={`block w-full text-left px-3 py-2 rounded-md text-base font-medium transition-colors duration-200 ${
                            activeView === item.name
                                ? 'bg-brand-accent text-white'
                                : 'text-brand-light hover:bg-brand-accent/50 hover:text-white'
                        }`}
                    >
                        {item.name}
                    </button>
                ))}
            </div>
        </div>
      )}
      <main className="flex-grow container mx-auto p-4 sm:p-6 lg:p-8">
        {renderView()}
      </main>
    </div>
  );
};

export default App;