import { BrowserRouter, Navigate, Route, Routes } from 'react-router-dom'
import AppShell from './components/AppShell'
import { StoreProvider } from './store'
import { TimerProvider } from './timer'
import Agent from './pages/Agent'
import Dashboard from './pages/Dashboard'
import FocusRoom from './pages/FocusRoom'
import Insights from './pages/Insights'
import ProjectDetail from './pages/ProjectDetail'
import Projects from './pages/Projects'
import Restart from './pages/Restart'
import Schedule from './pages/Schedule'
import Settings from './pages/Settings'
import Tasks from './pages/Tasks'

export default function App() {
  return (
    <BrowserRouter>
      <StoreProvider>
        <TimerProvider>
          <Routes>
            <Route element={<AppShell />}>
              <Route index element={<Dashboard />} />
              <Route path="tasks" element={<Tasks />} />
              <Route path="focus" element={<FocusRoom />} />
              <Route path="schedule" element={<Schedule />} />
              <Route path="projects" element={<Projects />} />
              <Route path="projects/:id" element={<ProjectDetail />} />
              <Route path="restart" element={<Restart />} />
              <Route path="insights" element={<Insights />} />
              <Route path="agent" element={<Agent />} />
              <Route path="settings" element={<Settings />} />
              <Route path="*" element={<Navigate to="/" replace />} />
            </Route>
          </Routes>
        </TimerProvider>
      </StoreProvider>
    </BrowserRouter>
  )
}
