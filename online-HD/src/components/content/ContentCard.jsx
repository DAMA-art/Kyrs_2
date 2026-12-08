import { useEffect, useState } from 'react';
import {
  Drawer,
  Form,
  Input,
  InputNumber,
  Button,
  Space,
  List,
  Select,
  Switch,
  DatePicker,
  message,
  Popconfirm,
  Typography,
  Tag,
} from 'antd';
import {
  getContentById,
  addSeason,
  deleteSeason,
  addEpisode,
  deleteEpisode,
  addMedia,
  deleteMedia,
  addContentPerson,
  removeContentPerson,
} from '../../api/content.api';
import { getPeople } from '../../api/people.api';

const { Text } = Typography;

const ROLE_OPTIONS = [
  { value: 'actor', label: 'Актёр' },
  { value: 'director', label: 'Режиссёр' },
  { value: 'writer', label: 'Сценарист' },
  { value: 'producer', label: 'Продюсер' },
];

const MEDIA_OPTIONS = [
  { value: 'poster', label: 'Постер' },
  { value: 'trailer', label: 'Трейлер' },
  { value: 'still', label: 'Кадр' },
];

const ContentCard = ({ contentId, onClose }) => {
  const [content, setContent] = useState(null);
  const [people, setPeople] = useState([]);
  const [loading, setLoading] = useState(false);

  const load = async (id) => {
    setLoading(true);
    try {
      const res = await getContentById(id);
      setContent(res.data.data);
    } catch {
      message.error('Не удалось открыть карточку');
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    if (!contentId) {
      setContent(null);
      return;
    }
    load(contentId);
    getPeople({ limit: 200 })
      .then((res) => setPeople(res.data.data))
      .catch(() => {});
  }, [contentId]);

  const reload = () => contentId && load(contentId);

  const onSeason = async (values) => {
    try {
      await addSeason(contentId, values);
      message.success('Сезон добавлен');
      reload();
    } catch (err) {
      message.error(err.response?.data?.message || 'Не удалось добавить сезон');
    }
  };

  const onEpisode = async (seasonId, values) => {
    try {
      await addEpisode(seasonId, {
        ...values,
        releaseDate: values.releaseDate?.format('YYYY-MM-DD'),
      });
      message.success('Серия добавлена');
      reload();
    } catch (err) {
      message.error(err.response?.data?.message || 'Не удалось добавить серию');
    }
  };

  const onMedia = async (values) => {
    try {
      await addMedia(contentId, values);
      message.success('Материал добавлен');
      reload();
    } catch (err) {
      message.error(err.response?.data?.message || 'Не удалось добавить материал');
    }
  };

  const onPerson = async (values) => {
    try {
      await addContentPerson(contentId, values);
      message.success('Участник добавлен');
      reload();
    } catch (err) {
      message.error(err.response?.data?.message || 'Не удалось добавить участника');
    }
  };

  const episodesOf = (seasonId) =>
    (content?.episodes || []).filter((episode) => episode.season_id === seasonId);

  return (
    <Drawer
      title={content ? content.title : 'Карточка контента'}
      open={Boolean(contentId)}
      onClose={onClose}
      width={720}
    >
      {loading && !content ? <div>Загрузка...</div> : null}
      {content && (
        <Space direction="vertical" size="large" style={{ width: '100%' }}>
          <div>
            <Text type="secondary">{content.type_name}</Text>
            <div>{content.description || 'Описание не заполнено'}</div>
          </div>

          <section>
            <Text strong>Сезоны и серии</Text>
            <List
              dataSource={content.seasons || []}
              locale={{ emptyText: 'Сезонов пока нет' }}
              renderItem={(season) => (
                <List.Item
                  actions={[
                    <Popconfirm
                      key="delete"
                      title="Удалить сезон и все серии?"
                      onConfirm={async () => {
                        await deleteSeason(season.season_id);
                        reload();
                      }}
                    >
                      <Button type="link" danger>
                        Удалить
                      </Button>
                    </Popconfirm>,
                  ]}
                >
                  <List.Item.Meta
                    title={`Сезон ${season.season_number}${season.title ? ` — ${season.title}` : ''}`}
                    description={
                      <Space direction="vertical" style={{ width: '100%' }}>
                        {episodesOf(season.season_id).map((episode) => (
                          <Space key={episode.episode_id}>
                            <Tag>
                              {episode.episode_number}. {episode.title}
                            </Tag>
                            <Button
                              type="link"
                              danger
                              size="small"
                              onClick={async () => {
                                await deleteEpisode(episode.episode_id);
                                reload();
                              }}
                            >
                              удалить
                            </Button>
                          </Space>
                        ))}
                        <Form
                          layout="inline"
                          onFinish={(values) => onEpisode(season.season_id, values)}
                        >
                          <Form.Item name="episodeNumber" rules={[{ required: true }]}>
                            <InputNumber min={1} placeholder="№" />
                          </Form.Item>
                          <Form.Item name="title" rules={[{ required: true }]}>
                            <Input placeholder="Название серии" />
                          </Form.Item>
                          <Form.Item name="durationMin">
                            <InputNumber min={1} placeholder="мин" />
                          </Form.Item>
                          <Form.Item name="releaseDate">
                            <DatePicker placeholder="Дата" />
                          </Form.Item>
                          <Button htmlType="submit">Серия</Button>
                        </Form>
                      </Space>
                    }
                  />
                </List.Item>
              )}
            />
            <Form layout="inline" onFinish={onSeason} style={{ marginTop: 8 }}>
              <Form.Item name="seasonNumber" rules={[{ required: true, message: 'Номер' }]}>
                <InputNumber min={1} placeholder="Номер сезона" />
              </Form.Item>
              <Form.Item name="title">
                <Input placeholder="Название сезона" />
              </Form.Item>
              <Button type="primary" htmlType="submit">
                Добавить сезон
              </Button>
            </Form>
          </section>

          <section>
            <Text strong>Участники</Text>
            <List
              size="small"
              dataSource={content.people || []}
              locale={{ emptyText: 'Участники не указаны' }}
              renderItem={(person) => (
                <List.Item
                  actions={[
                    <Button
                      key="remove"
                      type="link"
                      danger
                      onClick={async () => {
                        await removeContentPerson(contentId, person.person_id, person.role_type);
                        reload();
                      }}
                    >
                      Убрать
                    </Button>,
                  ]}
                >
                  {person.full_name} — {ROLE_OPTIONS.find((item) => item.value === person.role_type)?.label || person.role_type}
                  {person.character_name ? ` (${person.character_name})` : ''}
                </List.Item>
              )}
            />
            <Form layout="inline" onFinish={onPerson} style={{ marginTop: 8 }}>
              <Form.Item name="personId" rules={[{ required: true }]}>
                <Select
                  showSearch
                  optionFilterProp="label"
                  placeholder="Человек"
                  style={{ width: 220 }}
                  options={people.map((person) => ({
                    value: person.person_id,
                    label: person.full_name,
                  }))}
                />
              </Form.Item>
              <Form.Item name="roleType" rules={[{ required: true }]}>
                <Select placeholder="Роль" style={{ width: 140 }} options={ROLE_OPTIONS} />
              </Form.Item>
              <Form.Item name="characterName">
                <Input placeholder="Персонаж" />
              </Form.Item>
              <Button htmlType="submit">Добавить</Button>
            </Form>
          </section>

          <section>
            <Text strong>Медиаматериалы</Text>
            <List
              size="small"
              dataSource={content.media || []}
              locale={{ emptyText: 'Постеров и трейлеров нет' }}
              renderItem={(asset) => (
                <List.Item
                  actions={[
                    <Button
                      key="remove"
                      type="link"
                      danger
                      onClick={async () => {
                        await deleteMedia(asset.asset_id);
                        reload();
                      }}
                    >
                      Удалить
                    </Button>,
                  ]}
                >
                  <a href={asset.url} target="_blank" rel="noreferrer">
                    {MEDIA_OPTIONS.find((item) => item.value === asset.asset_type)?.label || asset.asset_type}
                    {asset.is_main ? ' (основной)' : ''}
                  </a>
                </List.Item>
              )}
            />
            <Form layout="inline" onFinish={onMedia} style={{ marginTop: 8 }}>
              <Form.Item name="assetType" rules={[{ required: true }]} initialValue="poster">
                <Select style={{ width: 140 }} options={MEDIA_OPTIONS} />
              </Form.Item>
              <Form.Item name="url" rules={[{ required: true, type: 'url', message: 'Ссылка' }]}>
                <Input placeholder="https://..." style={{ width: 260 }} />
              </Form.Item>
              <Form.Item name="isMain" valuePropName="checked">
                <Switch checkedChildren="основной" unCheckedChildren="доп." />
              </Form.Item>
              <Button htmlType="submit">Добавить</Button>
            </Form>
          </section>
        </Space>
      )}
    </Drawer>
  );
};

export default ContentCard;
