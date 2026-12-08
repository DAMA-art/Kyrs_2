import { Form, Input, Switch, Button, Space, Select, message } from 'antd';
import { useEffect } from 'react';

const UserForm = ({ initialValues, roles = [], staffOnly = false, hidePersonal = false, onSubmit, onCancel, loading }) => {
  const [form] = Form.useForm();
  const isEdit = Boolean(initialValues?.user_id);

  useEffect(() => {
    if (initialValues) {
      form.setFieldsValue({
        email: initialValues.email,
        firstName: initialValues.first_name,
        lastName: initialValues.last_name,
        phone: initialValues.phone,
        isBlocked: initialValues.is_blocked,
        roleIds: (initialValues.roles || []).map((role) => role.role_id),
      });
    } else {
      form.resetFields();
    }
  }, [initialValues, form]);

  const handleFinish = (values) => {
    if (hidePersonal) {
      const { firstName, lastName, phone, ...rest } = values;
      onSubmit?.(rest);
      return;
    }
    onSubmit?.(values);
  };

  const roleOptions = roles.filter((role) => !staffOnly || role.role_code !== 'viewer');

  return (
    <Form form={form} layout="vertical" onFinish={handleFinish}>
      <Form.Item
        name="email"
        label="Email"
        rules={[
          { required: !isEdit, message: 'Введите email' },
          { type: 'email', message: 'Некорректный email' },
        ]}
      >
        <Input disabled={isEdit} />
      </Form.Item>
      {!isEdit && (
        <Form.Item
          name="password"
          label="Пароль"
          rules={[{ required: true, min: 6, message: 'Минимум 6 символов' }]}
        >
          <Input.Password />
        </Form.Item>
      )}
      {!hidePersonal && (
        <>
          <Form.Item name="firstName" label="Имя">
            <Input />
          </Form.Item>
          <Form.Item name="lastName" label="Фамилия">
            <Input />
          </Form.Item>
          <Form.Item name="phone" label="Телефон">
            <Input />
          </Form.Item>
        </>
      )}
      <Form.Item
        name="roleIds"
        label="Роли"
        rules={staffOnly ? [{ required: true, message: 'Выберите роль сотрудника' }] : []}
        getValueFromEvent={(ids) => {
          const selected = roles.filter((role) => (ids || []).includes(role.role_id));
          const codes = selected.map((role) => role.role_code);
          if (codes.includes('marketer') && codes.includes('viewer')) {
            const added = roles.find((role) => role.role_id === ids[ids.length - 1]);
            const drop = added?.role_code === 'viewer' ? 'marketer' : 'viewer';
            message.warning('Маркетолог не может быть зрителем');
            return ids.filter((id) => roles.find((role) => role.role_id === id)?.role_code !== drop);
          }
          return ids;
        }}
      >
        <Select
          mode="multiple"
          optionFilterProp="label"
          options={roleOptions.map((role) => ({
            value: role.role_id,
            label: role.role_name,
          }))}
        />
      </Form.Item>
      {isEdit && (
        <Form.Item name="isBlocked" label="Заблокирован" valuePropName="checked">
          <Switch />
        </Form.Item>
      )}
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

export default UserForm;