import { Tag } from 'antd';

const statusColors = {
  active: 'green',
  published: 'green',
  success: 'green',
  expired: 'default',
  cancelled: 'red',
  failed: 'red',
  hidden: 'orange',
  draft: 'blue',
  archived: 'default',
  pending: 'gold',
  trial: 'cyan',
  refunded: 'purple',
};

const StatusBadge = ({ status, text }) => {
  const color = statusColors[status] || 'default';
  return <Tag color={color}>{text || status}</Tag>;
};

export default StatusBadge;