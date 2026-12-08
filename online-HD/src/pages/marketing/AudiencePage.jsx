import { useEffect, useState } from 'react';
import { Card, Col, Row, Spin, Table, message } from 'antd';
import { getAudience } from '../../api/statistics.api';
import PageHeader from '../../components/common/PageHeader';
import { withSorters } from '../../utils/sortableColumns';

const AudiencePage = () => {
  const [data, setData] = useState(null);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    getAudience()
      .then((response) => setData(response.data.data))
      .catch(() => message.error('Не удалось загрузить аудиторию'))
      .finally(() => setLoading(false));
  }, []);

  if (loading) return <Spin size="large" style={{ display: 'block', margin: '80px auto' }} />;

  return (
    <div>
      <PageHeader title="Аудитория и каналы" />
      <Row gutter={[16, 16]}>
        <Col xs={24} lg={12}>
          <Card title="Жанры по просмотрам">
            <Table
              size="small"
              pagination={false}
              rowKey="genre_name"
              showSorterTooltip={false}
              dataSource={data?.genres || []}
              columns={withSorters([
                { title: 'Жанр', dataIndex: 'genre_name' },
                { title: 'Просмотры', dataIndex: 'views' },
              ])}
            />
          </Card>
        </Col>
        <Col xs={24} lg={12}>
          <Card title="Возрастные группы">
            <Table
              size="small"
              pagination={false}
              rowKey="rating_code"
              showSorterTooltip={false}
              dataSource={data?.ages || []}
              columns={withSorters([
                { title: 'Рейтинг', dataIndex: 'rating_code' },
                { title: 'Просмотры', dataIndex: 'views' },
              ])}
            />
          </Card>
        </Col>
        <Col xs={24} lg={12}>
          <Card title="Страны производства">
            <Table
              size="small"
              pagination={false}
              rowKey="country_name"
              showSorterTooltip={false}
              dataSource={data?.countries || []}
              columns={withSorters([
                { title: 'Страна', dataIndex: 'country_name' },
                { title: 'Просмотры', dataIndex: 'views' },
              ])}
            />
          </Card>
        </Col>
        <Col xs={24} lg={12}>
          <Card title="Новые регистрации за 30 дней">
            <Table
              size="small"
              pagination={false}
              rowKey="date"
              showSorterTooltip={false}
              dataSource={data?.registrations || []}
              columns={withSorters([
                { title: 'Дата', dataIndex: 'date', render: (value) => String(value).slice(0, 10) },
                { title: 'Человек', dataIndex: 'count' },
              ])}
            />
          </Card>
        </Col>
        <Col span={24}>
          <Card title="Сравнение каналов">
            <Table
              size="small"
              pagination={false}
              rowKey="channel"
              showSorterTooltip={false}
              dataSource={data?.channels || []}
              columns={withSorters([
                { title: 'Канал', dataIndex: 'channel' },
                { title: 'Клики', dataIndex: 'clicks' },
                { title: 'Конверсии', dataIndex: 'conversions' },
                { title: 'Новые пользователи', dataIndex: 'new_users' },
                {
                  title: 'Выручка',
                  dataIndex: 'revenue',
                  render: (value) => `${Number(value || 0).toFixed(2)} ₽`,
                },
              ])}
            />
          </Card>
        </Col>
      </Row>
    </div>
  );
};

export default AudiencePage;
