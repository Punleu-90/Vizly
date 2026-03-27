import { useState, useEffect } from 'react';
import WorkspaceHome from './components/WorkspaceHome';
import WorkspaceScreen from './components/WorkspaceScreen';
import ReportBuilder from './components/ReportBuilder';
import Login from './components/auth/Login';
import SignUp from './components/auth/SignUp';
import ForgotPassword from './components/auth/ForgotPassword';
import ResetPassword from './components/auth/ResetPassword';
import DataTableView from './components/DataTableView';
import DashboardView from './components/DashboardView';
import { authService } from './services/authService';

type Screen = 'home' | 'workspace' | 'builder' | 'dataview' | 'dashboardview';
type AuthScreen = 'login' | 'signup' | 'forgot' | 'reset';

export default function App() {
  // --- 1. CORE STATE ---
  const [isAuthenticated, setIsAuthenticated] = useState(false);
  const [authScreen, setAuthScreen] = useState<AuthScreen>('login');
  const [currentScreen, setCurrentScreen] = useState<Screen>('home');
  const [darkMode, setDarkMode] = useState(false);
  
  // Track the ID of the workspace the user has opened
  const [activeWorkspaceId, setActiveWorkspaceId] = useState<string | null>(null);
  const [activeItemId, setActiveItemId] = useState<string | null>(null);

  // UI & Subscription State
  const [showShareModal, setShowShareModal] = useState(false);
  const [userPlan, setUserPlan] = useState<'normal' | 'pro'>('normal');
  
  // Data Selection State
  const [selectedDataSource, setSelectedDataSource] = useState<any>(null);
  const [selectedDashboard, setSelectedDashboard] = useState<any>(null);
  const [selectedReport, setSelectedReport] = useState<any>(null);

  // --- 2. LIFECYCLE ---
  useEffect(() => {
    const params = new URLSearchParams(window.location.search);
    const token = params.get('token');
    const isResetPath = window.location.pathname.includes('reset-password');
    const isResetType = params.get('type') === 'reset';

    if (token && (isResetPath || isResetType)) {
      setAuthScreen('reset');
      return;
    }

    const isAuth = authService.isAuthenticated();
    if (isAuth) setIsAuthenticated(true);

    if (token && !isResetPath && !isResetType) {
      localStorage.setItem('token', token);
      setIsAuthenticated(true);
      window.history.replaceState({}, document.title, "/"); 
    }

    document.documentElement.setAttribute('data-theme', darkMode ? 'dark' : 'light');
  }, [darkMode]);

  // --- 3. HANDLERS ---
  const handleNavigate = (screen: Screen, id?: string) => {
    setCurrentScreen(screen);

    if (screen === 'workspace') {
      if (id !== undefined && id !== null) {
        setActiveWorkspaceId(id);
      }
      setActiveItemId(null);
    } else if (screen === 'dataview' || screen === 'builder' || screen === 'dashboardview') {
      if (id !== undefined && id !== null) {
        setActiveItemId(id);
      }
    } else if (screen === 'home') {
      setActiveWorkspaceId(null);
      setActiveItemId(null);
      setSelectedDataSource(null);
      setSelectedDashboard(null);
      setSelectedReport(null);
    }
  };

  const handleLoginSuccess = () => {
    if (authService.isAuthenticated()) {
      setIsAuthenticated(true);
      setCurrentScreen('home');
    }
  };

  const handleLogout = () => {
    authService.logout();
    setIsAuthenticated(false);
    setAuthScreen('login');
    setCurrentScreen('home');
    setActiveWorkspaceId(null);
  };

  const toggleDarkMode = (val: boolean) => setDarkMode(val);

  return (
    <div className={darkMode ? 'dark' : ''}>
      <div className="min-h-screen bg-gray-50 dark:bg-gray-900 transition-colors duration-200">
        
        {!isAuthenticated ? (
          <div className="auth-container">
            {authScreen === 'login' && (
              <Login 
                onLogin={handleLoginSuccess}
                onNavigateToSignUp={() => setAuthScreen('signup')}
                onNavigateToForgot={() => setAuthScreen('forgot')}
                darkMode={darkMode}
                onToggleDarkMode={toggleDarkMode}
              />
            )}
            {authScreen === 'signup' && (
              <SignUp onSignUp={() => setAuthScreen('login')} onNavigateToLogin={() => setAuthScreen('login')} darkMode={darkMode} onToggleDarkMode={toggleDarkMode} />
            )}
            {authScreen === 'forgot' && (
              <ForgotPassword onNavigateToLogin={() => setAuthScreen('login')} darkMode={darkMode} onToggleDarkMode={toggleDarkMode} />
            )}
            {authScreen === 'reset' && (
              <ResetPassword 
                onComplete={() => {
                  setAuthScreen('login');
                  window.history.replaceState({}, document.title, "/");
                }}
                darkMode={darkMode}
              />
            )}
          </div>
        ) : (
          <>
            {/* 4. MAIN NAVIGATION ROUTING */}
            {currentScreen === 'home' && (
              <WorkspaceHome 
                onNavigate={(screen, id) => handleNavigate(screen as Screen, id)} 
                onLogout={handleLogout} 
                darkMode={darkMode} 
                onToggleDarkMode={toggleDarkMode} 
              />
            )}
            
            {currentScreen === 'workspace' && (
              <WorkspaceScreen 
                workspaceId={
                  activeWorkspaceId ??
                  selectedDataSource?.workspaceId ??
                  selectedDataSource?.workspace_id ??
                  null
                } 
                onNavigate={handleNavigate}
                onLogout={handleLogout}
                darkMode={darkMode}
                onToggleDarkMode={toggleDarkMode}


                onSelectDataSource={(ds) => {
                  setSelectedDataSource(ds);
                  setActiveWorkspaceId(ds?.workspaceId || ds?.workspace_id || activeWorkspaceId || null);
                  handleNavigate('dataview', ds?.id || ds?._id);
                }}
                onSelectDashboard={(db) => {
                  setSelectedDashboard(db);
                  setActiveWorkspaceId(db?.workspaceId || db?.workspace_id || activeWorkspaceId || null);
                  handleNavigate('dashboardview', db?.id || db?._id);
                }}

                onSelectReport={(rp) => {
                  setSelectedReport(rp);
                  setActiveWorkspaceId(rp?.workspaceId || rp?.workspace_id || activeWorkspaceId || null);
                  handleNavigate('builder', rp?.id || rp?._id);
                }}
                userPlan={userPlan}
                onUpgradePlan={() => setUserPlan(userPlan === 'normal' ? 'pro' : 'normal')}
              />
            )}
            
            {currentScreen === 'builder' && (
              <ReportBuilder
                onNavigate={handleNavigate}
                darkMode={darkMode}
                onToggleDarkMode={toggleDarkMode}
                workspaceId={activeWorkspaceId}
                report={selectedReport}
                onSaveReport={(savedReport) => {
                  setSelectedReport(savedReport);
                  setActiveWorkspaceId(
                    savedReport?.workspace_id ||
                    savedReport?.workspaceId ||
                    activeWorkspaceId ||
                    null
                  );
                }}
              />
            )}

            {currentScreen === 'dataview' && (
              <DataTableView 
                onNavigate={handleNavigate}
                workspaceId={
                  activeWorkspaceId ??
                  selectedDataSource?.workspace_id ??
                  selectedDataSource?.workspaceId ??
                  null
                }
                dataSourceId={activeItemId}
                dataSource={selectedDataSource} 
                darkMode={darkMode} 
                onToggleDarkMode={toggleDarkMode} 
              />
            )}

            {currentScreen === 'dashboardview' && (
              <DashboardView 
                onNavigate={handleNavigate} 
                dashboard={selectedDashboard}
                onLogout={handleLogout}
                darkMode={darkMode} 
                workspaceId={activeWorkspaceId}
                onToggleDarkMode={toggleDarkMode} 
              />
            )}

            {showShareModal && (
              <ShareExportModal onClose={() => setShowShareModal(false)} />
            )}
          </>
        )}
      </div>
    </div>
  );
}