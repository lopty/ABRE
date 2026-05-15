import React from 'react';
import { Routes, Route, Navigate } from 'react-router-dom';
import { Toaster } from 'react-hot-toast';
import { AuthProvider } from './contexts/AuthContext';
import { ThemeProvider } from './contexts/ThemeContext';
import { LanguageProvider } from './contexts/LanguageContext';
import { CurrencyProvider } from './contexts/CurrencyContext';
import { AnimationProvider } from './contexts/AnimationContext';
import ErrorBoundary from './components/ErrorBoundary';
import AppWrapper from './components/AppWrapper';
import AsyncErrorBoundary from './components/AsyncErrorBoundary';
import NewAppLayout from './components/Layout/NewAppLayout';
import ProtectedRoute from './components/ProtectedRoute';

import NewLogin from './pages/NewLogin';
import NewDashboard from './pages/NewDashboard';
import Users from './pages/Users';
import Reports from './pages/Reports';
import Profile from './pages/Profile';
import CalendarWorkspace from './pages/CalendarWorkspace';
import OrgStructureCanvas from './pages/OrgStructureCanvas';
import PasswordResetForm from './components/PasswordResetForm';
import EmailVerification from './pages/EmailVerification';
import CRM from './pages/CRM';
import Leads from './pages/Leads';
import Tasks from './pages/Tasks';
import Workboard from './pages/Workboard';
import AllComplaints from './pages/AllComplaints';
import ProblemLog from './pages/ProblemLog';
import BranchManagement from './pages/BranchManagement';
import OrganizationSettings from './pages/OrganizationSettings';
import BranchSettings from './pages/BranchSettings';
import BranchScheduleSettings from './pages/BranchScheduleSettings';
import AriaKnowledgeBase from './pages/AriaKnowledgeBase';
import NotificationCenter from './pages/NotificationCenter';
import DealsPage from './pages/Deals';
import Analytics from './pages/Analytics';
import Performance from './pages/Performance';
import WellnessDashboard from './pages/WellnessDashboard';
import Gamification from './pages/Gamification';
import BehaviorAnalytics from './pages/BehaviorAnalytics';
import Finance from './pages/Finance';
import Leave from './pages/Leave';
import Fleet from './pages/Fleet';
import Documents from './pages/Documents';
import Outreach from './pages/Outreach';

import MobileFloatingMenu from './components/MobileFloatingMenu';
import { useAuth } from './contexts/AuthContext';
import { useState, useEffect } from 'react';
import { useNavigate } from 'react-router-dom';
import { AlertProvider } from './contexts/AlertContext';
import GlobalModals from './components/GlobalModals';

function AuthAwareRedirect() {
  const { user, loading } = useAuth();
  const navigate = useNavigate();
  
  useEffect(() => {
    if (!loading) {
      if (user) {
        navigate('/dashboard', { replace: true });
      } else {
        navigate('/login', { replace: true });
      }
    }
  }, [user, loading, navigate]);
  
  if (loading) {
    return (
      <div className="min-h-screen flex items-center justify-center bg-background">
        <div className="flex flex-col items-center gap-4">
          <div className="animate-spin w-8 h-8 border-4 border-primary border-t-transparent rounded-full"></div>
          <p className="text-muted-foreground">Loading...</p>
        </div>
      </div>
    );
  }
  
  return null;
}

