import { useEffect, useState } from 'react';
import { Button, Form, Input, InputNumber, Modal, Popconfirm, Select, Space, Switch, Tag, message } from 'antd';
import { EditOutlined, DeleteOutlined } from '@ant-design/icons';
import { getTariffs, createTariff, updateTariff, deleteTariff } from '../../api/tariffs.api';
import PageHeader from '../../components/common/PageHeader';
import DataTable from '../../components/common/DataTable';

const TariffForm = ({ initialValues, onSubmit, onCancel, loading }) => {
  const [form] = Form.useForm();

  useEffect(() => {
    if (initialValues) {
      form.setFieldsValue({
        planName: initialValues.plan_name,
        price: Number(initialValues.price),
        durationDays: initialValues.duration_days,
        periodType: initialValues.period_type,
        description: initialValues.description,
        isActive: initialValues.is_active,
      });
    } else {
      form.resetFields();
    }
  }, [initialValues, form]);

  return (
    <Form form={form} layout="vertical" onFinish={onSubmit}>
      <Form.Item name="planName" label="Название" rules={[{ required: true, message: 'Введите название' }]}>
        <Input />
      </Form.Item>
      <Form.Item name="price" label="Цена, ₽" rules={[{ required: true, message: 'Укажите цену' }]}>
        <InputNumber min={0} style={{ width: '100%' }} />
      </Form.Item>
      <Form.Item name="durationDays" label="Длительность, дней" rules={[{ required: true, message: 'Укажите срок' }]}>
        <InputNumber min={1} style={{ width: '100%' }} />
      </Form.Item>
      <Form.Item name="periodType" label="Период" rules={[{ required: true, message: 'Выберите период' }]}>
        <Select
          options={[
            { value: 'month', label: 'Месяц' },
            { value: 'year', label: 'Год' },
            { value: 'trial', label: 'Пробный' },
          ]}
        />
      </Form.Item>
      <Form.Item name="description" label="Описание">
        <Input.TextArea rows={3} />
      </Form.Item>
      <Form.Item name="isActive" label="Активен" valuePropName="checked" initialValue>
        <Switch />
      </Form.Item>
      <Space>
        <Button type="primary" htmlType="submit" loading={loading}>Сохранить</Button>
        <Button onClick={onCancel}>Отмена</Button>
      </Space>
    </Form>
  );
};

const TariffsList = () => {
  const [data, setData] = useState([]);
  const [loading, setLoading] = useState(false);
  const [modalOpen, setModalOpen] = useState(false);
  const [editing, setEditing] = useState(null);
  const [saving, setSaving] = useState(false);
  const [period, setPeriod] = useState('');
  const [active, setActive] = useState('');

  const load = async (filters = {}) => {
    const nextPeriod = filters.period ?? period;
    const nextActive = filters.active ?? active;
    setLoading(true);
    try {
      const res = await getTariffs({
        period: nextPeriod || undefined,
        active: nextActive || undefined,
      });
      setData(res.data.data);
    } catch {
      message.error('Ошибка загрузки тарифов');
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    load();
  }, []);

  const handleSave = async (values) => {
    setSaving(true);
    try {
      if (editing) {
        await updateTariff(editing.plan_id, values);
        message.success('Тариф обновлён');
      } else {
        await createTariff(values);
        message.success('Тариф создан');
      }
      setModalOpen(false);
      load();
    } catch (err) {
      message.error(err.response?.data?.message || 'Ошибка сохранения');
    } finally {
      setSaving(false);
    }
  };

  const columns = [
    { title: 'ID', dataIndex: 'plan_id', width: 70 },
    { title: 'Название', dataIndex: 'plan_name' },
    { title: 'Цена', dataIndex: 'price', render: (value) => `${Number(value).toFixed(2)} ₽` },
    { title: 'Дней', dataIndex: 'duration_days', width: 90 },
    {
      title: 'Период',
      dataIndex: 'period_type',
      width: 110,
      render: (value) => ({ month: 'Месяц', year: 'Год', trial: 'Пробный' }[value] || value),
    },
    { title: 'Описание', dataIndex: 'description', render: (value) => value || '—' },
    {
      title: 'Активен',
      dataIndex: 'is_active',
      width: 100,
      render: (value) => (value ? <Tag color="green">Да</Tag> : <Tag>Нет</Tag>),
    },
    {
      title: 'Действия',
      width: 120,
      render: (_, record) => (
        <Space>
          <Button type="link" icon={<EditOutlined />} onClick={() => { setEditing(record); setModalOpen(true); }} />
          <Popconfirm title="Удалить тариф?" onConfirm={async () => {
            try {
              await deleteTariff(record.plan_id);
              message.success('Тариф удалён');
              load();
            } catch (err) {
              message.error(err.response?.data?.message || 'Тариф используется в подписках');
            }
          }}
          >
            <Button type="link" danger icon={<DeleteOutlined />} />
          </Popconfirm>
        </Space>
      ),
    },
  ];

  return (
    <div>
      <PageHeader
        title="Тарифные планы"
        onAdd={() => { setEditing(null); setModalOpen(true); }}
        extra={(
          <Space>
            <Select
              allowClear
              placeholder="Период"
              style={{ width: 140 }}
              value={period || undefined}
              options={[
                { value: 'month', label: 'Месяц' },
                { value: 'year', label: 'Год' },
                { value: 'trial', label: 'Пробный' },
              ]}
              onChange={(value) => {
                const next = value || '';
                setPeriod(next);
                load({ period: next });
              }}
            />
            <Select
              allowClear
              placeholder="Активность"
              style={{ width: 150 }}
              value={active || undefined}
              options={[
                { value: 'true', label: 'Активные' },
                { value: 'false', label: 'Выключенные' },
              ]}
              onChange={(value) => {
                const next = value || '';
                setActive(next);
                load({ active: next });
              }}
            />
          </Space>
        )}
      />
      <DataTable columns={columns} dataSource={data} loading={loading} rowKey="plan_id" pagination={false} />
      <Modal
        title={editing ? 'Редактирование тарифа' : 'Новый тариф'}
        open={modalOpen}
        onCancel={() => setModalOpen(false)}
        footer={null}
        destroyOnHidden
      >
        <TariffForm
          initialValues={editing}
          onSubmit={handleSave}
          onCancel={() => setModalOpen(false)}
          loading={saving}
        />
      </Modal>
    </div>
  );
};

export default TariffsList;
