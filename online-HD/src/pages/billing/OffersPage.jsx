import { useEffect, useState } from 'react';
import { Button, DatePicker, Form, Input, InputNumber, Modal, Popconfirm, Select, Space, Switch, Tag, message } from 'antd';
import { DeleteOutlined, EditOutlined } from '@ant-design/icons';
import dayjs from 'dayjs';
import { createPromotion, deletePromotion, getPromotions, updatePromotion } from '../../api/promotions.api';
import PageHeader from '../../components/common/PageHeader';
import DataTable from '../../components/common/DataTable';

const OfferForm = ({ initialValues, onSubmit, onCancel, loading }) => {
  const [form] = Form.useForm();

  useEffect(() => {
    if (initialValues) {
      form.setFieldsValue({
        title: initialValues.title,
        description: initialValues.description,
        discountType: initialValues.discount_type,
        discountValue: Number(initialValues.discount_value),
        startDate: initialValues.start_date ? dayjs(initialValues.start_date) : null,
        endDate: initialValues.end_date ? dayjs(initialValues.end_date) : null,
        isActive: initialValues.is_active,
      });
    } else {
      form.resetFields();
    }
  }, [initialValues, form]);

  return (
    <Form
      form={form}
      layout="vertical"
      onFinish={(values) => onSubmit({
        ...values,
        startDate: values.startDate ? values.startDate.format('YYYY-MM-DD') : null,
        endDate: values.endDate ? values.endDate.format('YYYY-MM-DD') : null,
      })}
    >
      <Form.Item name="title" label="Название" rules={[{ required: true, message: 'Введите название' }]}>
        <Input />
      </Form.Item>
      <Form.Item name="description" label="Описание">
        <Input.TextArea rows={3} />
      </Form.Item>
      <Form.Item name="discountType" label="Тип скидки" initialValue="percent" rules={[{ required: true }]}>
        <Select options={[{ value: 'percent', label: 'Проценты' }, { value: 'fixed', label: 'Сумма, ₽' }]} />
      </Form.Item>
      <Form.Item name="discountValue" label="Размер скидки" rules={[{ required: true, message: 'Укажите скидку' }]}>
        <InputNumber min={0.01} style={{ width: '100%' }} />
      </Form.Item>
      <Form.Item name="startDate" label="Начало">
        <DatePicker format="DD.MM.YYYY" style={{ width: '100%' }} />
      </Form.Item>
      <Form.Item name="endDate" label="Окончание">
        <DatePicker format="DD.MM.YYYY" style={{ width: '100%' }} />
      </Form.Item>
      <Form.Item name="isActive" label="Активно" valuePropName="checked" initialValue>
        <Switch />
      </Form.Item>
      <Space>
        <Button type="primary" htmlType="submit" loading={loading}>Сохранить</Button>
        <Button onClick={onCancel}>Отмена</Button>
      </Space>
    </Form>
  );
};

const OffersPage = () => {
  const [data, setData] = useState([]);
  const [loading, setLoading] = useState(false);
  const [modalOpen, setModalOpen] = useState(false);
  const [editing, setEditing] = useState(null);
  const [saving, setSaving] = useState(false);

  const load = async () => {
    setLoading(true);
    try {
      const response = await getPromotions();
      setData(response.data.data || []);
    } catch {
      message.error('Не удалось загрузить предложения');
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    load();
  }, []);

  const save = async (values) => {
    setSaving(true);
    try {
      if (editing) await updatePromotion(editing.promotion_id, values);
      else await createPromotion(values);
      message.success(editing ? 'Предложение обновлено' : 'Предложение создано');
      setModalOpen(false);
      load();
    } catch (error) {
      message.error(error.response?.data?.message || 'Не удалось сохранить предложение');
    } finally {
      setSaving(false);
    }
  };

  return (
    <div>
      <PageHeader title="Специальные предложения" onAdd={() => { setEditing(null); setModalOpen(true); }} />
      <DataTable
        rowKey="promotion_id"
        loading={loading}
        dataSource={data}
        pagination={false}
        columns={[
          { title: 'ID', dataIndex: 'promotion_id', width: 70 },
          { title: 'Название', dataIndex: 'title' },
          {
            title: 'Скидка',
            render: (_, record) => (
              record.discount_type === 'percent'
                ? `${Number(record.discount_value)}%`
                : `${Number(record.discount_value).toFixed(2)} ₽`
            ),
          },
          {
            title: 'Период',
            render: (_, record) => {
              const from = record.start_date ? String(record.start_date).slice(0, 10) : '…';
              const to = record.end_date ? String(record.end_date).slice(0, 10) : '…';
              return `${from} — ${to}`;
            },
          },
          {
            title: 'Статус',
            dataIndex: 'is_active',
            width: 110,
            render: (value) => (value ? <Tag color="green">Активно</Tag> : <Tag>Выключено</Tag>),
          },
          {
            title: 'Действия',
            width: 110,
            render: (_, record) => (
              <Space>
                <Button type="link" icon={<EditOutlined />} onClick={() => { setEditing(record); setModalOpen(true); }} />
                <Popconfirm
                  title="Удалить предложение?"
                  onConfirm={async () => {
                    try {
                      await deletePromotion(record.promotion_id);
                      message.success('Предложение удалено');
                      load();
                    } catch (error) {
                      message.error(error.response?.data?.message || 'Не удалось удалить');
                    }
                  }}
                >
                  <Button type="link" danger icon={<DeleteOutlined />} />
                </Popconfirm>
              </Space>
            ),
          },
        ]}
      />
      <Modal
        title={editing ? 'Предложение' : 'Новое предложение'}
        open={modalOpen}
        onCancel={() => setModalOpen(false)}
        footer={null}
        destroyOnHidden
      >
        <OfferForm
          initialValues={editing}
          onSubmit={save}
          onCancel={() => setModalOpen(false)}
          loading={saving}
        />
      </Modal>
    </div>
  );
};

export default OffersPage;