function App() {
  useEffect(() => {
    const handleGlobalRejection = (event: PromiseRejectionEvent) => {
      console.warn('Global promise rejection handled:', event.reason);
      event.preventDefault();
      return false;
    };
    
    const handleGlobalError = (event: ErrorEvent) => {
      console.warn('Global error handled:', event.error);
      const isCritical = event.error instanceof SyntaxError || 
                        event.error instanceof ReferenceError ||
                        (event.error && event.error.name === 'ChunkLoadError');
      if (!isCritical) {
        event.preventDefault();
        return false;
      }
    };
    
    window.addEventListener('unhandledrejection', handleGlobalRejection, true);
    window.addEventListener('error', handleGlobalError, true);
    
    return () => {
      window.removeEventListener('unhandledrejection', handleGlobalRejection, true);
      window.removeEventListener('error', handleGlobalError, true);
    };
  }, []);

  return (
    <ErrorBoundary>
      <AsyncErrorBoundary>
        <ThemeProvider>
          <LanguageProvider>
            <AuthProvider>
              <CurrencyProvider>
                <AnimationProvider>
                  <AlertProvider>
                    <AppWrapper>
                      <div className="min-h-screen transition-colors duration-200 light-mode-bg">
                        <Toaster 
                          position="top-right"
                          containerStyle={{ top: 80, right: 20 }}
                          toastOptions={{
                            duration: 4000,
                            style: {
                              background: 'hsl(var(--surface))',
                              color: 'hsl(var(--text-primary))',
                              border: '1px solid hsl(var(--border))',
                              borderRadius: '12px',
                              padding: '16px 20px',
                              boxShadow: '0 10px 40px rgba(0, 0, 0, 0.15)',
                              fontSize: '14px',
                              fontWeight: '500',
                              maxWidth: '380px',
                            },
                            success: {
                              duration: 3000,
                              style: { background: 'hsl(var(--surface))', borderLeft: '4px solid #10B981' },
                              iconTheme: { primary: '#10B981', secondary: '#fff' },
                            },
                            error: {
                              duration: 5000,
                              style: { background: 'hsl(var(--surface))', borderLeft: '4px solid #EF4444' },
                              iconTheme: { primary: '#EF4444', secondary: '#fff' },
                            },
                            loading: {
                              style: { background: 'hsl(var(--surface))', borderLeft: '4px solid #7C3AED' },
                            },
                          }}
                        />
                        
                        <Routes>
                          <Route path="/" element={<AuthAwareRedirect />} />
                          <Route path="/reset-password" element={<PasswordResetForm />} />
                          <Route path="/verify-email" element={<EmailVerification />} />
                          <Route path="/login" element={<NewLogin />} />
                          
                          <Route path="/dashboard" element={
                            <ProtectedRoute><NewAppLayout><NewDashboard /></NewAppLayout></ProtectedRoute>
                          } />
                          
                          <Route path="/crm" element={
                            <ProtectedRoute><NewAppLayout><CRM /></NewAppLayout></ProtectedRoute>
                          } />
                          
                          <Route path="/leads" element={
                            <ProtectedRoute><NewAppLayout><Leads /></NewAppLayout></ProtectedRoute>
                          } />
                          
                          <Route path="/deals" element={
                            <ProtectedRoute><NewAppLayout><DealsPage /></NewAppLayout></ProtectedRoute>
                          } />
                          
                          <Route path="/tasks" element={
                            <ProtectedRoute><NewAppLayout><Tasks /></NewAppLayout></ProtectedRoute>
                          } />

                          <Route path="/workboard/:taskId" element={
                            <ProtectedRoute><NewAppLayout><Workboard /></NewAppLayout></ProtectedRoute>
                          } />

                          <Route path="/analytics" element={
                            <ProtectedRoute allowedRoles={['Admin', 'Manager', 'Branch Manager', 'Coordinator', 'Finance Manager']}>
                              <NewAppLayout><Analytics /></NewAppLayout>
                            </ProtectedRoute>
                          } />

                          <Route path="/performance" element={
                            <ProtectedRoute><NewAppLayout><Performance /></NewAppLayout></ProtectedRoute>
                          } />

                          <Route path="/wellness-dashboard" element={
                            <ProtectedRoute><NewAppLayout><WellnessDashboard /></NewAppLayout></ProtectedRoute>
                          } />

                          <Route path="/gamification" element={
                            <ProtectedRoute><NewAppLayout><Gamification /></NewAppLayout></ProtectedRoute>
                          } />

                          <Route path="/behavior-analytics" element={
                            <ProtectedRoute allowedRoles={['Admin', 'Manager', 'Branch Manager', 'Coordinator']}>
                              <NewAppLayout><BehaviorAnalytics /></NewAppLayout>
                            </ProtectedRoute>
                          } />
                          
                          <Route path="/all-complaints" element={
                            <ProtectedRoute allowedRoles={['Admin', 'Branch Manager', 'Coordinator', 'Organization Owner', 'HR Manager']}>
                              <NewAppLayout><AllComplaints /></NewAppLayout>
                            </ProtectedRoute>
                          } />
                          
                          <Route path="/problem-log" element={
                            <ProtectedRoute><NewAppLayout><ProblemLog /></NewAppLayout></ProtectedRoute>
                          } />
                          
                          <Route path="/users" element={
                            <ProtectedRoute allowedRoles={['Admin', 'Manager', 'Branch Manager', 'Coordinator', 'HR Manager']}>
                              <NewAppLayout><Users /></NewAppLayout>
                            </ProtectedRoute>
                          } />
                          
                          <Route path="/reports" element={
                            <ProtectedRoute allowedRoles={['Admin', 'Manager', 'Branch Manager', 'Coordinator', 'Finance Manager']}>
                              <NewAppLayout><Reports /></NewAppLayout>
                            </ProtectedRoute>
                          } />

                          <Route path="/finance" element={
                            <ProtectedRoute allowedRoles={['Admin', 'Manager', 'Branch Manager', 'Finance Manager', 'Coordinator']}>
                              <NewAppLayout><Finance /></NewAppLayout>
                            </ProtectedRoute>
                          } />

                          <Route path="/outreach" element={
                            <ProtectedRoute><NewAppLayout><Outreach /></NewAppLayout></ProtectedRoute>
                          } />
                          <Route path="/fleet" element={
                            <ProtectedRoute><NewAppLayout><Fleet /></NewAppLayout></ProtectedRoute>
                          } />

                          <Route path="/documents" element={
                            <ProtectedRoute><NewAppLayout><Documents /></NewAppLayout></ProtectedRoute>
                          } />

                          <Route path="/leave" element={
                            <ProtectedRoute><NewAppLayout><Leave /></NewAppLayout></ProtectedRoute>
                          } />

                          
                          <Route path="/organization" element={
                            <ProtectedRoute allowedRoles={['Admin', 'Organization Owner', 'Branch Manager', 'Manager', 'Coordinator', 'HR Manager']}>
                              <NewAppLayout><OrgStructureCanvas /></NewAppLayout>
                            </ProtectedRoute>
                          } />
                          
                          <Route path="/profile" element={
                            <ProtectedRoute><NewAppLayout><Profile /></NewAppLayout></ProtectedRoute>
                          } />
                          
                          <Route path="/calendar" element={
                            <ProtectedRoute><NewAppLayout><CalendarWorkspace /></NewAppLayout></ProtectedRoute>
                          } />
                          
                          <Route path="/aria-knowledge" element={
                            <ProtectedRoute>
                              <NewAppLayout><AriaKnowledgeBase /></NewAppLayout>
                            </ProtectedRoute>
                          } />
                          
                          <Route path="/branch-management" element={
                            <ProtectedRoute allowedRoles={['Branch Manager']}>
                              <NewAppLayout><BranchManagement /></NewAppLayout>
                            </ProtectedRoute>
                          } />
                          
                          <Route path="/organization-settings" element={
                            <ProtectedRoute allowedRoles={['Admin', 'Organization Owner', 'HR Manager']}>
                              <NewAppLayout><OrganizationSettings /></NewAppLayout>
                            </ProtectedRoute>
                          } />

                          <Route path="/branch-settings" element={
                            <ProtectedRoute allowedRoles={['Branch Manager']}>
                              <NewAppLayout><BranchSettings /></NewAppLayout>
                            </ProtectedRoute>
                          } />
                          
                          <Route path="/branch-schedule" element={
                            <ProtectedRoute allowedRoles={['Admin', 'Organization Owner', 'Branch Manager']}>
                              <NewAppLayout><BranchScheduleSettings /></NewAppLayout>
                            </ProtectedRoute>
                          } />

                          <Route path="/notifications" element={
                            <ProtectedRoute><NewAppLayout><NotificationCenter /></NewAppLayout></ProtectedRoute>
                          } />
                          
                          <Route path="*" element={<Navigate to="/" replace />} />
                        </Routes>
                        
                        <MobileFloatingMenu />
                        <GlobalModals />
                      </div>
                    </AppWrapper>
                  </AlertProvider>
                </AnimationProvider>
              </CurrencyProvider>
            </AuthProvider>
          </LanguageProvider>
        </ThemeProvider>
      </AsyncErrorBoundary>
    </ErrorBoundary>
  );
}

export default App;
