import { Modal } from 'antd';

const ConfirmModal = ({
  open,
  title = 'Подтверждение',
  content = 'Вы уверены?',
  onOk,
  onCancel,
  okText = 'Да',
  cancelText = 'Отмена',
  confirmLoading = false,
}) => {
  return (
    <Modal
      open={open}
      title={title}
      onOk={onOk}
      onCancel={onCancel}
      okText={okText}
      cancelText={cancelText}
      confirmLoading={confirmLoading}
      okButtonProps={{ danger: true }}
    >
      <p>{content}</p>
    </Modal>
  );
};

export default ConfirmModal;