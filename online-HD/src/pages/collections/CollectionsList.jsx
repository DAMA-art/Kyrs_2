import { useEffect, useState } from 'react';
import { Button, Form, Input, Modal, Popconfirm, Select, Space, Tag, message } from 'antd';
import { EditOutlined, DeleteOutlined } from '@ant-design/icons';
import { getCollections, createCollection, updateCollection, deleteCollection } from '../../api/collections.api';
import { getContentList } from '../../api/content.api';
import PageHeader from '../../components/common/PageHeader';
import SearchInput from '../../components/common/SearchInput';
import DataTable from '../../components/common/DataTable';

const CollectionForm = ({ initialValues, contentOptions, onSubmit, onCancel, loading }) => {
  const [form] = Form.useForm();

  useEffect(() => {
    if (initialValues) {
      form.setFieldsValue({
        title: initialValues.title,
        description: initialValues.description,
        collectionType: initialValues.collection_type,
        contentIds: (initialValues.items || []).map((item) => item.content_id),
      });
    } else {
      form.resetFields();
    }
  }, [initialValues, form]);

  return (
    <Form form={form} layout="vertical" onFinish={onSubmit}>
      <Form.Item name="title" label="Название" rules={[{ required: true, message: 'Введите название' }]}>
        <Input />
      </Form.Item>
      <Form.Item name="description" label="Описание">
        <Input.TextArea rows={3} />
      </Form.Item>
      <Form.Item name="contentIds" label="Контент">
        <Select
          mode="multiple"
          optionFilterProp="label"
          options={contentOptions.map((item) => ({ value: item.content_id, label: item.title }))}
        />
      </Form.Item>
      <Form.Item name="collectionType" label="Тип" rules={[{ required: true, message: 'Выберите тип' }]}>
        <Select
          options={[
            { value: 'category', label: 'Категория' },
            { value: 'selection', label: 'Подборка' },
            { value: 'thematic', label: 'Тематическая' },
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

const CollectionsList = () => {
  const [data, setData] = useState([]);
  const [contentOptions, setContentOptions] = useState([]);
  const [loading, setLoading] = useState(false);
  const [modalOpen, setModalOpen] = useState(false);
  const [editing, setEditing] = useState(null);
  const [saving, setSaving] = useState(false);
  const [type, setType] = useState('');
  const [search, setSearch] = useState('');

  const load = async (filters = {}) => {
    const nextType = filters.type ?? type;
    const nextSearch = filters.search ?? search;
    setLoading(true);
    try {
      const res = await getCollections({
        type: nextType || undefined,
        search: nextSearch || undefined,
      });
      setData(res.data.data);
    } catch {
      message.error('Ошибка загрузки подборок');
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    load();
    getContentList({ limit: 200 })
      .then((res) => setContentOptions(res.data.data || []))
      .catch(() => {});
  }, []);

  const handleSave = async (values) => {
    setSaving(true);
    try {
      if (editing) {
        await updateCollection(editing.collection_id, values);
        message.success('Подборка обновлена');
      } else {
        await createCollection(values);
        message.success('Подборка создана');
      }
      setModalOpen(false);
      load();
    } catch (err) {
      message.error(err.response?.data?.message || 'Ошибка сохранения');
    } finally {
      setSaving(false);
    }
  };

  const columns = [
    { title: 'ID', dataIndex: 'collection_id', width: 70 },
    { title: 'Название', dataIndex: 'title' },
    { title: 'Описание', dataIndex: 'description', ellipsis: true, render: (value) => value || '—' },
    {
      title: 'Состав',
      dataIndex: 'items',
      render: (items) => (items || []).map((item) => item.title).join(', ') || '—',
    },
    {
      title: 'Тип',
      dataIndex: 'collection_type',
      width: 150,
      render: (value) => {
        const label = { category: 'Категория', selection: 'Подборка', thematic: 'Тематическая' }[value] || value;
        return <Tag>{label}</Tag>;
      },
    },
    {
      title: 'Действия',
      width: 120,
      render: (_, record) => (
        <Space>
          <Button type="link" icon={<EditOutlined />} onClick={() => { setEditing(record); setModalOpen(true); }} />
          <Popconfirm title="Удалить подборку?" onConfirm={async () => {
            await deleteCollection(record.collection_id);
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
        title="Подборки"
        onAdd={() => { setEditing(null); setModalOpen(true); }}
        extra={(
          <Space>
            <Select
              allowClear
              placeholder="Тип"
              style={{ width: 180 }}
              value={type || undefined}
              options={[
                { value: 'category', label: 'Категория' },
                { value: 'selection', label: 'Подборка' },
                { value: 'thematic', label: 'Тематическая' },
              ]}
              onChange={(value) => {
                const next = value || '';
                setType(next);
                load({ type: next });
              }}
            />
            <SearchInput
              value={search}
              placeholder="Название"
              onChange={(value) => {
                setSearch(value);
                load({ search: value });
              }}
            />
          </Space>
        )}
      />
      <DataTable columns={columns} dataSource={data} loading={loading} rowKey="collection_id" pagination={false} />
      <Modal
        title={editing ? 'Редактирование подборки' : 'Новая подборка'}
        open={modalOpen}
        onCancel={() => setModalOpen(false)}
        footer={null}
        destroyOnHidden
      >
        <CollectionForm
          initialValues={editing}
          contentOptions={contentOptions}
          onSubmit={handleSave}
          onCancel={() => setModalOpen(false)}
          loading={saving}
        />
      </Modal>
    </div>
  );
};

export default CollectionsList;
