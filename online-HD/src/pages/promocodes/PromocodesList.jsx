import { useEffect, useState } from 'react';
import { Button, Select, Space, message, Modal, Popconfirm, Tag } from 'antd';
import SearchInput from '../../components/common/SearchInput';
import { EditOutlined, DeleteOutlined } from '@ant-design/icons';
import {
  getPromocodes,
  createPromocode,
  updatePromocode,
  deletePromocode,
} from '../../api/promocodes.api';
import PageHeader from '../../components/common/PageHeader';
import DataTable from '../../components/common/DataTable';
import PromocodeForm from '../../components/forms/PromocodeForm';

const PromocodesList = () => {
  const [data, setData] = useState([]);
  const [meta, setMeta] = useState({ page: 1, limit: 20, total: 0 });
  const [loading, setLoading] = useState(false);
  const [modalOpen, setModalOpen] = useState(false);
  const [editing, setEditing] = useState(null);
  const [saving, setSaving] = useState(false);
  const [search, setSearch] = useState('');
  const [active, setActive] = useState('');

  const load = async (page = 1, limit = 20, filters = {}) => {
    const nextSearch = filters.search ?? search;
    const nextActive = filters.active ?? active;
    setLoading(true);
    try {
      const res = await getPromocodes({
        page,
        limit,
        search: nextSearch || undefined,
        active: nextActive || undefined,
      });
      setData(res.data.data);
      setMeta(res.data.meta);
    } catch {
      message.error('Ошибка загрузки промокодов');
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    load();
  }, []);

  const openCreate = () => {
    setEditing(null);
    setModalOpen(true);
  };

  const openEdit = (record) => {
    setEditing(record);
    setModalOpen(true);
  };

  const handleSave = async (values) => {
    setSaving(true);
    try {
      if (editing?.promocode_id) {
        await updatePromocode(editing.promocode_id, values);
        message.success('Промокод обновлён');
      } else {
        await createPromocode(values);
        message.success('Промокод создан');
      }
      setModalOpen(false);
      load(meta.page, meta.limit);
    } catch {
      message.error('Ошибка сохранения');
    } finally {
      setSaving(false);
    }
  };

  const handleDelete = async (id) => {
    try {
      await deletePromocode(id);
      message.success('Удалено');
      load(meta.page, meta.limit);
    } catch {
      message.error('Ошибка удаления');
    }
  };

  const columns = [
    { title: 'ID', dataIndex: 'promocode_id', width: 70 },
    { title: 'Код', dataIndex: 'code' },
    {
      title: 'Скидка',
      sortValue: (record) => Number(record.discount_value),
      render: (_, record) =>
        record.discount_type === 'percent' ? `${record.discount_value}%` : `${record.discount_value} ₽`,
    },
    {
      title: 'Использовано',
      sortValue: (record) => Number(record.used_count),
      render: (_, record) => `${record.used_count}${record.usage_limit ? ` / ${record.usage_limit}` : ''}`,
    },
    {
      title: 'Активен',
      dataIndex: 'is_active',
      render: (v) => (v ? <Tag color="green">Да</Tag> : <Tag>Нет</Tag>),
    },
    {
      title: 'Действия',
      width: 120,
      render: (_, record) => (
        <Space>
          <Button type="link" icon={<EditOutlined />} onClick={() => openEdit(record)} />
          <Popconfirm title="Удалить?" onConfirm={() => handleDelete(record.promocode_id)}>
            <Button type="link" danger icon={<DeleteOutlined />} />
          </Popconfirm>
        </Space>
      ),
    },
  ];

  return (
    <div>
      <PageHeader
        title="Промокоды"
        onAdd={openCreate}
        extra={(
          <Space>
            <Select
              allowClear
              placeholder="Состояние"
              style={{ width: 150 }}
              value={active || undefined}
              options={[
                { value: 'true', label: 'Активные' },
                { value: 'false', label: 'Выключенные' },
              ]}
              onChange={(value) => {
                const next = value || '';
                setActive(next);
                load(1, meta.limit, { active: next });
              }}
            />
            <SearchInput
              value={search}
              placeholder="Код"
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
        rowKey="promocode_id"
        pagination={meta}
        onChange={(p) => load(p.current, p.pageSize)}
      />
      <Modal
        title={editing ? 'Редактирование промокода' : 'Новый промокод'}
        open={modalOpen}
        onCancel={() => setModalOpen(false)}
        footer={null}
        destroyOnHidden
      >
        <PromocodeForm
          initialValues={editing}
          onSubmit={handleSave}
          onCancel={() => setModalOpen(false)}
          loading={saving}
        />
      </Modal>
    </div>
  );
};

export default PromocodesList;