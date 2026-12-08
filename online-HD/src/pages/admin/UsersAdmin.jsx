import { useEffect, useRef, useState } from 'react';
import { useLocation } from 'react-router-dom';
import { Button, Descriptions, Drawer, Modal, Popconfirm, Select, Space, Switch, Tag, message } from 'antd';
import { getRoles, getUsers, createUser, updateUser, deleteUser } from '../../api/users.api';
import UserForm from '../../components/forms/UserForm';
import DataTable from '../../components/common/DataTable';
import SearchInput from '../../components/common/SearchInput';
import useAuthStore from '../../store/authStore';
import { AdminCard, AdminFrame } from '../../components/admin/AdminFrame';

const formatWhen = (value) => (
  value
    ? new Date(value).toLocaleString('ru-RU', {
      day: '2-digit', month: '2-digit', year: 'numeric', hour: '2-digit', minute: '2-digit',
    })
    : '—'
);

const fullName = (record) => [record.last_name, record.first_name].filter(Boolean).join(' ') || '—';

const UsersAdmin = () => {
  const location = useLocation();
  const currentUserId = useAuthStore((state) => state.user?.id);
  const [data, setData] = useState([]);
  const [meta, setMeta] = useState({ page: 1, limit: 15, total: 0 });
  const [search, setSearch] = useState('');
  const [role, setRole] = useState('');
  const [blocked, setBlocked] = useState('');
  const [roles, setRoles] = useState([]);
  const [loading, setLoading] = useState(false);
  const [selected, setSelected] = useState(null);
  const [editor, setEditor] = useState(null);
  const [saving, setSaving] = useState(false);

  const load = async (page = 1, limit = 15, filters = {}, silent = false) => {
    const nextSearch = filters.search ?? search;
    const nextRole = filters.role ?? role;
    const nextBlocked = filters.blocked ?? blocked;
    if (!silent) setLoading(true);
    try {
      const response = await getUsers({
        page,
        limit,
        search: nextSearch || undefined,
        role: nextRole || undefined,
        blocked: nextBlocked || undefined,
      });
      setData(response.data.data);
      setMeta(response.data.meta);
    } catch {
      if (!silent) message.error('Не удалось загрузить пользователей');
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    load();
    getRoles().then((response) => setRoles(response.data.data || [])).catch(() => {});
  }, []);

  const loadRef = useRef(load);
  loadRef.current = load;

  useEffect(() => {
    const timer = setInterval(() => loadRef.current(meta.page, meta.limit, {}, true), 4000);
    return () => clearInterval(timer);
  }, [meta.page, meta.limit]);

  useEffect(() => {
    if (!location.state?.account || !data.length) return;
    const own = data.find((record) => Number(record.user_id) === Number(currentUserId));
    if (own) setSelected(own);
  }, [location.state, data, currentUserId]);

  const revealed = (record) => record.is_online || Number(record.user_id) === Number(currentUserId);
  const isViewer = (record) => {
    const codes = (record?.roles || []).map((item) => item.role_code);
    return codes.includes('viewer') && !codes.some((code) => code !== 'viewer');
  };

  const saveUser = async (values) => {
    setSaving(true);
    try {
      if (editor?.user_id) {
        await updateUser(editor.user_id, values);
        message.success('Учётная запись обновлена');
      } else {
        await createUser(values);
        message.success('Сотрудник создан');
      }
      setEditor(null);
      setSelected(null);
      load(meta.page, meta.limit);
    } catch (error) {
      message.error(error.response?.data?.message || 'Не удалось сохранить учётную запись');
    } finally {
      setSaving(false);
    }
  };

  const removeUser = async (record) => {
    try {
      await deleteUser(record.user_id);
      message.success('Учётная запись удалена');
      setSelected(null);
      load(meta.page, meta.limit);
    } catch (error) {
      message.error(error.response?.data?.message || 'Не удалось удалить учётную запись');
    }
  };

  const reset = () => {
    setSearch('');
    setRole('');
    setBlocked('');
    load(1, meta.limit, { search: '', role: '', blocked: '' });
  };

  const toggleBlock = async (record, isBlocked) => {
    try {
      await updateUser(record.user_id, { isBlocked });
      message.success(isBlocked ? 'Учётная запись заблокирована' : 'Учётная запись разблокирована');
      setSelected(null);
      load(meta.page, meta.limit);
    } catch (error) {
      message.error(error.response?.data?.message || 'Не удалось изменить доступ');
    }
  };

  const columns = [
    { title: '№', dataIndex: 'list_no', width: 70 },
    { title: 'Логин', dataIndex: 'email' },
    {
      title: 'ФИО',
      render: (_, record) => (revealed(record) ? fullName(record) : '****'),
    },
    {
      title: 'Статус',
      dataIndex: 'is_blocked',
      width: 150,
      render: (value) => (
        <Tag className={value ? 'admin-pill admin-pill-off' : 'admin-pill admin-pill-on'}>
          {value ? 'Заблокирован' : 'Активен'}
        </Tag>
      ),
    },
    {
      title: 'Роль',
      dataIndex: 'roles',
      render: (value) => (value || []).map((item) => item.role_name).join(', ') || '—',
    },
    {
      title: 'Создан',
      dataIndex: 'created_at',
      width: 170,
      render: (value) => formatWhen(value),
    },
  ];

  return (
    <AdminFrame
      kicker="Роли и блокировка"
      title="Пользователи"
      hint="Все учётные записи кинотеатра. ФИО открывается, пока человек находится в системе."
    >
      <AdminCard
        title="Все учётные записи"
        extra={(
          <Space>
            <Button type="primary" onClick={() => setEditor({})}>Добавить</Button>
            <span className="admin-count">{data.length} из {meta.total}</span>
          </Space>
        )}
      >
        <div className="admin-filters">
          <SearchInput
            value={search}
            placeholder="Логин, ФИО, роль..."
            onChange={(value) => {
              setSearch(value);
              load(1, meta.limit, { search: value });
            }}
          />
          <Select
            allowClear
            placeholder="Все статусы"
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
          <Select
            allowClear
            placeholder="Все роли"
            value={role || undefined}
            options={roles.map((item) => ({ value: item.role_code, label: item.role_name }))}
            onChange={(value) => {
              const next = value || '';
              setRole(next);
              load(1, meta.limit, { role: next });
            }}
          />
          <Button onClick={reset}>Сбросить</Button>
        </div>
        <DataTable
          columns={columns}
          dataSource={data}
          loading={loading}
          rowKey="user_id"
          pagination={meta}
          onChange={(pagination) => load(pagination.current, pagination.pageSize)}
          onRow={(record) => ({ onClick: () => setSelected(record) })}
        />
      </AdminCard>
      <Drawer
        title="Роли и блокировка"
        open={Boolean(selected)}
        onClose={() => setSelected(null)}
        destroyOnHidden
      >
        {selected && (
          <Space orientation="vertical" size="middle" style={{ width: '100%' }}>
            <Descriptions column={1} size="small">
              <Descriptions.Item label="Логин">{selected.email}</Descriptions.Item>
              <Descriptions.Item label="ФИО">{revealed(selected) ? fullName(selected) : '****'}</Descriptions.Item>
              <Descriptions.Item label="Телефон">{revealed(selected) ? (selected.phone || '—') : '****'}</Descriptions.Item>
              <Descriptions.Item label="Пароль">********</Descriptions.Item>
              <Descriptions.Item label="Роль">{(selected.roles || []).map((item) => item.role_name).join(', ') || '—'}</Descriptions.Item>
              <Descriptions.Item label="Согласие">{revealed(selected) ? (selected.pd_consent ? 'Да' : 'Нет') : '****'}</Descriptions.Item>
              <Descriptions.Item label="Создан">{formatWhen(selected.created_at)}</Descriptions.Item>
            </Descriptions>
            <div>
              Доступ
              <div>
                <Switch
                  checked={!selected.is_blocked}
                  checkedChildren="Активен"
                  unCheckedChildren="Блок"
                  onChange={(checked) => toggleBlock(selected, !checked)}
                />
              </div>
            </div>
            {isViewer(selected) ? (
              <span>Данные зрителя меняет сам зритель. Здесь доступна блокировка входа.</span>
            ) : (
              <Space>
                <Button type="primary" onClick={() => setEditor(selected)}>Изменить</Button>
                {Number(selected.user_id) !== Number(currentUserId) && (
                  <Popconfirm
                    title="Удалить учётную запись?"
                    description="Если по ней есть платежи или подписки, удаление не пройдёт."
                    onConfirm={() => removeUser(selected)}
                  >
                    <Button danger>Удалить</Button>
                  </Popconfirm>
                )}
              </Space>
            )}
          </Space>
        )}
      </Drawer>
      <Modal
        title={editor?.user_id ? 'Учётная запись' : 'Новый сотрудник'}
        open={Boolean(editor)}
        onCancel={() => setEditor(null)}
        footer={null}
        destroyOnHidden
      >
        {editor && (
          <UserForm
            initialValues={editor.user_id ? editor : null}
            roles={roles}
            staffOnly
            hidePersonal={Boolean(editor.user_id) && !revealed(editor)}
            onSubmit={saveUser}
            onCancel={() => setEditor(null)}
            loading={saving}
          />
        )}
      </Modal>
    </AdminFrame>
  );
};

export default UsersAdmin;
