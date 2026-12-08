import { useEffect, useState } from 'react';
import { Button, DatePicker, Input, InputNumber, Select, Tag, TimePicker, message } from 'antd';
import dayjs from 'dayjs';
import { createDatabaseCopy, getBackups, planBackup } from '../../api/settings.api';
import { downloadArchive, getArchives, saveArchiveRule } from '../../api/archives.api';
import DataTable from '../../components/common/DataTable';
import SearchInput from '../../components/common/SearchInput';
import { AdminCard, AdminFrame } from '../../components/admin/AdminFrame';

const ENTITY_LABEL = {
  payments: 'Платежи',
  subscriptions: 'Закрытые периоды биллинга',
  view_history: 'История просмотров',
  reviews: 'Отзывы',
  audit_log: 'Журнал аудита',
  content: 'Архивный контент',
};

const STATUS_LABEL = {
  done: 'Выполнена',
  pending: 'Запланирована',
  failed: 'Ошибка',
};

const SCHEDULE_LABEL = {
  daily: 'Ежедневно',
  weekly: 'Еженедельно',
  monthly: 'Ежемесячно',
};

const CONDITION_LABEL = {
  storage: 'за срок хранения',
  year: 'за последний год',
  half: 'за 6 месяцев',
  month: 'за 30 дней',
};

const FILE_FORMATS = ['JSON', 'CSV', 'SQL', 'TXT'];

const personName = (record) => [record.last_name, record.first_name].filter(Boolean).join(' ') || record.email || '—';

const scheduleOf = (filePath) => {
  if (!filePath?.startsWith('plan:')) return filePath || '—';
  const parts = filePath.slice(5).split('|');
  const format = ['SQL', 'CSV', 'PDF'].includes(parts[2]) ? parts[2] : null;
  const date = parts.find((part) => /^\d{4}-\d{2}-\d{2}$/.test(part));
  const shownDate = date ? date.slice(8, 10) + '.' + date.slice(5, 7) + '.' + date.slice(0, 4) : null;
  return [shownDate || parts[0], parts[1], format].filter(Boolean).join(' · ');
};

const downloadBlob = async (response, filename) => {
  let blob = response.data;
  if (blob.type && blob.type.includes('json')) {
    const text = await blob.text();
    let body = null;
    try {
      body = JSON.parse(text);
    } catch {
      body = null;
    }
    if (body && !Array.isArray(body) && body.success === false) {
      throw new Error(body.message || 'Не удалось выгрузить файл');
    }
    blob = new Blob([text], { type: 'application/json;charset=utf-8' });
  }
  const url = URL.createObjectURL(blob);
  const link = document.createElement('a');
  link.href = url;
  link.download = filename;
  link.click();
  URL.revokeObjectURL(url);
};

