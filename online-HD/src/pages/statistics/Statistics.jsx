import { useEffect, useState } from 'react';
import { Card, Col, Row, Table, message, Spin } from 'antd';
import { Column, Pie } from '@ant-design/charts';
import {
  getContentStats,
  getFinanceReport,
  getSubscriptionStats,
  getRevenueStats,
} from '../../api/statistics.api';
import PageHeader from '../../components/common/PageHeader';
import { withSorters } from '../../utils/sortableColumns';

const loadSafe = async (request) => {
  try {
    const response = await request();
    return response.data.data || [];
  } catch (error) {
    if (error.response?.status !== 403) {
      message.error('Часть статистики недоступна');
    }
    return null;
  }
};

const Statistics = () => {
  const [contentStats, setContentStats] = useState(null);
  const [subStats, setSubStats] = useState(null);
  const [revenue, setRevenue] = useState(null);
  const [finance, setFinance] = useState(null);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    const load = async () => {
      const [content, subscriptions, money, report] = await Promise.all([
        loadSafe(getContentStats),
        loadSafe(getSubscriptionStats),
        loadSafe(getRevenueStats),
        loadSafe(getFinanceReport),
      ]);
      setFinance(report);
      setContentStats(content);
      setSubStats(subscriptions);
      setRevenue(
        money
          ? [...money].reverse().map((row) => ({
              ...row,
              date: String(row.date).slice(0, 10),
              total_amount: Number(row.total_amount),
            }))
          : null
      );
      setLoading(false);
    };
    load();
  }, []);

  if (loading) return <Spin size="large" style={{ display: 'block', margin: '80px auto' }} />;

  return (
    <div>
      <PageHeader title="Статистика" />
      <Row gutter={[16, 16]}>
        {finance && (
          <Col span={24}>
            <Card title="Эффективность оплаты">
              <Row gutter={[16, 16]}>
                <Col xs={24} md={8}>Средний чек: {Number(finance.averageCheck).toFixed(2)} ₽</Col>
                <Col xs={24} md={8}>Оплаченных платежей: {Number(finance.paymentConversion).toFixed(1)}%</Col>
                <Col xs={24} md={8}>Подписчиков с оплатой: {Number(finance.payerConversion).toFixed(1)}%</Col>
              </Row>
              <Table
                style={{ marginTop: 16 }}
                size="small"
                pagination={false}
                rowKey="plan_id"
                showSorterTooltip={false}
                dataSource={finance.tariffs || []}
                columns={withSorters([
                  { title: 'Тариф', dataIndex: 'plan_name' },
                  { title: 'Цена', dataIndex: 'price', render: (value) => `${Number(value).toFixed(2)} ₽` },
                  { title: 'Активные подписки', dataIndex: 'active_count' },
                  { title: 'Выручка', dataIndex: 'revenue', render: (value) => `${Number(value).toFixed(2)} ₽` },
                ])}
              />
            </Card>
          </Col>
        )}
        {revenue && (
          <Col span={24}>
            <Card title="Выручка по дням">
              <Column
                data={revenue}
                xField="date"
                yField="total_amount"
                height={280}
                axis={{ y: { title: '₽' } }}
              />
            </Card>
          </Col>
        )}
        {subStats && (
          <Col xs={24} md={10}>
            <Card title="Подписки по статусам">
              <Pie
                data={subStats.map((row) => ({ ...row, count: Number(row.count) }))}
                angleField="count"
                colorField="status_name"
                height={280}
                legend={{ color: { position: 'bottom' } }}
              />
            </Card>
          </Col>
        )}
        {subStats && (
          <Col xs={24} md={14}>
            <Card title="Подписки">
              <Table
                size="small"
                showSorterTooltip={false}
                rowKey="status_name"
                dataSource={subStats}
                pagination={false}
                columns={withSorters([
                  { title: 'Статус', dataIndex: 'status_name' },
                  { title: 'Количество', dataIndex: 'count' },
                ])}
              />
            </Card>
          </Col>
        )}
        {contentStats && (
          <Col span={24}>
            <Card title="Топ контента по просмотрам">
              <Table
                size="small"
                showSorterTooltip={false}
                rowKey="content_id"
                dataSource={contentStats}
                pagination={{ pageSize: 10 }}
                columns={withSorters([
                  { title: 'Название', dataIndex: 'title' },
                  { title: 'Просмотры', dataIndex: 'total_views' },
                  { title: 'Уникальные', dataIndex: 'unique_viewers' },
                  { title: 'Отзывы', dataIndex: 'reviews_count' },
                  { title: 'Ср. рейтинг', dataIndex: 'avg_rating', render: (value) => value ?? '—' },
                ])}
              />
            </Card>
          </Col>
        )}
        {revenue && (
          <Col span={24}>
            <Card title="Платежи">
              <Table
                size="small"
                showSorterTooltip={false}
                rowKey="date"
                dataSource={[...revenue].reverse()}
                pagination={{ pageSize: 10 }}
                columns={withSorters([
                  { title: 'Дата', dataIndex: 'date' },
                  { title: 'Платежей', dataIndex: 'payments_count' },
                  {
                    title: 'Сумма',
                    dataIndex: 'total_amount',
                    render: (value) => `${Number(value).toFixed(2)} ₽`,
                  },
                ])}
              />
            </Card>
          </Col>
        )}
      </Row>
    </div>
  );
};

export default Statistics;
