import { useState } from 'react';
import { Routes, Route, Navigate, NavLink, useNavigate } from 'react-router-dom';
import LoginPage from './pages/LoginPage.jsx';
import CoursesPage from './pages/CoursesPage.jsx';
import MyEnrollmentsPage from './pages/MyEnrollmentsPage.jsx';
import CourseDetailsPage from './pages/CourseDetailsPage.jsx';
import AdminPage from './pages/AdminPage.jsx';

export default function App() {
  // userul ramane logat dupa refresh
  const [user, setUser] = useState(() => JSON.parse(localStorage.getItem('user') || 'null'));
  const navigate = useNavigate();

  function onLogin(data) {
    localStorage.setItem('token', data.token);
    localStorage.setItem('user', JSON.stringify(data.user));
    setUser(data.user);
    navigate(data.user.role === 'ADMIN' ? '/admin' : '/courses');
  }

  function logout() {
    localStorage.clear();
    setUser(null);
    navigate('/login');
  }

  if (!user) {
    return (
      <Routes>
        <Route path="*" element={<LoginPage onLogin={onLogin} />} />
      </Routes>
    );
  }

  const isAdmin = user.role === 'ADMIN';
  return (
    <>
      <header className="topbar">
        <strong>Cursuri opționale</strong>
        <nav>
          {isAdmin ? (
            <NavLink to="/admin">Administrare</NavLink>
          ) : (
            <>
              <NavLink to="/courses">Cursuri</NavLink>
              <NavLink to="/my">Înscrierile mele</NavLink>
            </>
          )}
        </nav>
        <span className="user">
          {user.name} <button className="link" onClick={logout}>Ieșire</button>
        </span>
      </header>
      <main>
        <Routes>
          {isAdmin ? (
            <Route path="/admin" element={<AdminPage />} />
          ) : (
            <>
              <Route path="/courses" element={<CoursesPage />} />
              <Route path="/courses/:id" element={<CourseDetailsPage />} />
              <Route path="/my" element={<MyEnrollmentsPage />} />
            </>
          )}
          <Route path="*" element={<Navigate to={isAdmin ? '/admin' : '/courses'} />} />
        </Routes>
      </main>
    </>
  );
}
