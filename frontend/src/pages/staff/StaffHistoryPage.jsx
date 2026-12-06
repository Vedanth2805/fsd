import { useCallback, useEffect, useState } from 'react';
import { Link, useParams } from 'react-router-dom';
import { apiRequest } from '../../api/client';
import StatusBadge from '../../components/StatusBadge';
import AlertBanner from '../../components/AlertBanner';
import LoadingSpinner from '../../components/LoadingSpinner';

export default function StaffHistoryPage() {
  const { departmentId } = useParams();
  const [serviceDate, setServiceDate] = useState(() => new Intl.DateTimeFormat('en-CA').format(new Date()));
  const [data, setData] = useState(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');

  const loadHistory = useCallback(async () => {
    setLoading(true);
    try {
      const res = await apiRequest(`/staff/history/${departmentId}?serviceDate=${serviceDate}`);
      setData(res);
      setError('');
    } catch (err) {
      setError(err.message);
    } finally {
      setLoading(false);
    }
  }, [departmentId, serviceDate]);

  useEffect(() => {
    loadHistory();
  }, [loadHistory]);

  return (
    <div>
      <div className="page-header">
        <div>
          <h1 className="page-title">
            {data?.department ? `${data.department.name} — Queue History` : 'Queue History'}
          </h1>
          <p className="page-subtitle">Completed, absent, and cancelled tokens with recorded durations.</p>
        </div>
        <div className="btn-row">
          <input
            type="date"
            className="form-input"
            style={{ width: 'auto' }}
            value={serviceDate}
            onChange={(e) => setServiceDate(e.target.value)}
          />
          <Link to={`/staff/queue/${departmentId}`} className="btn btn-primary">
            Back to Live Queue
          </Link>
        </div>
      </div>

      <AlertBanner type="error" message={error} onClose={() => setError('')} />

      {loading ? (
        <LoadingSpinner label="Loading queue history..." />
      ) : (
        <div className="card">
          {!data?.history?.length ? (
            <p className="muted">No completed or closed tokens recorded for {serviceDate}.</p>
          ) : (
            <div className="table-wrap">
              <table>
                <thead>
                  <tr>
                    <th>Token</th>
                    <th>Visitor</th>
                    <th>Status</th>
                    <th>Called At</th>
                    <th>Completed At</th>
                    <th>Duration</th>
                    <th>Handled By</th>
                  </tr>
                </thead>
                <tbody>
                  {data.history.map((item) => (
                    <tr key={item._id}>
                      <td><span className="token-pill">{item.tokenNumber}</span></td>
                      <td>{item.user?.name || 'Visitor'}</td>
                      <td><StatusBadge status={item.status} /></td>
                      <td className="small muted">
                        {item.calledAt ? new Date(item.calledAt).toLocaleTimeString() : '—'}
                      </td>
                      <td className="small muted">
                        {item.completedAt
                          ? new Date(item.completedAt).toLocaleTimeString()
                          : item.cancelledAt
                            ? new Date(item.cancelledAt).toLocaleTimeString()
                            : '—'}
                      </td>
                      <td>
                        {item.serviceDurationMinutes !== null ? `${item.serviceDurationMinutes} min` : '—'}
                      </td>
                      <td className="small muted">{item.lastActionBy?.name || 'Visitor'}</td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          )}
        </div>
      )}
    </div>
  );
}
