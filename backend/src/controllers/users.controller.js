const bcrypt = require('bcrypt');
const db = require('../config/db');
const { onlineUserIds } = require('../services/presence.service');

const STAFF_CODES = ['admin', 'content_manager', 'billing', 'marketer'];

const loadRoleCodes = async (userId) => {
  const result = await db.query(
    `SELECT r.role_code
     FROM user_roles ur
     JOIN roles r ON r.role_id = ur.role_id
     WHERE ur.user_id = $1`,
    [userId]
  );
  return result.rows.map((row) => row.role_code);
};

const isViewerAccount = (codes) =>
  codes.includes('viewer') && !codes.some((code) => STAFF_CODES.includes(code));

const assertRolesCompatible = async (roleIds, userId = null) => {
  const ids = (roleIds || []).map(Number).filter((id) => Number.isInteger(id));
  const result = await db.query(
    `SELECT role_code FROM roles WHERE role_id = ANY($1::int[])
     UNION
     SELECT r.role_code
     FROM user_roles ur
     JOIN roles r ON r.role_id = ur.role_id
     WHERE ur.user_id = $2 AND $3::boolean = false`,
    [ids, userId, userId == null]
  );
  const codes = result.rows.map((row) => row.role_code);
  if (codes.includes('marketer') && codes.includes('viewer')) {
    const error = new Error('Маркетолог не может быть зрителем');
    error.status = 400;
    throw error;
  }
};

const getUsers = async (req, res, next) => {
  try {
    const page = parseInt(req.query.page) || 1;
    const limit = parseInt(req.query.limit) || 20;
    const search = req.query.search || '';
    const offset = (page - 1) * limit;

    const groupConditions = [];
    const filterConditions = [];
    const params = [];

    if (req.query.group === 'viewers') {
      params.push(['viewer']);
      groupConditions.push(`EXISTS (
        SELECT 1 FROM user_roles ur
        JOIN roles r ON r.role_id = ur.role_id
        WHERE ur.user_id = u.user_id AND r.role_code = ANY($${params.length}::varchar[])
      )`);
      params.push(STAFF_CODES);
      groupConditions.push(`NOT EXISTS (
        SELECT 1 FROM user_roles ur
        JOIN roles r ON r.role_id = ur.role_id
        WHERE ur.user_id = u.user_id AND r.role_code = ANY($${params.length}::varchar[])
      )`);
    }
    if (req.query.group === 'staff') {
      params.push(STAFF_CODES);
      groupConditions.push(`EXISTS (
        SELECT 1 FROM user_roles ur
        JOIN roles r ON r.role_id = ur.role_id
        WHERE ur.user_id = u.user_id AND r.role_code = ANY($${params.length}::varchar[])
      )`);
    }
    if (search) {
      params.push(`%${search}%`);
      filterConditions.push(`(numbered.email ILIKE $${params.length} OR numbered.first_name ILIKE $${params.length} OR numbered.last_name ILIKE $${params.length})`);
    }
    if (req.query.role) {
      params.push(req.query.role);
      filterConditions.push(`EXISTS (
        SELECT 1 FROM user_roles ur
        JOIN roles r ON r.role_id = ur.role_id
        WHERE ur.user_id = numbered.user_id AND r.role_code = $${params.length}
      )`);
    }
    if (req.query.blocked === 'true' || req.query.blocked === 'false') {
      params.push(req.query.blocked === 'true');
      filterConditions.push(`numbered.is_blocked = $${params.length}`);
    }

    const groupWhere = groupConditions.length ? `WHERE ${groupConditions.join(' AND ')}` : '';
    const countConditions = [
      ...groupConditions,
      ...filterConditions.map((condition) => condition.replaceAll('numbered.', 'u.')),
    ];
    const countWhere = countConditions.length ? `WHERE ${countConditions.join(' AND ')}` : '';

    const countResult = await db.query(`SELECT COUNT(*) FROM users u ${countWhere}`, params);
    const total = parseInt(countResult.rows[0].count);

    const dataParams = [...params, limit, offset];
    const limitIdx = params.length + 1;
    const offsetIdx = params.length + 2;
    const filterWhere = filterConditions.length ? `WHERE ${filterConditions.join(' AND ')}` : '';

    const result = await db.query(
      `SELECT
         numbered.user_id, numbered.email, numbered.first_name, numbered.last_name, numbered.phone,
         numbered.is_blocked, numbered.pd_consent, numbered.consent_at, numbered.created_at,
         numbered.roles, numbered.list_no
       FROM (
         SELECT
           u.user_id, u.email, u.first_name, u.last_name, u.phone,
           u.is_blocked, u.pd_consent, u.consent_at, u.created_at,
           COALESCE(
             json_agg(
               json_build_object('role_id', r.role_id, 'role_code', r.role_code, 'role_name', r.role_name)
             ) FILTER (WHERE r.role_id IS NOT NULL), '[]'
           ) AS roles,
           ROW_NUMBER() OVER (ORDER BY u.user_id)::int AS list_no
         FROM users u
         LEFT JOIN user_roles ur ON ur.user_id = u.user_id
         LEFT JOIN roles r ON r.role_id = ur.role_id
         ${groupWhere}
         GROUP BY u.user_id
       ) numbered
       ${filterWhere}
       ORDER BY numbered.list_no
       LIMIT $${limitIdx} OFFSET $${offsetIdx}`,
      dataParams
    );

    const online = onlineUserIds();
    const data = result.rows.map((row) => ({
      ...row,
      is_online: online.has(Number(row.user_id)),
    }));

    res.json({
      success: true,
      data,
      meta: { page, limit, total, totalPages: Math.ceil(total / limit) },
    });
  } catch (error) {
    next(error);
  }
};

