import { useEffect, useState } from 'react';
import {
  Button,
  DatePicker,
  Form,
  Input,
  InputNumber,
  Modal,
  Popconfirm,
  Space,
  Select,
  Table,
  Tag,
  message,
} from 'antd';
import { EditOutlined, DeleteOutlined, LineChartOutlined } from '@ant-design/icons';
import dayjs from 'dayjs';
import {
  getCampaigns,
  createCampaign,
  updateCampaign,
  deleteCampaign,
  getCampaignResults,
  addCampaignResult,
} from '../../api/campaigns.api';
import PageHeader from '../../components/common/PageHeader';
import { withSorters } from '../../utils/sortableColumns';
import SearchInput from '../../components/common/SearchInput';
import DataTable from '../../components/common/DataTable';

const CampaignForm = ({ initialValues, onSubmit, onCancel, loading }) => {
  const [form] = Form.useForm();

  useEffect(() => {
    if (initialValues) {
      form.setFieldsValue({
        name: initialValues.name,
        channel: initialValues.channel,
        budget: initialValues.budget != null ? Number(initialValues.budget) : null,
        startDate: initialValues.start_date ? dayjs(initialValues.start_date) : null,
        endDate: initialValues.end_date ? dayjs(initialValues.end_date) : null,
        status: initialValues.status || 'draft',
      });
    } else {
      form.resetFields();
    }
  }, [initialValues, form]);

  return (
    <Form
      form={form}
      layout="vertical"
      onFinish={(values) => onSubmit({
        ...values,
        startDate: values.startDate?.format('YYYY-MM-DD') || null,
        endDate: values.endDate?.format('YYYY-MM-DD') || null,
      })}
    >
      <Form.Item name="name" label="Название" rules={[{ required: true, message: 'Введите название' }]}>
        <Input />
      </Form.Item>
      <Form.Item name="channel" label="Канал">
        <Input placeholder="Соцсети, контекст, партнёры" />
      </Form.Item>
      <Form.Item name="budget" label="Бюджет, ₽">
        <InputNumber min={0} style={{ width: '100%' }} />
      </Form.Item>
      <Form.Item name="startDate" label="Начало">
        <DatePicker style={{ width: '100%' }} />
      </Form.Item>
      <Form.Item name="endDate" label="Окончание">
        <DatePicker style={{ width: '100%' }} />
      </Form.Item>
      <Form.Item name="status" label="Статус" initialValue="draft">
        <Select
          options={[
            { value: 'draft', label: 'Черновик' },
            { value: 'active', label: 'Активна' },
            { value: 'finished', label: 'Завершена' },
          ]}
        />
      </Form.Item>
      <Space>
        <Button type="primary" htmlType="submit" loading={loading}>Сохранить</Button>
        <Button onClick={onCancel}>Отмена</Button>
      </Space>
    </Form>
  );
};

