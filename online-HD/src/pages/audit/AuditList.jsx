import { useEffect, useState } from 'react';
import { Button, DatePicker, Drawer, Select, Tag, Typography, message } from 'antd';
import dayjs from 'dayjs';
import { getAuditActivity, getAuditLogs } from '../../api/audit.api';
import DataTable from '../../components/common/DataTable';
import SearchInput from '../../components/common/SearchInput';
import { AdminCard, AdminFrame } from '../../components/admin/AdminFrame';

const { RangePicker } = DatePicker;

const ACTION_LABEL = {
  LOGIN: 'Вход',
  INSERT: 'Создание',
  UPDATE: 'Изменение',
  DELETE: 'Удаление',
};

const ENTITY_LABEL = {
  users: 'Пользователь',
  Пользователь: 'Пользователь',
  subscriptions: 'Подписка',
  payments: 'Платёж',
  refunds: 'Возврат',
  archives: 'Архив',
};

const formatWhen = (value) => (
  value
    ? new Date(value).toLocaleString('ru-RU', {
      day: '2-digit', month: '2-digit', year: 'numeric', hour: '2-digit', minute: '2-digit',
    })
    : '—'
);

const AuditList = () => {
  const [data, setData] = useState([]);
  const [meta, setMeta] = useState({ page: 1, limit: 20, total: 0 });
  const [loading, setLoading] = useState(false);
  const [search, setSearch] = useState('');
  const [actionType, setActionType] = useState('');
  const [period, setPeriod] = useState(null);
  const [activity, setActivity] = useState({ online: 0, days: [] });
  const [selected, setSelected] = useState(null);

  const load = async (page = 1, limit = 20, filters = {}) => {
    const nextSearch = filters.search ?? search;
    const nextAction = filters.actionType ?? actionType;
    const nextPeriod = filters.period === undefined ? period : filters.period;
    setLoading(true);
    try {
      const response = await getAuditLogs({
        page,
        limit,
        search: nextSearch || undefined,
        actionType: nextAction || undefined,
        from: nextPeriod?.[0]?.format('YYYY-MM-DD'),
        to: nextPeriod?.[1]?.format('YYYY-MM-DD'),
      });
      setData(response.data.data);
      setMeta(response.data.meta);
    } catch {
      message.error('Не удалось загрузить журнал');
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    load();
    getAuditActivity()
      .then((response) => setActivity(response.data.data))
      .catch(() => {});
  }, []);

  const max = Math.max(1, ...activity.days.map((item) => item.total));

  const columns = [
    {
      title: '№',
      width: 70,
      render: (_, __, index) => (meta.page - 1) * meta.limit + index + 1,
    },
    {
      title: 'Время',
      dataIndex: 'created_at',
      width: 170,
      render: (value) => formatWhen(value),
    },
    { title: 'Логин', dataIndex: 'email', render: (value) => value || '—' },
    {
      title: 'Пользователь',
      render: (_, record) => [record.last_name, record.first_name].filter(Boolean).join(' ') || '—',
    },
    {
      title: 'Действие',
      dataIndex: 'action_type',
      render: (value) => ACTION_LABEL[value] || value,
    },
    {
      title: 'Объект',
      dataIndex: 'entity_name',
      render: (value) => ENTITY_LABEL[value] || value,
    },
    { title: '№ объекта', dataIndex: 'entity_id', width: 110, render: (value) => value ?? '—' },
    {
      title: 'Результат',
      width: 120,
      render: () => <Tag className="admin-pill admin-pill-on">Успех</Tag>,
    },
    {
      title: '',
      width: 110,
      render: (_, record) => (
        <Button type="link" onClick={() => setSelected(record)}>Изменения</Button>
      ),
    },
  ];

  return (
    <AdminFrame kicker="Журнал действий" title="Аудит">
      <AdminCard
        title="Активные пользователи"
        hint="Диаграмма по последним записям журнала"
        extra={<span className="admin-count">сейчас: {activity.online}</span>}
      >
        <div className="audit-bars">
          {activity.days.length === 0 && <Typography.Text type="secondary">Записей пока нет</Typography.Text>}
          {activity.days.map((item) => (
            <div className="audit-bar" key={item.day}>
              <strong>{item.total}</strong>
              <div className="audit-bar-track">
                <div className="audit-bar-fill" style={{ height: `${(item.total / max) * 100}%` }} />
              </div>
              <span>{dayjs(item.day).format('DD.MM.YYYY')}</span>
            </div>
          ))}
        </div>
      </AdminCard>
      <AdminCard
        title="Журнал аудита"
        hint="Проверка действий пользователей по системе"
        extra={<span className="admin-count">{meta.total} из {meta.total}</span>}
      >
        <div className="admin-filters">
          <SearchInput
            value={search}
            placeholder="Логин, действие, объект..."
            onChange={(value) => {
              setSearch(value);
              load(1, meta.limit, { search: value });
            }}
          />
          <Select
            allowClear
            placeholder="Все результаты"
            style={{ minWidth: 180 }}
            options={[{ value: 'LOGIN', label: 'Вход' }, { value: 'INSERT', label: 'Создание' }, { value: 'UPDATE', label: 'Изменение' }, { value: 'DELETE', label: 'Удаление' }]}
            value={actionType || undefined}
            onChange={(value) => {
              const next = value || '';
              setActionType(next);
              load(1, meta.limit, { actionType: next });
            }}
          />
          <RangePicker
            value={period}
            format="DD.MM.YYYY"
            onChange={(value) => {
              setPeriod(value);
              load(1, meta.limit, { period: value });
            }}
          />
          <Button onClick={() => {
            setSearch('');
            setActionType('');
            setPeriod(null);
            load(1, meta.limit, { search: '', actionType: '', period: null });
          }}
          >
            Сбросить
          </Button>
        </div>
        <DataTable
          columns={columns}
          dataSource={data}
          loading={loading}
          rowKey="log_id"
          pagination={meta}
          onChange={(pagination) => load(pagination.current, pagination.pageSize)}
        />
      </AdminCard>
      <Drawer title="Изменения" open={Boolean(selected)} onClose={() => setSelected(null)} width={480}>
        {selected && (
          <>
            <Typography.Paragraph>Было</Typography.Paragraph>
            <pre className="audit-json">{selected.old_value || '—'}</pre>
            <Typography.Paragraph>Стало</Typography.Paragraph>
            <pre className="audit-json">{selected.new_value || '—'}</pre>
          </>
        )}
      </Drawer>
    </AdminFrame>
  );
};

export default AuditList;