const getUserById = async (req, res, next) => {
  try {
    const { id } = req.params;

    const result = await db.query(
      `SELECT 
         u.user_id, u.email, u.first_name, u.last_name, u.phone,
         u.is_blocked, u.pd_consent, u.consent_at, u.created_at,
         COALESCE(
           json_agg(
             json_build_object('role_id', r.role_id, 'role_code', r.role_code, 'role_name', r.role_name)
           ) FILTER (WHERE r.role_id IS NOT NULL), '[]'
         ) AS roles
       FROM users u
       LEFT JOIN user_roles ur ON ur.user_id = u.user_id
       LEFT JOIN roles r ON r.role_id = ur.role_id
       WHERE u.user_id = $1
       GROUP BY u.user_id`,
      [id]
    );

    if (result.rows.length === 0) {
      return res.status(404).json({ success: false, message: 'Пользователь не найден' });
    }

    res.json({ success: true, data: result.rows[0] });
  } catch (error) {
    next(error);
  }
};

const createUser = async (req, res, next) => {
  try {
    const { email, password, firstName, lastName, phone, roleIds = [] } = req.body;

    if (!email || !password) {
      return res.status(400).json({
        success: false,
        message: 'Email и пароль обязательны',
      });
    }

    if (String(password).length < 6) {
      return res.status(400).json({
        success: false,
        message: 'Пароль должен быть не менее 6 символов',
      });
    }

    await assertRolesCompatible(roleIds);
    const selectedRoles = await db.query(
      `SELECT role_code FROM roles WHERE role_id = ANY($1::int[])`,
      [(roleIds || []).map(Number)]
    );
    const selectedCodes = selectedRoles.rows.map((row) => row.role_code);
    if (selectedCodes.includes('viewer') || !selectedCodes.some((code) => STAFF_CODES.includes(code))) {
      return res.status(400).json({
        success: false,
        message: 'Администратор создаёт учётную запись сотрудника и назначает ему служебную роль',
      });
    }

    const passwordHash = await bcrypt.hash(password, 12);
    const result = await db.query(
      `INSERT INTO users (email, password_hash, first_name, last_name, phone, pd_consent)
       VALUES ($1, $2, $3, $4, $5, true)
       RETURNING user_id, email, first_name, last_name, phone, is_blocked`,
      [email, passwordHash, firstName || null, lastName || null, phone || null]
    );

    const user = result.rows[0];

    for (const roleId of roleIds) {
      await db.query(
        `INSERT INTO user_roles (user_id, role_id) VALUES ($1, $2) ON CONFLICT DO NOTHING`,
        [user.user_id, roleId]
      );
    }

    res.status(201).json({
      success: true,
      message: 'Пользователь создан',
      data: user,
    });
  } catch (error) {
    next(error);
  }
};

const adminCount = async () => {
  const result = await db.query(
    `SELECT COUNT(DISTINCT ur.user_id)::int AS count
     FROM user_roles ur
     JOIN roles r ON r.role_id = ur.role_id
     WHERE r.role_code = 'admin'`
  );
  return result.rows[0].count;
};