const CampaignsList = () => {
  const [data, setData] = useState([]);
  const [loading, setLoading] = useState(false);
  const [modalOpen, setModalOpen] = useState(false);
  const [editing, setEditing] = useState(null);
  const [saving, setSaving] = useState(false);
  const [resultsOpen, setResultsOpen] = useState(false);
  const [results, setResults] = useState([]);
  const [campaign, setCampaign] = useState(null);
  const [status, setStatus] = useState('');
  const [search, setSearch] = useState('');

  const load = async (filters = {}) => {
    const nextStatus = filters.status ?? status;
    const nextSearch = filters.search ?? search;
    setLoading(true);
    try {
      const res = await getCampaigns({
        status: nextStatus || undefined,
        search: nextSearch || undefined,
      });
      setData(res.data.data);
    } catch {
      message.error('Ошибка загрузки кампаний');
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    load();
  }, []);

  const openResults = async (record) => {
    setCampaign(record);
    setResultsOpen(true);
    const res = await getCampaignResults(record.campaign_id);
    setResults(res.data.data);
  };

  const handleSave = async (values) => {
    setSaving(true);
    try {
      if (editing) {
        await updateCampaign(editing.campaign_id, values);
        message.success('Кампания обновлена');
      } else {
        await createCampaign(values);
        message.success('Кампания создана');
      }
      setModalOpen(false);
      load();
    } catch (err) {
      message.error(err.response?.data?.message || 'Ошибка сохранения');
    } finally {
      setSaving(false);
    }
  };

  const addResult = async (values) => {
    await addCampaignResult(campaign.campaign_id, {
      ...values,
      resultDate: values.resultDate.format('YYYY-MM-DD'),
    });
    message.success('Результат добавлен');
    const res = await getCampaignResults(campaign.campaign_id);
    setResults(res.data.data);
    load();
  };

  const columns = [
    { title: 'ID', dataIndex: 'campaign_id', width: 70 },
    { title: 'Название', dataIndex: 'name' },
    { title: 'Канал', dataIndex: 'channel', render: (value) => value || '—' },
    { title: 'Бюджет', dataIndex: 'budget', render: (value) => (value != null ? `${Number(value).toFixed(2)} ₽` : '—') },
    { title: 'Клики', dataIndex: 'clicks' },
    { title: 'Конверсии', dataIndex: 'conversions' },
    { title: 'Новые пользователи', dataIndex: 'new_users' },
    { title: 'Выручка', dataIndex: 'revenue', render: (value) => `${Number(value || 0).toFixed(2)} ₽` },
    {
      title: 'Статус',
      dataIndex: 'status',
      width: 130,
      render: (value) => {
        const label = { draft: 'Черновик', active: 'Активна', finished: 'Завершена' }[value] || value;
        const color = value === 'active' ? 'green' : value === 'draft' ? 'gold' : undefined;
        return <Tag color={color}>{label}</Tag>;
      },
    },
    {
      title: 'Действия',
      width: 150,
      render: (_, record) => (
        <Space>
          <Button type="link" icon={<LineChartOutlined />} onClick={() => openResults(record)} />
          <Button type="link" icon={<EditOutlined />} onClick={() => { setEditing(record); setModalOpen(true); }} />
          <Popconfirm title="Удалить кампанию?" onConfirm={async () => {
            await deleteCampaign(record.campaign_id);
            message.success('Удалено');
            load();
          }}
          >
            <Button type="link" danger icon={<DeleteOutlined />} />
          </Popconfirm>
        </Space>
      ),
    },
  ];

  return (
    <div>
      <PageHeader
        title="Маркетинговые кампании"
        onAdd={() => { setEditing(null); setModalOpen(true); }}
        extra={(
          <Space>
            <Select
              allowClear
              placeholder="Статус"
              style={{ width: 160 }}
              value={status || undefined}
              options={[
                { value: 'draft', label: 'Черновик' },
                { value: 'active', label: 'Активна' },
                { value: 'finished', label: 'Завершена' },
              ]}
              onChange={(value) => {
                const next = value || '';
                setStatus(next);
                load({ status: next });
              }}
            />
            <SearchInput
              value={search}
              placeholder="Название или канал"
              onChange={(value) => {
                setSearch(value);
                load({ search: value });
              }}
            />
          </Space>
        )}
      />
      <DataTable columns={columns} dataSource={data} loading={loading} rowKey="campaign_id" pagination={false} />
      <Modal
        title={editing ? 'Редактирование кампании' : 'Новая кампания'}
        open={modalOpen}
        onCancel={() => setModalOpen(false)}
        footer={null}
        destroyOnHidden
      >
        <CampaignForm
          initialValues={editing}
          onSubmit={handleSave}
          onCancel={() => setModalOpen(false)}
          loading={saving}
        />
      </Modal>
      <Modal
        title={campaign ? `Результаты: ${campaign.name}` : 'Результаты'}
        open={resultsOpen}
        onCancel={() => setResultsOpen(false)}
        footer={null}
        width={720}
      >
        <Form layout="inline" onFinish={addResult} style={{ marginBottom: 16 }}>
          <Form.Item name="resultDate" rules={[{ required: true, message: 'Дата' }]}>
            <DatePicker />
          </Form.Item>
          <Form.Item name="clicks"><InputNumber min={0} placeholder="Клики" /></Form.Item>
          <Form.Item name="conversions"><InputNumber min={0} placeholder="Конверсии" /></Form.Item>
          <Form.Item name="newUsers"><InputNumber min={0} placeholder="Новые" /></Form.Item>
          <Form.Item name="revenue"><InputNumber min={0} placeholder="Выручка" /></Form.Item>
          <Button type="primary" htmlType="submit">Добавить</Button>
        </Form>
        <Table
          size="small"
          showSorterTooltip={false}
          rowKey="result_id"
          dataSource={results}
          pagination={false}
          columns={withSorters([
            { title: 'Дата', dataIndex: 'result_date', render: (value) => String(value).slice(0, 10) },
            { title: 'Клики', dataIndex: 'clicks' },
            { title: 'Конверсии', dataIndex: 'conversions' },
            { title: 'Новые', dataIndex: 'new_users' },
            { title: 'Выручка', dataIndex: 'revenue', render: (value) => `${Number(value || 0).toFixed(2)} ₽` },
          ])}
        />
      </Modal>
    </div>
  );
};

export default CampaignsList;
