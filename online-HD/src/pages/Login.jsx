import { useEffect, useState } from 'react';
import { App, Button, Card, Form, Input, Typography } from 'antd';
import { Link, useNavigate } from 'react-router-dom';
import { errorText, login } from '../api';
import useAuthStore from '../store/authStore';
import { homeFor } from '../roles';

const { Title, Text } = Typography;

export default function Login() {
  const { message } = App.useApp();
  const navigate = useNavigate();
  const setAuth = useAuthStore((state) => state.setAuth);
  const [loading, setLoading] = useState(false);

  useEffect(() => {
    document.title = 'Вход — Онлайн HD';
  }, []);

  const onFinish = async (values) => {
    setLoading(true);
    try {
      const { data } = await login(values);
      const user = data.data.user;
      setAuth(user, data.data.token, data.data.sessionId);
      message.success('Вход выполнен');
      navigate(homeFor(user.roles));
    } catch (error) {
      message.error(errorText(error, 'Не удалось войти'));
    } finally {
      setLoading(false);
    }
  };

  return (
    <div className="auth-screen">
      <Card className="auth-card">
        <Title level={3} style={{ textAlign: 'center', marginBottom: 4 }}>Онлайн HD</Title>
        <Text type="secondary" style={{ display: 'block', textAlign: 'center', marginBottom: 24 }}>
          Сотрудник попадает в панель, зритель — на сайт
        </Text>
        <Form layout="vertical" onFinish={onFinish}>
          <Form.Item name="email" label="Email" rules={[{ required: true, type: 'email', message: 'Введите email' }]}>
            <Input />
          </Form.Item>
          <Form.Item name="password" label="Пароль" rules={[{ required: true, message: 'Введите пароль' }]}>
            <Input.Password />
          </Form.Item>
          <Button type="primary" htmlType="submit" block loading={loading}>Войти</Button>
        </Form>
        <Text style={{ display: 'block', marginTop: 16 }}>
          Нет аккаунта? <Link to="/register">Регистрация зрителя</Link>
        </Text>
      </Card>
    </div>
  );
}
