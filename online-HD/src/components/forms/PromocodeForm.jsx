import { Form, Input, InputNumber, Select, DatePicker, Switch, Button, Space } from 'antd';
import dayjs from 'dayjs';
import { useEffect } from 'react';

const PromocodeForm = ({ initialValues, onSubmit, onCancel, loading }) => {
  const [form] = Form.useForm();

  useEffect(() => {
    if (initialValues) {
      form.setFieldsValue({
        code: initialValues.code,
        discountType: initialValues.discount_type,
        discountValue: initialValues.discount_value,
        usageLimit: initialValues.usage_limit,
        validFrom: initialValues.valid_from ? dayjs(initialValues.valid_from) : null,
        validTo: initialValues.valid_to ? dayjs(initialValues.valid_to) : null,
        isActive: initialValues.is_active,
      });
    } else {
      form.resetFields();
    }
  }, [initialValues, form]);

  const handleFinish = (values) => {
    onSubmit?.({
      ...values,
      validFrom: values.validFrom?.format('YYYY-MM-DD') || null,
      validTo: values.validTo?.format('YYYY-MM-DD') || null,
    });
  };

  return (
    <Form form={form} layout="vertical" onFinish={handleFinish}>
      <Form.Item
        name="code"
        label="Код"
        rules={[{ required: true, message: 'Введите код' }]}
      >
        <Input />
      </Form.Item>
      <Form.Item
        name="discountType"
        label="Тип скидки"
        rules={[{ required: true, message: 'Выберите тип' }]}
      >
        <Select
          options={[
            { value: 'percent', label: 'Процент' },
            { value: 'fixed', label: 'Фиксированная сумма' },
          ]}
        />
      </Form.Item>
      <Form.Item
        name="discountValue"
        label="Значение скидки"
        rules={[{ required: true, message: 'Укажите значение' }]}
      >
        <InputNumber min={0} style={{ width: '100%' }} />
      </Form.Item>
      <Form.Item name="usageLimit" label="Лимит использований">
        <InputNumber min={1} style={{ width: '100%' }} />
      </Form.Item>
      <Form.Item name="validFrom" label="Действует с">
        <DatePicker style={{ width: '100%' }} />
      </Form.Item>
      <Form.Item name="validTo" label="Действует до">
        <DatePicker style={{ width: '100%' }} />
      </Form.Item>
      <Form.Item name="isActive" label="Активен" valuePropName="checked" initialValue={true}>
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

export default PromocodeForm;