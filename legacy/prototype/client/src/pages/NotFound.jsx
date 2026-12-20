import { Link } from 'react-router-dom';

export default function NotFound() {
  return (
    <div className="empty" style={{ padding: '120px 20px' }}>
      <h1 style={{ fontSize: 40, marginBottom: 12 }}>Page not found</h1>
      <p>That chapter doesn’t exist. Let’s get you back to the shelves.</p>
      <Link to="/" className="btn btn-dark btn-sm">Back home</Link>
    </div>
  );
}
