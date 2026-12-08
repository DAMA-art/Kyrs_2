import { Form, Select, DatePicker, Switch, Button, Space } from 'antd';
import dayjs from 'dayjs';
import { useEffect } from 'react';

const SubscriptionForm = ({
  initialValues,
  users = [],
  plans = [],
  statuses = [],
  onSubmit,
  onCancel,
  loading,
}) => {
  const [form] = Form.useForm();

  useEffect(() => {
    if (initialValues) {
      form.setFieldsValue({
        userId: initialValues.user_id,
        planId: initialValues.plan_id,
        statusId: initialValues.status_id,
        startDate: initialValues.start_date ? dayjs(initialValues.start_date) : null,
        endDate: initialValues.end_date ? dayjs(initialValues.end_date) : null,
        autoRenew: initialValues.auto_renew,
      });
    } else {
      form.resetFields();
    }
  }, [initialValues, form]);

  const handleFinish = (values) => {
    onSubmit?.({
      ...values,
      startDate: values.startDate?.format('YYYY-MM-DD'),
      endDate: values.endDate?.format('YYYY-MM-DD'),
    });
  };

  return (
    <Form form={form} layout="vertical" onFinish={handleFinish}>
      <Form.Item
        name="userId"
        label="Пользователь"
        rules={[{ required: true, message: 'Выберите пользователя' }]}
      >
        <Select
          showSearch
          optionFilterProp="label"
          options={users.map((u) => ({
            value: u.user_id,
            label: `${u.email} (${u.first_name || ''} ${u.last_name || ''})`,
          }))}
        />
      </Form.Item>
      <Form.Item
        name="planId"
        label="Тариф"
        rules={[{ required: true, message: 'Выберите тариф' }]}
      >
        <Select
          options={plans.map((p) => ({
            value: p.plan_id,
            label: `${p.plan_name} — ${p.price} ₽`,
          }))}
        />
      </Form.Item>
      <Form.Item
        name="statusId"
        label="Статус"
        rules={[{ required: true, message: 'Выберите статус' }]}
      >
        <Select
          options={statuses.map((s) => ({
            value: s.status_id,
            label: s.status_name,
          }))}
        />
      </Form.Item>
      <Form.Item
        name="startDate"
        label="Дата начала"
        rules={[{ required: true, message: 'Укажите дату' }]}
      >
        <DatePicker style={{ width: '100%' }} />
      </Form.Item>
      <Form.Item
        name="endDate"
        label="Дата окончания"
        rules={[{ required: true, message: 'Укажите дату' }]}
      >
        <DatePicker style={{ width: '100%' }} />
      </Form.Item>
      <Form.Item name="autoRenew" label="Автопродление" valuePropName="checked">
        <Switch />
      </Form.Item>
      <Form.Item>
        <Space>
          <Button type="primary" htmlType="submit" loading={loading}>
            Сохранить
          </Button>
          <Button onClick={onCancel}>Отмена</Button>
        </Space>
      </Form.Item>
    </Form>
  );
};

export default SubscriptionForm;