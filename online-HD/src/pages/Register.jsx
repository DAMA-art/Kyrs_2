import { useState } from 'react';
import { App, Button, Card, Form, Input, Typography } from 'antd';
import { Link, useNavigate } from 'react-router-dom';
import { errorText, register } from '../api';
import useAuthStore from '../store/authStore';

const { Title, Text } = Typography;

export default function Register() {
  const { message } = App.useApp();
  const navigate = useNavigate();
  const setAuth = useAuthStore((state) => state.setAuth);
  const [loading, setLoading] = useState(false);

  const onFinish = async (values) => {
    setLoading(true);
    try {
      const { data } = await register(values);
      setAuth(
        {
          id: data.data.user.id,
          email: data.data.user.email,
          firstName: data.data.user.firstName,
          lastName: data.data.user.lastName,
          roles: ['viewer'],
        },
        data.data.token,
        data.data.sessionId,
      );
      message.success('Аккаунт создан');
      navigate('/watch');
    } catch (error) {
      message.error(errorText(error, 'Не удалось зарегистрироваться'));
    } finally {
      setLoading(false);
    }
  };

  return (
    <div className="auth-screen">
      <Card className="auth-card">
        <Title level={3} style={{ textAlign: 'center', marginBottom: 4 }}>Регистрация</Title>
        <Text type="secondary" style={{ display: 'block', textAlign: 'center', marginBottom: 24 }}>
          Новый аккаунт создаётся только с ролью зрителя
        </Text>
        <Form layout="vertical" onFinish={onFinish}>
          <Form.Item name="firstName" label="Имя">
            <Input />
          </Form.Item>
          <Form.Item name="lastName" label="Фамилия">
            <Input />
          </Form.Item>
          <Form.Item name="email" label="Email" rules={[{ required: true, type: 'email', message: 'Введите email' }]}>
            <Input />
          </Form.Item>
          <Form.Item name="password" label="Пароль" rules={[{ required: true, min: 6, message: 'Минимум 6 символов' }]}>
            <Input.Password />
          </Form.Item>
          <Button type="primary" htmlType="submit" block loading={loading}>Создать аккаунт</Button>
        </Form>
        <Text style={{ display: 'block', marginTop: 16 }}>
          Уже есть аккаунт? <Link to="/login">Войти</Link>
        </Text>
      </Card>
    </div>
  );
}
