import { useEffect, useState } from 'react';
import { Button, Select, Space, message, Modal, Popconfirm } from 'antd';
import { StopOutlined } from '@ant-design/icons';
import {
  getSubscriptions,
  createSubscription,
  cancelSubscription,
  getSubscriptionDictionaries,
} from '../../api/subscriptions.api';
import { getUsers } from '../../api/users.api';
import PageHeader from '../../components/common/PageHeader';
import SearchInput from '../../components/common/SearchInput';
import DataTable from '../../components/common/DataTable';
import StatusBadge from '../../components/common/StatusBadge';
import SubscriptionForm from '../../components/forms/SubscriptionForm';

const SubscriptionsList = () => {
  const [data, setData] = useState([]);
  const [meta, setMeta] = useState({ page: 1, limit: 20, total: 0 });
  const [loading, setLoading] = useState(false);
  const [modalOpen, setModalOpen] = useState(false);
  const [saving, setSaving] = useState(false);
  const [users, setUsers] = useState([]);
  const [plans, setPlans] = useState([]);
  const [statuses, setStatuses] = useState([]);
  const [statusId, setStatusId] = useState('');
  const [planId, setPlanId] = useState('');
  const [search, setSearch] = useState('');

  const load = async (page = 1, limit = 20, filters = {}) => {
    const nextStatus = filters.statusId ?? statusId;
    const nextPlan = filters.planId ?? planId;
    const nextSearch = filters.search ?? search;
    setLoading(true);
    try {
      const res = await getSubscriptions({
        page,
        limit,
        statusId: nextStatus || undefined,
        planId: nextPlan || undefined,
        search: nextSearch || undefined,
      });
      setData(res.data.data);
      setMeta(res.data.meta);
    } catch {
      message.error('Ошибка загрузки подписок');
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    load();
    getSubscriptionDictionaries()
      .then((res) => {
        setPlans(res.data.data.plans || []);
        setStatuses(res.data.data.statuses || []);
      })
      .catch(() => {});
    getUsers({ limit: 100 })
      .then((res) => setUsers(res.data.data || []))
      .catch(() => {});
  }, []);

  const handleCancel = async (id) => {
    try {
      await cancelSubscription(id);
      message.success('Подписка отменена');
      load(meta.page, meta.limit);
    } catch {
      message.error('Ошибка отмены');
    }
  };

  const handleSave = async (values) => {
    setSaving(true);
    try {
      await createSubscription(values);
      message.success('Подписка создана');
      setModalOpen(false);
      load(meta.page, meta.limit);
    } catch (err) {
      message.error(err.response?.data?.message || 'Ошибка сохранения');
    } finally {
      setSaving(false);
    }
  };

  const columns = [
    { title: 'ID', dataIndex: 'subscription_id', width: 70 },
    { title: 'Пользователь', dataIndex: 'email' },
    { title: 'Тариф', dataIndex: 'plan_name' },
    {
      title: 'Статус',
      dataIndex: 'status_code',
      render: (code, record) => <StatusBadge status={code} text={record.status_name} />,
    },
    { title: 'Начало', dataIndex: 'start_date', width: 120 },
    { title: 'Окончание', dataIndex: 'end_date', width: 120 },
    {
      title: 'Автопродление',
      dataIndex: 'auto_renew',
      width: 130,
      render: (value) => (value ? 'Да' : 'Нет'),
    },
    {
      title: 'Действия',
      width: 100,
      render: (_, record) =>
        record.status_code === 'active' || record.status_code === 'trial' ? (
          <Popconfirm title="Отменить подписку?" onConfirm={() => handleCancel(record.subscription_id)}>
            <Button type="link" danger icon={<StopOutlined />} />
          </Popconfirm>
        ) : null,
    },
  ];

  return (
    <div>
      <PageHeader
        title="Подписки"
        onAdd={() => setModalOpen(true)}
        addText="Оформить"
        extra={(
          <Space>
            <Select
              allowClear
              placeholder="Тариф"
              style={{ width: 160 }}
              value={planId || undefined}
              options={plans.map((plan) => ({ value: plan.plan_id, label: plan.plan_name }))}
              onChange={(value) => {
                const next = value || '';
                setPlanId(next);
                load(1, meta.limit, { planId: next });
              }}
            />
            <Select
              allowClear
              placeholder="Статус"
              style={{ width: 160 }}
              value={statusId || undefined}
              options={statuses.map((status) => ({ value: status.status_id, label: status.status_name }))}
              onChange={(value) => {
                const next = value || '';
                setStatusId(next);
                load(1, meta.limit, { statusId: next });
              }}
            />
            <SearchInput
              value={search}
              placeholder="Пользователь"
              onChange={(value) => {
                setSearch(value);
                load(1, meta.limit, { search: value });
              }}
            />
          </Space>
        )}
      />
      <DataTable
        columns={columns}
        dataSource={data}
        loading={loading}
        rowKey="subscription_id"
        pagination={meta}
        onChange={(pagination) => load(pagination.current, pagination.pageSize)}
      />
      <Modal
        title="Новая подписка"
        open={modalOpen}
        onCancel={() => setModalOpen(false)}
        footer={null}
        destroyOnHidden
      >
        <SubscriptionForm
          users={users}
          plans={plans}
          statuses={statuses}
          onSubmit={handleSave}
          onCancel={() => setModalOpen(false)}
          loading={saving}
        />
      </Modal>
    </div>
  );
};

export default SubscriptionsList;
