import { useEffect, useState } from 'react';
import { Button, Card, Radio, Space, Tag, Typography, message } from 'antd';
import { DownloadOutlined } from '@ant-design/icons';
import { createDatabaseCopy, getDatabaseCopies } from '../../api/settings.api';
import PageHeader from '../../components/common/PageHeader';
import DataTable from '../../components/common/DataTable';

const FORMATS = [
  { value: 'SQL', label: 'SQL' },
  { value: 'CSV', label: 'CSV' },
  { value: 'PDF', label: 'PDF' },
];

const DatabaseSettings = () => {
  const [format, setFormat] = useState('SQL');
  const [copies, setCopies] = useState([]);
  const [loading, setLoading] = useState(false);
  const [creating, setCreating] = useState(false);

  const load = async () => {
    setLoading(true);
    try {
      const response = await getDatabaseCopies();
      setCopies(response.data.data || []);
    } catch {
      message.error('Не удалось загрузить список копий');
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    load();
  }, []);

  const createCopy = async () => {
    setCreating(true);
    try {
      const response = await createDatabaseCopy(format);
      const blob = response.data;
      if (blob.type && blob.type.includes('json')) {
        const body = JSON.parse(await blob.text());
        throw new Error(body.message || 'Не удалось создать копию');
      }
      const stamp = new Date().toISOString().slice(0, 19).replace(/[:T]/g, '-');
      const url = URL.createObjectURL(blob);
      const link = document.createElement('a');
      link.href = url;
      link.download = `online_cinema_${stamp}.${format.toLowerCase()}`;
      link.click();
      URL.revokeObjectURL(url);
      message.success(`Копия в формате ${format} создана`);
      load();
    } catch (error) {
      message.error(error.message || 'Не удалось создать копию');
    } finally {
      setCreating(false);
    }
  };

  const columns = [
    { title: 'Файл', dataIndex: 'file_path', render: (value) => value || '—' },
    { title: 'Формат', dataIndex: 'format', width: 100 },
    {
      title: 'Статус',
      dataIndex: 'status',
      width: 120,
      render: (value) => {
        const label = { done: 'Готова', failed: 'Ошибка', pending: 'Ожидает' }[value] || value;
        const color = value === 'done' ? 'green' : value === 'failed' ? 'red' : 'gold';
        return <Tag color={color}>{label}</Tag>;
      },
    },
    { title: 'Кто создал', dataIndex: 'email' },
    {
      title: 'Дата',
      dataIndex: 'created_at',
      width: 180,
      render: (value) => (value ? new Date(value).toLocaleString() : '—'),
    },
  ];

  return (
    <div>
      <PageHeader title="Настройки" />
      <Card title="Копирование базы данных" style={{ marginBottom: 16 }}>
        <Typography.Paragraph>
          Резервная копия создаётся здесь и выгружается целиком: все таблицы базы online_cinema.
          Доступные форматы — PDF, SQL и CSV.
        </Typography.Paragraph>
        <Space orientation="vertical" size="middle">
          <Radio.Group
            value={format}
            options={FORMATS}
            onChange={(event) => setFormat(event.target.value)}
          />
          <Button
            type="primary"
            icon={<DownloadOutlined />}
            loading={creating}
            onClick={createCopy}
          >
            Создать копию
          </Button>
        </Space>
      </Card>
      <Card title="Созданные копии">
        <DataTable
          columns={columns}
          dataSource={copies}
          loading={loading}
          rowKey="transfer_id"
          pagination={false}
        />
      </Card>
    </div>
  );
};

export default DatabaseSettings;
