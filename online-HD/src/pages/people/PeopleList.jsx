import { useEffect, useState } from 'react';
import { Button, DatePicker, Form, Input, Modal, Popconfirm, Select, Space, message } from 'antd';
import { EditOutlined, DeleteOutlined } from '@ant-design/icons';
import dayjs from 'dayjs';
import { getPeople, createPerson, updatePerson, deletePerson } from '../../api/people.api';
import PageHeader from '../../components/common/PageHeader';
import SearchInput from '../../components/common/SearchInput';
import DataTable from '../../components/common/DataTable';

const PersonForm = ({ initialValues, onSubmit, onCancel, loading }) => {
  const [form] = Form.useForm();

  useEffect(() => {
    if (initialValues) {
      form.setFieldsValue({
        fullName: initialValues.full_name,
        birthDate: initialValues.birth_date ? dayjs(initialValues.birth_date) : null,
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
        birthDate: values.birthDate?.format('YYYY-MM-DD') || null,
      })}
    >
      <Form.Item name="fullName" label="Имя" rules={[{ required: true, message: 'Введите имя' }]}>
        <Input />
      </Form.Item>
      <Form.Item name="birthDate" label="Дата рождения">
        <DatePicker style={{ width: '100%' }} />
      </Form.Item>
      <Space>
        <Button type="primary" htmlType="submit" loading={loading}>Сохранить</Button>
        <Button onClick={onCancel}>Отмена</Button>
      </Space>
    </Form>
  );
};

const PeopleList = () => {
  const [data, setData] = useState([]);
  const [meta, setMeta] = useState({ page: 1, limit: 20, total: 0 });
  const [search, setSearch] = useState('');
  const [roleType, setRoleType] = useState('');
  const [loading, setLoading] = useState(false);
  const [modalOpen, setModalOpen] = useState(false);
  const [editing, setEditing] = useState(null);
  const [saving, setSaving] = useState(false);

  const load = async (page = 1, limit = 20, filters = {}) => {
    const nextSearch = filters.search ?? search;
    const nextRole = filters.roleType ?? roleType;
    setLoading(true);
    try {
      const res = await getPeople({
        page,
        limit,
        search: nextSearch || undefined,
        roleType: nextRole || undefined,
      });
      setData(res.data.data);
      setMeta(res.data.meta);
    } catch {
      message.error('Ошибка загрузки');
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    load();
  }, []);

  const handleSave = async (values) => {
    setSaving(true);
    try {
      if (editing) {
        await updatePerson(editing.person_id, values);
        message.success('Данные обновлены');
      } else {
        await createPerson(values);
        message.success('Человек добавлен');
      }
      setModalOpen(false);
      load(meta.page, meta.limit);
    } catch (err) {
      message.error(err.response?.data?.message || 'Ошибка сохранения');
    } finally {
      setSaving(false);
    }
  };

  const columns = [
    { title: 'ID', dataIndex: 'person_id', width: 70 },
    { title: 'Имя', dataIndex: 'full_name' },
    {
      title: 'Дата рождения',
      dataIndex: 'birth_date',
      width: 140,
      render: (value) => (value ? String(value).slice(0, 10) : '—'),
    },
    {
      title: 'Действия',
      width: 120,
      render: (_, record) => (
        <Space>
          <Button type="link" icon={<EditOutlined />} onClick={() => { setEditing(record); setModalOpen(true); }} />
          <Popconfirm
            title="Удалить?"
            onConfirm={async () => {
              try {
                await deletePerson(record.person_id);
                message.success('Удалено');
                load(meta.page, meta.limit);
              } catch (err) {
                message.error(err.response?.data?.message || 'Человек указан в каталоге');
              }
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
        title="Актёры и съёмочная группа"
        onAdd={() => { setEditing(null); setModalOpen(true); }}
        extra={(
          <Space>
            <Select
              allowClear
              placeholder="Роль в каталоге"
              style={{ width: 180 }}
              value={roleType || undefined}
              options={[
                { value: 'актёр', label: 'Актёр' },
                { value: 'режиссёр', label: 'Режиссёр' },
              ]}
              onChange={(value) => {
                const next = value || '';
                setRoleType(next);
                load(1, meta.limit, { roleType: next });
              }}
            />
            <SearchInput
              value={search}
              onChange={(value) => {
                setSearch(value);
                load(1, meta.limit, { search: value });
              }}
            />
          </Space>
        )}
      />
      <DataTable
        columns={columns}
        dataSource={data}
        loading={loading}
        rowKey="person_id"
        pagination={meta}
        onChange={(pagination) => load(pagination.current, pagination.pageSize)}
      />
      <Modal
        title={editing ? 'Редактирование' : 'Новый человек'}
        open={modalOpen}
        onCancel={() => setModalOpen(false)}
        footer={null}
        destroyOnHidden
      >
        <PersonForm
          initialValues={editing}
          onSubmit={handleSave}
          onCancel={() => setModalOpen(false)}
          loading={saving}
        />
      </Modal>
    </div>
  );
};

export default PeopleList;
