import { useEffect, useState } from 'react';
import { Button, Select, Space, message, Modal, Popconfirm } from 'antd';
import { EditOutlined, DeleteOutlined, ProfileOutlined } from '@ant-design/icons';
import ContentCard from '../../components/content/ContentCard';
import {
  getContentList,
  getContentById,
  createContent,
  updateContent,
  deleteContent,
  getDictionaries,
} from '../../api/content.api';
import PageHeader from '../../components/common/PageHeader';
import SearchInput from '../../components/common/SearchInput';
import DataTable from '../../components/common/DataTable';
import StatusBadge from '../../components/common/StatusBadge';
import ContentForm from '../../components/forms/ContentForm';

const ContentList = () => {
  const [data, setData] = useState([]);
  const [meta, setMeta] = useState({ page: 1, limit: 20, total: 0 });
  const [search, setSearch] = useState('');
  const [typeCode, setTypeCode] = useState('');
  const [statusId, setStatusId] = useState('');
  const [genreId, setGenreId] = useState('');
  const [loading, setLoading] = useState(false);
  const [modalOpen, setModalOpen] = useState(false);
  const [editing, setEditing] = useState(null);
  const [dictionaries, setDictionaries] = useState({});
  const [saving, setSaving] = useState(false);
  const [cardId, setCardId] = useState(null);

  const load = async (page = 1, limit = 20, filters = {}) => {
    const nextSearch = filters.search ?? search;
    const nextType = filters.typeCode ?? typeCode;
    const nextStatus = filters.statusId ?? statusId;
    const nextGenre = filters.genreId ?? genreId;
    setLoading(true);
    try {
      const res = await getContentList({
        page,
        limit,
        search: nextSearch || undefined,
        typeCode: nextType || undefined,
        statusId: nextStatus || undefined,
        genreId: nextGenre || undefined,
      });
      setData(res.data.data);
      setMeta(res.data.meta);
    } catch {
      message.error('Ошибка загрузки контента');
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    load();
    getDictionaries()
      .then((res) => setDictionaries(res.data.data))
      .catch(() => {});
  }, []);

  const handleSearch = (value) => {
    setSearch(value);
    load(1, meta.limit, { search: value });
  };

  const openCreate = () => {
    setEditing(null);
    setModalOpen(true);
  };

  const openEdit = async (record) => {
    try {
      const res = await getContentById(record.content_id);
      setEditing(res.data.data);
      setModalOpen(true);
    } catch {
      message.error('Не удалось загрузить контент');
    }
  };

  const handleSave = async (values) => {
    setSaving(true);
    try {
      if (editing?.content_id) {
        await updateContent(editing.content_id, values);
        message.success('Контент обновлён');
      } else {
        await createContent(values);
        message.success('Контент создан');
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
      await deleteContent(id);
      message.success('Удалено');
      load(meta.page, meta.limit);
    } catch {
      message.error('Ошибка удаления');
    }
  };

  const columns = [
    { title: 'ID', dataIndex: 'content_id', width: 70 },
    { title: 'Название', dataIndex: 'title' },
    { title: 'Тип', dataIndex: 'type_name', width: 120 },
    { title: 'Год', dataIndex: 'release_year', width: 80 },
    {
      title: 'Жанры',
      dataIndex: 'genres',
      render: (genres) => (Array.isArray(genres) && genres.length ? genres.join(', ') : '—'),
    },
    {
      title: 'Статус',
      dataIndex: 'status_name',
      width: 140,
      render: (text, record) => <StatusBadge status={record.status_code} text={text} />,
    },
    {
      title: 'Действия',
      width: 150,
      render: (_, record) => (
        <Space>
          <Button type="link" icon={<ProfileOutlined />} onClick={() => setCardId(record.content_id)} />
          <Button type="link" icon={<EditOutlined />} onClick={() => openEdit(record)} />
          <Popconfirm title="Удалить?" onConfirm={() => handleDelete(record.content_id)}>
            <Button type="link" danger icon={<DeleteOutlined />} />
          </Popconfirm>
        </Space>
      ),
    },
  ];

  return (
    <div>
      <PageHeader
        title="Контент"
        onAdd={openCreate}
        addText="Добавить"
        extra={(
          <Space>
            <Select
              allowClear
              placeholder="Тип"
              style={{ width: 160 }}
              value={typeCode || undefined}
              options={(dictionaries.types || []).map((item) => ({ value: item.type_code, label: item.type_name }))}
              onChange={(value) => {
                const next = value || '';
                setTypeCode(next);
                load(1, meta.limit, { typeCode: next });
              }}
            />
            <Select
              allowClear
              placeholder="Жанр"
              style={{ width: 160 }}
              value={genreId || undefined}
              options={(dictionaries.genres || []).map((item) => ({ value: item.genre_id, label: item.genre_name }))}
              onChange={(value) => {
                const next = value || '';
                setGenreId(next);
                load(1, meta.limit, { genreId: next });
              }}
            />
            <Select
              allowClear
              placeholder="Статус"
              style={{ width: 160 }}
              value={statusId || undefined}
              options={(dictionaries.statuses || []).map((item) => ({ value: item.status_id, label: item.status_name }))}
              onChange={(value) => {
                const next = value || '';
                setStatusId(next);
                load(1, meta.limit, { statusId: next });
              }}
            />
            <SearchInput value={search} onChange={handleSearch} />
          </Space>
        )}
      />
      <DataTable
        columns={columns}
        dataSource={data}
        loading={loading}
        rowKey="content_id"
        pagination={meta}
        onChange={(p) => load(p.current, p.pageSize)}
      />
      <Modal
        title={editing ? 'Редактирование контента' : 'Новый контент'}
        open={modalOpen}
        onCancel={() => setModalOpen(false)}
        footer={null}
        width={640}
        destroyOnHidden
      >
        <ContentForm
          initialValues={editing}
          dictionaries={dictionaries}
          onSubmit={handleSave}
          onCancel={() => setModalOpen(false)}
          loading={saving}
        />
      </Modal>
      <ContentCard contentId={cardId} onClose={() => setCardId(null)} />
    </div>
  );
};

export default ContentList;