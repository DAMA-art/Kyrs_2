import { useEffect, useState } from 'react';
import { Button, Form, Input, InputNumber, Select, Table, message } from 'antd';
import { getPayments } from '../../api/payments.api';
import {
  createDispute,
  createRefund,
  getDebts,
  getDisputes,
  getRefunds,
  updateDispute,
  updateRefund,
} from '../../api/finance.api';
import { withSorters } from '../../utils/sortableColumns';

const REFUND_STATUS = [
  { value: 'requested', label: 'Запрошен' },
  { value: 'approved', label: 'Одобрен' },
  { value: 'rejected', label: 'Отклонён' },
  { value: 'paid', label: 'Выплачен' },
];

const DISPUTE_STATUS = [
  { value: 'open', label: 'Открыт' },
  { value: 'resolved', label: 'Закрыт' },
  { value: 'rejected', label: 'Отклонён' },
];

const money = (value) => `${Number(value || 0).toFixed(2)} ₽`;

const useRows = (loadRows) => {
  const [rows, setRows] = useState([]);
  const [loading, setLoading] = useState(false);
  const load = async () => {
    setLoading(true);
    try {
      const response = await loadRows();
      setRows(response.data.data || []);
    } catch (error) {
      message.error(error.response?.data?.message || 'Не удалось загрузить данные');
    } finally {
      setLoading(false);
    }
  };
  useEffect(() => {
    load();
  }, []);
  return { rows, loading, load };
};

const usePaymentOptions = () => {
  const [options, setOptions] = useState([]);
  useEffect(() => {
    getPayments({ limit: 100 })
      .then((response) => {
        setOptions((response.data.data || []).map((payment) => ({
          value: payment.payment_id,
          label: `№${payment.payment_id} · ${payment.email} · ${money(payment.amount)}`,
          amount: Number(payment.amount),
        })));
      })
      .catch(() => {});
  }, []);
  return options;
};

export const RefundsPanel = () => {
  const { rows, loading, load } = useRows(getRefunds);
  const options = usePaymentOptions();
  const [form] = Form.useForm();

  const create = async (values) => {
    try {
      await createRefund(values);
      message.success('Возврат создан');
      form.resetFields();
      load();
    } catch (error) {
      message.error(error.response?.data?.message || 'Не удалось создать возврат');
    }
  };

  const change = async (id, status) => {
    try {
      await updateRefund(id, status);
      message.success(status === 'paid' ? 'Возврат выплачен, платёж отмечен как возвращённый' : 'Статус возврата обновлён');
      load();
    } catch (error) {
      message.error(error.response?.data?.message || 'Не удалось обновить возврат');
    }
  };

  return (
    <div>
      <Form form={form} layout="inline" onFinish={create} style={{ marginBottom: 16, rowGap: 8 }}>
        <Form.Item name="paymentId" rules={[{ required: true, message: 'Платёж' }]}>
          <Select
            showSearch
            optionFilterProp="label"
            placeholder="Платёж"
            style={{ width: 280 }}
            options={options}
            onChange={(paymentId) => {
              const payment = options.find((item) => item.value === paymentId);
              if (payment) form.setFieldValue('amount', payment.amount);
            }}
          />
        </Form.Item>
        <Form.Item name="amount" rules={[{ required: true, message: 'Сумма' }]}>
          <InputNumber min={0.01} placeholder="Сумма" />
        </Form.Item>
        <Form.Item name="reason">
          <Input placeholder="Причина" />
        </Form.Item>
        <Button type="primary" htmlType="submit">Создать возврат</Button>
      </Form>
      <Table
        size="small"
        loading={loading}
        rowKey="refund_id"
        dataSource={rows}
        pagination={{ pageSize: 10 }}
        showSorterTooltip={false}
        columns={withSorters([
          { title: '№', dataIndex: 'refund_id', width: 70 },
          { title: 'Платёж', dataIndex: 'payment_id', width: 90 },
          { title: 'Почта', dataIndex: 'email' },
          { title: 'Сумма', dataIndex: 'amount', render: money },
          { title: 'Причина', dataIndex: 'reason', render: (value) => value || '—' },
          {
            title: 'Статус',
            dataIndex: 'status',
            width: 160,
            render: (value, record) => (
              <Select
                size="small"
                value={value}
                style={{ width: 140 }}
                options={REFUND_STATUS}
                onChange={(status) => change(record.refund_id, status)}
              />
            ),
          },
        ])}
      />
    </div>
  );
};

