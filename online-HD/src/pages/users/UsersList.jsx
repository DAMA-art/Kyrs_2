import { useEffect, useRef, useState } from 'react';
import { useLocation } from 'react-router-dom';
import { Button, Descriptions, Select, Space, Switch, Tag, message, Modal } from 'antd';
import { EditOutlined, UserOutlined } from '@ant-design/icons';
import { getUsers, createUser, updateUser, assignRole, removeRole, getRoles } from '../../api/users.api';
import PageHeader from '../../components/common/PageHeader';
import SearchInput from '../../components/common/SearchInput';
import DataTable from '../../components/common/DataTable';
import UserForm from '../../components/forms/UserForm';
import useAuthStore from '../../store/authStore';

const PASSWORD_MASK = '********';

const asText = (value) => (value === null || value === undefined || value === '' ? '' : String(value));

const maskText = (value) => {
  const text = asText(value);
  return text ? '*'.repeat(text.length) : '—';
};

const formatDate = (value) => (value ? new Date(value).toLocaleString('ru-RU') : '');

const UsersList = ({ mode = 'staff' }) => {
  const isViewers = mode === 'viewers';
  const location = useLocation();
  const currentUserId = useAuthStore((state) => state.user?.id);
  const [accountOpen, setAccountOpen] = useState(false);
  const [data, setData] = useState([]);
  const [meta, setMeta] = useState({ page: 1, limit: 20, total: 0 });
  const [search, setSearch] = useState('');
  const [role, setRole] = useState('');
  const [blocked, setBlocked] = useState('');
  const [loading, setLoading] = useState(false);
  const [modalOpen, setModalOpen] = useState(false);
  const [editing, setEditing] = useState(null);
  const [saving, setSaving] = useState(false);
  const [roles, setRoles] = useState([]);

  const load = async (page = 1, limit = 20, filters = {}, silent = false) => {
    const nextSearch = filters.search ?? search;
    const nextRole = filters.role ?? role;
    const nextBlocked = filters.blocked ?? blocked;
    if (!silent) setLoading(true);
    try {
      const res = await getUsers({
        page,
        limit,
        search: nextSearch || undefined,
        role: isViewers ? undefined : (nextRole || undefined),
        blocked: nextBlocked || undefined,
        group: isViewers ? 'viewers' : 'staff',
      });
      setData(res.data.data);
      setMeta(res.data.meta);
    } catch {
      if (!silent) message.error('Ошибка загрузки пользователей');
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    load();
    if (!isViewers) {
      getRoles()
        .then((res) => setRoles(res.data.data || []))
        .catch(() => {});
    }
  }, [mode]);

  useEffect(() => {
    if (!isViewers && location.state?.account) {
      setAccountOpen(true);
    }
  }, [isViewers, location.state]);

  const loadRef = useRef(load);
  loadRef.current = load;

  useEffect(() => {
    if (isViewers) return undefined;
    const timer = setInterval(() => {
      loadRef.current(meta.page, meta.limit, {}, true);
    }, 4000);
    return () => clearInterval(timer);
  }, [isViewers, meta.page, meta.limit]);

  const isOwnOpen = (record) => !isViewers && (
    record.is_online || Number(record.user_id) === Number(currentUserId)
  );

  const showField = (record, value) => (isOwnOpen(record) ? (asText(value) || '—') : maskText(value));

  const handleSearch = (value) => {
    setSearch(value);
    load(1, meta.limit, { search: value });
  };

  const handleTableChange = (pagination) => {
    load(pagination.current, pagination.pageSize);
  };

  const toggleBlock = async (record, isBlocked) => {
    try {
      await updateUser(record.user_id, { isBlocked });
      message.success(isBlocked ? 'Зритель заблокирован' : 'Зритель разблокирован');
      load(meta.page, meta.limit);
    } catch (err) {
      message.error(err.response?.data?.message || 'Не удалось изменить доступ');
    }
  };

  const openCreate = () => {
    setEditing(null);
    setModalOpen(true);
  };

  const openEdit = (record) => {
    setEditing(record);
    setModalOpen(true);
  };

  const syncRoles = async (userId, currentRoles, nextRoleIds) => {
    const current = (currentRoles || []).map((role) => role.role_id);
    const nextIds = nextRoleIds || [];
    const toAdd = nextIds.filter((id) => !current.includes(id));
    const toRemove = current.filter((id) => !nextIds.includes(id));
    for (const roleId of toRemove) {
      await removeRole(userId, roleId);
    }
    for (const roleId of toAdd) {
      await assignRole(userId, roleId);
    }
  };

  const handleSave = async (values) => {
    setSaving(true);
    try {
      const { roleIds, password, email, ...profile } = values;
      if (editing?.user_id) {
        await updateUser(editing.user_id, profile);
        await syncRoles(editing.user_id, editing.roles, roleIds);
        message.success('Пользователь обновлён');
      } else {
        await createUser({ email, password, ...profile, roleIds });
        message.success('Пользователь создан');
      }
      setModalOpen(false);
      load(meta.page, meta.limit);
    } catch (err) {
      message.error(err.response?.data?.message || 'Ошибка сохранения');
    } finally {
      setSaving(false);
    }
  };

  const textColumn = (title, pick, masked = true) => ({
    title,
    sortValue: (record) => (masked ? showField(record, pick(record)) : (asText(pick(record)) || '—')),
    render: (_, record) => (masked ? showField(record, pick(record)) : (asText(pick(record)) || '—')),
  });

  const ownRecord = data.find((record) => record.user_id === currentUserId);

  const columns = [
    { title: 'ID', dataIndex: 'list_no', width: 70 },
    textColumn('Email', (record) => record.email, false),
    textColumn('Имя', (record) => record.first_name, false),
    textColumn('Фамилия', (record) => record.last_name, false),
    textColumn('Телефон', (record) => record.phone),
    {
      title: 'Пароль',
      width: 120,
      sortValue: () => PASSWORD_MASK,
      render: () => PASSWORD_MASK,
    },
    textColumn('Согласие', (record) => (record.pd_consent ? 'Да' : 'Нет')),
    textColumn('Дата согласия', (record) => formatDate(record.consent_at)),
    textColumn('Регистрация', (record) => formatDate(record.created_at)),
    {
      title: 'Роли',
      dataIndex: 'roles',
      render: (roles) =>
        (roles || []).map((r) => (
          <Tag key={r.role_code}>{r.role_name}</Tag>
        )),
    },
    {
      title: 'Статус',
      dataIndex: 'is_blocked',
      render: (v) => (v ? <Tag color="red">Заблокирован</Tag> : <Tag color="green">Активен</Tag>),
    },
    {
      title: 'Действия',
      width: 120,
      render: (_, record) => (
        isViewers ? (
          <Switch
            checked={!record.is_blocked}
            checkedChildren="Активен"
            unCheckedChildren="Блок"
            onChange={(checked) => toggleBlock(record, !checked)}
          />
        ) : (
          <Button type="link" icon={<EditOutlined />} onClick={() => openEdit(record)} />
        )
      ),
    },
  ];

  return (
    <div>
      <PageHeader
        title={isViewers ? 'Зрители' : 'Сотрудники'}
        onAdd={isViewers ? undefined : openCreate}
        addText="Добавить"
        extra={(
          <Space>
            {!isViewers && (
              <Button icon={<UserOutlined />} onClick={() => setAccountOpen(true)}>
                Мой аккаунт
              </Button>
            )}
            {!isViewers && (
              <Select
                allowClear
                placeholder="Роль"
                style={{ width: 180 }}
                value={role || undefined}
                options={roles
                  .filter((item) => item.role_code !== 'viewer')
                  .map((item) => ({ value: item.role_code, label: item.role_name }))}
                onChange={(value) => {
                  const next = value || '';
                  setRole(next);
                  load(1, meta.limit, { role: next });
                }}
              />
            )}
            <Select
              allowClear
              placeholder="Статус"
              style={{ width: 160 }}
              value={blocked || undefined}
              options={[
                { value: 'false', label: 'Активные' },
                { value: 'true', label: 'Заблокированные' },
              ]}
              onChange={(value) => {
                const next = value || '';
                setBlocked(next);
                load(1, meta.limit, { blocked: next });
              }}
            />
            <SearchInput value={search} onChange={handleSearch} placeholder="Поиск..." />
          </Space>
        )}
      />
      <DataTable
        columns={columns}
        dataSource={data}
        loading={loading}
        rowKey="user_id"
        pagination={meta}
        onChange={handleTableChange}
        scroll={{ x: 1400 }}
      />
      {!isViewers && (
        <Modal
          title="Мой аккаунт"
          open={accountOpen}
          onCancel={() => setAccountOpen(false)}
          footer={(
            <Button type="primary" onClick={() => setAccountOpen(false)}>
              Закрыть
            </Button>
          )}
          destroyOnHidden
        >
          <Descriptions column={1} size="small">
            <Descriptions.Item label="Email">{ownRecord?.email || '—'}</Descriptions.Item>
            <Descriptions.Item label="Имя">{ownRecord?.first_name || '—'}</Descriptions.Item>
            <Descriptions.Item label="Фамилия">{ownRecord?.last_name || '—'}</Descriptions.Item>
            <Descriptions.Item label="Телефон">{ownRecord?.phone || '—'}</Descriptions.Item>
            <Descriptions.Item label="Пароль">{PASSWORD_MASK}</Descriptions.Item>
            <Descriptions.Item label="Согласие">{ownRecord?.pd_consent ? 'Да' : 'Нет'}</Descriptions.Item>
            <Descriptions.Item label="Дата согласия">{formatDate(ownRecord?.consent_at) || '—'}</Descriptions.Item>
            <Descriptions.Item label="Регистрация">{formatDate(ownRecord?.created_at) || '—'}</Descriptions.Item>
          </Descriptions>
        </Modal>
      )}
      <Modal
        title={editing ? 'Редактирование сотрудника' : 'Новый сотрудник'}
        open={modalOpen}
        onCancel={() => setModalOpen(false)}
        footer={null}
        destroyOnHidden
      >
        <UserForm
          initialValues={editing}
          roles={roles}
          staffOnly
          onSubmit={handleSave}
          onCancel={() => setModalOpen(false)}
          loading={saving}
        />
      </Modal>
    </div>
  );
};

export default UsersList;