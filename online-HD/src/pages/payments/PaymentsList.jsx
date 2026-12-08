import { useEffect, useState } from 'react';
import { Select, Space, Tabs, message } from 'antd';
import { financeTabs } from './FinancePanels';
import SearchInput from '../../components/common/SearchInput';
import { getPayments, getPaymentDictionaries, updatePaymentStatus } from '../../api/payments.api';
import PageHeader from '../../components/common/PageHeader';
import DataTable from '../../components/common/DataTable';
import StatusBadge from '../../components/common/StatusBadge';

const PaymentsList = () => {
  const [data, setData] = useState([]);
  const [meta, setMeta] = useState({ page: 1, limit: 20, total: 0 });
  const [loading, setLoading] = useState(false);
  const [statuses, setStatuses] = useState([]);
  const [methods, setMethods] = useState([]);
  const [statusId, setStatusId] = useState('');
  const [methodId, setMethodId] = useState('');
  const [search, setSearch] = useState('');

  const load = async (page = 1, limit = 20, filters = {}) => {
    const nextStatus = filters.statusId ?? statusId;
    const nextMethod = filters.methodId ?? methodId;
    const nextSearch = filters.search ?? search;
    setLoading(true);
    try {
      const res = await getPayments({
        page,
        limit,
        statusId: nextStatus || undefined,
        methodId: nextMethod || undefined,
        search: nextSearch || undefined,
      });
      setData(res.data.data);
      setMeta(res.data.meta);
    } catch {
      message.error('Ошибка загрузки платежей');
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    load();
    getPaymentDictionaries()
      .then((res) => {
        setStatuses(res.data.data.statuses || []);
        setMethods(res.data.data.methods || []);
      })
      .catch(() => {});
  }, []);

  const changeStatus = async (paymentId, statusId) => {
    try {
      await updatePaymentStatus(paymentId, statusId);
      message.success('Статус платежа обновлён');
      load(meta.page, meta.limit);
    } catch (err) {
      message.error(err.response?.data?.message || 'Не удалось сменить статус');
    }
  };

  const columns = [
    { title: 'ID', dataIndex: 'payment_id', width: 70 },
    { title: 'Пользователь', dataIndex: 'email' },
    {
      title: 'Сумма',
      dataIndex: 'amount',
      render: (value) => `${Number(value).toFixed(2)} ₽`,
    },
    { title: 'Способ', dataIndex: 'method_name' },
    {
      title: 'Статус',
      dataIndex: 'status_code',
      render: (code, record) => <StatusBadge status={code} text={record.status_name} />,
    },
    { title: 'Промокод', dataIndex: 'promocode', render: (value) => value || '—' },
    {
      title: 'Дата',
      dataIndex: 'paid_at',
      render: (value) => (value ? new Date(value).toLocaleString() : '—'),
    },
    {
      title: 'Сменить статус',
      width: 180,
      render: (_, record) => (
        <Select
          size="small"
          value={record.status_id}
          style={{ width: 150 }}
          options={statuses.map((status) => ({
            value: status.status_id,
            label: status.status_name,
          }))}
          onChange={(statusId) => changeStatus(record.payment_id, statusId)}
        />
      ),
    },
  ];

  return (
    <div>
      <PageHeader
        title="Платежи"
        extra={(
          <Space>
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
            <Select
              allowClear
              placeholder="Способ"
              style={{ width: 180 }}
              value={methodId || undefined}
              options={methods.map((method) => ({ value: method.method_id, label: method.method_name }))}
              onChange={(value) => {
                const next = value || '';
                setMethodId(next);
                load(1, meta.limit, { methodId: next });
              }}
            />
            <SearchInput
              value={search}
              placeholder="Почта или имя"
              onChange={(value) => {
                setSearch(value);
                load(1, meta.limit, { search: value });
              }}
            />
          </Space>
        )}
      />
      <Tabs
        items={[
          {
            key: 'payments',
            label: 'Платежи',
            children: (
              <DataTable
                columns={columns}
                dataSource={data}
                loading={loading}
                rowKey="payment_id"
                pagination={meta}
                onChange={(pagination) => load(pagination.current, pagination.pageSize)}
              />
            ),
          },
          ...financeTabs,
        ]}
      />
    </div>
  );
};

export default PaymentsList;
