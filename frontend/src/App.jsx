import { BrowserRouter as Router, Routes, Route, Navigate } from 'react-router-dom';
import Header from './components/Header';
import CreateList from './components/CreateList';
import VotePage from './components/VotePage';
import ResultsPage from './components/ResultsPage';
import ManagePage from './components/ManagePage';
import './App.css';

function App() {
  return (
    <Router>
      <Header />
      <Routes>
        <Route path="/" element={<Navigate to="/create" replace />} />
        <Route path="/create" element={<CreateList />} />
        <Route path="/vote/:id" element={<VotePage />} />
        <Route path="/results/:id" element={<ResultsPage />} />
        <Route path="/manage/:id" element={<ManagePage />} />
      </Routes>
    </Router>
  );
}

export default App;