const CopiesPage = () => {
  const [copyType, setCopyType] = useState('full');
  const [whenMode, setWhenMode] = useState('now');
  const [planDate, setPlanDate] = useState(null);
  const [calendarOpen, setCalendarOpen] = useState(false);
  const [interval, setInterval] = useState('Ежедневно');
  const [time, setTime] = useState('03:00');
  const [periodDays, setPeriodDays] = useState(14);
  const [note, setNote] = useState('');
  const format = 'SQL';
  const [backupStatus, setBackupStatus] = useState('done');
  const [backups, setBackups] = useState([]);
  const [archives, setArchives] = useState([]);
  const [backupSearch, setBackupSearch] = useState('');
  const [archiveSearch, setArchiveSearch] = useState('');
  const [entityName, setEntityName] = useState('audit_log');
  const [retentionDays, setRetentionDays] = useState(365);
  const [archiveSchedule, setArchiveSchedule] = useState('monthly');
  const [condition, setCondition] = useState('storage');
  const [fileFormat, setFileFormat] = useState('JSON');
  const [loading, setLoading] = useState(false);
  const [saving, setSaving] = useState(false);
  const [archiveSaving, setArchiveSaving] = useState(false);
  const [downloadingId, setDownloadingId] = useState(null);

  const load = async () => {
    setLoading(true);
    try {
      const [backupResponse, archiveResponse] = await Promise.all([getBackups(), getArchives()]);
      setBackups(backupResponse.data.data || []);
      setArchives(archiveResponse.data.data || []);
    } catch {
      message.error('Не удалось загрузить копии');
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    load();
  }, []);

  const submitCopy = async () => {
    setSaving(true);
    try {
      if (backupStatus === 'done') {
        const stamp = new Date().toISOString().slice(0, 19).replace(/[:T]/g, '-');
        const response = await createDatabaseCopy(format);
        await downloadBlob(response, `online_cinema_${stamp}.${format.toLowerCase()}`);
        message.success('Копия создана');
      } else if (whenMode === 'day') {
        if (!planDate) {
          message.warning('Выберите день в календаре');
          return;
        }
        if (planDate.startOf('day').isBefore(dayjs().startOf('day'))) {
          message.warning('Выберите сегодняшний или будущий день');
          return;
        }
        await planBackup({
          interval,
          time,
          periodDays,
          note,
          format,
          planDate: planDate.format('YYYY-MM-DD'),
        });
        message.success(`Копия запланирована на ${planDate.format('DD.MM.YYYY')}`);
      } else {
        await planBackup({ interval, time, periodDays, note, format });
        message.success('Копия запланирована');
      }
      load();
    } catch (error) {
      message.error(error.message || error.response?.data?.message || 'Не удалось сохранить копию');
    } finally {
      setSaving(false);
    }
  };

  const submitArchive = async () => {
    setArchiveSaving(true);
    try {
      await saveArchiveRule({
        entityName,
        retentionDays,
        schedule: archiveSchedule,
        condition,
        format: fileFormat,
      });
      message.success('Правило сохранено');
      load();
    } catch (error) {
      message.error(error.response?.data?.message || 'Не удалось сохранить правило');
    } finally {
      setArchiveSaving(false);
    }
  };

  const downloadRule = async (record) => {
    setDownloadingId(record.archive_id);
    try {
      const response = await downloadArchive(record.archive_id, fileFormat);
      const stamp = new Date().toISOString().slice(0, 10);
      await downloadBlob(response, `archive_${record.entity_name}_${stamp}.${fileFormat.toLowerCase()}`);
    } catch (error) {
      message.error(error.message || 'Не удалось скачать архив');
    } finally {
      setDownloadingId(null);
    }
  };

  const visibleBackups = backups.filter((row) => {
    const text = `${row.backup_type} ${row.status} ${personName(row)} ${scheduleOf(row.file_path)}`.toLowerCase();
    return text.includes(backupSearch.toLowerCase());
  });
  const visibleArchives = archives.filter((row) => {
    const text = [
      ENTITY_LABEL[row.entity_name] || row.entity_name,
      CONDITION_LABEL[row.condition],
      SCHEDULE_LABEL[row.schedule],
      personName(row),
    ].join(' ').toLowerCase();
    return text.includes(archiveSearch.toLowerCase());
  });

  return (
    <AdminFrame kicker="Резерв и выгрузка" title="Копии и архивы">
      <AdminCard
        title="Резервное копирование"
        hint="Создание, хранение и выгрузка копий базы online_cinema"
        extra={<span className="admin-count">{visibleBackups.length} из {backups.length}</span>}
      >
        <div className="admin-form-grid">
          <label>Тип<Select value={copyType} options={[{ value: 'full', label: 'Полная' }, { value: 'plan', label: 'По расписанию' }]} onChange={setCopyType} /></label>
          <label>Интервал<Select value={interval} options={['Ежедневно', 'Еженедельно', 'Ежемесячно'].map((value) => ({ value, label: value }))} onChange={setInterval} /></label>
          <label className="admin-day-field">
            День / число
            <Select
              value={whenMode}
              options={[
                { value: 'now', label: 'Сейчас' },
                { value: 'day', label: planDate ? planDate.format('DD.MM.YYYY') : 'Выбрать день' },
              ]}
              onChange={(value) => {
                setWhenMode(value);
                if (value === 'now') {
                  setPlanDate(null);
                  setCalendarOpen(false);
                }
              }}
              onSelect={(value) => {
                if (value === 'day') setCalendarOpen(true);
              }}
            />
            <DatePicker
              className="admin-day-picker"
              open={calendarOpen}
              value={planDate}
              format="DD.MM.YYYY"
              allowClear={false}
              onOpenChange={setCalendarOpen}
              onChange={(value) => {
                if (!value) return;
                setPlanDate(value);
                setWhenMode('day');
                setCalendarOpen(false);
              }}
            />
          </label>
          <label>Время
            <TimePicker
              value={dayjs(time, 'HH:mm')}
              format="HH:mm"
              allowClear={false}
              needConfirm={false}
              style={{ width: '100%' }}
              onChange={(value) => setTime(value ? value.format('HH:mm') : '03:00')}
            />
          </label>
          <label>Глубина хранения<InputNumber min={1} max={3650} value={periodDays} onChange={(value) => setPeriodDays(value || 14)} style={{ width: '100%' }} /></label>
          <label>Статус
            <Select
              value={backupStatus}
              options={[
                { value: 'done', label: 'Выполнена' },
                { value: 'pending', label: 'Запланирована' },
              ]}
              onChange={setBackupStatus}
            />
          </label>
          <label className="admin-form-wide">Примечание<Input value={note} placeholder="Автоматическая копия" onChange={(event) => setNote(event.target.value)} /></label>
        </div>
        <div className="admin-form-actions">
          <Button type="primary" loading={saving} onClick={submitCopy}>Создать / запланировать</Button>
        </div>
        <div className="admin-filters">
          <SearchInput value={backupSearch} placeholder="Тип, статус, администратор..." onChange={setBackupSearch} />
          <Button onClick={() => setBackupSearch('')}>Сбросить</Button>
        </div>
        <DataTable
          columns={[
            { title: '№', width: 70, render: (_, __, index) => index + 1 },
            { title: 'Тип', dataIndex: 'backup_type', render: (value) => (value === 'auto' ? 'По расписанию' : 'Полная') },
            { title: 'Расписание', dataIndex: 'file_path', render: (value, record) => (record.backup_type === 'auto' ? scheduleOf(value) : 'Сразу') },
            { title: 'Глубина', dataIndex: 'period_days', render: (value) => (value ? `${value}` : '—') },
            {
              title: 'Статус',
              dataIndex: 'status',
              render: (value) => <Tag className={value === 'failed' ? 'admin-pill admin-pill-off' : 'admin-pill admin-pill-on'}>{STATUS_LABEL[value] || value}</Tag>,
            },
            { title: 'Админ', render: (_, record) => personName(record) },
            { title: 'Создано', dataIndex: 'created_at', render: (value) => (value ? new Date(value).toLocaleString('ru-RU') : '—') },
          ]}
          dataSource={visibleBackups}
          loading={loading}
          rowKey="backup_id"
          pagination={false}
        />
      </AdminCard>

      <AdminCard
        title="Архивация и выгрузка"
        hint="Правила отбора и скачивание данных"
        extra={<span className="admin-count">{visibleArchives.length} из {archives.length}</span>}
      >
        <div className="archive-kicker">Новое правило</div>
        <div className="archive-rule-grid">
          <label>Категория
            <Select value={entityName} options={Object.entries(ENTITY_LABEL).map(([value, label]) => ({ value, label }))} onChange={setEntityName} />
          </label>
          <label>Срок хранения, дн.
            <InputNumber min={1} max={3650} value={retentionDays} onChange={(value) => setRetentionDays(value || 365)} style={{ width: '100%' }} />
          </label>
          <label>Условие переноса
            <Select value={condition} options={Object.entries(CONDITION_LABEL).map(([value, label]) => ({ value, label }))} onChange={setCondition} />
          </label>
          <label>Периодичность
            <Select value={archiveSchedule} options={Object.entries(SCHEDULE_LABEL).map(([value, label]) => ({ value, label }))} onChange={setArchiveSchedule} />
          </label>
          <div className="archive-formats">
            {FILE_FORMATS.map((item) => (
              <Button key={item} type={fileFormat === item ? 'primary' : 'default'} onClick={() => setFileFormat(item)}>{item}</Button>
            ))}
          </div>
        </div>
        <div className="admin-form-actions">
          <Button type="primary" loading={archiveSaving} onClick={submitArchive}>Сохранить правило</Button>
        </div>
        <div className="archive-kicker">Правила · скачать как {fileFormat}</div>
        <div className="admin-filters">
          <SearchInput value={archiveSearch} placeholder="Категории, условие, расписание..." onChange={setArchiveSearch} />
          <Button onClick={() => setArchiveSearch('')}>Сбросить</Button>
        </div>
        <DataTable
          columns={[
            { title: '№', width: 70, render: (_, __, index) => index + 1 },
            { title: 'Категория', dataIndex: 'entity_name', render: (value) => ENTITY_LABEL[value] || value },
            { title: 'Срок', dataIndex: 'retentionDays', render: (value) => `${value} дн.` },
            { title: 'Условие', dataIndex: 'condition', render: (value) => CONDITION_LABEL[value] || value },
            { title: 'Расписание', dataIndex: 'schedule', render: (value) => (SCHEDULE_LABEL[value] || value || '').toLowerCase() },
            { title: 'Админ', render: (_, record) => personName(record) },
            {
              title: '',
              width: 120,
              render: (_, record) => (
                <Button loading={downloadingId === record.archive_id} onClick={() => downloadRule(record)}>Скачать</Button>
              ),
            },
          ]}
          dataSource={visibleArchives}
          loading={loading}
          rowKey="archive_id"
          pagination={false}
        />
      </AdminCard>
    </AdminFrame>
  );
};

export default CopiesPage;
