import { useEffect, useState } from 'react';
import { Card, Col, Row, Statistic, Spin, message } from 'antd';
import {
  UserOutlined,
  VideoCameraOutlined,
  CreditCardOutlined,
  EyeOutlined,
} from '@ant-design/icons';
import { getOverview } from '../api/statistics.api';
import PageHeader from '../components/common/PageHeader';

const Dashboard = () => {
  const [data, setData] = useState(null);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    const load = async () => {
      try {
        const res = await getOverview();
        setData(res.data.data);
      } catch {
        message.error('Не удалось загрузить статистику');
      } finally {
        setLoading(false);
      }
    };
    load();
  }, []);

  if (loading) return <Spin size="large" style={{ display: 'block', margin: '80px auto' }} />;

  return (
    <div>
      <PageHeader title="Дашборд" />
      <Row gutter={[16, 16]}>
        <Col xs={24} sm={12} lg={6}>
          <Card>
            <Statistic
              title="Пользователи"
              value={data?.totalUsers || 0}
              prefix={<UserOutlined />}
            />
          </Card>
        </Col>
        <Col xs={24} sm={12} lg={6}>
          <Card>
            <Statistic
              title="Контент"
              value={data?.totalContent || 0}
              prefix={<VideoCameraOutlined />}
            />
          </Card>
        </Col>
        <Col xs={24} sm={12} lg={6}>
          <Card>
            <Statistic
              title="Активные подписки"
              value={data?.activeSubscriptions || 0}
              prefix={<CreditCardOutlined />}
            />
          </Card>
        </Col>
        <Col xs={24} sm={12} lg={6}>
          <Card>
            <Statistic
              title="Просмотры"
              value={data?.totalViews || 0}
              prefix={<EyeOutlined />}
            />
          </Card>
        </Col>
        <Col xs={24} sm={12} lg={6}>
          <Card>
            <Statistic
              title="Выручка"
              value={data?.totalRevenue || 0}
              precision={2}
              suffix="₽"
            />
          </Card>
        </Col>
      </Row>
    </div>
  );
};

export default Dashboard;