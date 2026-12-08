import { Form, Input, InputNumber, Select, Button, Space } from 'antd';
import { useEffect } from 'react';

const { TextArea } = Input;

const ContentForm = ({
  initialValues,
  dictionaries = {},
  onSubmit,
  onCancel,
  loading,
}) => {
  const [form] = Form.useForm();

  useEffect(() => {
    if (initialValues) {
      form.setFieldsValue({
        title: initialValues.title,
        description: initialValues.description,
        releaseYear: initialValues.release_year,
        durationMin: initialValues.duration_min,
        countryId: initialValues.country_id,
        ageRatingId: initialValues.age_rating_id,
        contentType: initialValues.content_type || initialValues.type_code,
        statusId: initialValues.status_id,
        genreIds: (initialValues.genres || []).map((genre) => genre.genre_id),
      });
    } else {
      form.resetFields();
    }
  }, [initialValues, form]);

  return (
    <Form form={form} layout="vertical" onFinish={onSubmit}>
      <Form.Item
        name="title"
        label="Название"
        rules={[{ required: true, message: 'Введите название' }]}
      >
        <Input />
      </Form.Item>
      <Form.Item name="description" label="Описание">
        <TextArea rows={4} />
      </Form.Item>
      <Form.Item name="releaseYear" label="Год выпуска">
        <InputNumber min={1888} max={2100} style={{ width: '100%' }} />
      </Form.Item>
      <Form.Item name="durationMin" label="Длительность (мин)">
        <InputNumber min={1} style={{ width: '100%' }} />
      </Form.Item>
      <Form.Item
        name="contentType"
        label="Тип"
        rules={[{ required: true, message: 'Выберите тип' }]}
      >
        <Select
          options={(dictionaries.types || []).map((t) => ({
            value: t.type_code,
            label: t.type_name,
          }))}
        />
      </Form.Item>
      <Form.Item
        name="statusId"
        label="Статус"
        rules={[{ required: true, message: 'Выберите статус' }]}
      >
        <Select
          options={(dictionaries.statuses || []).map((s) => ({
            value: s.status_id,
            label: s.status_name,
          }))}
        />
      </Form.Item>
      <Form.Item name="countryId" label="Страна" rules={[{ required: true, message: 'Выберите страну' }]}>
        <Select
          options={(dictionaries.countries || []).map((c) => ({
            value: c.country_id,
            label: c.country_name,
          }))}
        />
      </Form.Item>
      <Form.Item name="ageRatingId" label="Возрастной рейтинг" rules={[{ required: true, message: 'Выберите рейтинг' }]}>
        <Select
          options={(dictionaries.ageRatings || []).map((a) => ({
            value: a.rating_id,
            label: a.rating_code,
          }))}
        />
      </Form.Item>
      <Form.Item name="genreIds" label="Жанры">
        <Select
          mode="multiple"
          optionFilterProp="label"
          options={(dictionaries.genres || []).map((genre) => ({
            value: genre.genre_id,
            label: genre.genre_name,
          }))}
        />
      </Form.Item>
      <Form.Item>
        <Space>
          <Button type="primary" htmlType="submit" loading={loading}>
            Сохранить
          </Button>
          <Button onClick={onCancel}>Отмена</Button>
        </Space>
      </Form.Item>
    </Form>
  );
};

export default ContentForm;