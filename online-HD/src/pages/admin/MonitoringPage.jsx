import { useEffect, useState } from 'react';
import { Button, message } from 'antd';
import { captureMetrics, getMetrics } from '../../api/security.api';
import DataTable from '../../components/common/DataTable';
import SearchInput from '../../components/common/SearchInput';
import { AdminCard, AdminFrame } from '../../components/admin/AdminFrame';

const formatWhen = (value) => (
  value
    ? new Date(value).toLocaleString('ru-RU', {
      day: '2-digit', month: '2-digit', hour: '2-digit', minute: '2-digit',
    })
    : '—'
);

const MonitoringPage = () => {
  const [rows, setRows] = useState([]);
  const [search, setSearch] = useState('');
  const [loading, setLoading] = useState(false);
  const [capturing, setCapturing] = useState(false);

  const load = async () => {
    setLoading(true);
    try {
      const response = await getMetrics();
      setRows(response.data.data || []);
    } catch {
      message.error('Не удалось загрузить замеры');
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    load();
  }, []);

  const capture = async () => {
    setCapturing(true);
    try {
      const response = await captureMetrics();
      setRows(response.data.data || []);
      message.success('Метрики сняты');
    } catch {
      message.error('База не ответила на замер');
    } finally {
      setCapturing(false);
    }
  };

  const visible = rows.filter((row) => `${row.availability} ${row.readSpeed} ${row.writeSpeed}`.toLowerCase().includes(search.toLowerCase()));

  return (
    <AdminFrame kicker="Метрики сервера" title="Мониторинг">
      <AdminCard title="Мониторинг сервера" hint="Снимок состояния базы: чтение, запись, нагрузка и доступность">
        <div className="admin-form-actions">
          <Button type="primary" loading={capturing} onClick={capture}>Снять метрики сейчас</Button>
        </div>
      </AdminCard>
      <AdminCard
        title="История замеров"
        hint="Поиск и сортировка по показателям сервера"
        extra={<span className="admin-count">{visible.length} из {rows.length}</span>}
      >
        <div className="admin-filters">
          <SearchInput value={search} placeholder="Нагрузка, доступность..." onChange={setSearch} />
          <Button onClick={() => setSearch('')}>Сбросить</Button>
        </div>
        <DataTable
          columns={[
            { title: '№', width: 70, render: (_, __, index) => index + 1 },
            { title: 'Время замера', dataIndex: 'takenAt', render: (value) => formatWhen(value) },
            { title: 'Чтение', dataIndex: 'readSpeed' },
            { title: 'Запись', dataIndex: 'writeSpeed' },
            { title: 'Нагрузка (0–1)', dataIndex: 'load' },
            { title: 'Доступность', dataIndex: 'availability' },
          ]}
          dataSource={visible}
          loading={loading}
          rowKey="id"
          pagination={false}
        />
      </AdminCard>
    </AdminFrame>
  );
};

export default MonitoringPage;