export const DisputesPanel = () => {
  const { rows, loading, load } = useRows(getDisputes);
  const options = usePaymentOptions();
  const [form] = Form.useForm();

  const create = async (values) => {
    try {
      await createDispute(values);
      message.success('Спор открыт');
      form.resetFields();
      load();
    } catch (error) {
      message.error(error.response?.data?.message || 'Не удалось открыть спор');
    }
  };

  const change = async (id, status) => {
    try {
      await updateDispute(id, status);
      message.success('Статус спора обновлён');
      load();
    } catch (error) {
      message.error(error.response?.data?.message || 'Не удалось обновить спор');
    }
  };

  return (
    <div>
      <Form form={form} layout="inline" onFinish={create} style={{ marginBottom: 16, rowGap: 8 }}>
        <Form.Item name="paymentId" rules={[{ required: true, message: 'Платёж' }]}>
          <Select showSearch optionFilterProp="label" placeholder="Платёж" style={{ width: 280 }} options={options} />
        </Form.Item>
        <Form.Item name="reason">
          <Input placeholder="Суть спора" />
        </Form.Item>
        <Button type="primary" htmlType="submit">Открыть спор</Button>
      </Form>
      <Table
        size="small"
        loading={loading}
        rowKey="dispute_id"
        dataSource={rows}
        pagination={{ pageSize: 10 }}
        showSorterTooltip={false}
        columns={withSorters([
          { title: '№', dataIndex: 'dispute_id', width: 70 },
          { title: 'Платёж', dataIndex: 'payment_id', width: 90 },
          { title: 'Почта', dataIndex: 'email' },
          { title: 'Сумма', dataIndex: 'amount', render: money },
          { title: 'Причина', dataIndex: 'reason', render: (value) => value || '—' },
          {
            title: 'Статус',
            dataIndex: 'status',
            width: 150,
            render: (value, record) => (
              <Select
                size="small"
                value={value}
                style={{ width: 130 }}
                options={DISPUTE_STATUS}
                onChange={(status) => change(record.dispute_id, status)}
              />
            ),
          },
        ])}
      />
    </div>
  );
};

export const DebtsPanel = () => {
  const { rows, loading } = useRows(getDebts);
  return (
    <Table
      size="small"
      loading={loading}
      rowKey="payment_id"
      dataSource={rows}
      pagination={{ pageSize: 10 }}
      showSorterTooltip={false}
      locale={{ emptyText: 'Неоплаченных и отклонённых платежей нет' }}
      columns={withSorters([
        { title: 'Платёж', dataIndex: 'payment_id', width: 90 },
        { title: 'Почта', dataIndex: 'email' },
        { title: 'Тариф', dataIndex: 'plan_name' },
        { title: 'Сумма', dataIndex: 'amount', render: money },
        { title: 'Статус', dataIndex: 'status_name' },
        {
          title: 'Окончание подписки',
          dataIndex: 'end_date',
          render: (value) => (value ? String(value).slice(0, 10) : '—'),
        },
      ])}
    />
  );
};

export const financeTabs = [
  { key: 'refunds', label: 'Возвраты', children: <RefundsPanel /> },
  { key: 'disputes', label: 'Споры', children: <DisputesPanel /> },
  { key: 'debts', label: 'Задолженности', children: <DebtsPanel /> },
];
