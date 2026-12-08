import { useEffect, useState } from 'react';
import { Button, Card, DatePicker, Select, Space, Typography, message } from 'antd';
import { InboxOutlined } from '@ant-design/icons';
import dayjs from 'dayjs';
import { createArchive, getArchives } from '../../api/archives.api';
import PageHeader from '../../components/common/PageHeader';
import DataTable from '../../components/common/DataTable';

const { RangePicker } = DatePicker;

const ENTITY_LABEL = {
  payments: 'Платежи',
  subscriptions: 'Подписки',
  view_history: 'История просмотров',
  reviews: 'Отзывы',
  audit_log: 'Журнал аудита',
};

const ArchivesPage = () => {
  const [entityName, setEntityName] = useState('payments');
  const [period, setPeriod] = useState([dayjs().subtract(1, 'year'), dayjs()]);
  const [rows, setRows] = useState([]);
  const [loading, setLoading] = useState(false);
  const [creating, setCreating] = useState(false);

  const load = async () => {
    setLoading(true);
    try {
      const response = await getArchives();
      setRows(response.data.data || []);
    } catch {
      message.error('Не удалось загрузить архивы');
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    load();
  }, []);

  const saveArchive = async () => {
    if (!period?.[0] || !period?.[1]) {
      message.warning('Укажите период');
      return;
    }
    setCreating(true);
    try {
      const periodFrom = period[0].format('YYYY-MM-DD');
      const periodTo = period[1].format('YYYY-MM-DD');
      const response = await createArchive({ entityName, periodFrom, periodTo });
      const blob = response.data;
      if (blob.type && blob.type.includes('json')) {
        const body = JSON.parse(await blob.text());
        throw new Error(body.message || 'Не удалось создать архив');
      }
      const url = URL.createObjectURL(blob);
      const link = document.createElement('a');
      link.href = url;
      link.download = `archive_${entityName}_${periodFrom}_${periodTo}.csv`;
      link.click();
      URL.revokeObjectURL(url);
      message.success('Архив создан');
      load();
    } catch (error) {
      message.error(error.message || 'Не удалось создать архив');
    } finally {
      setCreating(false);
    }
  };

  const columns = [
    { title: 'ID', dataIndex: 'archive_id', width: 70 },
    {
      title: 'Данные',
      dataIndex: 'entity_name',
      render: (value) => ENTITY_LABEL[value] || value,
    },
    {
      title: 'Период',
      dataIndex: 'period_from',
      render: (_, record) => `${String(record.period_from).slice(0, 10)} — ${String(record.period_to).slice(0, 10)}`,
    },
    { title: 'Файл', dataIndex: 'file_path' },
    { title: 'Кто создал', dataIndex: 'email' },
    {
      title: 'Дата',
      dataIndex: 'archived_at',
      width: 180,
      render: (value) => (value ? new Date(value).toLocaleString() : '—'),
    },
  ];

  return (
    <div>
      <PageHeader title="Архивы" />
      <Card title="Снимок за период" style={{ marginBottom: 16 }}>
        <Typography.Paragraph>
          Архив сохраняет выбранные строки в CSV за указанный период.
          Платежи, подписки, просмотры, отзывы и журнал в рабочей базе остаются на месте.
        </Typography.Paragraph>
        <Space wrap>
          <Select
            value={entityName}
            style={{ minWidth: 220 }}
            options={Object.entries(ENTITY_LABEL).map(([value, label]) => ({ value, label }))}
            onChange={setEntityName}
          />
          <RangePicker value={period} format="DD.MM.YYYY" onChange={setPeriod} />
          <Button type="primary" icon={<InboxOutlined />} loading={creating} onClick={saveArchive}>
            Создать архив
          </Button>
        </Space>
      </Card>
      <Card title="Созданные архивы">
        <DataTable
          columns={columns}
          dataSource={rows}
          loading={loading}
          rowKey="archive_id"
          pagination={false}
        />
      </Card>
    </div>
  );
};

export default ArchivesPage;
