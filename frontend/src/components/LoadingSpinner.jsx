export default function LoadingSpinner({ label = 'Loading...' }) {
  return (
    <div className="card" style={{ textAlign: 'center', padding: '36px 20px' }}>
      <div className="muted">{label}</div>
    </div>
  );
}