const updateUser = async (req, res, next) => {
  try {
    const { id } = req.params;
    const { firstName, lastName, phone, isBlocked, roleIds } = req.body;
    const codes = await loadRoleCodes(id);

    if (isViewerAccount(codes) && (
      firstName !== undefined || lastName !== undefined || phone !== undefined || roleIds !== undefined
    )) {
      return res.status(403).json({
        success: false,
        message: 'Администратор не может изменять данные аккаунта зрителя',
      });
    }

    if (Array.isArray(roleIds)) {
      const selected = await db.query(
        `SELECT role_code FROM roles WHERE role_id = ANY($1::int[])`,
        [roleIds.map(Number)]
      );
      const selectedCodes = selected.rows.map((row) => row.role_code);
      if (selectedCodes.includes('viewer') || !selectedCodes.some((code) => STAFF_CODES.includes(code))) {
        return res.status(400).json({
          success: false,
          message: 'Сотруднику нужна служебная роль. Роль зрителя назначается при регистрации',
        });
      }
      if (codes.includes('admin') && !selectedCodes.includes('admin') && await adminCount() <= 1) {
        return res.status(400).json({
          success: false,
          message: 'В системе должен остаться хотя бы один администратор',
        });
      }
      await assertRolesCompatible(roleIds, null);
    }

    const result = await db.query(
      `UPDATE users SET
         first_name = COALESCE($1, first_name),
         last_name = COALESCE($2, last_name),
         phone = COALESCE($3, phone),
         is_blocked = COALESCE($4, is_blocked)
       WHERE user_id = $5
       RETURNING user_id, email, first_name, last_name, phone, is_blocked`,
      [firstName, lastName, phone, isBlocked, id]
    );

    if (result.rows.length === 0) {
      return res.status(404).json({ success: false, message: 'Пользователь не найден' });
    }

    if (Array.isArray(roleIds)) {
      await db.query(`DELETE FROM user_roles WHERE user_id = $1`, [id]);
      for (const roleId of roleIds) {
        await db.query(
          `INSERT INTO user_roles (user_id, role_id) VALUES ($1, $2) ON CONFLICT DO NOTHING`,
          [id, roleId]
        );
      }
    }

    res.json({ success: true, message: 'Пользователь обновлён', data: result.rows[0] });
  } catch (error) {
    next(error);
  }
};

const deleteUser = async (req, res, next) => {
  try {
    const { id } = req.params;
    if (Number(id) === Number(req.user.id)) {
      return res.status(400).json({ success: false, message: 'Свою учётную запись удалить нельзя' });
    }

    const codes = await loadRoleCodes(id);
    if (codes.includes('admin') && await adminCount() <= 1) {
      return res.status(400).json({
        success: false,
        message: 'В системе должен остаться хотя бы один администратор',
      });
    }

    const result = await db.query(
      `DELETE FROM users WHERE user_id = $1 RETURNING user_id`,
      [id]
    );
    if (result.rows.length === 0) {
      return res.status(404).json({ success: false, message: 'Пользователь не найден' });
    }
    res.json({ success: true, message: 'Учётная запись удалена' });
  } catch (error) {
    if (error.code === '23503') {
      return res.status(409).json({
        success: false,
        message: 'По этой учётной записи есть платежи, подписки или другие записи. Удаление недоступно, доступ можно заблокировать',
      });
    }
    next(error);
  }
};

const assignRole = async (req, res, next) => {
  try {
    const { id } = req.params;
    const { roleId } = req.body;
    const codes = await loadRoleCodes(id);
    if (isViewerAccount(codes)) {
      return res.status(403).json({
        success: false,
        message: 'Администратор не может изменять данные аккаунта зрителя',
      });
    }

    const role = await db.query(`SELECT role_code FROM roles WHERE role_id = $1`, [roleId]);
    if (role.rows[0]?.role_code === 'viewer') {
      return res.status(400).json({
        success: false,
        message: 'Роль зрителя назначается при самостоятельной регистрации',
      });
    }

    await assertRolesCompatible([roleId], id);

    await db.query(
      `INSERT INTO user_roles (user_id, role_id)
       VALUES ($1, $2)
       ON CONFLICT (user_id, role_id) DO NOTHING`,
      [id, roleId]
    );

    res.json({ success: true, message: 'Роль назначена' });
  } catch (error) {
    next(error);
  }
};

const removeRole = async (req, res, next) => {
  try {
    const { id, roleId } = req.params;
    const codes = await loadRoleCodes(id);
    if (isViewerAccount(codes)) {
      return res.status(403).json({
        success: false,
        message: 'Администратор не может изменять данные аккаунта зрителя',
      });
    }

    await db.query(
      `DELETE FROM user_roles WHERE user_id = $1 AND role_id = $2`,
      [id, roleId]
    );

    res.json({ success: true, message: 'Роль удалена' });
  } catch (error) {
    next(error);
  }
};

const getRoles = async (req, res, next) => {
  try {
    const result = await db.query(`SELECT * FROM roles ORDER BY role_id`);
    res.json({ success: true, data: result.rows });
  } catch (error) {
    next(error);
  }
};

module.exports = {
  getUsers,
  getUserById,
  createUser,
  updateUser,
  deleteUser,
  assignRole,
  removeRole,
  getRoles,
};