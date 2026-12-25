import React, { useState, useEffect } from 'react';
import { Routes, Route, Navigate, useNavigate } from 'react-router-dom';
import axios from 'axios';
import Landing from './pages/Landing';
import Home from './pages/Home';
import Upload from './pages/Upload';
import HistoryPage from './pages/History';
import About from './pages/About';
import AdminDashboard from './pages/AdminDashboard';
import SupportPage from './pages/Support';
import Navbar from './components/Navbar';
import UserProfile from './components/UserProfile';

// Set default axios config
axios.defaults.baseURL = 'http://localhost:5000/api';
axios.defaults.withCredentials = true;

const ProtectedRoute = ({ children, user }) => {
  if (!user) return <Navigate to="/" />;
  return (
    <div className="min-h-screen flex flex-col">
      <Navbar user={user} />
      <main className="flex-1 max-w-7xl w-full mx-auto p-4 sm:p-6 lg:p-8">
        {children}
      </main>
      <UserProfile user={user} />
    </div>
  );
};

const AdminRoute = ({ children, user }) => {
  if (!user) return <Navigate to="/" />;
  if (user.role !== 'admin') return <Navigate to="/home" />;
  return (
    <div className="min-h-screen flex flex-col">
      <Navbar user={user} />
      <main className="flex-1 max-w-7xl w-full mx-auto p-4 sm:p-6 lg:p-8">
        {children}
      </main>
      <UserProfile user={user} />
    </div>
  );
};

import { Sun, Moon } from 'lucide-react';

export const ThemeContext = React.createContext();

const App = () => {
  const [user, setUser] = useState(null);
  const [backendDown, setBackendDown] = useState(false);
  const [isLoading, setIsLoading] = useState(true);
  const [isDarkMode, setIsDarkMode] = useState(false);

  useEffect(() => {
    // Initialize theme from localStorage
    const savedTheme = localStorage.getItem('theme');
    if (savedTheme === 'dark') {
      setIsDarkMode(true);
      document.body.classList.add('dark');
    } else {
      setIsDarkMode(false);
      document.body.classList.remove('dark');
    }
    checkAuth();
  }, []);

  const toggleTheme = () => {
    setIsDarkMode(prev => {
      const newVal = !prev;
      if (newVal) {
        document.body.classList.add('dark');
        localStorage.setItem('theme', 'dark');
      } else {
        document.body.classList.remove('dark');
        localStorage.setItem('theme', 'light');
      }
      return newVal;
    });
  };

  const checkAuth = async () => {
    try {
      const { data } = await axios.get('/auth/check');
      setUser(data.user);
      setBackendDown(false);
    } catch (err) {
      setUser(null);
      if (!err.response) {
        setBackendDown(true);
      }
    } finally {
      setIsLoading(false);
    }
  };

  if (isLoading) return <div className="min-h-screen flex items-center justify-center">Loading...</div>;

  if (backendDown) {
    return (
      <div className="min-h-screen flex flex-col items-center justify-center bg-slate-50 p-4">
        <div className="bg-white p-8 rounded-2xl shadow-xl max-w-md w-full text-center">
          <div className="w-16 h-16 bg-red-100 text-red-600 rounded-full flex items-center justify-center mx-auto mb-4">
            <svg className="w-8 h-8" fill="none" viewBox="0 0 24 24" stroke="currentColor">
              <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M12 9v2m0 4h.01m-6.938 4h13.856c1.54 0 2.502-1.667 1.732-3L13.732 4c-.77-1.333-2.694-1.333-3.464 0L3.34 16c-.77 1.333.192 3 1.732 3z" />
            </svg>
          </div>
          <h2 className="text-2xl font-bold text-slate-800 mb-2">Backend Connection Lost</h2>
          <p className="text-slate-600 mb-6 font-medium">Please start the backend server using the new command.</p>
          <div className="bg-slate-100 p-4 rounded-lg text-left text-sm font-mono mb-6">
            <p className="text-emerald-700 font-bold mb-1">How to fix:</p>
            <p>1. Open a terminal in the root folder</p>
            <p>2. Run: <span className="bg-white px-2 py-0.5 rounded border border-slate-300">npm start</span></p>
          </div>
          <button 
            onClick={() => { setIsLoading(true); checkAuth(); }}
            className="w-full bg-primary hover:bg-emerald-600 text-white font-semibold py-3 rounded-lg transition-colors"
          >
            Retry Connection
          </button>
        </div>
      </div>
    );
  }

  return (
    <ThemeContext.Provider value={{ isDarkMode, toggleTheme }}>
      <Routes>
        <Route path="/" element={user ? (user.role === 'admin' ? <Navigate to="/admin" /> : <Navigate to="/home" />) : <Landing setIsAuthenticated={setUser} />} />
        <Route path="/home" element={
          <ProtectedRoute user={user}>
            <Home user={user} />
          </ProtectedRoute>
        } />
        <Route path="/upload" element={
          <ProtectedRoute user={user}>
            <Upload user={user} />
          </ProtectedRoute>
        } />
        <Route path="/history" element={
          <ProtectedRoute user={user}>
            <HistoryPage user={user} />
          </ProtectedRoute>
        } />
        <Route path="/about" element={
          <ProtectedRoute user={user}>
            <About user={user} />
          </ProtectedRoute>
        } />
        <Route path="/admin" element={
          <AdminRoute user={user}>
            <AdminDashboard user={user} />
          </AdminRoute>
        } />
        <Route path="/support" element={
          <ProtectedRoute user={user}>
            <SupportPage user={user} />
          </ProtectedRoute>
        } />
        <Route path="*" element={<Navigate to="/" />} />
      </Routes>
    </ThemeContext.Provider>
  );
};

export default App;
